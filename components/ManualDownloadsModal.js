"use client";
import React, { useState } from 'react';
import { 
  FileText, Download, ShieldCheck, Wrench, Users, 
  Terminal, CheckCircle, Sparkles, X, BookOpen, ExternalLink
} from 'lucide-react';
import { 
  generateDeveloperManualPDF,
  generateMasterAdminManualPDF,
  generateAdminManualPDF,
  generateModeratorManualPDF,
  generateDeptHeadManualPDF,
  generateTechnicianManualPDF,
  generateFacultyManualPDF
} from '@/utils/generateManualPDF';

export default function ManualDownloadsModal({ isOpen, onClose }) {
  const [downloadingId, setDownloadingId] = useState(null);

  if (!isOpen) return null;

  const MANUALS = [
    {
      id: 'developer',
      title: 'Developer Technical Manual',
      role: 'Engineering & Dev Team',
      desc: 'System architecture, API contracts, RBAC state machine, Supabase schema & real-time event bus.',
      icon: Terminal,
      color: 'indigo',
      action: () => generateDeveloperManualPDF(),
      staticUrl: '/manuals/Developer_Technical_Manual.pdf'
    },
    {
      id: 'master_admin',
      title: 'Master Admin Operational Manual',
      role: 'Superusers & Directors',
      desc: 'Superuser privilege delegation, Theme Studio 10s rollback management, and global override controls.',
      icon: ShieldCheck,
      color: 'amber',
      action: () => generateMasterAdminManualPDF(),
      staticUrl: '/manuals/Master_Admin_Manual.pdf'
    },
    {
      id: 'admin',
      title: 'Administrator Manual',
      role: 'Dean / Registrar Office',
      desc: 'Requisition vetting, requirements inspection, digital date stamping, and department task dispatching.',
      icon: ShieldCheck,
      color: 'emerald',
      action: () => generateAdminManualPDF(),
      staticUrl: '/manuals/Administrator_Manual.pdf'
    },
    {
      id: 'moderator',
      title: 'Moderator Operational Manual',
      role: 'Committee Heads & Coordinators',
      desc: 'Initial academic & schedule conflict vetting, budget endorsement, and recommendation signatures.',
      icon: Users,
      color: 'blue',
      action: () => generateModeratorManualPDF(),
      staticUrl: '/manuals/Moderator_Manual.pdf'
    },
    {
      id: 'dept_head',
      title: 'Department Head Manual',
      role: 'IT, Electrical & Estate Heads',
      desc: 'Work order assignment, technician allocation, equipment readiness, and exception handling.',
      icon: Wrench,
      color: 'purple',
      action: () => generateDeptHeadManualPDF(),
      staticUrl: '/manuals/Department_Head_Manual.pdf'
    },
    {
      id: 'technician',
      title: 'Technician Operational Manual',
      role: 'AV, Electrical & Stage Techs',
      desc: 'Task execution inbox, accepting assignments, status reporting (In-Progress, Completed, Rejected).',
      icon: Wrench,
      color: 'cyan',
      action: () => generateTechnicianManualPDF(),
      staticUrl: '/manuals/Technician_Manual.pdf'
    },
    {
      id: 'faculty',
      title: 'Faculty Requisition Manual',
      role: 'Event Coordinators & Faculty',
      desc: 'Multi-step booking wizard, hall seating capacity check, budget uploads, and Gate Pass downloads.',
      icon: BookOpen,
      color: 'orange',
      action: () => generateFacultyManualPDF(),
      staticUrl: '/manuals/Faculty_Manual.pdf'
    }
  ];

  const handleDownload = (manual) => {
    setDownloadingId(manual.id);
    try {
      manual.action();
    } catch (e) {
      // Fallback to static URL
      window.open(manual.staticUrl, '_blank');
    } finally {
      setTimeout(() => setDownloadingId(null), 800);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-stone-950 border border-stone-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-stone-100">
        
        {/* Header */}
        <div className="p-6 border-b border-stone-800 flex items-center justify-between bg-stone-900/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <BookOpen size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                Official PDF Manuals & Documentation Center
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Vector Graphic PDFs
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Step-by-step graphical PDF user guides tailored separately for each role tier and developers.
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Manuals Grid */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MANUALS.map((manual) => {
              const IconComp = manual.icon;
              const isDownloading = downloadingId === manual.id;

              return (
                <div
                  key={manual.id}
                  className="p-5 rounded-2xl bg-stone-900/50 border border-stone-800 hover:border-stone-700 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-stone-800 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                      <IconComp size={20} />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {manual.role}
                      </span>
                      <h4 className="text-sm font-black text-white mt-1">{manual.title}</h4>
                      <p className="text-xs text-stone-400 mt-1 leading-relaxed">{manual.desc}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-800/80">
                    <a
                      href={manual.staticUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-stone-400 hover:text-white flex items-center gap-1"
                    >
                      <ExternalLink size={12} /> View Static PDF
                    </a>

                    <button
                      onClick={() => handleDownload(manual)}
                      disabled={isDownloading}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-950/50 transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {isDownloading ? (
                        <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Download size={13} />
                      )}
                      Download Graphic PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-stone-800 bg-stone-900/60 flex items-center justify-between">
          <p className="text-xs text-stone-400">
            All PDF manuals formatted with official Vidyalankar Dnyanpeeth Trust vector letterhead.
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-stone-800 hover:bg-stone-700 text-stone-200 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
