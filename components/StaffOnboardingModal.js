'use client';

import React, { useState } from 'react';
import { DEPARTMENTS, setUserRoleRights, resolveUserRole, getUserProfile, saveUserProfile } from '@/lib/accessControl';

export default function StaffOnboardingModal({ isOpen, userEmail, userName, onComplete, onCancel }) {
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedRole, setSelectedRole] = useState('technician');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const currentRole = resolveUserRole(userEmail);
  const isFaculty = currentRole === 'faculty';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedDept) {
      alert('Please select your department to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      const targetRole = currentRole === 'faculty' ? selectedRole : currentRole;
      
      // Update role & department in registry
      setUserRoleRights(userEmail, targetRole, userName, false, selectedDept);
      
      // Save profile metadata
      saveUserProfile(userEmail, {
        name: userName,
        department: selectedDept,
        phone: phone || '',
        onboardedAt: new Date().toISOString(),
        isStaffOnboarded: true
      });

      if (onComplete) {
        onComplete({ department: selectedDept, role: targetRole });
      }
    } catch (err) {
      console.error('Error during onboarding:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 sm:p-8 shadow-2xl shadow-emerald-950/50 text-slate-100 max-h-[92vh] overflow-y-auto custom-scrollbar">
        {/* Glow effect */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-600 flex items-center justify-center text-xl sm:text-2xl shadow-lg shadow-emerald-500/30 shrink-0">
              🏛️
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Staff Department Onboarding</h2>
              <p className="text-[11px] sm:text-xs text-slate-400">First-Time Setup for Backend & Technical Staff</p>
            </div>
          </div>

          <p className="text-sm text-slate-300 mb-6 leading-relaxed">
            Welcome, <span className="font-semibold text-emerald-400">{userName || userEmail}</span>! Please select your allocated Department to configure your portal access and automated task routing.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Department Selection */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Assigned Department <span className="text-emerald-400">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                {DEPARTMENTS.map((dept) => {
                  const isSelected = selectedDept === dept.id;
                  return (
                    <button
                      type="button"
                      key={dept.id}
                      onClick={() => setSelectedDept(dept.id)}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-left text-xs font-medium transition-all ${
                        isSelected
                          ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-md shadow-emerald-900/40 ring-1 ring-emerald-400'
                          : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <span className="text-lg">{dept.icon}</span>
                      <span className="line-clamp-2">{dept.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Staff Role Selector if user is in initial state */}
            {isFaculty && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Staff Role Assignment
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('technician')}
                    className={`p-3 rounded-xl border text-center text-xs font-medium transition-all ${
                      selectedRole === 'technician'
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200 ring-1 ring-indigo-400'
                        : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    🛠️ Technician / Support
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole('department_head')}
                    className={`p-3 rounded-xl border text-center text-xs font-medium transition-all ${
                      selectedRole === 'department_head'
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-200 ring-1 ring-indigo-400'
                        : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    👔 Department Head (HOD)
                  </button>
                </div>
              </div>
            )}

            {/* Contact / Extension */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Internal Extension / Mobile (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Ext 4402 / +91 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 transition-colors"
                >
                  Skip for Now
                </button>
              )}
              <button
                type="submit"
                disabled={!selectedDept || isSubmitting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/50 transition-all flex items-center gap-2"
              >
                {isSubmitting ? 'Saving...' : 'Confirm Department & Enter Portal →'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
