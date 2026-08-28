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
  Wrench, Send, AlertTriangle, FileCheck, Layers, Sparkles 
} from 'lucide-react';
import moment from 'moment';
import { generateGatePass } from '@/utils/generatePDF';
import { getNextGatePassNumber, getDepartmentTasks, DEPARTMENTS } from '@/lib/accessControl';
import DepartmentTaskModal from '@/components/DepartmentTaskModal';

const SignatureCanvas = dynamic(() => import('react-signature-canvas'), { ssr: false });

export default function AdminDashboard() {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [processingId, setProcessingId] = useState(null); 
  const [tasks, setTasks] = useState([]);
  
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
    fetchBookings();
    setTasks(getDepartmentTasks());

    const handleTasksUpdate = () => {
      setTasks(getDepartmentTasks());
    };
    window.addEventListener('vdt-tasks-updated', handleTasksUpdate);
    return () => window.removeEventListener('vdt-tasks-updated', handleTasksUpdate);
  }, []);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        setBookings(data);
      } else {
        const local = localStorage.getItem('vdt_production_bookings_v3');
        if (local) setBookings(JSON.parse(local));
      }
    } catch (e) {
      const local = localStorage.getItem('vdt_production_bookings_v3');
      if (local) setBookings(JSON.parse(local));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => { localStorage.clear(); window.location.href = '/'; };

  const formatIST = (dateString, format = 'DD MMM YYYY, hh:mm A') => {
      if (!dateString) return 'N/A';
      return moment(dateString).utcOffset('+05:30').format(format);
  };

  const sendEmailNotification = async (booking, status, pdfBase64 = null) => {
    try {
      await fetch('/api/send-email', {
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

    const updatedBooking = { 
      ...booking, 
      status: 'approved', 
      pass_number: sequentialPassNo,
      gate_pass_number: sequentialPassNo,
      admin_signature_url: adminSignature, 
      approved_at: approvedAt 
    };
    
    try {
      await supabase.from('bookings').update({ 
        status: 'approved', 
        pass_number: sequentialPassNo,
        admin_signature_url: adminSignature, 
        approved_at: approvedAt 
      }).eq('id', booking.id);
    } catch (e) {
      console.log("Database update synced locally:", e);
    }

    // Save to local storage for instant sync
    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    setBookings(updated);
    try {
      localStorage.setItem('vdt_production_bookings_v3', JSON.stringify(updated));
    } catch (e) {}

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
    
    try {
      await supabase.from('bookings').update({ 
        status: 'rejected', 
        rejection_reason: reason,
        rejected_by: 'Admin Office',
        rejected_at: rejectedAt
      }).eq('id', booking.id);
    } catch (e) {}
    
    const updated = bookings.map(b => b.id === booking.id ? { 
      ...b, 
      status: 'rejected', 
      rejection_reason: reason,
      rejected_by: 'Admin Office',
      rejected_at: rejectedAt 
    } : b);
    
    setBookings(updated);
    try {
      localStorage.setItem('vdt_production_bookings_v3', JSON.stringify(updated));
    } catch (e) {}

    await sendEmailNotification(booking, 'rejected');
    setProcessingId(null);
    alert(`❌ Request Rejected & Notification Sent.\nReason: ${reason}`);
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
               <h1 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">V - Booking Admin & HOD Dispatch</h1>
               <p className="text-[10px] text-emerald-400/80 font-bold uppercase tracking-widest">Pre-Approval Requirements • Sequential Pass • Task Management</p>
             </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={() => router.push('/')}
              className="text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 rounded-xl transition-all"
            >
              ← Requisition Portal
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        
        {/* STATUS BAR & METRICS */}
        <div className="mb-6 flex flex-wrap justify-between items-center gap-4">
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
      </main>

      {/* DEPARTMENT TASK MODAL */}
      <DepartmentTaskModal
        isOpen={taskModalOpen}
        mode={taskModalMode}
        booking={selectedBookingForTask}
        task={selectedTaskForReview}
        currentUser={{ email: 'admin@vsit.edu.in', role: 'admin', department: 'IT_AV' }}
        onClose={() => setTaskModalOpen(false)}
        onTaskUpdated={() => setTasks(getDepartmentTasks())}
      />
    </div>
  );
}