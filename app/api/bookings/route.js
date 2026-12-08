import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  getAuthenticatedSessionFromRequest,
  recordServerAuthTrace
} from '@/lib/serverAuth';
import {
  normalizeBookingRecord,
  buildSupabaseBookingInsert,
  sanitizeBookingForPublicCalendar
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

export async function GET(req) {
  const session = await getAuthenticatedSessionFromRequest(req);
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope') || 'all';
  const sb = getServerSupabase();

  if (!sb) {
    return NextResponse.json({ success: true, bookings: [], source: 'local', schemaWarning: true });
  }

  const { data, error } = await sb
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({
      success: true,
      bookings: [],
      source: 'local',
      schemaWarning: error.code === 'PGRST205' || error.code === '42501',
      error: error.message
    });
  }

  const rows = Array.isArray(data) ? data : [];
  const viewerEmail = session?.email || '';
  const viewerRole = session?.role || 'guest';
  const isStaff = viewerRole === 'admin' || viewerRole === 'moderator';

  if (scope === 'mine') {
    if (!session) {
      return NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 });
    }
    const ownRows = isStaff
      ? rows.map(normalizeBookingRecord)
      : rows
          .filter((r) => (r.user_email || '').toLowerCase() === viewerEmail.toLowerCase())
          .map(normalizeBookingRecord);
    return NextResponse.json({ success: true, bookings: ownRows, source: 'supabase' });
  }

  // Default / calendar scope: staff see full records; authenticated owners see own full records;
  // other campus users & unauthenticated calendar views see only sanitized non-PII schedule data.
  const sanitized = rows.map((r) => sanitizeBookingForPublicCalendar(r, viewerEmail, viewerRole));
  return NextResponse.json({ success: true, bookings: sanitized, source: 'supabase' });
}

export async function POST(req) {
  const session = await getAuthenticatedSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Authentication required. Please sign in again to create a quantum-sealed booking.' },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const eventName = (body.event_name || '').trim();
    const coordinator = (body.coordinator || '').trim();
    const venue = (body.venue || '').trim();
    const eventDate = (body.event_date || '').trim();
    const startTime = body.start_time;
    const endTime = body.end_time;

    if (!eventName || !coordinator || !venue || !eventDate || !startTime || !endTime) {
      return NextResponse.json(
        { success: false, error: 'Event name, coordinator, venue, date, and time window are required.' },
        { status: 400 }
      );
    }

    if (new Date(endTime).getTime() <= new Date(startTime).getTime()) {
      return NextResponse.json(
        { success: false, error: 'End time must be strictly after start time.' },
        { status: 400 }
      );
    }

    const sb = getServerSupabase();

    // Server-side venue time-slot conflict prevention
    if (sb) {
      const { data: existingRows, error: conflictErr } = await sb
        .from('bookings')
        .select('id, event_name, venue, event_date, start_time, end_time, status')
        .eq('venue', venue)
        .eq('event_date', eventDate)
        .neq('status', 'rejected');

      if (!conflictErr && Array.isArray(existingRows)) {
        const collision = existingRows.find((r) => isOverlap(startTime, endTime, r.start_time, r.end_time));
        if (collision) {
          return NextResponse.json(
            {
              success: false,
              error: `Time Conflict: ${venue} already has "${collision.event_name}" booked during this slot.`
            },
            { status: 409 }
          );
        }
      }
    }

    const nowIso = new Date().toISOString();
    const draftBooking = {
      ...body,
      user_email: session.email,
      event_name: eventName,
      coordinator,
      venue,
      event_date: eventDate,
      start_time: startTime,
      end_time: endTime,
      attendees: Number(body.attendees) || 50,
      status: 'pending',
      created_at: nowIso,
      edit_history: [
        {
          edited_at: nowIso,
          edited_by: session.email,
          role: session.role,
          action: 'CREATED',
          note: 'Initial venue application submitted and sealed with ML-DSA-65 + ML-KEM-768.'
        }
      ]
    };

    const { pqcSeal, pqcEnvelope } = createBookingQuantumSeal(draftBooking);
    draftBooking._pqc_seal = pqcSeal;
    draftBooking._pqc_encrypted = pqcEnvelope;

    if (!sb) {
      const localRecord = normalizeBookingRecord({ ...draftBooking, id: `local-${Date.now()}` });
      return NextResponse.json(
        { success: true, localOnly: true, booking: localRecord, pqc: pqcSeal },
        { status: 201 }
      );
    }

    const insertPayload = buildSupabaseBookingInsert(draftBooking, null);
    const { data, error } = await sb
      .from('bookings')
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      const localRecord = normalizeBookingRecord({ ...draftBooking, id: `local-${Date.now()}` });
      return NextResponse.json(
        {
          success: true,
          localOnly: true,
          schemaWarning: error.code === '42501' || error.code === 'PGRST205',
          warning: error.message,
          booking: localRecord,
          pqc: pqcSeal
        },
        { status: 201 }
      );
    }

    await recordServerAuthTrace(sb, {
      eventType: 'BOOKING_CREATED_PQC',
      username: session.username,
      email: session.email,
      fullName: session.fullName,
      role: session.role,
      authMethod: 'booking_api',
      status: 'success',
      details: `Booking #${data.id} (${venue} on ${eventDate}) sealed with ${pqcSeal.alg}`,
      userAgent: req.headers.get('user-agent') || ''
    });

    return NextResponse.json(
      {
        success: true,
        localOnly: false,
        booking: normalizeBookingRecord(data),
        pqc: pqcSeal
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to create booking application.' },
      { status: 500 }
    );
  }
}
