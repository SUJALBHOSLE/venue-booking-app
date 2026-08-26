import { supabase } from './supabaseClient';

export const HARDCODED_MASTER_ADMINS = [
  'sujal.bhosle1@vsit.edu.in',
  'asif.rampurawala@vsit.edu.in'
];

export const INITIAL_USER_ROLES = {
  'sujal.bhosle1@vsit.edu.in': { role: 'admin', name: 'Sujal Bhosle (Master Admin)', email: 'sujal.bhosle1@vsit.edu.in', isMasterAdmin: true, addedAt: '2026-08-20' },
  'asif.rampurawala@vsit.edu.in': { role: 'admin', name: 'Dr. Asif Rampurawala (Master Admin)', email: 'asif.rampurawala@vsit.edu.in', isMasterAdmin: true, addedAt: '2026-08-20' },
  'sujal.bhosle@vsit.edu.in': { role: 'moderator', name: 'Sujal Bhosle (Moderator)', email: 'sujal.bhosle@vsit.edu.in', isMasterAdmin: false, addedAt: '2026-08-20' },
  'media.admin@vsit.edu.in': { role: 'moderator', name: 'Media Admin (Moderator)', email: 'media.admin@vsit.edu.in', isMasterAdmin: false, addedAt: '2026-08-20' }
};

const ROLES_STORAGE_KEY = 'vdt_user_roles_registry';
const PROFILES_STORAGE_KEY = 'vdt_user_profiles_registry';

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
  // Non-master admins cannot modify master admins or other admins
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

export const setUserRoleRights = (email, role, name = '', isMaster = false) => {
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

/**
 * Complete and thorough session sign-out:
 * - Wipes Supabase auth session
 * - Clears session storage, local storage tokens, and active user keys
 * - Invalidates all cookies
 * - Dispatches reactive auth change event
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
