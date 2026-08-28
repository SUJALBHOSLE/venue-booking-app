import { supabase } from './supabaseClient';

export const HARDCODED_MASTER_ADMINS = [
  'sujal.bhosle1@vsit.edu.in',
  'asif.rampurawala@vsit.edu.in'
];

export const DEPARTMENTS = [
  { id: 'IT_AV', name: 'IT & Audio-Visual Support', icon: '💻' },
  { id: 'Electrical', name: 'Electrical & Power Supply', icon: '⚡' },
  { id: 'Housekeeping', name: 'Housekeeping & Seating Layout', icon: '🧹' },
  { id: 'Security', name: 'Security & Campus Gate Control', icon: '🛡️' },
  { id: 'Estate', name: 'Estate & Infrastructure', icon: '🏢' },
  { id: 'Catering', name: 'Catering & Hospitality', icon: '☕' },
  { id: 'Events', name: 'Events Management & Coordination', icon: '🎪' }
];

export const INITIAL_USER_ROLES = {
  'sujal.bhosle1@vsit.edu.in': { role: 'admin', name: 'Sujal Bhosle (Master Admin)', email: 'sujal.bhosle1@vsit.edu.in', isMasterAdmin: true, department: 'IT_AV', addedAt: '2026-08-20' },
  'asif.rampurawala@vsit.edu.in': { role: 'admin', name: 'Dr. Asif Rampurawala (Master Admin)', email: 'asif.rampurawala@vsit.edu.in', isMasterAdmin: true, department: 'Events', addedAt: '2026-08-20' },
  'sujal.bhosle@vsit.edu.in': { role: 'moderator', name: 'Sujal Bhosle (Moderator)', email: 'sujal.bhosle@vsit.edu.in', isMasterAdmin: false, department: 'IT_AV', addedAt: '2026-08-20' },
  'media.admin@vsit.edu.in': { role: 'moderator', name: 'Media Admin (Moderator)', email: 'media.admin@vsit.edu.in', isMasterAdmin: false, department: 'Events', addedAt: '2026-08-20' },
  'hod.it@vsit.edu.in': { role: 'department_head', name: 'Prof. IT Dept Head', email: 'hod.it@vsit.edu.in', isMasterAdmin: false, department: 'IT_AV', addedAt: '2026-08-20' },
  'hod.estate@vsit.edu.in': { role: 'department_head', name: 'Estate Head', email: 'hod.estate@vsit.edu.in', isMasterAdmin: false, department: 'Estate', addedAt: '2026-08-20' },
  'tech.av1@vsit.edu.in': { role: 'technician', name: 'Ramesh (AV Lead Tech)', email: 'tech.av1@vsit.edu.in', isMasterAdmin: false, department: 'IT_AV', addedAt: '2026-08-20' },
  'tech.elec1@vsit.edu.in': { role: 'technician', name: 'Suresh (Electrical Tech)', email: 'tech.elec1@vsit.edu.in', isMasterAdmin: false, department: 'Electrical', addedAt: '2026-08-20' },
  'events.lead@vsit.edu.in': { role: 'events_incharge', name: 'Events In-Charge', email: 'events.lead@vsit.edu.in', isMasterAdmin: false, department: 'Events', addedAt: '2026-08-20' }
};

const ROLES_STORAGE_KEY = 'vdt_user_roles_registry';
const PROFILES_STORAGE_KEY = 'vdt_user_profiles_registry';
const TASKS_STORAGE_KEY = 'vdt_dept_tasks_registry';
const GATE_PASS_SEQUENCE_KEY = 'vdt_gate_pass_sequence_num';

export const isMasterAdmin = (email) => {
  if (!email) return false;
  const cleanEmail = email.trim().toLowerCase();
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) return true;
  const registry = getUserRolesRegistry();
  return registry[cleanEmail]?.isMasterAdmin === true || registry[cleanEmail]?.role === 'master_admin';
};

export const canModifyRole = (actorEmail, targetEmail) => {
  if (!actorEmail) return false;
  if (isMasterAdmin(actorEmail)) return true;
  const targetRole = resolveUserRole(targetEmail);
  const targetIsMaster = isMasterAdmin(targetEmail);
  if (targetIsMaster || targetRole === 'admin') return false;
  return true;
};

export const getUserRolesRegistry = () => {
  if (typeof window === 'undefined') return INITIAL_USER_ROLES;
  try {
    const saved = localStorage.getItem(ROLES_STORAGE_KEY) || sessionStorage.getItem(ROLES_STORAGE_KEY);
    if (saved) {
      return { ...INITIAL_USER_ROLES, ...JSON.parse(saved) };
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
  } catch (e) {
    console.error("Error saving roles registry:", e);
  }
};

export const resolveUserRole = (email) => {
  if (!email) return 'faculty';
  const cleanEmail = email.trim().toLowerCase();
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) return 'admin';
  const registry = getUserRolesRegistry();
  if (registry[cleanEmail]) {
    return registry[cleanEmail].role;
  }
  return 'faculty';
};

export const getUserDepartment = (email) => {
  if (!email) return null;
  const cleanEmail = email.trim().toLowerCase();
  const registry = getUserRolesRegistry();
  return registry[cleanEmail]?.department || null;
};

export const setUserRoleRights = (email, role, name = '', isMaster = false, department = null) => {
  if (!email) return;
  const cleanEmail = email.trim().toLowerCase();
  const registry = getUserRolesRegistry();
  const isMasterComputed = isMaster || HARDCODED_MASTER_ADMINS.includes(cleanEmail);
  const updated = {
    ...registry,
    [cleanEmail]: {
      email: cleanEmail,
      role: role.toLowerCase(),
      name: name || cleanEmail.split('@')[0],
      isMasterAdmin: isMasterComputed,
      department: department || registry[cleanEmail]?.department || null,
      updatedAt: new Date().toISOString().split('T')[0]
    }
  };
  saveUserRolesRegistry(updated);
  return updated;
};

export const removeUserRoleRights = (email) => {
  if (!email) return;
  const cleanEmail = email.trim().toLowerCase();
  if (HARDCODED_MASTER_ADMINS.includes(cleanEmail)) {
    console.warn("Cannot remove hardcoded Master Admin");
    return getUserRolesRegistry();
  }
  const registry = getUserRolesRegistry();
  const updated = { ...registry };
  delete updated[cleanEmail];
  saveUserRolesRegistry(updated);
  return updated;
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
  } catch (e) {
    console.error("Error updating profile by admin:", e);
  }
  return updated;
};

export const getTechniciansByDepartment = (departmentId) => {
  const registry = getUserRolesRegistry();
  return Object.values(registry).filter(
    user => user.role === 'technician' && (!departmentId || user.department === departmentId)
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
