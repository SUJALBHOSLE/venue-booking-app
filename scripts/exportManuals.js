// Node script to export all official manuals as downloadable PDF files into public/manuals
const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');
const autoTable = require('jspdf-autotable').default || require('jspdf-autotable');

const outputDir = path.join(__dirname, '..', 'public', 'manuals');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

console.log('Generating official graphical manuals for all access roles & developer...');

// Helper
function setupDoc(title, subtitle, badgeText, primaryColor, accentColor) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(0, 27, pageWidth, 1.5, 'F');

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text("VIDYALANKAR DNYANPEETH TRUST (VDT)", pageWidth / 2, 10.5, { align: "center" });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(subtitle, pageWidth / 2, 16.5, { align: "center" });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.text(title + " • " + badgeText, pageWidth / 2, 22.5, { align: "center" });

  return doc;
}

function addFooter(doc) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text("Developed by Vidyalankar School of Information Technology (VSIT) • Official Operations Guide", 14, pageHeight - 7);
  doc.text("Page 1 of 1", pageWidth - 14, pageHeight - 7, { align: 'right' });
}

// 1. Developer Manual
{
  const doc = setupDoc("DEVELOPER TECHNICAL MANUAL", "SYSTEM ARCHITECTURE, RBAC & REAL-TIME EVENT BUS", "ENGINEERING SPEC", [15, 23, 42], [99, 102, 241]);
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'F');
  doc.setDrawColor(99, 102, 241);
  doc.roundedRect(14, 34, pageWidth - 28, 20, 2, 2, 'S');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 27, 75);
  doc.text("1. Core Engineering & Multi-Tab Synchronization Architecture", 18, 41);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text("Built with Next.js App Router, JavaScript, Supabase PostgreSQL, and Reactive CustomEvent bus.\nProvides zero-latency multi-tab sync, 10s auto-revert Theme Studio, and secure RBAC access tiers.", 18, 46.5);

  autoTable(doc, {
    startY: 58,
    head: [['Module / Layer', 'File Location', 'Core Responsibilities']],
    body: [
      ['RBAC & Access Control', 'lib/accessControl.js', 'Role verification, Master Admin superuser check, cross-tab event dispatching.'],
      ['Dynamic Theme Studio', 'lib/themeManager.js', 'DOM CSS variable injection (--brand-orange, --brand-glow), 10s auto-rollback.'],
      ['Admin Console & HOD Hub', 'app/admin/page.js', 'Requisition stamping, user role delegation, department task dispatcher.'],
      ['Main Portal & Booking Form', 'app/page.js', 'Multi-step booking wizard, interactive calendar, live conflict detection.'],
      ['Vector PDF Gate Pass Engine', 'utils/generatePDF.js', 'Official stamped gate pass PDF generation with sequential pass numbering.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 27, 75], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 45, fillColor: [248, 250, 252] }, 1: { fontStyle: 'italic', cellWidth: 48, textColor: [99, 102, 241] } }
  });

  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Developer_Technical_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 2. Master Admin Manual
{
  const doc = setupDoc("MASTER ADMIN OPERATIONAL MANUAL", "SUPERUSER CONTROLS, ROLE DELEGATION & THEME STUDIO", "SUPERUSER LEVEL", [15, 23, 42], [245, 158, 11]);
  autoTable(doc, {
    startY: 38,
    head: [['Step #', 'Operation / Action', 'Step-by-Step Instructions & Safeguards']],
    body: [
      ['Step 1', 'Granting / Revoking Role Rights', 'Navigate to Access Control tab. Enter official Outlook email, choose role tier and submit. Rights propagate instantly across all active browser sessions.'],
      ['Step 2', 'Theme Studio & Color Customization', 'Click "Theme Studio" button in header. Select curated palettes or build custom hex palettes with 10-second automatic rollback protection.'],
      ['Step 3', 'Pre-Approval Checklist Inspection', 'In Requisitions tab, verify mandatory requirements (Projector, AC, Seating, Mics) prior to digital stamping.'],
      ['Step 4', 'Digital Stamping & Gate Pass Issuance', 'Sign with canvas signature tool and click "Verify & Approve Gate Pass". System issues official sequential pass ID and downloads PDF.'],
      ['Step 5', 'Task Dispatch & Oversight', 'Dispatch specialized tasks to AV, Electrical, or Logistics teams and track resolution in real time.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [180, 83, 9], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [254, 243, 199] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Master_Admin_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 3. Administrator Manual
{
  const doc = setupDoc("ADMINISTRATOR OPERATIONAL MANUAL", "REQUISITION VETTING, DIGITAL STAMPING & DISPATCH", "LEVEL 2 ADMIN", [15, 23, 42], [16, 185, 129]);
  autoTable(doc, {
    startY: 38,
    head: [['Step #', 'Action Item', 'Detailed Operational Instructions']],
    body: [
      ['Step 1', 'Review Pending Requisitions', 'Open the Admin Console (/admin). Filter by Pending status to review incoming requests forwarded by Department Moderators.'],
      ['Step 2', 'Inspect Requirements & Budgets', 'Verify venue capacity against requested attendees. Inspect attached budget documents and verify requirements checklist.'],
      ['Step 3', 'Affix Digital Signature & Seal', 'Provide your official digital signature in the canvas pad. Click "Verify Requirements & Approve Gate Pass" to seal the pass.'],
      ['Step 4', 'Dispatch Department Work Orders', 'Click "Dispatch Task to Technician" on the booking. Assign specific technicians with due dates and instructions.'],
      ['Step 5', 'Monitor Execution & Exceptions', 'Review task statuses (In Progress, Completed, Modification Requested). Resolve any exception notes before event start.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [236, 253, 245] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Administrator_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 4. Moderator Manual
{
  const doc = setupDoc("MODERATOR OPERATIONAL MANUAL", "INITIAL APPLICATION VETTING & ENDORSEMENT", "LEVEL 3 MODERATOR", [15, 23, 42], [59, 130, 246]);
  autoTable(doc, {
    startY: 38,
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
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [239, 246, 255] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Moderator_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 5. Department Head Manual
{
  const doc = setupDoc("DEPARTMENT HEAD OPERATIONAL MANUAL", "LOGISTICS, TECHNICIAN DISPATCH & OVERSIGHT", "LEVEL 4 DEPT HEAD", [15, 23, 42], [147, 51, 234]);
  autoTable(doc, {
    startY: 38,
    head: [['Step #', 'Department Workflow', 'Instructions for Department Heads']],
    body: [
      ['Step 1', 'Inspect Approved Requisitions', 'Open the Department Dispatch tab to inspect approved events requiring technical or logistical support.'],
      ['Step 2', 'Assign Qualified Technicians', 'Select the target department (IT/AV, Electrical, Housekeeping, Events) and choose a registered technician from the dropdown.'],
      ['Step 3', 'Specify Detailed Instructions', 'Define precise equipment requirements (e.g. 2 Wireless Mics, HDMI Projector, 3-Phase Power) and due time.'],
      ['Step 4', 'Monitor Resolution & Handle Exceptions', 'Track technician progress. If a technician requests modification or rejects a task, reassign or update requirements promptly.']
    ],
    theme: 'grid',
    headStyles: { fillColor: [88, 28, 135], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [250, 245, 255] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Department_Head_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 6. Technician Manual
{
  const doc = setupDoc("TECHNICIAN OPERATIONAL MANUAL", "WORK ORDERS, TASK EXECUTION & STATUS REPORTING", "LEVEL 5 SUPPORT", [15, 23, 42], [99, 102, 241]);
  autoTable(doc, {
    startY: 38,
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
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [238, 242, 255] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Technician_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

// 7. Faculty Requisition Manual
{
  const doc = setupDoc("FACULTY REQUISITION MANUAL", "VENUE BOOKING, SPECIFICATIONS & GATE PASSES", "STANDARD USER", [15, 23, 42], [249, 115, 22]);
  autoTable(doc, {
    startY: 38,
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
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 20, fillColor: [255, 247, 237] }, 1: { fontStyle: 'bold', cellWidth: 45 } }
  });
  addFooter(doc);
  fs.writeFileSync(path.join(outputDir, 'Faculty_Manual.pdf'), Buffer.from(doc.output('arraybuffer')));
}

console.log('✅ Successfully exported all 7 graphical PDF manuals into public/manuals!');
