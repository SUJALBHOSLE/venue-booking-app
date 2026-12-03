# Venue Booking Application & Resource Management System
## Technical Developer Manual (Production Architecture & Engineering Guide)

> **Target Platform**: Next.js (App Router), React 19, JavaScript (ES6+), Supabase PostgreSQL, Tailwind CSS + 3D Variable Theme Engine.  
> **Developed by**: Vidyalankar School of Information Technology (VSIT) Engineering Team.  
> **Environment**: Production Grade & Zero PII Leakage Compliant.

---

## 1. System Architecture Overview

The system is built on a high-concurrency client-server model engineered to eliminate latency and state discrepancies across administrative consoles and user portals.

```mermaid
graph TD
    A[Client User Interface] -->|Real-Time Custom Events| B[Local Reactive State Layer]
    B -->|State Sync & Storage Events| C[Cross-Tab Broadcast Channel]
    A -->|Async Mutation| D[Supabase Postgres DB & Auth]
    B -->|DOM Theme Injection| E[Dynamic 3D CSS Variable Engine]
    D -->|PostgreSQL Schema| F[Tables: Bookings, Users, Tasks]
    A -->|Task Dispatch Engine| G[Department Task Dispatcher]
    G -->|Status Updates| H[Technician Inbox & Resolution Flow]
```

### Core Architecture Pillars:
1. **Zero-Stale Real-Time Event Layer**: Implements browser-native `CustomEvent` (`vdt-roles-updated`, `vdt-profiles-updated`, `vdt-tasks-updated`, `vdt-theme-palette-applied`) plus `window.addEventListener('storage')` for instant cross-tab state synchronization without manual page refreshes.
2. **Deterministic Role-Based Access Control (RBAC)**: Multi-tiered permission hierarchy guaranteeing principle of least privilege.
3. **Dynamic 3D Color Palette & Theme Engine**: CSS custom properties coupled with a 10-second automatic rollback safety timer.
4. **End-to-End Task Dispatch & Tracking**: Department Head and Admin task delegation directly mapped to specific venues and event bookings.

---

## 2. Directory Structure

```
├── app/
│   ├── admin/
│   │   └── page.js                 # Standalone Master Admin & HOD Console
│   ├── my-bookings/
│   │   └── page.js                 # User Requisitions & Gate Pass History
│   ├── send-email/
│   │   └── route.js                # Serverless Email Notification Dispatcher
│   ├── globals.css                 # 3D Depth, Glassmorphism, Theme Tokens
│   ├── layout.js                   # Root Layout, Metadata & Providers
│   └── page.js                     # Main Portal, Interactive Calendar & Booking Form
├── components/
│   ├── DepartmentTaskModal.js      # Task Assignment & Status Review Modal
│   ├── InspectProtection.js        # DOM & Keybinding Safety Protection
│   ├── InteractiveCalendarWidget.js# Real-time Venue Scheduling Calendar
│   ├── LoginButton.js              # Azure AD / Supabase Authentication Control
│   ├── SignaturePad.js             # Canvas Digital Signing Component
│   ├── StaffOnboardingModal.js     # Department Staff First-Time Setup
│   ├── ThemeStudioModal.js         # Color Palette Configurator & 10s Revert Studio
│   └── ThemeToggle.js              # Light/Dark Theme Switcher
├── lib/
│   ├── accessControl.js            # RBAC Engine, Storage Handlers, Master Admin Check
│   ├── supabaseClient.js           # Supabase Initialization & Auth Client
│   └── themeManager.js             # Preset Palettes & DOM Style Injection
├── utils/
│   └── generatePDF.js              # Vector Gate Pass Generator (jspdf + autotable)
└── DEVELOPER_MANUAL.md             # This Document
```

---

## 3. RBAC & Access Control Engine (`lib/accessControl.js`)

### Role Hierarchy & Priority
1. **Master Admin (`isMasterAdmin: true`)**: Hardcoded immutable root accounts with superuser rights. Can promote/demote administrators and manage core system settings.
2. **Administrator (`admin`)**: Can verify all requirements, digitally stamp gate passes, dispatch tasks, and update user records.
3. **Moderator (`moderator`)**: Initial vetting, conflicting time resolution, budget document inspection.
4. **Department Head (`department_head`)**: Allocates department technicians and oversees logistical work orders.
5. **Technician (`technician` / `it_technician` / `fm_technician` / `media_technician`)**: Receives tasks, updates progress (in-progress, completed, rejected with reasons).
6. **Faculty / Standard User (`faculty`)**: Books venues, tracks application status, and downloads approved PDF gate passes.

### Instant Auto-Sync Pattern
Whenever roles or profiles change, an event is fired immediately:
```javascript
// Broadcast to active tab
window.dispatchEvent(new CustomEvent('vdt-roles-updated', { detail: { registry } }));

// Handled in components
useEffect(() => {
  const handleRolesUpdate = () => {
    setUserRolesRegistry(getUserRolesRegistry());
    setUserRole(resolveUserRole(currentUserEmail));
  };
  window.addEventListener('vdt-roles-updated', handleRolesUpdate);
  window.addEventListener('storage', (e) => {
    if (e.key === 'vdt_user_roles_registry') handleRolesUpdate();
  });
  return () => {
    window.removeEventListener('vdt-roles-updated', handleRolesUpdate);
  };
}, [currentUserEmail]);
```

---

## 4. Theme Studio & 10-Second Auto-Rollback Engine

Theme tokens are defined as CSS Variables in `globals.css` and injected dynamically at runtime by `lib/themeManager.js`:

```javascript
export const applyThemePaletteToDOM = (palette) => {
  const root = document.documentElement;
  root.style.setProperty('--brand-orange', palette.primary);
  root.style.setProperty('--brand-golden', palette.secondary);
  root.style.setProperty('--brand-primary', palette.primary);
  root.style.setProperty('--brand-secondary', palette.secondary);
  root.style.setProperty('--brand-accent', palette.accent);
  root.style.setProperty('--brand-glow', palette.glow);
  root.style.setProperty('--brand-bg-light', palette.bgLight);
  root.style.setProperty('--brand-bg-dark', palette.bgDark);
  root.style.setProperty('--brand-card-light', palette.cardLight);
  root.style.setProperty('--brand-card-dark', palette.cardDark);
};
```

### Safety 10-Second Rollback State Machine
- When an admin selects or customizes a theme, `countdown` is set to 10 seconds.
- If the admin clicks **[Keep Theme]**, the selection is committed to `localStorage`.
- If the admin clicks **[Revert Now]** or the timer reaches 0, the system automatically reverts to `savedPalette`.

---

## 5. Department Task Assignment & Workflow

Each booking can have one or more associated department tasks:

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Unique Task ID (`task-[timestamp]-[random]`) |
| `bookingId` | `string` | Foreign key referencing `bookings.id` |
| `department` | `string` | Target Department (`IT_AV`, `Electrical`, `Housekeeping`, `Events`, `Security`, etc.) |
| `assignedToEmail` | `string` | Registered technician's email |
| `status` | `enum` | `'assigned'`, `'in_progress'`, `'completed'`, `'modification_requested'`, `'rejected'` |
| `rejectionReason` | `string` | Mandatory note if technician rejects the task |
| `modificationNotes` | `string` | Instructions if setup requires modification |

---

## 6. Database Schema & Supabase Setup

### `bookings` Table Structure:
```sql
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_name TEXT NOT NULL,
    institute TEXT NOT NULL,
    coordinator TEXT NOT NULL,
    user_email TEXT NOT NULL,
    venue TEXT NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    attendees INTEGER NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    pass_number TEXT UNIQUE,
    admin_signature_url TEXT,
    moderator_signature_url TEXT,
    moderator_name TEXT,
    moderator_notes TEXT,
    rejection_reason TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 7. Security & Regulatory Compliance Check

- **GDPR / CCPA Safe**: Zero plaintext storage of raw credentials or external telemetry.
- **XSS & Injection Protection**: Strict input validation, parameterized database queries, and no `eval()` statements.
- **WCAG 2.1 AA**: Visual themes guarantee minimum 4.5:1 contrast for normal text and 3:1 for large display elements.

---
*Document Version: 2.1.0 • Vidyalankar Dnyanpeeth Trust • Engineering Manual*
