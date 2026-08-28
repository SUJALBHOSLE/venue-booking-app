'use client';

import React, { useState } from 'react';
import { getTechniciansByDepartment, createDepartmentTask, updateDepartmentTaskStatus, DEPARTMENTS } from '@/lib/accessControl';

export default function DepartmentTaskModal({
  isOpen,
  mode = 'assign', // 'assign' | 'review' | 'technician_action'
  booking,
  task,
  currentUser,
  onClose,
  onTaskUpdated
}) {
  const [selectedTech, setSelectedTech] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [activeActionModal, setActiveActionModal] = useState(null); // 'modify' | 'reject'
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const departmentId = currentUser?.department || 'IT_AV';
  const departmentInfo = DEPARTMENTS.find(d => d.id === departmentId) || { name: 'Support Department', icon: '🛠️' };
  const registeredTechs = getTechniciansByDepartment(departmentId);

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    if (!selectedTech || !taskTitle) {
      alert('Please select a technician and enter task title.');
      return;
    }

    setIsProcessing(true);
    try {
      const techObj = registeredTechs.find(t => t.email === selectedTech);
      const newTask = createDepartmentTask({
        bookingId: booking?.id || 'manual-req',
        eventName: booking?.event_name || booking?.activity_name || 'Event Logistics',
        venue: booking?.venue || 'Campus Venue',
        eventDate: booking?.start_time ? booking.start_time.split('T')[0] : new Date().toISOString().split('T')[0],
        department: departmentId,
        assignedBy: currentUser?.email || 'HOD',
        assignedToEmail: selectedTech,
        assignedToName: techObj?.name || selectedTech,
        taskTitle,
        taskDescription,
        dueTime
      });

      if (onTaskUpdated) onTaskUpdated(newTask);
      onClose();
    } catch (err) {
      console.error('Task assignment failed:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStatusChange = (status, reason = '') => {
    if (!task?.id) return;
    setIsProcessing(true);
    try {
      updateDepartmentTaskStatus(task.id, status, reason);
      if (onTaskUpdated) onTaskUpdated();
      setActiveActionModal(null);
      onClose();
    } catch (err) {
      console.error('Failed to update task status:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-700/80 rounded-2xl p-5 sm:p-7 shadow-2xl text-slate-100 max-h-[92vh] overflow-y-auto custom-scrollbar">
        {/* Department Accent Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sm:pb-4 mb-4 sm:mb-5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="text-xl sm:text-2xl p-2 sm:p-2.5 bg-slate-800 rounded-xl border border-slate-700">{departmentInfo.icon}</span>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                {mode === 'assign' ? 'Assign Department Task' : 'Task Execution Control'}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400">{departmentInfo.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* 1. ASSIGN TASK VIEW (Department Head) */}
        {mode === 'assign' && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/50 text-xs space-y-1">
              <p><strong className="text-slate-300">Target Event:</strong> <span className="text-emerald-400">{booking?.event_name || 'N/A'}</span></p>
              <p><strong className="text-slate-300">Allocated Venue:</strong> <span className="text-slate-200">{booking?.venue || 'N/A'}</span></p>
              <p><strong className="text-slate-300">Date & Time:</strong> <span className="text-slate-200">{booking?.start_time ? new Date(booking.start_time).toLocaleString() : 'Scheduled'}</span></p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Assign to Registered Technician <span className="text-emerald-400">*</span>
              </label>
              <select
                value={selectedTech}
                onChange={(e) => setSelectedTech(e.target.value)}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Select Technician...</option>
                {registeredTechs.length > 0 ? (
                  registeredTechs.map((tech) => (
                    <option key={tech.email} value={tech.email}>
                      {tech.name} ({tech.email})
                    </option>
                  ))
                ) : (
                  <option value="tech.general@vsit.edu.in">General Department Technician (tech.general@vsit.edu.in)</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Task Specification Title <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Setup 4 Cordless Mics & Test HDMI Stage Output"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Checklist / Detailed Instructions
              </label>
              <textarea
                rows={3}
                placeholder="Specific checklist items, equipment calibration, or safety instructions..."
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-950/50 flex items-center gap-2"
              >
                {isProcessing ? 'Dispatching...' : 'Dispatch Task to Technician →'}
              </button>
            </div>
          </form>
        )}

        {/* 2. TECHNICIAN TASK EXECUTION VIEW */}
        {mode !== 'assign' && task && (
          <div className="space-y-4">
            <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/70 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-white">{task.taskTitle}</span>
                <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                  task.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                  task.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                  task.status === 'modification_requested' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                  'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                }`}>
                  {task.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-slate-300"><strong className="text-slate-400">Event:</strong> {task.eventName} ({task.venue})</p>
              <p className="text-slate-300"><strong className="text-slate-400">Assigned By:</strong> {task.assignedBy}</p>
              <p className="text-slate-300"><strong className="text-slate-400">Assigned To:</strong> {task.assignedToName} ({task.assignedToEmail})</p>
              {task.taskDescription && (
                <div className="mt-2 p-2 bg-slate-900/60 rounded border border-slate-800 text-slate-300">
                  {task.taskDescription}
                </div>
              )}

              {task.rejectionReason && (
                <div className="p-2.5 bg-rose-950/40 border border-rose-700/50 rounded-lg text-rose-300 text-xs">
                  <strong>Rejection Reason:</strong> {task.rejectionReason}
                </div>
              )}

              {task.modificationNotes && (
                <div className="p-2.5 bg-amber-950/40 border border-amber-700/50 rounded-lg text-amber-300 text-xs">
                  <strong>Modification Request Notes:</strong> {task.modificationNotes}
                </div>
              )}
            </div>

            {/* ACTION PROMPT (MODAL FOR MODIFY OR REJECT) */}
            {activeActionModal && (
              <div className="p-4 bg-slate-800 rounded-xl border border-indigo-500/50 space-y-3 animate-in fade-in">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  {activeActionModal === 'reject' ? 'Reject Task - Provide Reason' : 'Request Task Modification'}
                </h4>
                <textarea
                  rows={2}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder={
                    activeActionModal === 'reject'
                      ? 'Explain why this task cannot be executed (e.g. hardware unavailable, equipment under maintenance)...'
                      : 'Describe required modifications (e.g. need 2 extra XLR cables, schedule conflict by 30 mins)...'
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-400 resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveActionModal(null)}
                    className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!actionReason.trim() || isProcessing}
                    onClick={() => handleStatusChange(
                      activeActionModal === 'reject' ? 'rejected' : 'modification_requested',
                      actionReason
                    )}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold text-white shadow-md disabled:opacity-50 ${
                      activeActionModal === 'reject' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-amber-600 hover:bg-amber-500'
                    }`}
                  >
                    Confirm {activeActionModal === 'reject' ? 'Rejection' : 'Modification'}
                  </button>
                </div>
              </div>
            )}

            {/* ACTION BUTTONS */}
            {!activeActionModal && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveActionModal('modify')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-950/40 hover:bg-amber-900/60 border border-amber-600/40 transition-colors"
                  >
                    ✏️ Modify Task
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveActionModal('reject')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-300 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-600/40 transition-colors"
                  >
                    🚫 Reject Task
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {task.status !== 'completed' && (
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => handleStatusChange('completed')}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-950/50 transition-all"
                    >
                      ✓ Mark Task Completed
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-white bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
