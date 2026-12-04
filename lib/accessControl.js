import { supabase } from './supabaseClient.js';
import { clearFallbackAuthSession } from './authFallback.js';

export const HARDCODED_MASTER_ADMINS = [
  'sujal.bhosle1@vsit.edu.in',
  'asif.rampurawala@vsit.edu.in',
  'media.admin@vsit.edu.in',
  'admin@vsit.edu.in'
];

export const ROLE_OPTIONS = [
  { value: 'faculty', label: 'Faculty (Standard Booking)' },
  { value: 'moderator', label: 'Moderator (Review & Endorse)' },
  { value: 'department_head', label: 'Department Head (Task Dispatch)' },
  { value: 'technician', label: 'Technician (Assigned Tasks)' },
  { value: 'it_technician', label: 'IT Department Technician' },
  { value: 'fm_technician', label: 'FM Department Technician' },
  { value: 'media_technician', label: 'Media Department Technician' },
  { value: 'events_incharge', label: 'Events Incharge (Event Flow)' },
  { value: 'admin', label: 'Admin (Full System Control)' }
];

export const normalizeAccessEmail = (identifier) => {
  const clean = (identifier || '').trim().toLowerCase();
  if (!clean) return '';
  return clean.includes('@') ? clean : `${clean}@vsit.edu.in`;
};

export const DEPARTMENTS = [
  { id: 'IT_AV', name: 'IT & Audio-Visual Support', icon: '💻' },
  { id: 'Electrical', name: 'Electrical & Power Supply', icon: '⚡' },
  { id: 'Housekeeping', name: 'Housekeeping & Seating Layout', icon: '🧹' },
  { id: 'Security', name: 'Security & Campus Gate Control', icon: '🛡️' },
  { id: 'Estate', name: 'Estate & Infrastructure', icon: '🏢' },
  { id: 'Catering', name: 'Catering & Hospitality', icon: '☕' },
  { id: 'Events', name: 'Events Management & Coordination', icon: '🎪' }
];

// Production Clean Initial Roles: Verified Master Admins Bootstrap
export const INITIAL_USER_ROLES = {
  'sujal.bhosle1@vsit.edu.in': { 
    role: 'admin', 
    name: 'Sujal Bhosle (Master Admin)', 
    email: 'sujal.bhosle1@vsit.edu.in', 
    isMasterAdmin: true, 
    department: 'IT_AV', 
    addedAt: '2026-08-20' 
  },
  'asif.rampurawala@vsit.edu.in': { 
    role: 'admin', 
    name: 'Dr. Asif Rampurawala (Master Admin)', 
    email: 'asif.rampurawala@vsit.edu.in', 
    isMasterAdmin: true, 
    department: 'Events', 
    addedAt: '2026-08-20' 
  },
  'media.admin@vsit.edu.in': {
    role: 'admin',
    name: 'VSIT Media & Venue Admin',
    email: 'media.admin@vsit.edu.in',
    isMasterAdmin: true,
    department: 'Events',
    addedAt: '2026-08-20'
  },
  'admin@vsit.edu.in': {
    role: 'admin',
    name: 'System Administrator',
    email: 'admin@vsit.edu.in',
    isMasterAdmin: true,
    department: 'IT_AV',
    addedAt: '2026-08-20'
  }
};

const ROLES_STORAGE_KEY = 'vdt_user_roles_registry';
const PROFILES_STORAGE_KEY = 'vdt_user_profiles_registry';
const TASKS_STORAGE_KEY = 'vdt_dept_tasks_registry';
const GATE_PASS_SEQUENCE_KEY = 'vdt_gate_pass_sequence_num';

export const isMasterAdmin = (email) => {
  if (!email) return false;
  const cleanEmail = normalizeAccessEmail(email);
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) return true;
  const registry = getUserRolesRegistry();
  return registry[cleanEmail]?.isMasterAdmin === true || registry[cleanEmail]?.role === 'master_admin';
};

export const canModifyRole = (actorEmail, targetEmail) => {
  if (!actorEmail) return false;
  const cleanActor = normalizeAccessEmail(actorEmail);
  const cleanTarget = normalizeAccessEmail(targetEmail);
  if (HARDCODED_MASTER_ADMINS.includes(cleanTarget)) {
    return false; // Hardcoded Master Admins cannot be demoted or deleted
  }
  if (isMasterAdmin(cleanActor)) return true;
  if (resolveUserRole(cleanActor) !== 'admin') return false;
  const targetRole = resolveUserRole(cleanTarget);
  const targetIsMaster = isMasterAdmin(cleanTarget);
  if (targetIsMaster || targetRole === 'admin') return false;
  return true;
};

export const getUserRolesRegistry = () => {
  if (typeof window === 'undefined') return INITIAL_USER_ROLES;
  try {
    const saved = localStorage.getItem(ROLES_STORAGE_KEY) || sessionStorage.getItem(ROLES_STORAGE_KEY);
    if (saved) {
      return { ...JSON.parse(saved), ...INITIAL_USER_ROLES };
    }
  } catch (e) {
    console.error("Error reading roles registry:", e);
  }
  return INITIAL_USER_ROLES;
};

export const saveUserRolesRegistry = (registry) => {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(registry);
    localStorage.setItem(ROLES_STORAGE_KEY, serialized);
    sessionStorage.setItem(ROLES_STORAGE_KEY, serialized);
    // Instant Live Event Broadcast
    window.dispatchEvent(new CustomEvent('vdt-roles-updated', { detail: { registry } }));
  } catch (e) {
    console.error("Error saving roles registry:", e);
  }
};

export const resolveUserRole = (email) => {
  if (!email) return 'faculty';
  const cleanEmail = normalizeAccessEmail(email);
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) return 'admin';
  const registry = getUserRolesRegistry();
  if (registry[cleanEmail]?.role) {
    return registry[cleanEmail].role;
  }
  return 'faculty';
};

export const getUserDepartment = (email) => {
  if (!email) return null;
  const cleanEmail = normalizeAccessEmail(email);
  const registry = getUserRolesRegistry();
  return registry[cleanEmail]?.department || null;
};

const syncActiveSessionRoleIfMatching = (cleanEmail, nextRole) => {
  if (typeof window === 'undefined') return;
  try {
    const activeEmail = (sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || '').trim().toLowerCase();
    if (activeEmail && activeEmail === cleanEmail) {
      sessionStorage.setItem('userRole', nextRole);
      localStorage.setItem('userRole', nextRole);
      const rawFallback = sessionStorage.getItem('vsit_auth_session') || localStorage.getItem('vsit_auth_session');
      if (rawFallback) {
        try {
          const parsed = JSON.parse(rawFallback);
          const updatedSession = JSON.stringify({ ...parsed, role: nextRole });
          localStorage.setItem('vsit_auth_session', updatedSession);
          localStorage.setItem('vdt_auth_session', updatedSession);
          sessionStorage.setItem('vsit_auth_session', updatedSession);
          sessionStorage.setItem('vdt_auth_session', updatedSession);
        } catch {}
      }
      window.dispatchEvent(new CustomEvent('vdt-auth-change', { detail: { userEmail: cleanEmail, userRole: nextRole } }));
    }
  } catch {}
};

const inferDepartmentFromRole = (role) => {
  if (role === 'it_technician') return 'IT_AV';
  if (role === 'fm_technician') return 'Estate';
  if (role === 'media_technician' || role === 'events_incharge') return 'Events';
  return null;
};

export const setUserRoleRights = (email, role, name = '', isMaster = false, department = null) => {
  if (!email) return getUserRolesRegistry();
  const cleanEmail = normalizeAccessEmail(email);
  const registry = getUserRolesRegistry();
  const isHardcodedMaster = HARDCODED_MASTER_ADMINS.includes(cleanEmail);
  const normalizedRole = isHardcodedMaster ? 'admin' : (role || 'faculty').trim().toLowerCase();
  const isMasterComputed = isMaster || isHardcodedMaster;
  const existingEntry = registry[cleanEmail] || {};
  const resolvedName = (name || '').trim() || existingEntry.name || cleanEmail.split('@')[0];
  const resolvedDept = department || existingEntry.department || inferDepartmentFromRole(normalizedRole);

  const updated = {
    ...registry,
    [cleanEmail]: {
      email: cleanEmail,
      role: normalizedRole,
      name: resolvedName,
      isMasterAdmin: isMasterComputed,
      department: resolvedDept,
      updatedAt: new Date().toISOString().split('T')[0]
    }
  };
  saveUserRolesRegistry(updated);
  syncActiveSessionRoleIfMatching(cleanEmail, normalizedRole);

  // Sync ACL update to Supabase in background (if user_roles / portal_users tables exist)
  if (typeof window !== 'undefined') {
    (async () => {
      try {
        await supabase.from('user_roles').upsert({
          email: cleanEmail,
          role: normalizedRole,
          name: resolvedName,
          is_master_admin: isMasterComputed,
          department: resolvedDept,
          updated_at: new Date().toISOString()
        }, { onConflict: 'email' });
      } catch {}
      try {
        await supabase.from('portal_users').update({
          role: normalizedRole,
          updated_at: new Date().toISOString()
        }).eq('email', cleanEmail);
      } catch {}
    })();
  }

  return updated;
};

export const removeUserRoleRights = (email) => {
  if (!email) return getUserRolesRegistry();
  const cleanEmail = normalizeAccessEmail(email);
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) {
    console.warn("Cannot remove hardcoded Master Admin");
    return getUserRolesRegistry();
  }
  const registry = getUserRolesRegistry();
  const updated = { ...registry };
  delete updated[cleanEmail];
  saveUserRolesRegistry(updated);
  syncActiveSessionRoleIfMatching(cleanEmail, 'faculty');

  if (typeof window !== 'undefined') {
    (async () => {
      try {
        await supabase.from('user_roles').delete().eq('email', cleanEmail);
      } catch {}
      try {
        await supabase.from('portal_users').update({
          role: 'faculty',
          updated_at: new Date().toISOString()
        }).eq('email', cleanEmail);
      } catch {}
    })();
  }

  return updated;
};

/**
 * Pulls ACL entries from Supabase (`user_roles` / `portal_users`) and merges into local registry.
 */
export const syncUserRolesFromSupabase = async () => {
  if (typeof window === 'undefined') return getUserRolesRegistry();
  const current = getUserRolesRegistry();
  let changed = false;
  const merged = { ...current };

  try {
    const { data, error } = await supabase.from('user_roles').select('*');
    if (!error && Array.isArray(data)) {
      data.forEach(row => {
        const cleanEmail = normalizeAccessEmail(row.email);
        if (!cleanEmail || HARDCODED_MASTER_ADMINS.includes(cleanEmail)) return;
        const remoteRole = (row.role || 'faculty').toLowerCase();
        if (!merged[cleanEmail] || merged[cleanEmail].role !== remoteRole) {
          merged[cleanEmail] = {
            email: cleanEmail,
            role: remoteRole,
            name: row.name || merged[cleanEmail]?.name || cleanEmail.split('@')[0],
            isMasterAdmin: row.is_master_admin === true,
            department: row.department || merged[cleanEmail]?.department || null,
            updatedAt: (row.updated_at || new Date().toISOString()).split('T')[0]
          };
          changed = true;
        }
      });
    }
  } catch {}

  if (changed) {
    saveUserRolesRegistry({ ...merged, ...INITIAL_USER_ROLES });
    const activeEmail = (sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || '').trim().toLowerCase();
    if (activeEmail) {
      syncActiveSessionRoleIfMatching(activeEmail, resolveUserRole(activeEmail));
    }
  }
  return getUserRolesRegistry();
};

export const getAllUserProfiles = () => {
  if (typeof window === 'undefined') return {};
  try {
    const saved = localStorage.getItem(PROFILES_STORAGE_KEY) || sessionStorage.getItem(PROFILES_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error("Error reading profiles registry:", e);
  }
  return {};
};

export const getUserProfile = (email) => {
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();
  const profiles = getAllUserProfiles();
  return profiles[cleanEmail] || null;
};

export const saveUserProfile = (email, profileData) => {
  if (!email || !profileData) return;
  const cleanEmail = email.trim().toLowerCase();
  const profiles = getAllUserProfiles();
  const updated = {
    ...profiles,
    [cleanEmail]: {
      ...profileData,
      email: cleanEmail,
      isCompleted: true,
      isLocked: true,
      updatedAt: new Date().toISOString()
    }
  };
  try {
    const serialized = JSON.stringify(updated);
    localStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    sessionStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    // Instant Live Event Broadcast
    window.dispatchEvent(new CustomEvent('vdt-profiles-updated', { detail: { profiles: updated } }));
  } catch (e) {
    console.error("Error saving profile:", e);
  }
  return updated[cleanEmail];
};

export const adminUpdateUserProfile = (email, updatedProfileData) => {
  if (!email || !updatedProfileData) return;
  const cleanEmail = email.trim().toLowerCase();
  const profiles = getAllUserProfiles();
  const updated = {
    ...profiles,
    [cleanEmail]: {
      ...profiles[cleanEmail],
      ...updatedProfileData,
      email: cleanEmail,
      updatedByAdminAt: new Date().toISOString()
    }
  };
  try {
    const serialized = JSON.stringify(updated);
    localStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    sessionStorage.setItem(PROFILES_STORAGE_KEY, serialized);
    // Instant Live Event Broadcast
    window.dispatchEvent(new CustomEvent('vdt-profiles-updated', { detail: { profiles: updated } }));
  } catch (e) {
    console.error("Error updating profile by admin:", e);
  }
  return updated;
};

export const getTechniciansByDepartment = (departmentId) => {
  const registry = getUserRolesRegistry();
  return Object.values(registry).filter(
    user => (user.role === 'technician' || user.role === 'it_technician' || user.role === 'fm_technician' || user.role === 'media_technician') && 
            (!departmentId || user.department === departmentId)
  );
};

// --- DEPARTMENT TASK DISPATCH & EXCEPTION MANAGEMENT ---

export const getDepartmentTasks = () => {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(TASKS_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error("Error reading dept tasks:", e);
  }
  return [];
};

export const saveDepartmentTasks = (tasks) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    window.dispatchEvent(new CustomEvent('vdt-tasks-updated', { detail: { tasks } }));
  } catch (e) {
    console.error("Error saving dept tasks:", e);
  }
};

export const createDepartmentTask = ({
  bookingId,
  eventName,
  venue,
  eventDate,
  department,
  assignedBy,
  assignedToEmail,
  assignedToName,
  taskTitle,
  taskDescription,
  dueTime
}) => {
  const tasks = getDepartmentTasks();
  const newTask = {
    id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    bookingId,
    eventName,
    venue,
    eventDate,
    department,
    assignedBy,
    assignedToEmail,
    assignedToName: assignedToName || assignedToEmail,
    taskTitle,
    taskDescription,
    dueTime: dueTime || null,
    status: 'assigned', // 'assigned' | 'in_progress' | 'completed' | 'modification_requested' | 'rejected'
    rejectionReason: '',
    modificationNotes: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const updated = [newTask, ...tasks];
  saveDepartmentTasks(updated);
  return newTask;
};

export const updateDepartmentTaskStatus = (taskId, status, extraNotes = '') => {
  const tasks = getDepartmentTasks();
  const updated = tasks.map(t => {
    if (t.id === taskId) {
      const isReject = status === 'rejected';
      const isModify = status === 'modification_requested';
      return {
        ...t,
        status,
        ...(isReject ? { rejectionReason: extraNotes } : {}),
        ...(isModify ? { modificationNotes: extraNotes } : {}),
        ...(status === 'completed' ? { completedAt: new Date().toISOString() } : {}),
        updatedAt: new Date().toISOString()
      };
    }
    return t;
  });
  saveDepartmentTasks(updated);
  return updated;
};

// --- SEQUENTIAL GATE PASS NUMBER GENERATION ---

export const getNextGatePassNumber = () => {
  if (typeof window === 'undefined') return 'VDT-GP-2026-00001';
  try {
    const current = parseInt(localStorage.getItem(GATE_PASS_SEQUENCE_KEY) || '0', 10);
    const next = current + 1;
    localStorage.setItem(GATE_PASS_SEQUENCE_KEY, String(next));
    const year = new Date().getFullYear();
    const formatted = `VDT-GP-${year}-${String(next).padStart(5, '0')}`;
    return formatted;
  } catch (e) {
    return `VDT-GP-${new Date().getFullYear()}-00001`;
  }
};

export const peekNextGatePassNumber = () => {
  if (typeof window === 'undefined') return 'VDT-GP-2026-00001';
  try {
    const current = parseInt(localStorage.getItem(GATE_PASS_SEQUENCE_KEY) || '0', 10);
    const year = new Date().getFullYear();
    return `VDT-GP-${year}-${String(current + 1).padStart(5, '0')}`;
  } catch (e) {
    return `VDT-GP-${new Date().getFullYear()}-00001`;
  }
};

/**
 * Complete and thorough session sign-out
 */
export const performCompleteLogout = async () => {
  try {
    await supabase.auth.signOut({ scope: 'local' });
    await supabase.auth.signOut();
  } catch (e) {
    console.warn("Supabase signOut error:", e);
  }
  if (typeof window !== 'undefined') {
    clearFallbackAuthSession();
    window.sessionStorage.clear();
    window.localStorage.removeItem('userRole');
    window.localStorage.removeItem('userEmail');
    window.localStorage.removeItem('vdt_auth_session_token');
    
    // Wipe Supabase tokens from localStorage
    Object.keys(window.localStorage).forEach(key => {
      if (key.startsWith('sb-') || key.includes('auth') || key.includes('token')) {
        window.localStorage.removeItem(key);
      }
    });

    // Wipe cookies
    document.cookie.split(";").forEach((c) => {
      document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
    });

    window.dispatchEvent(new CustomEvent('vdt-auth-change', { detail: { userEmail: '', userRole: null } }));
    window.location.href = window.location.origin;
  }
};
