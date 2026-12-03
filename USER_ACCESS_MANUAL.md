# Venue Booking & Event Operations Portal
## User Access & Role-Based Operational Manual

> **Published for**: Vidyalankar Dnyanpeeth Trust (VDT) & Partner Institutes (VSIT, VIT, VPT, VSB, VCP, VIIE).  
> **Developed by**: Vidyalankar School of Information Technology (VSIT).

---

## 1. Role Permission Matrix

The application enforces a multi-tier permission matrix. Each user account has dedicated capabilities suited to their operational role:

| Capability / Feature | Master Admin | Administrator | Moderator | Dept Head | Technician | Faculty / Staff |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Submit Venue Requisitions** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **View Public Events Calendar** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **View My Bookings & Gate Passes** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Moderator Initial Vetting & Endorsement** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Admin Final Seal & Digital Date Stamping** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Dispatch Tasks to Technicians** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **Accept / Update Task Work Orders** | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ |
| **Edit Verified Campus User Profiles** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Promote / Demote Admins & Moderators** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Launch UI Theme Studio (10s Live Preview)** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Sequential Gate Pass Number Generation** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 2. Role-by-Role Operational Guides

---

### 👑 1. Master Admin (Superuser)
* **Who it is**: System Principals and Designated IT Directors (`sujal.bhosle1@vsit.edu.in`, `asif.rampurawala@vsit.edu.in`).
* **Key Responsibilities**:
  1. **Privilege Delegation**: Assign and modify roles for all campus staff from the **Access Control Console**.
  2. **Theme Customization**: Access the **UI Theme Studio** to switch curated production color palettes or design custom institutional themes with a 10-second rollback safety timer.
  3. **Override Authorities**: Full capability to inspect, approve, reject, or reassign any venue requisition.

---

### 🛡️ 2. Administrator (`admin`)
* **Who it is**: Central Dean / Registrar Office personnel responsible for institutional clearances.
* **Operational Flow**:
  1. Open the **Admin Final Stamping & Seal Console**.
  2. Review the **Requirements Checklist** (Audio-visual, seating layout, electrical connections).
  3. Apply digital signature in the canvas and click **Verify Requirements & Approve Gate Pass**.
  4. System immediately downloads the official PDF Gate Pass with sequential tracking number and dispatches email notifications.
  5. Use the **Task Dispatcher** to delegate setup requirements to relevant departments.

---

### ⚖️ 3. Department Moderator (`moderator`)
* **Who it is**: Institute coordinators / Heads of Committees.
* **Operational Flow**:
  1. Open the **Moderator Verification Queue**.
  2. Inspect venue availability, guest headcount vs. venue capacity, and budget documents.
  3. Enter moderation notes, apply Moderator Digital Signature, and forward to Admin for final seal.

---

### 🏢 4. Department Head (`department_head`)
* **Who it is**: Heads of IT/AV, Electrical, Housekeeping, Security, and Hospitality departments.
* **Operational Flow**:
  1. Inspect approved and incoming event schedules.
  2. Click **Dispatch Task to Technician** on any booking.
  3. Assign specific technicians (e.g. AV technician for projector setup, Electrical technician for 3-phase power).
  4. Monitor live task resolution across the campus.

---

### 💻 5. Technician / Support Staff (`technician`)
* **Who it is**: AV technicians, Electrical technicians, Stage managers, Housekeeping leads.
* **Operational Flow**:
  1. Sign in with official staff email.
  2. Access the **Technician Tasks Inbox**.
  3. Review assigned bookings, venue locations, and required equipment.
  4. Change task status:
     - **In Progress**: When work has commenced.
     - **Completed**: When setup is verified and operational.
     - **Request Modification**: When additional equipment or time is required.
     - **Rejected**: If resource conflict exists (mandatory explanation note required).

---

### 🎓 6. Faculty / Applicant (`faculty`)
* **Who it is**: Faculty members, committee coordinators, and department staff booking campus venues.
* **Operational Flow**:
  1. **Step 1**: Open the **Booking Portal** and select Institute, Date, and Time Window.
  2. **Step 2**: Select Venue from the interactive database (seating capacity dynamically checked).
  3. **Step 3**: Configure Technical & Facility Requirements (Projector, Sound, Stage, Media Recording).
  4. **Step 4**: Upload Budget / Approval Document (if applicable).
  5. **Step 5**: Apply Faculty Signature and Submit.
  6. Track real-time progress under **My Bookings** and download approved stamped Gate Passes once cleared.

---

## 3. Dynamic Color Palette Studio Guide

1. Click **Theme Studio** in the header or admin panel.
2. Select any curated theme (**Solar Amber**, **Emerald Horizon**, **Electric Indigo**, **Crimson Titanium**, **Oceanic Azure**, **Obsidian Luxe**) or click **Custom Palette Builder** to input custom hex colors.
3. The UI immediately updates with full 3D visual styling.
4. A floating **10-Second Countdown Banner** appears:
   - Click **[Keep Theme]** to save permanently.
   - Click **[Revert Now]** to return to previous colors.
   - If no button is clicked within 10 seconds, the system automatically rolls back safely.

---
*Vidyalankar Dnyanpeeth Trust • User Access & Operational Manual*
