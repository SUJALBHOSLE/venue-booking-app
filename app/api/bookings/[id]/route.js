import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  getAuthenticatedSessionFromRequest,
  recordServerAuthTrace
} from '@/lib/serverAuth';
import {
  normalizeBookingRecord,
  buildSupabaseBookingUpdate
} from '@/lib/bookingHelpers';
import { createBookingQuantumSeal } from '@/lib/quantumCrypto';

function isOverlap(aStart, aEnd, bStart, bEnd) {
  const s1 = new Date(aStart).getTime();
  const e1 = new Date(aEnd).getTime();
  const s2 = new Date(bStart).getTime();
  const e2 = new Date(bEnd).getTime();
  if ([s1, e1, s2, e2].some(Number.isNaN)) return false;
  return s1 < e2 && e1 > s2;
}

const OWNER_EDITABLE_FIELDS = new Set([
  'event_name',
  'institute',
  'coordinator',
  'venue',
  'event_date',
  'start_time',
  'end_time',
  'attendees',
  'classroom_lab_details',
  'external_participants',
  'youtube_live_url',
  'items'
]);

const STAFF_ONLY_WORKFLOW_FIELDS = new Set([
  'status',
  'admin_signature_url',
  'moderator_signature_url',
  'moderator_name',
  'moderator_email',
  'moderator_notes',
  'moderator_approved_at',
  'approved_at',
  'rejection_reason',
  'rejected_by',
  'rejected_at',
  'pass_number',
  'gate_pass_number'
]);

export async function PATCH(req, context) {
  const session = await getAuthenticatedSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Authentication required. Please sign in again.' },
      { status: 401 }
    );
  }

  try {
    const resolvedParams = await context.params;
    const rawId = resolvedParams?.id;
    if (!rawId) {
      return NextResponse.json({ success: false, error: 'Booking ID is required.' }, { status: 400 });
    }

    const body = await req.json();
    const { updates = {}, clientBooking = null, reason = '' } = body;
    const sb = getServerSupabase();

    let existing = null;
    let isRemoteRow = false;

    if (sb && !String(rawId).startsWith('local-')) {
      const lookupId = /^\d+$/.test(String(rawId)) ? Number(rawId) : rawId;
      const { data, error } = await sb
        .from('bookings')
        .select('*')
        .eq('id', lookupId)
        .maybeSingle();

      if (!error && data) {
        existing = normalizeBookingRecord(data);
        isRemoteRow = true;
      }
    }

    if (!existing && clientBooking && typeof clientBooking === 'object') {
      existing = normalizeBookingRecord(clientBooking);
    }

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Booking application not found.' }, { status: 404 });
    }

    const role = (session.role || 'faculty').toLowerCase();
    const isAdmin = role === 'admin' || session.isMasterAdmin === true;
    const isModerator = role === 'moderator';
    const isStaff = isAdmin || isModerator;
    const isOwner = Boolean(existing.user_email && existing.user_email.toLowerCase() === session.email.toLowerCase());

    if (!isOwner && !isStaff) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: you do not have permission to modify this booking.' },
        { status: 403 }
      );
    }

    // Enforce Pending-Phase-Only user edit restriction
    if (!isStaff && existing.status !== 'pending') {
      return NextResponse.json(
        {
          success: false,
          error: `Editing Locked: applications in "${existing.status}" phase cannot be edited. Only pending applications prior to moderator/admin review can be modified.`
        },
        { status: 403 }
      );
    }

    // Block workflow privilege escalation by non-staff users
    if (!isStaff) {
      for (const key of Object.keys(updates)) {
        if (STAFF_ONLY_WORKFLOW_FIELDS.has(key) && !(key === 'status' && updates.status === 'pending')) {
          return NextResponse.json(
            { success: false, error: `Forbidden: "${key}" can only be updated by a moderator or administrator.` },
            { status: 403 }
          );
        }
      }
    }

    // Build sanitized merged record
    const filteredUpdates = {};
    for (const [k, v] of Object.entries(updates)) {
      if (isStaff || OWNER_EDITABLE_FIELDS.has(k)) {
        filteredUpdates[k] = v;
      }
    }

    // Normalize start_time / end_time if event_date or time changed
    const nextVenue = filteredUpdates.venue ?? existing.venue;
    const nextDate = filteredUpdates.event_date ?? existing.event_date;
    const nextStart = filteredUpdates.start_time ?? existing.start_time;
    const nextEnd = filteredUpdates.end_time ?? existing.end_time;

    if (nextStart && nextEnd && new Date(nextEnd).getTime() <= new Date(nextStart).getTime()) {
      return NextResponse.json(
        { success: false, error: 'End time must be strictly after start time.' },
        { status: 400 }
      );
    }

    // Re-check venue time-slot conflict if schedule changed and not rejecting
    const scheduleChanged =
      nextVenue !== existing.venue ||
      nextDate !== existing.event_date ||
      nextStart !== existing.start_time ||
      nextEnd !== existing.end_time;

    if (sb && scheduleChanged && filteredUpdates.status !== 'rejected') {
      const { data: conflicts, error: cErr } = await sb
        .from('bookings')
        .select('id, event_name, start_time, end_time, status')
        .eq('venue', nextVenue)
        .eq('event_date', nextDate)
        .neq('status', 'rejected');

      if (!cErr && Array.isArray(conflicts)) {
        const collision = conflicts.find(
          (c) => String(c.id) !== String(existing.id) && isOverlap(nextStart, nextEnd, c.start_time, c.end_time)
        );
        if (collision) {
          return NextResponse.json(
            {
              success: false,
              error: `Time Conflict: ${nextVenue} already has "${collision.event_name}" scheduled during this slot.`
            },
            { status: 409 }
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const changedFields = Object.keys(filteredUpdates).filter((k) => k !== 'items');
    const priorHistory = Array.isArray(existing.edit_history) ? existing.edit_history : [];
    const mergedItems = {
      ...(existing.items && typeof existing.items === 'object' ? existing.items : {}),
      ...(filteredUpdates.items && typeof filteredUpdates.items === 'object' ? filteredUpdates.items : {})
    };

    const mergedBooking = normalizeBookingRecord({
      ...existing,
      ...filteredUpdates,
      items: mergedItems,
      modified_by: session.email,
      modified_at: nowIso,
      modification_reason: reason || filteredUpdates.modification_reason || existing.modification_reason || 'Updated while in pending review',
      edit_history: [
        ...priorHistory,
        {
          edited_at: nowIso,
          edited_by: session.email,
          role: session.role,
          action: filteredUpdates.status && filteredUpdates.status !== existing.status
            ? `STATUS_${filteredUpdates.status.toUpperCase()}`
            : 'APPLICANT_PENDING_EDIT',
          reason: reason || filteredUpdates.modification_reason || 'Application updated',
          changed_fields: changedFields
        }
      ]
    });

    const { pqcSeal, pqcEnvelope } = createBookingQuantumSeal(mergedBooking);
    mergedBooking._pqc_seal = pqcSeal;
    mergedBooking._pqc_encrypted = pqcEnvelope;

    if (!sb || !isRemoteRow) {
      return NextResponse.json({
        success: true,
        localOnly: true,
        booking: normalizeBookingRecord(mergedBooking),
        pqc: pqcSeal
      });
    }

    const updatePayload = buildSupabaseBookingUpdate(mergedBooking);
    const lookupId = /^\d+$/.test(String(rawId)) ? Number(rawId) : rawId;
    const { data: updatedRow, error: updErr } = await sb
      .from('bookings')
      .update(updatePayload)
      .eq('id', lookupId)
      .select()
      .single();

    if (updErr) {
      return NextResponse.json({
        success: true,
        localOnly: true,
        schemaWarning: updErr.code === '42501' || updErr.code === 'PGRST205',
        warning: updErr.message,
        booking: normalizeBookingRecord(mergedBooking),
        pqc: pqcSeal
      });
    }

    await recordServerAuthTrace(sb, {
      eventType: isStaff && filteredUpdates.status ? `BOOKING_${filteredUpdates.status.toUpperCase()}` : 'BOOKING_EDITED_PENDING',
      username: session.username,
      email: session.email,
      fullName: session.fullName,
      role: session.role,
      authMethod: 'booking_api',
      status: 'success',
      details: `Booking #${lookupId} updated & re-sealed (${pqcSeal.alg})`,
      userAgent: req.headers.get('user-agent') || ''
    });

    return NextResponse.json({
      success: true,
      localOnly: false,
      booking: normalizeBookingRecord(updatedRow),
      pqc: pqcSeal
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update booking application.' },
      { status: 500 }
    );
  }
}
