'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { generateGatePass } from '@/utils/generatePDF';
import { normalizeBookingRecord, getUnifiedLocalBookings, saveUnifiedLocalBookings } from '@/lib/bookingHelpers';
import { getFallbackAuthSession, fetchServerAuthSession } from '@/lib/authFallback';
import { resolveUserRole } from '@/lib/accessControl';
import {
  Download, Calendar, ArrowLeft, Clock, History, AlertTriangle,
  CheckCircle2, XCircle, FileText, Edit3, Lock, ShieldCheck, Check
} from 'lucide-react';
import Link from 'next/link';
import moment from 'moment';

const TIME_SLOTS = [
  '07:00 AM', '07:30 AM', '08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM',
  '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '12:30 PM',
  '01:00 PM', '01:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
  '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM'
];

export default function MyBookings() {
  const [myBookings, setMyBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewerEmail, setViewerEmail] = useState('');
  const [viewerRole, setViewerRole] = useState('faculty');
  const [showAllCampus, setShowAllCampus] = useState(false);

  // Pending-Phase Edit Modal State
  const [editingBooking, setEditingBooking] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editFeedback, setEditFeedback] = useState('');

  useEffect(() => {
    initializeAndFetch();
  }, []);

  const initializeAndFetch = async () => {
    setLoading(true);
    let email = '';
    let role = 'faculty';

    const localSess = getFallbackAuthSession();
    if (localSess?.email) {
      email = localSess.email.trim().toLowerCase();
      role = (localSess.role || resolveUserRole(email) || 'faculty').toLowerCase();
    } else if (typeof window !== 'undefined') {
      email = (sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || '').trim().toLowerCase();
      role = email ? resolveUserRole(email) : 'faculty';
    }

    if (!email) {
      const srv = await fetchServerAuthSession();
      if (srv?.email) {
        email = srv.email.trim().toLowerCase();
        role = (srv.role || resolveUserRole(email) || 'faculty').toLowerCase();
      }
    }

    setViewerEmail(email);
    setViewerRole(role);

    const localSaved = getUnifiedLocalBookings();
    try {
      const scope = role === 'admin' || role === 'moderator' ? 'all' : 'mine';
      const apiRes = await fetch(`/api/bookings?scope=${scope}`, { credentials: 'include' });
      const apiPayload = await apiRes.json().catch(() => ({}));
      const remoteRows = apiRes.ok && Array.isArray(apiPayload.bookings) ? apiPayload.bookings : null;

      if (remoteRows && remoteRows.length > 0) {
        const combinedMap = new Map();
        localSaved.forEach(b => combinedMap.set(String(b.id), normalizeBookingRecord(b)));
        remoteRows.forEach(rawRow => {
          const b = normalizeBookingRecord(rawRow);
          const localIdKey = b.items?._meta?.local_id ? String(b.items._meta.local_id) : null;
          if (localIdKey && combinedMap.has(localIdKey)) combinedMap.delete(localIdKey);
          combinedMap.set(String(b.id), b);
        });
        const merged = Array.from(combinedMap.values()).sort(
          (a, b) => new Date(b.created_at || b.start_time || 0) - new Date(a.created_at || a.start_time || 0)
        );
        setMyBookings(merged);
      } else {
        const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
        if (!error && data && data.length > 0) {
          const combinedMap = new Map();
          localSaved.forEach(b => combinedMap.set(String(b.id), normalizeBookingRecord(b)));
          data.forEach(rawRow => {
            const b = normalizeBookingRecord(rawRow);
            const localIdKey = b.items?._meta?.local_id ? String(b.items._meta.local_id) : null;
            if (localIdKey && combinedMap.has(localIdKey)) combinedMap.delete(localIdKey);
            const localMatch = combinedMap.get(String(b.id));
            combinedMap.set(String(b.id), normalizeBookingRecord({ ...b, ...(localMatch || {}) }));
          });
          setMyBookings(Array.from(combinedMap.values()).sort((a, b) => new Date(b.created_at || b.start_time || 0) - new Date(a.created_at || a.start_time || 0)));
        } else {
          setMyBookings(localSaved);
        }
      }
    } catch (err) {
      console.warn('Using local storage fallback for bookings:', err);
      setMyBookings(localSaved);
    } finally {
      setLoading(false);
    }
  };

  const isStaff = viewerRole === 'admin' || viewerRole === 'moderator';

  const scopedBookings = myBookings.filter((b) => {
    if (isStaff && showAllCampus) return true;
    if (!viewerEmail) return false;
    return (b.user_email || '').toLowerCase() === viewerEmail.toLowerCase();
  });

  const filteredBookings = scopedBookings.filter((b) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'pending') return b.status === 'pending' || b.status === 'pending_admin';
    return b.status === statusFilter;
  });

  const openPendingEditor = (b) => {
    setEditFeedback('');
    setEditingBooking({
      ...b,
      edit_date: moment(b.start_time).format('YYYY-MM-DD'),
      edit_start_time: moment(b.start_time).format('hh:mm A'),
      edit_end_time: moment(b.end_time).format('hh:mm A'),
      edit_reason: ''
    });
  };

  const handleSavePendingEdit = async (e) => {
    e.preventDefault();
    if (!editingBooking) return;

    if (!isStaff && editingBooking.status !== 'pending') {
      return setEditFeedback('Editing is locked because this application has already left the pending phase.');
    }

    const startMoment = moment(`${editingBooking.edit_date} ${editingBooking.edit_start_time}`, 'YYYY-MM-DD hh:mm A');
    const endMoment = moment(`${editingBooking.edit_date} ${editingBooking.edit_end_time}`, 'YYYY-MM-DD hh:mm A');
    if (!startMoment.isValid() || !endMoment.isValid() || !endMoment.isAfter(startMoment)) {
      return setEditFeedback('End Time must be strictly after Start Time.');
    }

    setEditSaving(true);
    setEditFeedback('');
    const startIso = startMoment.toISOString();
    const endIso = endMoment.toISOString();
    const localUpdated = normalizeBookingRecord({
      ...editingBooking,
      event_date: editingBooking.edit_date,
      start_time: startIso,
      end_time: endIso
    });

    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(editingBooking.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {
            event_name: localUpdated.event_name,
            coordinator: localUpdated.coordinator,
            institute: localUpdated.institute,
            venue: localUpdated.venue,
            event_date: editingBooking.edit_date,
            start_time: startIso,
            end_time: endIso,
            classroom_lab_details: localUpdated.classroom_lab_details || null,
            attendees: localUpdated.attendees,
            youtube_live_url: localUpdated.youtube_live_url || null
          },
          reason: editingBooking.edit_reason || 'Updated while in pending review phase',
          clientBooking: localUpdated
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditSaving(false);
        return setEditFeedback(payload.error || 'Could not save changes.');
      }

      const savedRecord = payload.booking ? normalizeBookingRecord(payload.booking) : localUpdated;
      const nextList = myBookings.map((item) => (item.id === editingBooking.id ? savedRecord : item));
      setMyBookings(nextList);
      saveUnifiedLocalBookings(nextList);
      setEditingBooking(null);
    } catch {
      setEditFeedback('Network error updating booking application.');
    } finally {
      setEditSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 pb-12">
      <header className="bg-gradient-to-r from-stone-900 via-orange-950 to-amber-950 text-white p-6 shadow-xl sticky top-0 z-50 border-b border-orange-500/20">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-black uppercase text-xs bg-white/10 px-4 py-2.5 rounded-xl hover:bg-white/20 transition-all border border-white/20">
            <ArrowLeft size={18} /> Back to Portal
          </Link>
          <div className="flex items-center gap-3">
            <History size={24} className="text-orange-400" />
            <h1 className="text-xl font-black uppercase tracking-tight">Requisition History &amp; Pending Editor</h1>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        <div className="bg-stone-900 border border-stone-800 p-4 rounded-3xl flex flex-wrap justify-between items-center gap-4 shadow-xl">
          <div>
            <h2 className="text-base font-black uppercase tracking-wide text-white">Requisition Filter</h2>
            <p className="text-xs text-stone-400">
              {viewerEmail
                ? `Scoped cleanly to ${viewerEmail} (${viewerRole.toUpperCase()}). Pending applications can be edited prior to review.`
                : 'Sign in on the portal to view and manage your venue booking applications.'}
            </p>
            {isStaff && (
              <button
                type="button"
                onClick={() => setShowAllCampus((v) => !v)}
                className="mt-2 px-3 py-1 rounded-xl text-[11px] font-bold bg-stone-950 border border-stone-700 text-amber-300 hover:bg-stone-800 cursor-pointer"
              >
                {showAllCampus ? 'Showing All Campus Applications (Switch to Mine)' : 'Showing My Applications Only (Switch to All Campus)'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 bg-stone-950 p-1.5 rounded-2xl border border-stone-800 flex-wrap">
            {[
              { id: 'ALL', label: 'All Requests', count: scopedBookings.length },
              { id: 'pending', label: 'Pending', count: scopedBookings.filter(b => b.status === 'pending' || b.status === 'pending_admin').length },
              { id: 'approved', label: 'Approved', count: scopedBookings.filter(b => b.status === 'approved').length },
              { id: 'rejected', label: 'Rejected', count: scopedBookings.filter(b => b.status === 'rejected').length }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  statusFilter === tab.id
                    ? tab.id === 'approved'
                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                      : tab.id === 'rejected'
                        ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                        : tab.id === 'pending'
                          ? 'bg-amber-500 text-stone-950 shadow-lg shadow-amber-500/20'
                          : 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/40 text-white">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredBookings.map(b => {
            const isOwn = Boolean(viewerEmail && b.user_email?.toLowerCase() === viewerEmail.toLowerCase());
            const canEditPending = b.status === 'pending' && (isOwn || isStaff);

            return (
              <div key={b.id} className="bg-stone-900/90 border border-stone-800 p-6 rounded-3xl shadow-xl hover:border-stone-700 transition-all space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="bg-orange-500/20 text-orange-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider">
                        {b.institute || 'VSIT'} - Form #{b.id}
                      </span>
                      <span className="text-[10px] text-stone-400 font-bold bg-stone-950 border border-stone-800 px-3 py-1 rounded-xl">
                        <Calendar size={12} className="inline mr-1 text-orange-400" />
                        {moment(b.start_time).format('D MMM YYYY')} ({moment(b.start_time).format('h:mm A')} - {moment(b.end_time).format('h:mm A')})
                      </span>
                      {b._pqc_seal && (
                        <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-xl flex items-center gap-1">
                          <ShieldCheck size={11} /> ML-DSA-65 Sealed
                        </span>
                      )}
                      {Array.isArray(b.edit_history) && b.edit_history.length > 1 && (
                        <span className="text-[10px] text-amber-300 font-bold bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-xl">
                          {b.edit_history.length - 1} Pending Revision(s)
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-black text-white uppercase tracking-tight">
                      {b.event_name || b.activity_name}
                    </h2>
                    <p className="text-xs text-stone-400 mt-1">
                      Venue: <span className="text-stone-200 font-bold">{b.venue || b.venues?.name}</span> | Coordinator: <span className="text-stone-300 font-bold">{b.coordinator || b.user_email}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 border ${
                      b.status === 'approved'
                        ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                        : b.status === 'rejected'
                          ? 'bg-red-500/20 border-red-500/30 text-red-400'
                          : 'bg-amber-500/20 border-amber-500/30 text-amber-400'
                    }`}>
                      {b.status === 'approved' && <CheckCircle2 size={14} />}
                      {b.status === 'rejected' && <XCircle size={14} />}
                      {(b.status === 'pending' || b.status === 'pending_admin') && <Clock size={14} />}
                      <span>
                        {b.status === 'approved'
                          ? 'APPROVED & CONFIRMED'
                          : b.status === 'pending_admin'
                            ? 'MODERATOR APPROVED'
                            : b.status === 'rejected'
                              ? 'REJECTED'
                              : 'PENDING MODERATOR'}
                      </span>
                    </div>

                    {canEditPending ? (
                      <button
                        type="button"
                        onClick={() => openPendingEditor(b)}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 size={13} /> Edit Pending Application
                      </button>
                    ) : (
                      <span className="px-3 py-1 rounded-xl text-[10px] font-bold bg-stone-950 border border-stone-800 text-stone-400 flex items-center gap-1">
                        <Lock size={11} /> Locked After Review
                      </span>
                    )}
                  </div>
                </div>

                {b.status === 'rejected' && (
                  <div className="bg-red-950/40 border border-red-500/40 rounded-2xl p-4 flex items-start gap-3 shadow-lg">
                    <div className="bg-red-500/20 text-red-400 p-2.5 rounded-xl shrink-0 mt-0.5 border border-red-500/30">
                      <AlertTriangle size={20} />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-xs font-black text-red-300 uppercase tracking-wide flex items-center gap-2">
                        Requisition Rejected
                        {b.rejected_by && <span className="text-[10px] text-red-400 font-mono font-normal">({b.rejected_by})</span>}
                      </h4>
                      <p className="text-xs text-red-200 font-medium leading-relaxed">
                        <strong className="text-white font-bold">Reason for Rejection: </strong>
                        {b.rejection_reason || 'Venue pre-booked or schedule conflict during requested slot.'}
                      </p>
                      {b.rejected_at && (
                        <p className="text-[10px] text-red-400/80 font-mono">
                          Timestamp: {moment(b.rejected_at).format('D MMM YYYY, h:mm A')}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {b.status === 'approved' && (
                  <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-stone-800">
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle2 size={12} /> Official Gate Pass Ready for Download
                    </span>
                    <button
                      onClick={() => generateGatePass(b)}
                      className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-tighter hover:shadow-lg shadow-orange-500/20 transition-all active:scale-95"
                    >
                      <Download size={16} />
                      Download Gate Pass PDF
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {filteredBookings.length === 0 && (
            <div className="text-center py-20 bg-stone-900 rounded-3xl border border-dashed border-stone-800 shadow-inner">
              <FileText size={40} className="text-stone-600 mx-auto mb-3" />
              <p className="font-bold text-stone-400 text-sm uppercase tracking-wider">
                No requisitions found under this status filter
              </p>
              <Link href="/" className="mt-4 inline-block text-orange-400 font-bold text-xs underline underline-offset-4">
                Back to main portal to create a booking
              </Link>
            </div>
          )}
        </div>
      </main>

      {editingBooking && (
        <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 text-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
              <div>
                <span className="bg-amber-500/20 text-amber-300 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                  Pending Phase Editor &bull; Form #{editingBooking.id}
                </span>
                <h3 className="text-xl font-black">Edit Pending Venue Application</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="p-2 rounded-xl bg-stone-800 border border-stone-700 text-stone-300 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {editFeedback && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-bold text-red-300">
                {editFeedback}
              </div>
            )}

            <form onSubmit={handleSavePendingEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Event / Activity Name</label>
                  <input
                    type="text"
                    required
                    value={editingBooking.event_name || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, event_name: e.target.value })}
                    className="w-full p-3 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Event Date</label>
                  <input
                    type="date"
                    required
                    value={editingBooking.edit_date || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, edit_date: e.target.value })}
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Start Time</label>
                    <select
                      value={editingBooking.edit_start_time || '09:00 AM'}
                      onChange={(e) => setEditingBooking({ ...editingBooking, edit_start_time: e.target.value })}
                      className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                    >
                      {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">End Time</label>
                    <select
                      value={editingBooking.edit_end_time || '11:00 AM'}
                      onChange={(e) => setEditingBooking({ ...editingBooking, edit_end_time: e.target.value })}
                      className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                    >
                      {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Coordinator</label>
                  <input
                    type="text"
                    required
                    value={editingBooking.coordinator || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, coordinator: e.target.value })}
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Venue(s)</label>
                  <input
                    type="text"
                    required
                    value={editingBooking.venue || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, venue: e.target.value })}
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Classroom / Lab Details</label>
                  <input
                    type="text"
                    value={editingBooking.classroom_lab_details || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, classroom_lab_details: e.target.value })}
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Attendees</label>
                  <input
                    type="text"
                    value={editingBooking.attendees || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, attendees: e.target.value })}
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold uppercase text-stone-400 block mb-1">Reason for Revision</label>
                  <input
                    type="text"
                    value={editingBooking.edit_reason || ''}
                    onChange={(e) => setEditingBooking({ ...editingBooking, edit_reason: e.target.value })}
                    placeholder="Summary of update prior to review"
                    className="w-full p-2.5 rounded-xl text-xs font-bold bg-stone-950 border border-stone-700 text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditingBooking(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-stone-800 border border-stone-700 text-stone-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 flex items-center gap-2 cursor-pointer"
                >
                  <Check size={15} /> {editSaving ? 'Re-sealing PQC...' : 'Save & Re-Seal Pending Edit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
