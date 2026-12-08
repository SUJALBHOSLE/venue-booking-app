/**
 * Shared Booking Normalization & Safe Supabase Payload Helpers
 * Ensures compatibility with the live Supabase `bookings` schema while preserving
 * all extended metadata (Classroom/Lab details, budget docs, moderator notes, etc.)
 * inside `items._meta`.
 */

export const UNIFIED_BOOKINGS_KEY = 'vdt_bookings_db';
export const LEGACY_ADMIN_BOOKINGS_KEY = 'vdt_production_bookings_v3';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

/**
 * Hydrates top-level extended fields from `items._meta` onto a booking record.
 */
export function normalizeBookingRecord(row) {
  if (!row || typeof row !== 'object') return row;
  const items = row.items && typeof row.items === 'object' ? row.items : {};
  const meta = items._meta && typeof items._meta === 'object' ? items._meta : {};

  return {
    ...row,
    classroom_lab_details: row.classroom_lab_details ?? meta.classroom_lab_details ?? null,
    budget_doc_name: row.budget_doc_name ?? meta.budget_doc_name ?? null,
    budget_doc_url: row.budget_doc_url ?? meta.budget_doc_url ?? null,
    event_flex_name: row.event_flex_name ?? meta.event_flex_name ?? null,
    event_flex_url: row.event_flex_url ?? meta.event_flex_url ?? null,
    stage_design_doc_name: row.stage_design_doc_name ?? items.stage_design_doc_name ?? meta.stage_design_doc_name ?? null,
    stage_design_doc_url: row.stage_design_doc_url ?? items.stage_design_doc_url ?? meta.stage_design_doc_url ?? null,
    event_flow_doc_name: row.event_flow_doc_name ?? items.event_flow_doc_name ?? meta.event_flow_doc_name ?? null,
    event_flow_doc_url: row.event_flow_doc_url ?? items.event_flow_doc_url ?? meta.event_flow_doc_url ?? null,
    is_own_media_team: row.is_own_media_team ?? items.is_own_media_team ?? meta.is_own_media_team ?? false,
    own_media_team_details: row.own_media_team_details ?? items.own_media_team_details ?? meta.own_media_team_details ?? null,
    media_lab_gate_pass_name: row.media_lab_gate_pass_name ?? items.media_lab_gate_pass_name ?? meta.media_lab_gate_pass_name ?? null,
    media_lab_gate_pass_url: row.media_lab_gate_pass_url ?? items.media_lab_gate_pass_url ?? meta.media_lab_gate_pass_url ?? null,
    youtube_live_url: row.youtube_live_url ?? meta.youtube_live_url ?? null,
    external_participants: row.external_participants ?? meta.external_participants ?? 'No',
    moderator_name: row.moderator_name ?? meta.moderator_name ?? null,
    moderator_email: row.moderator_email ?? meta.moderator_email ?? null,
    moderator_notes: row.moderator_notes ?? meta.moderator_notes ?? null,
    moderator_signature_url: row.moderator_signature_url ?? meta.moderator_signature_url ?? null,
    moderator_approved_at: row.moderator_approved_at ?? meta.moderator_approved_at ?? null,
    approved_at: row.approved_at ?? meta.approved_at ?? null,
    modification_reason: row.modification_reason ?? meta.modification_reason ?? null,
    modified_by: row.modified_by ?? meta.modified_by ?? null,
    modified_at: row.modified_at ?? meta.modified_at ?? null,
    rejection_reason: row.rejection_reason ?? meta.rejection_reason ?? null,
    rejected_by: row.rejected_by ?? meta.rejected_by ?? null,
    rejected_at: row.rejected_at ?? meta.rejected_at ?? null,
    pass_number: row.pass_number ?? meta.pass_number ?? null,
    gate_pass_number: row.gate_pass_number ?? meta.gate_pass_number ?? meta.pass_number ?? null,
    _pqc_seal: row._pqc_seal ?? meta._pqc_seal ?? null,
    _pqc_encrypted: row._pqc_encrypted ?? meta._pqc_encrypted ?? null,
    edit_history: Array.isArray(row.edit_history)
      ? row.edit_history
      : Array.isArray(meta.edit_history)
        ? meta.edit_history
        : []
  };
}

/**
 * Builds an `items` JSONB payload that safely embeds `_meta` with all extended booking fields.
 */
export function buildItemsWithMeta(booking) {
  const baseItems = booking?.items && typeof booking.items === 'object' ? { ...booking.items } : {};
  const existingMeta = baseItems._meta && typeof baseItems._meta === 'object' ? baseItems._meta : {};

  baseItems._meta = {
    ...existingMeta,
    classroom_lab_details: booking.classroom_lab_details || null,
    budget_doc_name: booking.budget_doc_name || null,
    budget_doc_url: booking.budget_doc_url || null,
    event_flex_name: booking.event_flex_name || null,
    event_flex_url: booking.event_flex_url || null,
    youtube_live_url: booking.youtube_live_url || null,
    external_participants: booking.external_participants || 'No',
    moderator_name: booking.moderator_name || null,
    moderator_email: booking.moderator_email || null,
    moderator_notes: booking.moderator_notes || null,
    moderator_signature_url: booking.moderator_signature_url || null,
    moderator_approved_at: booking.moderator_approved_at || null,
    approved_at: booking.approved_at || null,
    modification_reason: booking.modification_reason || null,
    modified_by: booking.modified_by || null,
    modified_at: booking.modified_at || null,
    rejection_reason: booking.rejection_reason || null,
    rejected_by: booking.rejected_by || null,
    rejected_at: booking.rejected_at || null,
    pass_number: booking.pass_number || null,
    gate_pass_number: booking.gate_pass_number || booking.pass_number || null,
    _pqc_seal: booking._pqc_seal || existingMeta._pqc_seal || null,
    _pqc_encrypted: booking._pqc_encrypted || existingMeta._pqc_encrypted || null,
    edit_history: Array.isArray(booking.edit_history)
      ? booking.edit_history
      : Array.isArray(existingMeta.edit_history)
        ? existingMeta.edit_history
        : [],
    local_id: existingMeta.local_id || (typeof booking.id === 'string' ? booking.id : null)
  };

  return baseItems;
}

/**
 * Strips private requester PII, signatures, and confidential document URLs from
 * booking records when viewed by a non-owner / non-staff user (e.g., Campus Availability Calendar).
 */
export function sanitizeBookingForPublicCalendar(row, viewerEmail = '', viewerRole = 'faculty') {
  const b = normalizeBookingRecord(row);
  if (!b) return b;
  const isStaff = viewerRole === 'admin' || viewerRole === 'moderator';
  const isOwner = Boolean(viewerEmail && b.user_email && b.user_email.toLowerCase() === viewerEmail.toLowerCase());
  if (isStaff || isOwner) return b;

  return {
    id: b.id,
    event_name: b.event_name,
    institute: b.institute,
    venue: b.venue,
    event_date: b.event_date,
    start_time: b.start_time,
    end_time: b.end_time,
    attendees: b.attendees,
    status: b.status,
    classroom_lab_details: b.classroom_lab_details || null,
    created_at: b.created_at,
    _sanitized: true
  };
}

/**
 * Builds a Supabase-compatible INSERT payload (excludes `id` because `bookings.id` is GENERATED ALWAYS AS IDENTITY).
 */
export function buildSupabaseBookingInsert(booking, authUserId = null) {
  const payload = {
    user_email: booking.user_email || '',
    event_name: booking.event_name || '',
    institute: booking.institute || 'VSIT',
    coordinator: booking.coordinator || '',
    venue: booking.venue || '',
    event_date: booking.start_time ? String(booking.start_time).split('T')[0] : null,
    start_time: booking.start_time,
    end_time: booking.end_time,
    attendees: booking.attendees || '0',
    items: buildItemsWithMeta(booking),
    signature_url: booking.signature_url || null,
    admin_signature_url: booking.admin_signature_url || null,
    status: booking.status || 'pending',
    created_at: booking.created_at || new Date().toISOString()
  };

  if (isValidUuid(authUserId)) {
    payload.user_id = authUserId;
  } else if (isValidUuid(booking.user_id)) {
    payload.user_id = booking.user_id;
  }

  return payload;
}

/**
 * Builds a Supabase-compatible UPDATE payload using only verified columns on `bookings`.
 */
export function buildSupabaseBookingUpdate(mergedBooking) {
  return {
    event_name: mergedBooking.event_name,
    coordinator: mergedBooking.coordinator,
    institute: mergedBooking.institute,
    venue: mergedBooking.venue,
    event_date: mergedBooking.start_time ? String(mergedBooking.start_time).split('T')[0] : mergedBooking.event_date || null,
    start_time: mergedBooking.start_time,
    end_time: mergedBooking.end_time,
    attendees: mergedBooking.attendees,
    status: mergedBooking.status,
    signature_url: mergedBooking.signature_url || null,
    admin_signature_url: mergedBooking.admin_signature_url || null,
    items: buildItemsWithMeta(mergedBooking)
  };
}

/**
 * Reads unified local bookings (merging legacy key if present).
 */
export function getUnifiedLocalBookings() {
  if (typeof window === 'undefined') return [];
  const map = new Map();
  try {
    const legacy = localStorage.getItem(LEGACY_ADMIN_BOOKINGS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        parsed.forEach(b => map.set(b.id, normalizeBookingRecord(b)));
      }
    }
  } catch {}
  try {
    const primary = localStorage.getItem(UNIFIED_BOOKINGS_KEY);
    if (primary) {
      const parsed = JSON.parse(primary);
      if (Array.isArray(parsed)) {
        parsed.forEach(b => map.set(b.id, normalizeBookingRecord(b)));
      }
    }
  } catch {}
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.created_at || b.start_time || 0) - new Date(a.created_at || a.start_time || 0)
  );
}

/**
 * Saves unified local bookings and broadcasts sync event.
 */
export function saveUnifiedLocalBookings(list) {
  if (typeof window === 'undefined') return;
  const normalized = (Array.isArray(list) ? list : []).map(normalizeBookingRecord);
  try {
    localStorage.setItem(UNIFIED_BOOKINGS_KEY, JSON.stringify(normalized));
    localStorage.setItem(LEGACY_ADMIN_BOOKINGS_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event('vdt-booking-sync'));
  } catch (err) {
    console.error('Error saving unified bookings:', err);
  }
}
