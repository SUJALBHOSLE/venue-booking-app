import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Helper function to create professional vector header
const drawHeader = (doc, title, subtitle, badgeText = 'OFFICIAL MANUAL', primaryColor = [15, 23, 42], accentColor = [249, 115, 22]) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  
  // Top Banner Background
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Accent Line
  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(0, 27, pageWidth, 1.5, 'F');

  // Institution / Company Name
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text("VIDYALANKAR DNYANPEETH TRUST (VDT)", pageWidth / 2, 10.5, { align: "center" });

  // Subtitle
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(subtitle, pageWidth / 2, 16.5, { align: "center" });

  // Badge Text
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.text(title + " • " + badgeText, pageWidth / 2, 22.5, { align: "center" });
};

// Helper function to draw footer
const drawFooter = (doc, pageNum, totalPages, companyName = 'Vidyalankar School of Information Technology (VSIT)') => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Developed for VDT by ${companyName} • Confidential & Proprietary Operations Guide`, 14, pageHeight - 7);
  doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
};

// ============================================================================
// 1. DEVELOPER MANUAL PDF GENERATOR
// ============================================================================
export const generateDeveloperManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "DEVELOPER TECHNICAL ARCHITECTURE", "PRODUCTION SYSTEM SPECIFICATION & API CONTRACTS", "ENGINEERING SPEC", [15, 23, 42], [99, 102, 241]);

  // Section 1: Overview Box
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 34, pageWidth - 28, 22, 2, 2, 'F');
  doc.setDrawColor(99, 102, 241);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 34, pageWidth - 28, 22, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 27, 75);
  doc.text("1. Core Platform Architecture & Real-Time Sync Engine", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text("Built with Next.js App Router, JavaScript (ES6+), Supabase PostgreSQL, and Reactive CustomEvent bus.\nProvides zero-latency multi-tab sync, 10s auto-revert Theme Studio, and secure RBAC access tiers.", 18, 46.5);

  // Section 2: Architecture Components Table
  autoTable(doc, {
    startY: 60,
    head: [['Module / Layer', 'File Location', 'Core Responsibilities']],
    body: [
      ['RBAC & Access Control', 'lib/accessControl.js', 'Role verification, Master Admin superuser check, cross-tab event dispatching.'],
      ['Dynamic Theme Studio', 'lib/themeManager.js', 'DOM CSS variable injection (--brand-orange, --brand-glow), 10s auto-rollback.'],
      ['Theme Studio UI Modal', 'components/ThemeStudioModal.js', 'Interactive preset swatches, custom hex color builders, live preview countdown.'],
      ['Admin Console & HOD Hub', 'app/admin/page.js', 'Requisition stamping, user role delegation, department task dispatcher.'],
      ['Main Portal & Booking Form', 'app/page.js', 'Multi-step booking wizard, interactive calendar, live conflict detection.'],
      ['Department Task Dispatcher', 'components/DepartmentTaskModal.js', 'Work order creation, status transitions (in-progress, completed, rejected).'],
      ['Vector PDF Gate Pass Engine', 'utils/generatePDF.js', 'Official stamped gate pass PDF generation with sequential pass numbering.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 27, 75], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 42, fillColor: [248, 250, 252] },
      1: { fontStyle: 'italic', cellWidth: 50, textColor: [99, 102, 241] }
    }
  });

  // Section 3: Event Engine & Real-Time Sync Flow
  let finalY = (doc.lastAutoTable?.finalY || 135) + 6;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("2. Event Bus & Cross-Tab Synchronization Protocol", 14, finalY);

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Event Identifier', 'Trigger Condition', 'System-Wide Action']],
    body: [
      ['vdt-roles-updated', 'Admin changes user role rights', 'Re-resolves userRole in state & triggers instant UI refresh without page reload.'],
      ['vdt-profiles-updated', 'User logs in or Admin edits profile', 'Syncs campus user directory registry across all active views.'],
      ['vdt-tasks-updated', 'Task created, updated, or rejected', 'Dispatches updated work order list to admin console & technician inboxes.'],
      ['vdt-theme-palette-applied', 'Theme changed or custom palette built', 'Updates root CSS variables (--brand-primary, --brand-secondary, --brand-glow).'],
      ['storage (Native Window)', 'Local/SessionStorage modified in other tab', 'Seamless multi-window synchronization across multiple open browser tabs.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48, fillColor: [248, 250, 252] } }
  });

  // Section 4: Database Schema Summary
  finalY = (doc.lastAutoTable?.finalY || 215) + 6;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("3. PostgreSQL Supabase Schema Overview", 14, finalY);

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Table Name', 'Key Fields & Types', 'Security / Policy Rule']],
    body: [
      ['bookings', 'id (UUID), event_name, venue, start_time, status, pass_number', 'Row-level security enabled; read-only for public, admin stamp protected.'],
      ['tasks', 'id, bookingId, department, assignedToEmail, status, notes', 'Department scoped; technicians can only modify assigned tasks.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Developer_Technical_Manual.pdf');
};

// ============================================================================
// 2. MASTER ADMIN MANUAL PDF GENERATOR
// ============================================================================
export const generateMasterAdminManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "MASTER ADMIN OPERATIONAL MANUAL", "SUPERUSER CONTROLS, ROLE DELEGATION & THEME STUDIO", "LEVEL 1 SUPERUSER", [15, 23, 42], [245, 158, 11]);

  // Section 1: Overview
  doc.setFillColor(254, 243, 199);
  doc.roundedRect(14, 34, pageWidth - 28, 22, 2, 2, 'F');
  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, 34, pageWidth - 28, 22, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(120, 53, 15);
  doc.text("👑 Master Administrator Capabilities & Authorities", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(146, 64, 14);
  doc.text("As a Master Admin (sujal.bhosle1@vsit.edu.in, asif.rampurawala@vsit.edu.in), you hold root privileges to\ndelegate admin rights, manage system-wide themes with 10s rollback protection, and override any booking.", 18, 46.5);

  // Section 2: Step-by-Step Workflow
  autoTable(doc, {
    startY: 60,
    head: [['Step #', 'Operation / Action', 'Step-by-Step Instructions & Safeguards']],
    body: [
      ['Step 1', 'Granting / Revoking Role Rights', 'Navigate to Access Control tab. Enter official Outlook email (e.g. staff@vsit.edu.in), choose role tier (Admin, Moderator, Dept Head, Tech) and submit. Rights propagate instantly across all sessions.'],
      ['Step 2', 'Theme Studio & Color Customization', 'Click "Theme Studio" button in header or admin panel. Select curated palettes (Solar Amber, Emerald, Indigo, Crimson, Azure, Obsidian) or build custom hex palettes. Enjoy 10-second automatic rollback protection if unconfirmed.'],
      ['Step 3', 'Pre-Approval Requirements Check', 'In Requisitions tab, expand any booking. Inspect mandatory checklist items (Projector, AC, Seating, Mics). Check each item to verify compliance prior to final digital stamping.'],
      ['Step 4', 'Digital Stamping & Gate Pass Issuance', 'Sign with canvas signature tool and click "Verify Requirements & Approve Gate Pass". System issues official pass ID (e.g. VDT-GP-2026-00001) and dispatches PDF with all budget attachments.'],
      ['Step 5', 'Task Dispatch & Oversight', 'Click "Dispatch Task to Technician" to allocate AV, Electrical, or Logistics teams. Monitor task completion and modification notes in real time.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [254, 243, 199] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  // Section 3: Permission Matrix Summary
  const finalY = (doc.lastAutoTable?.finalY || 160) + 6;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("Role Governance & Safeguard Matrix", 14, finalY);

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Feature', 'Master Admin Authority', 'Protection Guardrail']],
    body: [
      ['Promote to Admin', 'Allowed exclusively for Master Admin', 'Standard Admins are prevented from creating other Admins.'],
      ['Theme Customization', 'Allowed with 10s rollback safety timer', 'Auto-restores previous theme if unconfirmed within 10s.'],
      ['User Profile Editing', 'Full access to update Institute, Dept, Phone & ID', 'Locked for regular faculty to prevent unauthorized tampering.'],
      ['Pass Generation', 'Automatic sequential numbering (VDT-GP-YYYY-XXXXX)', 'Guarantees strictly non-duplicable serial pass numbers.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Master_Admin_Operational_Manual.pdf');
};

// ============================================================================
// 3. ADMINISTRATOR MANUAL PDF GENERATOR
// ============================================================================
export const generateAdminManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "ADMINISTRATOR OPERATIONAL MANUAL", "REQUISITION VETTING, DIGITAL STAMPING & DISPATCH", "LEVEL 2 ADMIN", [15, 23, 42], [16, 185, 129]);

  doc.setFillColor(236, 253, 245);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(6, 78, 59);
  doc.text("🛡️ Administrator Operational Overview", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(4, 120, 87);
  doc.text("Administrators manage the central clearance desk, review requirements, affix digital date stamps,\nand dispatch technician work orders across the campus.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Step #', 'Action Item', 'Detailed Operational Instructions']],
    body: [
      ['Step 1', 'Review Pending Requisitions', 'Open the Admin Console (/admin). Filter by Pending status to review incoming requests forwarded by Department Moderators.'],
      ['Step 2', 'Inspect Requirements & Budgets', 'Verify venue capacity against requested attendees. Inspect attached budget documents and verify requirements checklist (AV, Power, Housekeeping).'],
      ['Step 3', 'Affix Digital Signature & Seal', 'Provide your official digital signature in the canvas pad. Click "Verify Requirements & Approve Gate Pass". The pass is immediately sealed.'],
      ['Step 4', 'Dispatch Department Work Orders', 'Click "Dispatch Task to Technician" on the booking. Assign specific technicians (e.g. IT/AV Lead, Electrical Lead) with due dates and instructions.'],
      ['Step 5', 'Monitor Execution & Exceptions', 'Review task statuses (In Progress, Completed, Modification Requested). Resolve any technician exception notes before the event date.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [236, 253, 245] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Administrator_Operational_Manual.pdf');
};

// ============================================================================
// 4. MODERATOR MANUAL PDF GENERATOR
// ============================================================================
export const generateModeratorManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "MODERATOR OPERATIONAL MANUAL", "INITIAL APPLICATION VETTING & ENDORSEMENT", "LEVEL 3 MODERATOR", [15, 23, 42], [59, 130, 246]);

  doc.setFillColor(239, 246, 255);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(59, 130, 246);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 58, 138);
  doc.text("⚖️ Department Moderator Roles & Responsibilities", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(29, 78, 216);
  doc.text("Moderators perform the initial academic and logistical vetting of venue applications before they\nreach the central administration desk.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Step #', 'Vetting Stage', 'Moderation Guidelines']],
    body: [
      ['Step 1', 'Access Moderator Queue', 'Sign in with your verified Outlook account and select the Moderator Verification Queue tab.'],
      ['Step 2', 'Conflict & Schedule Verification', 'Ensure no conflicting committee activities exist on the requested calendar slot and verify attendance numbers.'],
      ['Step 3', 'Budget & Guest Endorsement', 'Review guest speaker details, external participant authorizations, and attached budget estimates.'],
      ['Step 4', 'Enter Moderation Notes & Sign', 'Provide formal verification remarks and sign the endorsement canvas. Click "Verify & Forward to Admin".']
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [239, 246, 255] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Moderator_Operational_Manual.pdf');
};

// ============================================================================
// 5. DEPARTMENT HEAD MANUAL PDF GENERATOR
// ============================================================================
export const generateDeptHeadManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "DEPARTMENT HEAD OPERATIONAL MANUAL", "LOGISTICS, TECHNICIAN DISPATCH & OVERSIGHT", "LEVEL 4 DEPT HEAD", [15, 23, 42], [147, 51, 234]);

  doc.setFillColor(250, 245, 255);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(147, 51, 234);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(88, 28, 135);
  doc.text("🏢 Department Head Management Guide", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(107, 33, 168);
  doc.text("Department Heads manage logistical readiness across IT/AV, Electrical, Housekeeping, and Security teams,\nassigning specific technicians to approved venue bookings.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Step #', 'Department Workflow', 'Instructions for Department Heads']],
    body: [
      ['Step 1', 'Inspect Approved Requisitions', 'Open the Department Dispatch tab to inspect approved events requiring technical or logistical support.'],
      ['Step 2', 'Assign Qualified Technicians', 'Select the target department (IT/AV, Electrical, Housekeeping, Events) and choose a registered technician from the dropdown.'],
      ['Step 3', 'Specify Detailed Instructions', 'Define precise equipment requirements (e.g. 2 Wireless Mics, HDMI Projector, 3-Phase Power, Stage Layout) and due time.'],
      ['Step 4', 'Monitor Resolution & Handle Exceptions', 'Track technician progress. If a technician requests modification or rejects a task, reassign or update requirements promptly.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [88, 28, 135], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [250, 245, 255] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Dept_Head_Operational_Manual.pdf');
};

// ============================================================================
// 6. TECHNICIAN MANUAL PDF GENERATOR
// ============================================================================
export const generateTechnicianManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "TECHNICIAN OPERATIONAL MANUAL", "WORK ORDERS, TASK EXECUTION & STATUS REPORTING", "LEVEL 5 SUPPORT", [15, 23, 42], [99, 102, 241]);

  doc.setFillColor(238, 242, 255);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(99, 102, 241);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 27, 75);
  doc.text("💻 Technician & Support Staff Work Order Guide", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(67, 56, 202);
  doc.text("Technicians receive direct task assignments for audio-visual, electrical, and stage configurations,\nupdating work status in real time.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Step #', 'Task Action', 'Execution Procedure']],
    body: [
      ['Step 1', 'Sign In & View Task Inbox', 'Log in with your official staff email. Click "My Department Tasks" to see all work orders assigned to you.'],
      ['Step 2', 'Inspect Event & Venue Details', 'Review venue location, event timing, requested equipment (projectors, mics, seating), and preparation deadlines.'],
      ['Step 3', 'Accept & Set "In Progress"', 'When commencing setup, mark the task as "In Progress" so coordinators know equipment is being prepared.'],
      ['Step 4', 'Verify Setup & Mark "Completed"', 'Once hardware is tested and functional, mark "Completed" to finalize technical readiness for the event.'],
      ['Step 5', 'Handling Exceptions (Modify / Reject)', 'If equipment is damaged or missing, click "Request Modification" with notes, or "Reject" with mandatory conflict reasons.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 27, 75], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [238, 242, 255] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Technician_Operational_Manual.pdf');
};

// ============================================================================
// 7. FACULTY & STAFF MANUAL PDF GENERATOR
// ============================================================================
export const generateFacultyManualPDF = (returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  drawHeader(doc, "FACULTY REQUISITION MANUAL", "VENUE BOOKING, SPECIFICATIONS & GATE PASSES", "STANDARD USER", [15, 23, 42], [249, 115, 22]);

  doc.setFillColor(255, 247, 237);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(249, 115, 22);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(124, 45, 18);
  doc.text("🎓 Faculty & Event Coordinator Booking Guide", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(154, 52, 18);
  doc.text("Follow these simple steps to schedule campus venues, select technical setups, attach budgets,\nand track your approved Gate Passes.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Step #', 'Booking Phase', 'Step-by-Step Instructions']],
    body: [
      ['Step 1', 'Select Institute, Date & Time', 'Choose Institute (VSIT, VIT, VPT, VDT), select event date, and define start/end time including setup buffer.'],
      ['Step 2', 'Choose Venue & Verify Capacity', 'Select from available halls (Auditorium, M101, B105, Board Room). Venues below your attendee count are automatically disabled.'],
      ['Step 3', 'Configure Tech & Logistics Specs', 'Check required equipment (Projectors, Line Array Sound, Wireless Mics, Stage Lighting, Seating Layout).'],
      ['Step 4', 'Upload Budget / Approvals', 'Attach event budget PDF or approval letter for streamlined administrative clearance.'],
      ['Step 5', 'Sign & Submit Requisition', 'Apply digital signature on canvas and submit. Track approval progress under "My Bookings" and download your official Gate Pass PDF once approved!']
    ],
    theme: 'grid',
    headStyles: { fillColor: [124, 45, 18], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 20, fillColor: [255, 247, 237] },
      1: { fontStyle: 'bold', cellWidth: 45 }
    }
  });

  drawFooter(doc, 1, 1);

  if (returnBlob) return doc.output('blob');
  doc.save('VDT_Faculty_Requisition_Manual.pdf');
};
