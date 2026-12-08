/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import dynamic from 'next/dynamic';
import { 
  ShieldCheck, LogOut, CheckCircle, XCircle, Clock, Calendar, MapPin, User, Users, 
  Filter, ChevronDown, ChevronUp, Zap, FileText, Download, Hash, CheckSquare, 
  Wrench, Send, AlertTriangle, FileCheck, Layers, Sparkles, Palette, RefreshCw, Trash2, Edit3, Lock, KeyRound
} from 'lucide-react';
import moment from 'moment';
import { generateGatePass } from '@/utils/generatePDF';
import { 
  getNextGatePassNumber, getDepartmentTasks, DEPARTMENTS, getUserRolesRegistry, 
  setUserRoleRights, removeUserRoleRights, resolveUserRole, getAllUserProfiles,
  adminUpdateUserProfile, isMasterAdmin, canModifyRole, performCompleteLogout,
  ROLE_OPTIONS, normalizeAccessEmail, syncUserRolesFromSupabase
} from '@/lib/accessControl';
import {
  normalizeBookingRecord,
  buildSupabaseBookingUpdate,
  getUnifiedLocalBookings,
  saveUnifiedLocalBookings
} from '@/lib/bookingHelpers';
import {
  fetchAuthTracesFromSupabase,
  getLocalAuthTraces,
  getSupabaseAuthSyncStatus,
  fetchAllowlistFromApi,
  addAllowlistEntriesApi,
  updateAllowlistEntryApi,
  toggleStrictAllowlistApi,
  removeAllowlistEntryApi,
  getLocalAllowlist,
  getLocalStrictAllowlist
} from '@/lib/authFallback';
import DepartmentTaskModal from '@/components/DepartmentTaskModal';
import ThemeStudioModal from '@/components/ThemeStudioModal';
import ManualDownloadsModal from '@/components/ManualDownloadsModal';
import { getSavedThemePalette, applyThemePaletteToDOM } from '@/lib/themeManager';

const SignatureCanvas = dynamic(() => import('react-signature-canvas'), { ssr: false });

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('requisitions'); // 'requisitions' | 'users' | 'tasks'
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [processingId, setProcessingId] = useState(null); 
  const [tasks, setTasks] = useState([]);
  
  // Theme Studio State
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const [manualsModalOpen, setManualsModalOpen] = useState(false);

  // User & Privilege State
  const [userRolesRegistry, setUserRolesRegistry] = useState({});
  const [userProfiles, setUserProfiles] = useState({});
  const [newUserEmailInput, setNewUserEmailInput] = useState('');
  const [newUserNameInput, setNewUserNameInput] = useState('');
  const [newUserRoleInput, setNewUserRoleInput] = useState('faculty');
  const [currentUserEmail, setCurrentUserEmail] = useState('');

  // V-Office Allowlist & PQC State
  const [allowlistEntries, setAllowlistEntries] = useState([]);
  const [strictAllowlist, setStrictAllowlist] = useState(true);
  const [allowlistEmailInput, setAllowlistEmailInput] = useState('');
  const [allowlistNameInput, setAllowlistNameInput] = useState('');
  const [allowlistRoleInput, setAllowlistRoleInput] = useState('faculty');
  const [allowlistDeptInput, setAllowlistDeptInput] = useState('IT / CS');
  const [allowlistBulkInput, setAllowlistBulkInput] = useState('');
  const [allowlistBusy, setAllowlistBusy] = useState(false);
  const [allowlistFeedback, setAllowlistFeedback] = useState('');
  const [quantumStatus, setQuantumStatus] = useState(null);
  const [currentUserRole, setCurrentUserRole] = useState('');
  const [adminEditingProfileModal, setAdminEditingProfileModal] = useState(null);
  const [authTraces, setAuthTraces] = useState([]);
  const [authSyncStatus, setAuthSyncStatus] = useState('unknown');

  // Department Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState('assign');
  const [selectedBookingForTask, setSelectedBookingForTask] = useState(null);
  const [selectedTaskForReview, setSelectedTaskForReview] = useState(null);

  // Requirements checklist confirmation state before approval
  const [verifiedReqs, setVerifiedReqs] = useState({});

  const adminSigCanvas = useRef(null);
  const router = useRouter();

  useEffect(() => {
    // Initial Load
    applyThemePaletteToDOM(getSavedThemePalette());
    fetchBookings();
    setTasks(getDepartmentTasks());
    setUserRolesRegistry(getUserRolesRegistry());
    setUserProfiles(getAllUserProfiles());
    loadAuthTraces();
    syncUserRolesFromSupabase();
    loadAllowlistAndPqc();

    // Resolve current user session email & role strictly from ACL
    const sessionEmail = (typeof window !== 'undefined' ? (sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || '') : '').trim().toLowerCase();
    setCurrentUserEmail(sessionEmail);
    setCurrentUserRole(sessionEmail ? resolveUserRole(sessionEmail) : 'guest');

    // Real-Time Event Listeners for Instant Auto-Updates across UI and Tabs
    const handleTasksUpdate = () => setTasks(getDepartmentTasks());
    const handleRolesUpdate = () => {
      setUserRolesRegistry(getUserRolesRegistry());
      const active = (sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || '').trim().toLowerCase();
      if (active) setCurrentUserRole(resolveUserRole(active));
    };
    const handleProfilesUpdate = () => setUserProfiles(getAllUserProfiles());
    const handleTracesUpdate = () => setAuthTraces(getLocalAuthTraces());
    const handleBookingSync = () => setBookings(getUnifiedLocalBookings());
    const handleAuthChange = (e) => {
      const nextEmail = (e.detail?.userEmail || '').trim().toLowerCase();
      setCurrentUserEmail(nextEmail);
      setCurrentUserRole(nextEmail ? resolveUserRole(nextEmail) : 'guest');
    };
    const handleStorage = (e) => {
      if (e.key === 'vdt_dept_tasks_registry') setTasks(getDepartmentTasks());
      if (e.key === 'vdt_user_roles_registry') handleRolesUpdate();
      if (e.key === 'vdt_user_profiles_registry') setUserProfiles(getAllUserProfiles());
      if (e.key === 'vdt_active_theme_palette') applyThemePaletteToDOM(getSavedThemePalette());
      if (e.key === 'vdt_bookings_db') setBookings(getUnifiedLocalBookings());
      if (e.key === 'vdt_fallback_audit_log') setAuthTraces(getLocalAuthTraces());
    };

    window.addEventListener('vdt-tasks-updated', handleTasksUpdate);
    window.addEventListener('vdt-roles-updated', handleRolesUpdate);
    window.addEventListener('vdt-profiles-updated', handleProfilesUpdate);
    window.addEventListener('vdt-auth-traces-updated', handleTracesUpdate);
    window.addEventListener('vdt-booking-sync', handleBookingSync);
    window.addEventListener('vdt-auth-change', handleAuthChange);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('vdt-tasks-updated', handleTasksUpdate);
      window.removeEventListener('vdt-roles-updated', handleRolesUpdate);
      window.removeEventListener('vdt-profiles-updated', handleProfilesUpdate);
      window.removeEventListener('vdt-auth-traces-updated', handleTracesUpdate);
      window.removeEventListener('vdt-booking-sync', handleBookingSync);
      window.removeEventListener('vdt-auth-change', handleAuthChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const loadAuthTraces = async () => {
    setAuthTraces(getLocalAuthTraces());
    setAuthSyncStatus(getSupabaseAuthSyncStatus());
    const { traces, syncStatus } = await fetchAuthTracesFromSupabase();
    setAuthTraces(traces);
    setAuthSyncStatus(syncStatus);
  };

  const loadAllowlistAndPqc = async () => {
    setAllowlistEntries(getLocalAllowlist());
    setStrictAllowlist(getLocalStrictAllowlist());
    const [allowRes, pqcRes] = await Promise.all([
      fetchAllowlistFromApi().catch(() => null),
      fetch('/api/security/quantum-status').then((r) => r.json()).catch(() => null)
    ]);
    if (allowRes && Array.isArray(allowRes.entries)) {
      setAllowlistEntries(allowRes.entries);
      setStrictAllowlist(Boolean(allowRes.strictAllowlist));
    }
    if (pqcRes) setQuantumStatus(pqcRes);
  };

  const fetchBookings = async () => {
    setLoading(true);
    const localSaved = getUnifiedLocalBookings();
    try {
      const apiRes = await fetch('/api/bookings?scope=all', { credentials: 'include' });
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
        setBookings(merged);
        saveUnifiedLocalBookings(merged);
      } else {
        const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
        if (!error && data && data.length > 0) {
          const combinedMap = new Map();
          localSaved.forEach(b => combinedMap.set(String(b.id), normalizeBookingRecord(b)));
          data.forEach(rawRow => {
            const b = normalizeBookingRecord(rawRow);
            const localIdKey = b.items?._meta?.local_id ? String(b.items._meta.local_id) : null;
            if (localIdKey && combinedMap.has(localIdKey)) {
              combinedMap.delete(localIdKey);
            }
            const localMatch = combinedMap.get(String(b.id));
            combinedMap.set(String(b.id), normalizeBookingRecord({ ...b, ...(localMatch || {}) }));
          });
          const merged = Array.from(combinedMap.values()).sort(
            (a, b) => new Date(b.created_at || b.start_time || 0) - new Date(a.created_at || a.start_time || 0)
          );
          setBookings(merged);
          saveUnifiedLocalBookings(merged);
        } else {
          setBookings(localSaved);
        }
      }
    } catch (e) {
      setBookings(localSaved);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => { await performCompleteLogout(); };

  const formatIST = (dateString, format = 'DD MMM YYYY, hh:mm A') => {
      if (!dateString) return 'N/A';
      return moment(dateString).utcOffset('+05:30').format(format);
  };

  const sendEmailNotification = async (booking, status, pdfBase64 = null) => {
    try {
      await fetch('/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: booking.user_email,
          status: status,
          eventName: booking.event_name,
          institute: booking.institute,
          pdfBase64: pdfBase64
        })
      });
    } catch (err) {
      console.error("Email notification dispatch note:", err);
    }
  };

  const toggleReqVerification = (bookingId, reqKey) => {
    setVerifiedReqs(prev => ({
      ...prev,
      [`${bookingId}_${reqKey}`]: !prev[`${bookingId}_${reqKey}`]
    }));
  };

  const handleApprove = async (booking) => {
    if (adminSigCanvas.current && adminSigCanvas.current.isEmpty()) {
      return alert("⚠️ Please provide an Admin Signature to approve this request.");
    }
    
    setProcessingId(booking.id);
    const adminSignature = adminSigCanvas.current.getTrimmedCanvas().toDataURL('image/png');
    const approvedAt = new Date().toISOString(); 
    const sequentialPassNo = booking.pass_number || getNextGatePassNumber();

    const updatedBooking = normalizeBookingRecord({ 
      ...booking, 
      status: 'approved', 
      pass_number: sequentialPassNo,
      gate_pass_number: sequentialPassNo,
      admin_signature_url: adminSignature, 
      approved_at: approvedAt 
    });
    
    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(updatedBooking))
        .eq('id', booking.id);
    } catch (e) {
      console.log("Database update synced locally:", e);
    }

    // Save to unified local storage for instant sync
    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    setBookings(updated);
    saveUnifiedLocalBookings(updated);

    // Generate and download approved gate pass PDF with all attached documents
    generateGatePass(updatedBooking);

    // Send email notification with PDF
    sendEmailNotification(updatedBooking, 'approved');

    setProcessingId(null);
    alert(`✅ Request Approved & Sealed!\nSequential Pass ID: ${sequentialPassNo}\nGate Pass PDF downloaded with all attachments & event flow.`);
  };

  const handleReject = async (booking) => {
    const reasonInput = prompt("Enter the reason for rejection (optional):", "Schedule Conflict / Venue Pre-booked");
    if (reasonInput === null) return;
    const reason = reasonInput.trim() || "Schedule Conflict / Venue Pre-booked";

    setProcessingId(booking.id);
    const rejectedAt = new Date().toISOString();

    const rejectedBooking = normalizeBookingRecord({
      ...booking,
      status: 'rejected',
      rejection_reason: reason,
      rejected_by: 'Admin Office',
      rejected_at: rejectedAt
    });
    
    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(rejectedBooking))
        .eq('id', booking.id);
    } catch (e) {}
    
    const updated = bookings.map(b => b.id === booking.id ? rejectedBooking : b);
    
    setBookings(updated);
    saveUnifiedLocalBookings(updated);

    await sendEmailNotification(booking, 'rejected');
    setProcessingId(null);
    alert(`❌ Request Rejected & Notification Sent.\nReason: ${reason}`);
  };

  // --- ACCESS CONTROL HANDLERS WITH INSTANT AUTO-SYNC ---
  const handleAddUserRole = (e) => {
    e.preventDefault();
    const cleanEmail = normalizeAccessEmail(newUserEmailInput);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return alert("⚠️ Please enter a valid Username or Institute email address.");
    }
    if (newUserRoleInput === 'admin' && !isMasterAdmin(currentUserEmail)) {
      return alert("⚠️ Master Admin privileges required to assign Administrator role rights.");
    }
    const updated = setUserRoleRights(cleanEmail, newUserRoleInput, newUserNameInput.trim());
    setUserRolesRegistry(updated);
    setNewUserEmailInput('');
    setNewUserNameInput('');
    alert(`✅ Successfully assigned ${newUserRoleInput.toUpperCase()} rights to ${cleanEmail}!`);
  };

  const handleUpdateRole = (email, newRole) => {
    if (!canModifyRole(currentUserEmail, email)) {
      return alert("⚠️ Master Admin privileges required to modify this user's administrative rights.");
    }
    if (newRole === 'admin' && !isMasterAdmin(currentUserEmail)) {
      return alert("⚠️ Master Admin privileges required to promote users to Administrator.");
    }
    const updated = setUserRoleRights(email, newRole);
    setUserRolesRegistry(updated);
    alert(`✅ Updated access rights for ${email} to ${newRole.toUpperCase()}. Instant sync applied.`);
  };

  const handleRemoveRole = (email) => {
    if (!canModifyRole(currentUserEmail, email)) {
      return alert("⚠️ Master Admin privileges required to revoke administrative rights.");
    }
    if (confirm(`Are you sure you want to revoke custom rights for ${email}? (They will default to Faculty role)`)) {
      const updated = removeUserRoleRights(email);
      setUserRolesRegistry(updated);
      alert(`Role rights revoked for ${email}.`);
    }
  };

  const handleAdminUpdateProfileSubmit = (e) => {
    e.preventDefault();
    if (!adminEditingProfileModal) return;
    const updated = adminUpdateUserProfile(adminEditingProfileModal.email, adminEditingProfileModal);
    setUserProfiles(updated);
    if (adminEditingProfileModal.role) {
      const updatedRoles = setUserRoleRights(adminEditingProfileModal.email, adminEditingProfileModal.role, adminEditingProfileModal.name);
      setUserRolesRegistry(updatedRoles);
    }
    alert(`✅ Successfully updated profile record for ${adminEditingProfileModal.email}!`);
    setAdminEditingProfileModal(null);
  };

  const openTaskAssignModal = (booking) => {
    setSelectedBookingForTask(booking);
    setTaskModalMode('assign');
    setTaskModalOpen(true);
  };

  const openTaskReviewModal = (task) => {
    setSelectedTaskForReview(task);
    setTaskModalMode('review');
    setTaskModalOpen(true);
  };

  const renderRequirementsPreApproval = (booking) => {
    const reqs = booking.items?.requirements || booking.form_data || {};
    const entries = Object.entries(reqs);

    if (entries.length === 0) {
      return (
        <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle size={16} className="shrink-0" />
          <span>Standard Setup Requested: Projector, Podium & Room Air Conditioning</span>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <CheckSquare size={14} /> Mandatory Pre-Approval Requirements Verification Checklist
          </h4>
          <span className="text-[10px] text-slate-400">Review & check each requirement before final approval</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {entries.map(([key, value]) => {
            const isChecked = !!verifiedReqs[`${booking.id}_${key}`];
            const displayVal = typeof value === 'object' ? JSON.stringify(value) : String(value);
            return (
              <div 
                key={key}
                onClick={() => toggleReqVerification(booking.id, key)}
                className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-3 select-none ${
                  isChecked 
                    ? 'bg-emerald-900/30 border-emerald-500 text-emerald-200' 
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                  isChecked ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-500 bg-slate-900'
                }`}>
                  {isChecked && <CheckSquare size={12} className="stroke-[3]" />}
                </div>
                <div className="grow">
                  <p className="font-bold capitalize">{key.replace('req_', '').replace('_', ' ')}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{displayVal === 'true' ? 'Confirmed Required' : displayVal}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const filteredBookings = bookings.filter(b => b.status === filter);
  const totalOverallEvents = bookings.length;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-100">
        <div className="animate-spin h-8 w-8 border-4 border-emerald-500 rounded-full border-t-transparent"></div>
      </div>
    );
  }

  if (currentUserRole && currentUserRole !== 'admin' && !isMasterAdmin(currentUserEmail)) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
            <ShieldCheck size={24} />
          </div>
          <h2 className="text-lg font-black uppercase tracking-wider text-white">Administrator Access Required</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Your account (<strong className="text-slate-200">{currentUserEmail || 'Guest'}</strong>) currently has <strong className="text-amber-400 uppercase">{currentUserRole}</strong> permissions. Only Administrators can access the Master Admin Console.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => router.replace('/')}
              className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              Return to Portal
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-16">
      
      {/* HEADER */}
      <header className="bg-slate-900/90 border-b border-slate-800 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <div className="bg-emerald-500/20 p-2.5 rounded-xl border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-950/50">
               <ShieldCheck size={22} /> 
             </div>
             <div>
               <h1 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">V - Booking Master Admin Console</h1>
               <p className="text-[10px] text-emerald-400/80 font-bold uppercase tracking-widest">Live Role Sync • Task Dispatch • 3D Theme Studio</p>
             </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            {/* PDF Manuals Button */}
            <button
              onClick={() => setManualsModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3.5 py-2 rounded-xl transition-all"
              title="Download Graphic PDF Manuals for Each Access Tier & Developer"
            >
              <FileCheck size={15} className="text-emerald-400" />
              <span className="hidden sm:inline">PDF Manuals</span>
            </button>

            {/* Theme Studio Button */}
            <button
              onClick={() => setThemeStudioOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3.5 py-2 rounded-xl transition-all"
              title="Customize UI Color Palette with 10s Revert"
            >
              <Palette size={15} className="text-amber-400 animate-pulse" />
              <span className="hidden sm:inline">Theme Studio</span>
            </button>

            <button 
              onClick={() => router.push('/')}
              className="text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 rounded-xl transition-all"
            >
              ← Portal
            </button>
            <button 
              onClick={handleLogout} 
              className="flex items-center gap-1.5 text-xs font-bold bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 px-3.5 py-2 rounded-xl transition-all"
            >
              <LogOut size={14}/> <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* TOP NAVIGATION BAR */}
      <div className="border-b border-slate-800 bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 py-2 text-xs font-bold">
          <button
            onClick={() => setActiveTab('requisitions')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'requisitions' 
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <ShieldCheck size={15} /> Venue Requisitions ({bookings.length})
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'users' 
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Users size={15} /> User Roles & Access Rights ({Object.keys(userRolesRegistry).length})
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'tasks' 
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Wrench size={15} /> Dispatched Tasks ({tasks.length})
          </button>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        
        {/* ======================================================== */}
        {/* TAB 1: VENUE REQUISITIONS & STAMPING                     */}
        {/* ======================================================== */}
        {activeTab === 'requisitions' && (
          <div className="space-y-6">
            {/* STATUS BAR & METRICS */}
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="inline-flex bg-slate-900 p-1.5 rounded-2xl border border-slate-800 shadow-inner">
                    {['pending', 'approved', 'rejected'].map(status => (
                        <button 
                            key={status} onClick={() => setFilter(status)}
                            className={`px-5 sm:px-7 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                              filter === status 
                                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50' 
                                : 'text-slate-400 hover:text-white hover:bg-slate-800'
                            }`}
                        >
                            {status} <span className="ml-1 opacity-70">({bookings.filter(b => b.status === status).length})</span>
                        </button>
                    ))}
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-900 px-4 py-2 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 shadow-sm">
                        <Hash size={14} className="text-emerald-400"/>
                        Total Requisitions: <span className="text-white font-black">{totalOverallEvents}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-900 px-4 py-2 rounded-xl border border-slate-800 text-xs font-bold text-slate-300 shadow-sm">
                        <Wrench size={14} className="text-indigo-400"/>
                        Dispatched Tasks: <span className="text-white font-black">{tasks.length}</span>
                    </div>
                </div>
            </div>

            {/* BOOKINGS LIST */}
            <div className="space-y-4">
                {filteredBookings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 bg-slate-900/60 rounded-3xl border border-dashed border-slate-800 text-slate-400">
                        <div className="bg-slate-800 p-4 rounded-full mb-3"><FileText size={32} className="text-slate-500"/></div>
                        <p className="font-bold text-sm uppercase tracking-wider">No {filter} bookings at this time</p>
                    </div>
                ) : (
                    filteredBookings.map((booking) => {
                        const absoluteIndex = bookings.findIndex(b => b.id === booking.id);
                        const sequenceNumber = bookings.length - absoluteIndex;
                        const passNo = booking.pass_number || `VDT-GP-2026-${String(sequenceNumber).padStart(5, '0')}`;
                        const bookingTasks = tasks.filter(t => t.bookingId === booking.id);

                        return (
                        <div key={booking.id} className="bg-slate-900/90 rounded-2xl border border-slate-800 shadow-xl overflow-hidden transition-all hover:border-slate-700">
                            
                            {/* CARD SUMMARY HEADER */}
                            <div 
                              className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none" 
                              onClick={() => setExpandedId(expandedId === booking.id ? null : booking.id)}
                            >
                                <div className="flex items-center gap-4 w-full sm:w-auto">
                                    <div className="shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border text-center bg-slate-800 text-emerald-400 border-slate-700">
                                        {booking.institute || 'VDT'}
                                    </div>
                                    <div className="grow">
                                        <div className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                                            <Hash size={11} /> Pass ID: {passNo} • Sequence #{sequenceNumber} of {totalOverallEvents}
                                        </div>
                                        <h3 className="text-base sm:text-lg font-bold text-white leading-tight mb-1">{booking.event_name || 'Venue Booking'}</h3>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-400 text-xs font-medium">
                                            <span className="flex items-center gap-1.5 text-slate-300"><User size={13} className="text-emerald-400"/> {booking.coordinator || booking.user_email?.split('@')[0]}</span>
                                            <span className="flex items-center gap-1.5"><Calendar size={13} className="text-indigo-400"/> {formatIST(booking.start_time, 'MMM D, YYYY')}</span>
                                            <span className="flex items-center gap-1.5"><Clock size={13} className="text-amber-400"/> {formatIST(booking.start_time, 'h:mm A')}</span>
                                            <span className="flex items-center gap-1.5 text-emerald-300"><MapPin size={13}/> {booking.venue}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-0 border-slate-800">
                                    <div className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                                      booking.status === 'pending' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 
                                      booking.status === 'approved' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 
                                      'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                    }`}>
                                        {booking.status === 'pending' && <Clock size={12}/>}
                                        {booking.status === 'approved' && <CheckCircle size={12}/>}
                                        {booking.status === 'rejected' && <XCircle size={12}/>}
                                        {booking.status}
                                    </div>

                                    <div className="bg-slate-800 p-2 rounded-xl text-slate-400">
                                        {expandedId === booking.id ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                                    </div>
                                </div>
                            </div>

                            {/* EXPANDED CONTENT VIEW */}
                            {expandedId === booking.id && (
                                <div className="border-t border-slate-800 bg-slate-950/60 p-5 sm:p-7 space-y-6 animate-in slide-in-from-top-2">
                                    
                                    {/* 1. PRE-APPROVAL REQUIREMENTS INSPECTION */}
                                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
                                      {renderRequirementsPreApproval(booking)}
                                    </div>

                                    {/* 2. VENUE & TIMING SPECS */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Allocated Venues</span>
                                        <p className="text-xs font-bold text-emerald-300">{booking.venue}</p>
                                      </div>
                                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Expected Audience</span>
                                        <p className="text-xs font-bold text-slate-200">{booking.attendees || 'Faculty & Students'} (Ext: {booking.external_participants || 'No'})</p>
                                      </div>
                                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">Timing Window</span>
                                        <p className="text-xs font-bold text-slate-200">{formatIST(booking.start_time, 'h:mm A')} - {formatIST(booking.end_time, 'h:mm A')}</p>
                                      </div>
                                    </div>

                                    {/* 3. DEPARTMENT HEAD TASK DISPATCH SECTION */}
                                    <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                                            <Wrench size={14} /> Department Head Technician Task Dispatch
                                          </h4>
                                          <p className="text-[11px] text-slate-400 mt-0.5">Assign specialized AV, Electrical, or Stage setup tasks to registered technicians</p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => openTaskAssignModal(booking)}
                                          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-950/50 flex items-center gap-1.5 self-start sm:self-auto"
                                        >
                                          <Send size={12} /> Dispatch Task to Technician
                                        </button>
                                      </div>

                                      {/* Task List for this booking */}
                                      {bookingTasks.length > 0 ? (
                                        <div className="space-y-2 pt-2">
                                          {bookingTasks.map((t) => (
                                            <div 
                                              key={t.id}
                                              onClick={() => openTaskReviewModal(t)}
                                              className="p-3 bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                            >
                                              <div>
                                                <span className="font-bold text-white">{t.taskTitle}</span>
                                                <p className="text-[11px] text-slate-400">Assigned To: <strong className="text-slate-300">{t.assignedToName}</strong> ({t.department})</p>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                  t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                                                  t.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                                                  t.status === 'modification_requested' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                                                  'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                                }`}>
                                                  {t.status.replace('_', ' ')}
                                                </span>
                                                <span className="text-[11px] text-slate-400 hover:text-white">View Details →</span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <p className="text-xs text-slate-500 italic">No technician tasks dispatched yet for this booking.</p>
                                      )}
                                    </div>

                                    {/* 4. SIGNATURE & APPROVAL ACTION */}
                                    {booking.status === 'pending' && (
                                        <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
                                            <div className="max-w-md">
                                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center gap-2">
                                                  <ShieldCheck size={14} className="text-emerald-400"/> Admin Approval Digital Signature
                                                </h4>
                                                <div className="h-28 border border-slate-700 rounded-xl bg-slate-950 relative overflow-hidden">
                                                    <SignatureCanvas 
                                                      ref={adminSigCanvas} 
                                                      penColor="white" 
                                                      canvasProps={{ className: 'w-full h-full absolute inset-0' }} 
                                                    />
                                                    <button 
                                                      type="button" 
                                                      onClick={() => adminSigCanvas.current?.clear()} 
                                                      className="absolute bottom-2 right-2 text-[10px] font-bold text-slate-400 bg-slate-800 px-2 py-1 rounded border border-slate-700 hover:text-white"
                                                    >
                                                      Clear
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                                                <button 
                                                  disabled={processingId === booking.id} 
                                                  onClick={() => handleReject(booking)} 
                                                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-700/50 transition-colors disabled:opacity-50"
                                                >
                                                    Reject Requisition
                                                </button>
                                                <button 
                                                  disabled={processingId === booking.id} 
                                                  onClick={() => handleApprove(booking)} 
                                                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-950/50 transition-all flex items-center gap-2 disabled:opacity-50"
                                                >
                                                    {processingId === booking.id ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <CheckCircle size={15}/>}
                                                    {processingId === booking.id ? "Processing Approval..." : "Verify Requirements & Approve Gate Pass"}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* 5. APPROVED STATE CONTROLS */}
                                    {booking.status === 'approved' && (
                                        <div className="p-5 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4">
                                            <div className="flex items-center gap-4">
                                                {booking.admin_signature_url && (
                                                  <div className="bg-slate-900 border border-emerald-500/30 p-2 rounded-xl">
                                                      <img src={booking.admin_signature_url} alt="Admin Signature" className="h-10 w-auto opacity-90" />
                                                  </div>
                                                )}
                                                <div>
                                                    <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Official Gate Pass Approved & Sealed</p>
                                                    <p className="text-xs text-slate-300 mt-0.5">Sequential ID: <strong className="text-white">{passNo}</strong> • Verified at {formatIST(booking.approved_at)}</p>
                                                </div>
                                            </div>
                                            
                                            <button 
                                              onClick={() => generateGatePass(booking)} 
                                              className="w-full md:w-auto px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 shadow-lg flex items-center justify-center gap-2"
                                            >
                                                <Download size={15}/> Download Gate Pass with Attached Documents
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        );
                    })
                )}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: USER ROLES & ACCESS RIGHTS (LIVE AUTO-SYNC)       */}
        {/* ======================================================== */}
        {activeTab === 'users' && (
          <div className="space-y-6">

            {/* V-Office Authorized Allowlist & Post-Quantum Encryption Status */}
            <div className="bg-slate-900/90 border border-emerald-500/30 rounded-3xl p-6 shadow-xl space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <KeyRound size={18} className="text-emerald-400" /> V-Office Authorized Portal Allowlist &amp; PQC Shield
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Restrict portal registration and sign-in strictly to authorized institutional emails. Sessions and bookings are sealed with NIST ML-KEM-768 + ML-DSA-65.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={allowlistBusy}
                    onClick={async () => {
                      const next = !strictAllowlist;
                      setAllowlistBusy(true);
                      await toggleStrictAllowlistApi(next);
                      setStrictAllowlist(next);
                      setAllowlistFeedback(next ? 'Strict V-Office Allowlist ENFORCED.' : 'Open Institutional Domain mode enabled.');
                      setAllowlistBusy(false);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border flex items-center gap-1.5 cursor-pointer ${
                      strictAllowlist
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    <Lock size={13} /> {strictAllowlist ? 'Strict Allowlist: ON' : 'Open Domain Mode: ON'}
                  </button>
                  <button
                    type="button"
                    disabled={allowlistBusy}
                    onClick={loadAllowlistAndPqc}
                    className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} /> Sync
                  </button>
                </div>
              </div>

              {quantumStatus && (
                <div className="p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
                  <span className="font-bold flex items-center gap-2">
                    <ShieldCheck size={15} /> Zero-Tolerance Quantum Encryption: {quantumStatus.standards?.kem} + {quantumStatus.standards?.signature} + {quantumStatus.standards?.symmetric}
                  </span>
                  <span className="font-mono text-[10px] text-emerald-400/90">
                    KEM: {quantumStatus.keyFingerprints?.kem} &bull; DSA: {quantumStatus.keyFingerprints?.dsa}
                  </span>
                </div>
              )}

              {allowlistFeedback && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-300">
                  {allowlistFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!allowlistEmailInput.trim()) return;
                    setAllowlistBusy(true);
                    const res = await addAllowlistEntriesApi({
                      entries: [{ email: allowlistEmailInput.trim().toLowerCase(), full_name: allowlistNameInput.trim(), role: allowlistRoleInput, department: allowlistDeptInput }],
                      defaultRole: allowlistRoleInput,
                      department: allowlistDeptInput
                    });
                    setAllowlistEmailInput('');
                    setAllowlistNameInput('');
                    setAllowlistFeedback(res.success ? `Added ${res.count} institutional account(s) to V-Office Allowlist.` : res.error);
                    await loadAllowlistAndPqc();
                    setAllowlistBusy(false);
                  }}
                  className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-2.5"
                >
                  <p className="text-xs font-black text-white uppercase tracking-wider">Authorize Institutional Email</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="email"
                      value={allowlistEmailInput}
                      onChange={(e) => setAllowlistEmailInput(e.target.value)}
                      placeholder="user@vsit.edu.in"
                      required
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={allowlistNameInput}
                      onChange={(e) => setAllowlistNameInput(e.target.value)}
                      placeholder="Full Name"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    />
                    <select
                      value={allowlistRoleInput}
                      onChange={(e) => setAllowlistRoleInput(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    >
                      {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(currentUserEmail)).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={allowlistDeptInput}
                      onChange={(e) => setAllowlistDeptInput(e.target.value)}
                      placeholder="Department"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={allowlistBusy}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Add to V-Office Allowlist
                  </button>
                </form>

                <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-black text-white uppercase tracking-wider">Bulk Roster Import</p>
                  <textarea
                    rows={3}
                    value={allowlistBulkInput}
                    onChange={(e) => setAllowlistBulkInput(e.target.value)}
                    placeholder="faculty1@vsit.edu.in, coordinator@vidyalankar.org"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none"
                  />
                  <button
                    type="button"
                    disabled={allowlistBusy}
                    onClick={async () => {
                      const list = allowlistBulkInput.split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(s => s.includes('@'));
                      if (list.length === 0) return setAllowlistFeedback('Enter valid comma or newline-separated institutional emails.');
                      setAllowlistBusy(true);
                      const res = await addAllowlistEntriesApi({ entries: list, defaultRole: allowlistRoleInput, department: allowlistDeptInput });
                      setAllowlistBulkInput('');
                      setAllowlistFeedback(`Imported ${res.count || list.length} authorized email(s).`);
                      await loadAllowlistAndPqc();
                      setAllowlistBusy(false);
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Bulk Import Emails
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="pb-2 font-black uppercase">Authorized Account</th>
                      <th className="pb-2 font-black uppercase">Role &amp; Dept</th>
                      <th className="pb-2 font-black uppercase">Status</th>
                      <th className="pb-2 font-black uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {allowlistEntries.map((entry) => {
                      const emailKey = (entry.email || '').toLowerCase();
                      const suspended = entry.status === 'suspended';
                      return (
                        <tr key={emailKey}>
                          <td className="py-2.5">
                            <div className="font-bold text-white">{entry.full_name || emailKey}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{emailKey}</div>
                          </td>
                          <td className="py-2.5">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-bold uppercase">{entry.role || 'faculty'}</span>
                            {entry.department && <span className="ml-2 text-[10px] text-slate-400">{entry.department}</span>}
                          </td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${suspended ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                              {suspended ? 'SUSPENDED' : 'ACTIVE'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateAllowlistEntryApi({ email: emailKey, status: suspended ? 'active' : 'suspended' });
                                await loadAllowlistAndPqc();
                              }}
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              {suspended ? 'Activate' : 'Suspend'}
                            </button>
                            {!isMasterAdmin(emailKey) && emailKey !== currentUserEmail && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await removeAllowlistEntryApi(emailKey);
                                  await loadAllowlistAndPqc();
                                }}
                                className="px-2 py-1 rounded text-red-400 hover:bg-red-500/10 text-[10px] font-bold cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {allowlistEntries.length === 0 && (
                      <tr><td colSpan={4} className="py-6 text-center text-slate-500 text-xs">No allowlist entries cached yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            
            {/* Add / Grant Role Card */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl">
              <h3 className="text-base font-black text-white uppercase tracking-wider mb-2 flex items-center gap-2">
                <Users size={18} className="text-emerald-400" /> Delegate User Privileges & Access
              </h3>
              <p className="text-xs text-slate-400 mb-5">
                Assign Administrative, Moderator, Department Head, or Technician privileges to campus staff. Changes sync in real-time across active browser tabs.
              </p>

              <form onSubmit={handleAddUserRole} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="Email or Username (e.g. staff@vsit.edu.in)"
                  value={newUserEmailInput}
                  onChange={(e) => setNewUserEmailInput(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-emerald-500 outline-none"
                  required
                />
                <input
                  type="text"
                  placeholder="Full Name / Designation"
                  value={newUserNameInput}
                  onChange={(e) => setNewUserNameInput(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-emerald-500 outline-none"
                />
                <select
                  value={newUserRoleInput}
                  onChange={(e) => setNewUserRoleInput(e.target.value)}
                  className="px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:border-emerald-500 outline-none"
                >
                  {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(currentUserEmail)).map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Grant Role Rights
                </button>
              </form>
            </div>

            {/* Active Roles Table */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-black text-white uppercase tracking-wider">
                  Configured User Roles Registry ({Object.keys(userRolesRegistry).length})
                </h4>
                <button
                  onClick={() => setUserRolesRegistry(getUserRolesRegistry())}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 text-xs flex items-center gap-1"
                >
                  <RefreshCw size={13} /> Refresh
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase">
                      <th className="pb-3">User & Email</th>
                      <th className="pb-3">Role Tier</th>
                      <th className="pb-3">Department</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {Object.entries(userRolesRegistry).map(([email, user]) => {
                      const isTargetMaster = isMasterAdmin(email);
                      const canEdit = canModifyRole(currentUserEmail, email);

                      return (
                        <tr key={email} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3">
                            <span className="font-bold text-white block">{user.name || email}</span>
                            <span className="text-[11px] text-slate-400">{email}</span>
                          </td>
                          <td className="py-3">
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                              isTargetMaster ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' :
                              user.role === 'admin' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                              user.role === 'moderator' ? 'bg-blue-500/20 text-blue-300 border-blue-500/30' :
                              user.role === 'department_head' ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' :
                              user.role === 'technician' ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' :
                              'bg-slate-800 text-slate-300 border-slate-700'
                            }`}>
                              {isTargetMaster ? '👑 MASTER ADMIN' : user.role.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 text-slate-300 font-medium">
                            {user.department || 'All Departments'}
                          </td>
                          <td className="py-3 text-right">
                            {canEdit ? (
                              <div className="flex items-center justify-end gap-2">
                                <select
                                  value={user.role || 'faculty'}
                                  onChange={(e) => handleUpdateRole(email, e.target.value)}
                                  className="text-xs bg-slate-950 border border-slate-700 rounded-lg p-1 text-white outline-none cursor-pointer"
                                >
                                  {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(currentUserEmail)).map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>
                                {!isTargetMaster && (
                                  <button
                                    onClick={() => handleRemoveRole(email)}
                                    className="p-1.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-800/40 text-rose-300 rounded-lg text-xs"
                                    title="Revoke Role Rights"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-500 italic">Protected</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* User Campus Profiles */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-black text-white uppercase tracking-wider">
                Submitted Campus User Profiles ({Object.keys(userProfiles).length})
              </h4>
              <p className="text-xs text-slate-400">
                User accounts automatically register when logging in. Master Admins can edit profile information.
              </p>

              {Object.keys(userProfiles).length === 0 ? (
                <p className="text-xs text-slate-500 italic">No user profiles recorded yet. Profiles will populate automatically upon first user sign in.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase">
                        <th className="pb-3">Faculty / User</th>
                        <th className="pb-3">Institute & Dept</th>
                        <th className="pb-3">Contact / ID</th>
                        <th className="pb-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {Object.entries(userProfiles).map(([email, prof]) => (
                        <tr key={email} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3">
                            <span className="font-bold text-white block">{prof.name || email}</span>
                            <span className="text-[11px] text-slate-400">{email}</span>
                          </td>
                          <td className="py-3">
                            <span className="font-bold text-emerald-400">{prof.institute || 'VSIT'}</span>
                            <span className="block text-[10px] text-slate-400">{prof.department || 'General'}</span>
                          </td>
                          <td className="py-3">
                            <span className="font-semibold text-slate-200 block">{prof.contact || 'N/A'}</span>
                            <span className="text-[10px] font-mono text-slate-400">{prof.employeeId || 'N/A'}</span>
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => setAdminEditingProfileModal({ ...prof, email })}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Edit3 size={12} /> Edit Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Authentication & Login Traces (Supabase Sync) */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                    <ShieldCheck size={16} className="text-amber-400" /> Authentication & Login Traces ({authTraces.length})
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Real-time log of fallback logins, registrations, SSO sessions, and failed attempts synced to Supabase <code className="text-amber-300">auth_logs</code>.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${
                    authSyncStatus === 'synced'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : authSyncStatus === 'schema_required'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}>
                    {authSyncStatus === 'synced' ? 'Supabase Synced' : authSyncStatus === 'schema_required' ? 'Local + Pending SQL Setup' : 'Local Audit Active'}
                  </span>
                  <button
                    type="button"
                    onClick={loadAuthTraces}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={13} /> Refresh
                  </button>
                </div>
              </div>

              {authSyncStatus === 'schema_required' && (
                <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3">
                  <span>
                    Supabase table <code className="font-bold text-white">auth_logs</code> is not created yet. Run <code className="font-bold text-white">supabase_auth_and_bookings_setup.sql</code> in Supabase SQL Editor to persist all traces in Postgres.
                  </span>
                </div>
              )}

              {authTraces.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No authentication traces recorded yet.</p>
              ) : (
                <div className="overflow-x-auto max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase">
                        <th className="pb-2.5">Timestamp (IST)</th>
                        <th className="pb-2.5">Event</th>
                        <th className="pb-2.5">User / Email</th>
                        <th className="pb-2.5">Method & Role</th>
                        <th className="pb-2.5 text-right">Sync</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {authTraces.slice(0, 50).map((trace, idx) => (
                        <tr key={trace.id || idx} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 text-slate-300 whitespace-nowrap font-mono text-[11px]">
                            {formatIST(trace.created_at, 'DD MMM, hh:mm:ss A')}
                          </td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              trace.status === 'failed'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : trace.event_type === 'ADMIN_LOGIN'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}>
                              {trace.event_type}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <span className="font-bold text-white block">{trace.full_name || trace.username}</span>
                            <span className="text-[11px] text-slate-400">{trace.email}</span>
                          </td>
                          <td className="py-2.5 text-slate-300">
                            <span className="uppercase text-[10px] font-bold">{trace.role || 'faculty'}</span>
                            <span className="block text-[10px] text-slate-500">{trace.auth_method || 'fallback'}</span>
                          </td>
                          <td className="py-2.5 text-right">
                            <span className={`text-[10px] font-bold ${trace.synced_to_supabase ? 'text-emerald-400' : 'text-slate-400'}`}>
                              {trace.synced_to_supabase ? 'Supabase' : 'Local'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: DISPATCHED DEPARTMENT TASKS                       */}
        {/* ======================================================== */}
        {activeTab === 'tasks' && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Wrench size={18} className="text-indigo-400" /> Department Technician Task Dispatch Center
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Active work orders assigned to Audio-Visual, Electrical, Housekeeping, and Events teams.
                </p>
              </div>
              <button
                onClick={() => setTasks(getDepartmentTasks())}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 text-xs flex items-center gap-1"
              >
                <RefreshCw size={13} /> Refresh
              </button>
            </div>

            {tasks.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs">
                No active department tasks currently dispatched. Open any venue requisition in the Requisitions tab to dispatch tasks.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => openTaskReviewModal(task)}
                    className="p-5 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-indigo-500/50 cursor-pointer transition-all space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          {task.department}
                        </span>
                        <h4 className="text-sm font-bold text-white mt-1.5">{task.taskTitle}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{task.eventName} ({task.venue})</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                        task.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                        task.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                        task.status === 'modification_requested' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                        'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      }`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="text-xs text-slate-400 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                      <p><strong className="text-slate-300">Assigned To:</strong> {task.assignedToName} ({task.assignedToEmail})</p>
                      <p className="mt-1"><strong className="text-slate-300">Description:</strong> {task.taskDescription || 'Standard operational task'}</p>
                      {task.dueTime && <p className="mt-1 text-amber-400"><strong>Due by:</strong> {task.dueTime}</p>}
                    </div>

                    <div className="flex justify-end pt-1">
                      <span className="text-xs text-indigo-400 font-bold hover:underline">
                        Review / Update Status →
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* DEPARTMENT TASK MODAL */}
      <DepartmentTaskModal
        isOpen={taskModalOpen}
        mode={taskModalMode}
        booking={selectedBookingForTask}
        task={selectedTaskForReview}
        currentUser={{ email: currentUserEmail || 'admin@vsit.edu.in', role: 'admin', department: 'IT_AV' }}
        onClose={() => setTaskModalOpen(false)}
        onTaskUpdated={() => setTasks(getDepartmentTasks())}
      />

      {/* THEME STUDIO MODAL (10-SEC LIVE PREVIEW & AUTO-ROLLBACK) */}
      <ThemeStudioModal
        isOpen={themeStudioOpen}
        onClose={() => setThemeStudioOpen(false)}
      />

      {/* OFFICIAL ROLE-BASED GRAPHICAL PDF MANUALS MODAL */}
      <ManualDownloadsModal
        isOpen={manualsModalOpen}
        onClose={() => setManualsModalOpen(false)}
      />

      {/* ADMIN EDIT USER PROFILE MODAL */}
      {adminEditingProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4 text-white">
            <h3 className="text-base font-black uppercase">Edit User Campus Record</h3>
            <p className="text-xs text-slate-400">Modifying profile for: <strong>{adminEditingProfileModal.email}</strong></p>

            <form onSubmit={handleAdminUpdateProfileSubmit} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">Full Name</label>
                <input
                  type="text"
                  value={adminEditingProfileModal.name || ''}
                  onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Institute</label>
                <input
                  type="text"
                  value={adminEditingProfileModal.institute || ''}
                  onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, institute: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Department</label>
                <input
                  type="text"
                  value={adminEditingProfileModal.department || ''}
                  onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Contact Number</label>
                <input
                  type="text"
                  value={adminEditingProfileModal.contact || ''}
                  onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, contact: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Employee / Staff ID</label>
                <input
                  type="text"
                  value={adminEditingProfileModal.employeeId || ''}
                  onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, employeeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setAdminEditingProfileModal(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 font-black rounded-xl"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}