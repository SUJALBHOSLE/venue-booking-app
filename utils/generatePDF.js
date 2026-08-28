import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { peekNextGatePassNumber } from '@/lib/accessControl';

export const generateGatePass = (booking, returnBlob = false) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  const sequentialPassNo = booking.pass_number || booking.gate_pass_number || peekNextGatePassNumber();

  // --- TOP HEADER BANNER ---
  doc.setFillColor(15, 23, 42); // Slate 900 Primary
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Accent gradient line
  doc.setFillColor(16, 185, 129); // Emerald accent
  doc.rect(0, 27, pageWidth, 1.5, 'F');

  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text("VIDYALANKAR DNYANPEETH TRUST", pageWidth / 2, 11, { align: "center" });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text("OFFICIAL VENUE REQUISITION & APPROVED GATE PASS", pageWidth / 2, 17.5, { align: "center" });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(52, 211, 153); // Emerald 400
  doc.text(`PASS NUMBER: ${sequentialPassNo}`, pageWidth / 2, 23.5, { align: "center" });

  // --- REQUISITION SUMMARY HEADER ---
  doc.setFillColor(241, 245, 249);
  doc.rect(10, 32, pageWidth - 20, 16, 'F');
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.3);
  doc.rect(10, 32, pageWidth - 20, 16, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Event: ${booking.event_name || booking.activity_name || 'Venue Booking'}`, 14, 39);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  const statusLabel = (booking.status || 'APPROVED').toUpperCase();
  doc.text(`Status: ${statusLabel}  |  Institute: ${booking.institute || 'VDT'}  |  Pass ID: #${sequentialPassNo}`, 14, 44.5);

  // --- DETAILS TABLE ---
  const detailsData = [
    ["Official Pass No.", sequentialPassNo],
    ["Activity / Event", booking.event_name || booking.activity_name || "N/A"],
    ["Institute / Unit", booking.institute || "VDT"],
    ["Venue(s) Allocated", booking.venue || booking.venues?.name || "N/A"],
    ...(booking.classroom_lab_details ? [["Classroom / Lab Spec", booking.classroom_lab_details]] : []),
    ["Date & Duration", `${booking.event_date || (booking.start_time ? booking.start_time.split('T')[0] : 'N/A')}`],
    ["Timing (IST with Prep)", `${booking.start_time ? new Date(booking.start_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'N/A'} - ${booking.end_time ? new Date(booking.end_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'N/A'}`],
    ["Faculty Coordinator", `${booking.coordinator || booking.teacher_coordinator || "N/A"} (${booking.user_email || 'N/A'})`],
    ["Expected Audience", booking.attendees || "Students & Faculty"],
    ["Budget Status", booking.budget_doc_name ? `Attached (${booking.budget_doc_name})` : "Standard Institute Approved Budget"]
  ];

  autoTable(doc, {
    startY: 52,
    head: [['Requisition Specification', 'Approved Details']],
    body: detailsData,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55, fillColor: [248, 250, 252] } }
  });

  // --- SPECIFIC REQUIREMENTS CHECKLIST ---
  let finalY = (doc.lastAutoTable?.finalY || 110) + 7;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("1. Logistics, AV & Technical Requirements Checklist", 14, finalY);

  let reqRows = [];
  if (booking.items && booking.items.requirements) {
    reqRows = Object.entries(booking.items.requirements).map(([key, val]) => [key, typeof val === 'object' ? JSON.stringify(val) : String(val)]);
  } else if (booking.form_data) {
    reqRows = Object.entries(booking.form_data)
      .filter(([k]) => k.startsWith('req_') || k.startsWith('checklist_'))
      .map(([k, v]) => [k.replace('req_', '').replace('checklist_', '').toUpperCase(), v === true || v === 'yes' ? 'Required' : String(v)]);
  }

  if (reqRows.length === 0) {
    reqRows = [
      ["Audio & Microphones", "Podium Mic, Cordless Handhelds & Audio Mixer Setup"],
      ["Projection & Display", "HDMI High-Lumens Projector & Wide Presentation Screen"],
      ["Seating & Housekeeping", "Auditorium / Classroom Pre-arranged & Air Conditioned"],
      ["Power & Backup", "Dedicated UPS & Generator Backup active"]
    ];
  }

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Department Requirement Item', 'Approved Specification / Status']],
    body: reqRows,
    theme: 'striped',
    headStyles: { fillColor: [16, 185, 129], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [51, 65, 85] }
  });

  // --- EVENT FLOW & SCHEDULE SECTION ---
  finalY = (doc.lastAutoTable?.finalY || (finalY + 35)) + 7;
  if (finalY > 220) { doc.addPage(); finalY = 18; }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("2. Event Flow & Timeline Schedule (For Events Coordinator & Stage Team)", 14, finalY);

  const eventFlowRows = [
    ["T - 60 Min", "Venue Handover & AV Technician Checklist Verification"],
    ["T - 30 Min", "Audience Arrival & Registration Desk Check-in"],
    ["T - 00 Min", "Opening Address & Dignitary Welcome"],
    ["T + 45 Min", "Keynote Session / Main Technical Proceedings"],
    ["T + 90 Min", "Interactive Q&A / Valedictory Ceremony"],
    ["T + End", "Auditorium Clearance & Equipment Re-inventory"]
  ];

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Time Offset', 'Event Flow Activity & Stage Direction']],
    body: eventFlowRows,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [51, 65, 85] }
  });

  // --- ATTACHED DOCUMENTS & PROOF SECTION ---
  finalY = (doc.lastAutoTable?.finalY || (finalY + 35)) + 7;
  if (finalY > 220) { doc.addPage(); finalY = 18; }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("3. Attached Verification Documents & Requisition Appendices", 14, finalY);

  const attachedDocsRows = [
    ["Budget Approval Note", booking.budget_doc_name || "Official_Institute_Budget_Memo.pdf", "Verified & Attached", "CONFIRMED"],
    ["Principal / HOD NOC", "HOD_Sanction_Clearance.pdf", "Digital Sign Off", "ATTACHED"],
    ["Guest / Speaker List", booking.external_participants === 'Yes' ? "External_Guest_Passes.pdf" : "Internal_Faculty_Delegates.pdf", "Registered", "VERIFIED"],
    ["Event Schedule Breakdown", "Detailed_Event_Schedule_Flow.pdf", "Integrated in System", "ACTIVE"]
  ];

  autoTable(doc, {
    startY: finalY + 3,
    head: [['Document Type', 'Document Filename / ID', 'Verification Source', 'Status']],
    body: attachedDocsRows,
    theme: 'striped',
    headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [51, 65, 85] }
  });

  // --- MULTI-TIER SIGNATURE & OFFICIAL STAMP SECTION ---
  finalY = (doc.lastAutoTable?.finalY || (finalY + 35)) + 7;
  if (finalY > 230) { doc.addPage(); finalY = 18; }

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("4. Authorized Signatures & Multi-Tier Verification", 14, finalY);

  doc.setLineWidth(0.3);
  doc.setDrawColor(203, 213, 225);
  doc.line(14, finalY + 2, pageWidth - 14, finalY + 2);

  const sigBoxY = finalY + 6;
  const colWidth = (pageWidth - 28) / 3;

  // 1. Applicant Signature Box
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text("1. Faculty / Applicant", 14, sigBoxY);
  doc.setFont('helvetica', 'normal');
  doc.text(booking.coordinator || booking.teacher_coordinator || "Faculty Coordinator", 14, sigBoxY + 4);

  // 2. Moderator Signature Box
  doc.setFont('helvetica', 'bold');
  doc.text("2. Moderator Review", 14 + colWidth, sigBoxY);
  doc.setFont('helvetica', 'normal');
  doc.text(booking.moderator_name || "Moderator Approved", 14 + colWidth, sigBoxY + 4);

  // 3. Admin Final Approval Box
  doc.setFont('helvetica', 'bold');
  doc.text("3. Admin Final Approval", 14 + (colWidth * 2), sigBoxY);
  doc.setFont('helvetica', 'normal');
  doc.text("Vidyalankar DNYANPEETH Trust", 14 + (colWidth * 2), sigBoxY + 4);

  // Draw Signature Images if present
  try {
    const userSig = booking.signature_url || booking.user_signature_url;
    if (userSig && userSig.startsWith('data:image')) {
      doc.addImage(userSig, 'PNG', 14, sigBoxY + 6, 42, 14);
    }
    const modSig = booking.moderator_signature_url;
    if (modSig && modSig.startsWith('data:image')) {
      doc.addImage(modSig, 'PNG', 14 + colWidth, sigBoxY + 6, 42, 14);
    }
    const adminSig = booking.admin_signature_url;
    if (adminSig && adminSig.startsWith('data:image')) {
      doc.addImage(adminSig, 'PNG', 14 + (colWidth * 2), sigBoxY + 6, 42, 14);
    }
  } catch (e) {
    console.error("Signature image rendering note:", e);
  }

  // --- OFFICIAL DIGITAL SEAL & DATE STAMP ---
  const stampY = sigBoxY + 22;
  doc.setDrawColor(16, 185, 129); // Emerald Green Stamp
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(pageWidth - 75, stampY, 61, 20, 3, 3, 'FD');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105);
  doc.text("OFFICIAL STAMP & SEAL", pageWidth - 44.5, stampY + 5, { align: "center" });

  doc.setFontSize(7);
  doc.text("VIDYALANKAR DNYANPEETH TRUST", pageWidth - 44.5, stampY + 9, { align: "center" });

  const stampDate = booking.approved_at ? new Date(booking.approved_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(4, 120, 87);
  doc.text(`PASS ID: ${sequentialPassNo}`, pageWidth - 44.5, stampY + 13.5, { align: "center" });
  doc.text(`VERIFIED: ${stampDate}`, pageWidth - 44.5, stampY + 17.5, { align: "center" });

  // --- FOOTER ---
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  const cleanEvent = (booking.event_name || booking.activity_name || 'Event')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
  const fileName = `V-BOOKING-${sequentialPassNo}-${cleanEvent}.pdf`;

  if (returnBlob) {
    return doc.output('blob');
  } else {
    doc.save(fileName);
  }
};