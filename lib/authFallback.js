/**
 * Production Authentication Client & Trace Synchronization
 * Communicates with server-side scrypt/HMAC endpoints (/api/auth/*)
 * and persists authentication & login traces in Supabase (`auth_logs` & `portal_users`).
 * Zero hardcoded credentials, zero plaintext password storage.
 * Vidyalankar School of Information Technology | Vidyalankar Dnyanpeeth Trust
 */

import { supabase } from './supabaseClient.js';

export const STORAGE_KEYS = {
  USERS: 'vdt_temporary_users',
  ALLOWLIST: 'vdt_authorized_allowlist',
  STRICT_ALLOWLIST: 'vdt_strict_allowlist_flag',
  SESSION: 'vsit_auth_session',
  VDT_SESSION: 'vdt_auth_session',
  AUDIT: 'vdt_fallback_audit_log',
  SUPABASE_SYNC_STATUS: 'vdt_supabase_auth_sync_status',
  LOCKOUT: 'vdt_auth_lockout_',
  IS_FALLBACK: 'isFallbackSession',
  USER_ROLE: 'userRole',
  USER_ID: 'userId',
  USER_EMAIL: 'userEmail'
};

export const DEFAULT_ALLOWED_INSTITUTE_DOMAINS = [
  'vsit.edu.in',
  'vit.edu.in',
  'vidyalankar.org',
  'vpt.edu.in',
  'vcp.edu.in',
  'vdt.edu.in',
  'vdt.org'
];

export function getAllowedInstituteDomains() {
  const raw = process.env.NEXT_PUBLIC_ALLOWED_DOMAINS || '';
  if (!raw.trim()) return DEFAULT_ALLOWED_INSTITUTE_DOMAINS;
  return raw
    .split(',')
    .map(d => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
}

export const ALLOWED_INSTITUTE_DOMAINS = getAllowedInstituteDomains();

/**
 * Extracts and parses user identity details from username or email.
 */
export function parseUserIdentifier(identifier) {
  const clean = (identifier || '').trim().toLowerCase();
  const domains = getAllowedInstituteDomains();
  const defaultDomain = domains[0] || 'vsit.edu.in';

  if (!clean) {
    return {
      cleanUsername: '',
      email: '',
      domain: defaultDomain,
      firstName: 'User',
      lastName: '',
      fullName: 'User',
      role: 'faculty'
    };
  }

  const username = clean.includes('@') ? clean.split('@')[0] : clean;
  const domain = clean.includes('@') ? clean.split('@')[1] : defaultDomain;
  const parts = username.split(/[._-]/).filter(Boolean);

  const rawFirst = parts[0] || 'User';
  const rawLast = parts.slice(1).join(' ') || '';

  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  const lastName = rawLast
    .split(' ')
    .filter(Boolean)
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');

  const fullName = lastName ? `${firstName} ${lastName}` : firstName;
  const email = clean.includes('@') ? clean : `${username}@${domain}`;

  return {
    cleanUsername: username,
    email,
    domain,
    firstName,
    lastName,
    fullName,
    role: 'faculty'
  };
}

export function getStoredFallbackUsers() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.error('Failed to parse stored users:', err);
    return {};
  }
}

export function saveStoredFallbackUsers(users) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch (err) {
    console.error('Failed to persist stored users:', err);
  }
}

export function hasLocalAdminBackup() {
  const users = getStoredFallbackUsers();
  return Object.values(users).some(u => u && u.role === 'admin' && u.passwordHash);
}

export function resolveEffectiveAclRole(email, fallbackRole = 'faculty') {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return fallbackRole;

  const envMasters = (process.env.NEXT_PUBLIC_MASTER_ADMIN_EMAILS || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean);
  if (envMasters.includes(cleanEmail)) return 'admin';

  if (typeof window !== 'undefined') {
    try {
      const rawReg = localStorage.getItem('vdt_user_roles_registry') || sessionStorage.getItem('vdt_user_roles_registry');
      if (rawReg) {
        const reg = JSON.parse(rawReg);
        if (reg[cleanEmail]?.role) {
          return reg[cleanEmail].role;
        }
      }
    } catch {}
  }
  return fallbackRole;
}

function syncUserIntoAclRegistry(user) {
  if (typeof window === 'undefined' || !user?.email) return;
  const cleanEmail = user.email.trim().toLowerCase();
  try {
    const rawReg = localStorage.getItem('vdt_user_roles_registry') || sessionStorage.getItem('vdt_user_roles_registry');
    const reg = rawReg ? JSON.parse(rawReg) : {};
    const existing = reg[cleanEmail];
    if (user.role === 'admin' || user.isMasterAdmin || (user.role && user.role !== 'faculty' && !existing)) {
      reg[cleanEmail] = {
        email: cleanEmail,
        role: user.role || existing?.role || 'faculty',
        name: user.fullName || user.name || existing?.name || cleanEmail.split('@')[0],
        isMasterAdmin: user.isMasterAdmin === true || existing?.isMasterAdmin === true,
        department: existing?.department || null,
        updatedAt: new Date().toISOString().split('T')[0]
      };
      const serialized = JSON.stringify(reg);
      localStorage.setItem('vdt_user_roles_registry', serialized);
      sessionStorage.setItem('vdt_user_roles_registry', serialized);
      window.dispatchEvent(new CustomEvent('vdt-roles-updated', { detail: { registry: reg } }));
    }
  } catch {}
}

/**
 * Activates session tokens across window storage and dispatches live update event
 */
export function activateUserSession(user) {
  if (typeof window === 'undefined' || !user?.email) return;

  const cleanEmail = user.email.trim().toLowerCase();
  syncUserIntoAclRegistry(user);
  const effectiveRole = user.role === 'admin' ? 'admin' : resolveEffectiveAclRole(cleanEmail, user.role || 'faculty');

  const session = {
    type: 'portal_auth',
    role: effectiveRole,
    isMasterAdmin: user.isMasterAdmin === true,
    username: user.username || cleanEmail.split('@')[0],
    email: cleanEmail,
    name: user.fullName || user.name || cleanEmail.split('@')[0],
    id: (user.username || cleanEmail.split('@')[0]).toUpperCase(),
    authMethod: user.authMethod || 'portal_auth',
    loginTime: new Date().toISOString()
  };

  const serialized = JSON.stringify(session);
  localStorage.setItem(STORAGE_KEYS.USER_ROLE, session.role);
  localStorage.setItem(STORAGE_KEYS.USER_ID, session.email);
  localStorage.setItem(STORAGE_KEYS.USER_EMAIL, session.email);
  localStorage.setItem(STORAGE_KEYS.IS_FALLBACK, 'true');
  localStorage.setItem(STORAGE_KEYS.SESSION, serialized);
  localStorage.setItem(STORAGE_KEYS.VDT_SESSION, serialized);

  sessionStorage.setItem(STORAGE_KEYS.USER_ROLE, session.role);
  sessionStorage.setItem(STORAGE_KEYS.USER_ID, session.email);
  sessionStorage.setItem(STORAGE_KEYS.USER_EMAIL, session.email);
  sessionStorage.setItem(STORAGE_KEYS.IS_FALLBACK, 'true');
  sessionStorage.setItem(STORAGE_KEYS.SESSION, serialized);
  sessionStorage.setItem(STORAGE_KEYS.VDT_SESSION, serialized);

  window.dispatchEvent(new CustomEvent('vdt-auth-change', {
    detail: { userEmail: session.email, userRole: session.role }
  }));
}

/**
 * Checks portal auth status (whether Master Admin bootstrap is needed)
 */
export async function fetchAuthPortalStatus() {
  try {
    const res = await fetch('/api/auth/status', { cache: 'no-store' });
    const data = await res.json();
    const localAdmin = hasLocalAdminBackup();
    return {
      needsAdminBootstrap: Boolean(data.needsAdminBootstrap) && !localAdmin,
      supabaseSchemaMissing: Boolean(data.supabaseSchemaMissing),
      allowedDomains: Array.isArray(data.allowedDomains) ? data.allowedDomains : getAllowedInstituteDomains()
    };
  } catch {
    return {
      needsAdminBootstrap: !hasLocalAdminBackup(),
      supabaseSchemaMissing: false,
      allowedDomains: getAllowedInstituteDomains()
    };
  }
}

export function getLocalAllowlist() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ALLOWLIST);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') return Object.values(parsed);
    return [];
  } catch {
    return [];
  }
}

export function saveLocalAllowlist(list) {
  if (typeof window === 'undefined') return;
  try {
    const normalized = Array.isArray(list) ? list : Object.values(list || {});
    localStorage.setItem(STORAGE_KEYS.ALLOWLIST, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('vdt-allowlist-updated', { detail: { allowlist: normalized } }));
  } catch {}
}

export function getLocalStrictAllowlist() {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(STORAGE_KEYS.STRICT_ALLOWLIST);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setLocalStrictAllowlist(isStrict) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.STRICT_ALLOWLIST, isStrict ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('vdt-allowlist-updated'));
  } catch {}
}

/**
 * Bootstraps the first Master Admin account (only when no admin exists)
 */
export async function bootstrapMasterAdmin(identifier, fullName, password) {
  const cleanId = (identifier || '').trim();
  const cleanPass = String(password || '');

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please provide an institutional email and password.' };
  }

  try {
    const res = await fetch('/api/auth/bootstrap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanId,
        fullName: (fullName || '').trim(),
        password: cleanPass,
        clientHasLocalAdmin: hasLocalAdminBackup()
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Failed to initialize Master Admin.' };
    }

    if (data.saltedUserRecord) {
      const users = getStoredFallbackUsers();
      users[data.saltedUserRecord.email] = data.saltedUserRecord;
      users[data.saltedUserRecord.username] = data.saltedUserRecord;
      saveStoredFallbackUsers(users);

      const allowlist = getLocalAllowlist().filter(
        (u) => (u.email || '').toLowerCase() !== data.saltedUserRecord.email.toLowerCase()
      );
      allowlist.unshift({
        email: data.saltedUserRecord.email,
        full_name: data.saltedUserRecord.fullName,
        role: 'admin',
        status: 'active',
        department: 'Events',
        created_at: new Date().toISOString()
      });
      saveLocalAllowlist(allowlist);
    }

    updateLocalSyncAndAudit({
      eventType: 'ADMIN_BOOTSTRAP',
      user: data.user,
      status: 'success',
      details: 'Initialized Master Admin account',
      synced: data.supabaseSynced,
      schemaMissing: data.supabaseSchemaMissing
    });

    activateUserSession(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return { success: false, error: err.message || 'Network error during admin initialization.' };
  }
}

/**
 * Register a new portal user account (server-side scrypt hashing + Supabase sync)
 */
export async function registerFallbackUser(identifier, password, fullName = '') {
  const cleanId = (identifier || '').trim();
  const cleanPass = String(password || '');

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please provide both username/email and password.' };
  }

  const parsed = parseUserIdentifier(cleanId);
  const localUsers = getStoredFallbackUsers();
  const existingLocalUser = Boolean(localUsers[parsed.email] || localUsers[parsed.cleanUsername]);
  const localAllowlist = getLocalAllowlist();
  const clientAllowlistEntry = localAllowlist.find((u) => (u.email || '').toLowerCase() === parsed.email) || null;
  const clientStrictFlag = getLocalStrictAllowlist();

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanId,
        password: cleanPass,
        fullName: (fullName || '').trim(),
        existingLocalUser,
        clientAllowlistEntry,
        clientStrictFlag
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return { success: false, error: data.error || 'Registration failed.' };
    }

    if (data.saltedUserRecord) {
      localUsers[data.saltedUserRecord.email] = data.saltedUserRecord;
      localUsers[data.saltedUserRecord.username] = data.saltedUserRecord;
      saveStoredFallbackUsers(localUsers);
    }

    updateLocalSyncAndAudit({
      eventType: 'USER_REGISTER',
      user: data.user,
      status: 'success',
      details: 'New institutional account registered',
      synced: data.supabaseSynced,
      schemaMissing: data.supabaseSchemaMissing
    });

    activateUserSession(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return { success: false, error: err.message || 'Network error during registration.' };
  }
}

/**
 * Authenticates user credentials via server API
 */
export async function authenticateFallbackUser(identifier, enteredPassword) {
  const cleanId = (identifier || '').trim();
  const cleanPass = String(enteredPassword || '');

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter both Username/Email and Password.' };
  }

  const parsed = parseUserIdentifier(cleanId);
  const localUsers = getStoredFallbackUsers();
  const localUserBackup = localUsers[parsed.email] || localUsers[parsed.cleanUsername] || null;
  const localAllowlist = getLocalAllowlist();
  const clientAllowlistEntry = localAllowlist.find((u) => (u.email || '').toLowerCase() === parsed.email) || null;
  const clientStrictFlag = getLocalStrictAllowlist();

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanId,
        password: cleanPass,
        localUserBackup,
        clientAllowlistEntry,
        clientStrictFlag
      })
    });
    const data = await res.json();

    if (!res.ok || !data.success) {
      updateLocalSyncAndAudit({
        eventType: 'USER_LOGIN_FAILED',
        user: { email: parsed.email, username: parsed.cleanUsername, fullName: parsed.fullName, role: 'faculty' },
        status: 'failed',
        details: data.error || 'Authentication failed',
        synced: false
      });
      return { success: false, error: data.error || 'Invalid credentials.' };
    }

    updateLocalSyncAndAudit({
      eventType: 'USER_LOGIN',
      user: data.user,
      status: 'success',
      details: 'Authenticated via server-verified credentials',
      synced: data.supabaseSynced,
      schemaMissing: data.supabaseSchemaMissing
    });

    activateUserSession(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return { success: false, error: err.message || 'Network error during sign in.' };
  }
}

/**
 * Authenticates Admin credentials via server API
 */
export async function authenticateAdminFallback(adminId, adminPassword) {
  const cleanId = (adminId || '').trim();
  const cleanPass = String(adminPassword || '');

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter both Admin Identifier and Password.' };
  }

  const parsed = parseUserIdentifier(cleanId);
  const localUsers = getStoredFallbackUsers();
  const candidate = localUsers[parsed.email] || localUsers[parsed.cleanUsername] || null;
  const localAdminBackup = candidate && candidate.role === 'admin' ? candidate : null;

  try {
    const res = await fetch('/api/auth/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: cleanId,
        password: cleanPass,
        localAdminBackup
      })
    });
    const data = await res.json();

    if (!res.ok || !data.success) {
      updateLocalSyncAndAudit({
        eventType: 'ADMIN_LOGIN_FAILED',
        user: { email: parsed.email || cleanId, username: cleanId, fullName: 'Unverified Admin Attempt', role: 'admin' },
        status: 'failed',
        details: data.error || 'Invalid Admin credentials',
        synced: false
      });
      return { success: false, error: data.error || 'Invalid Admin credentials. Access denied.' };
    }

    updateLocalSyncAndAudit({
      eventType: 'ADMIN_LOGIN',
      user: data.user,
      status: 'success',
      details: 'Authenticated via Admin portal',
      synced: data.supabaseSynced,
      schemaMissing: data.supabaseSchemaMissing
    });

    activateUserSession(data.user);
    return { success: true, user: data.user };
  } catch (err) {
    return { success: false, error: err.message || 'Network error during Admin authentication.' };
  }
}

function updateLocalSyncAndAudit({ eventType, user, status, details, synced = false, schemaMissing = false }) {
  if (typeof window === 'undefined') return;
  try {
    if (schemaMissing) {
      localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'schema_required');
    } else if (synced) {
      localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'synced');
    }

    const entry = {
      id: `trace-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      event_type: eventType,
      username: user?.username || (user?.email ? user.email.split('@')[0] : 'unknown'),
      email: (user?.email || '').trim().toLowerCase(),
      full_name: user?.fullName || user?.username || 'Portal User',
      role: user?.role || 'faculty',
      auth_method: user?.authMethod || 'portal_auth',
      status,
      details,
      created_at: new Date().toISOString(),
      synced_to_supabase: Boolean(synced)
    };

    const existing = getLocalAuthTraces();
    const updated = [entry, ...existing].slice(0, 250);
    localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('vdt-auth-traces-updated', { detail: { entry } }));
  } catch {}
}

/**
 * Retrieves current session
 */
export function getFallbackAuthSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function fetchServerAuthSession() {
  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.authenticated && data.user) {
      activateUserSession(data.user);
      return data.user;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearFallbackAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    const active = getFallbackAuthSession();
    if (active && active.email) {
      updateLocalSyncAndAudit({
        eventType: 'USER_LOGOUT',
        user: active,
        status: 'success',
        details: 'Session signed out cleanly',
        synced: false
      });
    }

    localStorage.removeItem(STORAGE_KEYS.SESSION);
    localStorage.removeItem(STORAGE_KEYS.VDT_SESSION);
    localStorage.removeItem(STORAGE_KEYS.IS_FALLBACK);
    localStorage.removeItem(STORAGE_KEYS.USER_ROLE);
    localStorage.removeItem(STORAGE_KEYS.USER_ID);
    localStorage.removeItem(STORAGE_KEYS.USER_EMAIL);

    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
    sessionStorage.removeItem(STORAGE_KEYS.VDT_SESSION);
    sessionStorage.removeItem(STORAGE_KEYS.IS_FALLBACK);
    sessionStorage.removeItem(STORAGE_KEYS.USER_ROLE);
    sessionStorage.removeItem(STORAGE_KEYS.USER_ID);
    sessionStorage.removeItem(STORAGE_KEYS.USER_EMAIL);
  } catch (err) {
    console.warn('Error clearing auth session:', err);
  }
}

export function getLocalAuthTraces() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUDIT);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSupabaseAuthSyncStatus() {
  if (typeof window === 'undefined') return 'unknown';
  try {
    return localStorage.getItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS) || 'unknown';
  } catch {
    return 'unknown';
  }
}

export function recordAuthTrace({
  eventType,
  username,
  email,
  fullName,
  role = 'faculty',
  authMethod = 'portal_auth',
  status = 'success',
  details = ''
}) {
  if (typeof window === 'undefined') return;
  updateLocalSyncAndAudit({
    eventType,
    user: { username, email, fullName, role, authMethod },
    status,
    details,
    synced: false
  });
}

export async function fetchAuthTracesFromSupabase() {
  const localTraces = getLocalAuthTraces();
  let remoteTraces = [];
  let syncStatus = getSupabaseAuthSyncStatus();

  try {
    const { data, error } = await supabase
      .from('auth_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);

    if (!error && Array.isArray(data)) {
      syncStatus = 'synced';
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'synced');
      }
      remoteTraces = data.map(row => ({ ...row, synced_to_supabase: true }));
    } else if (error) {
      syncStatus = error.code === 'PGRST205' || error.message?.includes('auth_logs') ? 'schema_required' : 'error';
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, syncStatus);
      }
    }
  } catch {
    syncStatus = 'error';
  }

  const seen = new Set();
  const combined = [];

  for (const item of [...remoteTraces, ...localTraces]) {
    const key = `${item.created_at}|${item.email}|${item.event_type}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }

  combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return { traces: combined, syncStatus };
}

// =========================================================================
// V-OFFICE AUTHORIZED ALLOWLIST API CLIENT HELPERS
// =========================================================================

export async function fetchAllowlistFromApi() {
  const localAllowlist = getLocalAllowlist();
  const localStrict = getLocalStrictAllowlist();
  try {
    const res = await fetch('/api/admin/allowlist', { method: 'GET', credentials: 'include' });
    const payload = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(payload.users)) {
      if (payload.users.length > 0) {
        saveLocalAllowlist(payload.users);
      }
      if (typeof payload.strictAllowlist === 'boolean') {
        setLocalStrictAllowlist(payload.strictAllowlist);
      }
      return {
        success: true,
        entries: payload.users.length > 0 ? payload.users : localAllowlist,
        strictAllowlist: typeof payload.strictAllowlist === 'boolean' ? payload.strictAllowlist : localStrict,
        source: payload.schemaMissing ? 'local' : 'supabase',
        schemaWarning: Boolean(payload.schemaMissing)
      };
    }
    return {
      success: false,
      error: payload.error || 'Failed to fetch allowlist',
      entries: localAllowlist,
      strictAllowlist: localStrict,
      source: 'local'
    };
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Network error fetching allowlist',
      entries: localAllowlist,
      strictAllowlist: localStrict,
      source: 'local'
    };
  }
}

export async function addAllowlistEntriesApi({ entries = [], defaultRole = 'faculty', department = 'General' }) {
  const normalizedList = (Array.isArray(entries) ? entries : [entries])
    .map((item) => {
      if (typeof item === 'string') {
        const cleanEmail = item.trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) return null;
        return { email: cleanEmail, full_name: cleanEmail.split('@')[0], role: defaultRole, department, status: 'active' };
      }
      const cleanEmail = (item?.email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) return null;
      return {
        email: cleanEmail,
        full_name: (item.full_name || item.fullName || cleanEmail.split('@')[0]).trim(),
        role: item.role || defaultRole,
        department: (item.department || department || 'General').trim(),
        status: item.status || 'active'
      };
    })
    .filter(Boolean);

  if (normalizedList.length === 0) {
    return { success: false, error: 'Provide at least one valid email address.' };
  }

  // Always update local allowlist mirror immediately so standalone browser mode works seamlessly
  const currentLocal = getLocalAllowlist();
  const map = new Map(currentLocal.map((u) => [u.email.toLowerCase(), u]));
  normalizedList.forEach((u) => {
    map.set(u.email, { ...map.get(u.email), ...u, updated_at: new Date().toISOString() });
  });
  saveLocalAllowlist(Array.from(map.values()));

  try {
    const res = await fetch('/api/admin/allowlist', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: normalizedList, defaultRole, department })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: true, warning: payload.error || 'Saved locally (API unavailable)', localOnly: true, count: normalizedList.length };
    }
    const addedCount = Array.isArray(payload.added) ? payload.added.length : normalizedList.length;
    return { success: true, count: addedCount, source: payload.schemaMissing ? 'local' : 'supabase', schemaWarning: Boolean(payload.schemaMissing) };
  } catch {
    return { success: true, warning: 'Saved locally (offline mode)', localOnly: true, count: normalizedList.length };
  }
}

export async function updateAllowlistEntryApi({ email, status, role, department, fullName }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { success: false, error: 'Email is required.' };

  const currentLocal = getLocalAllowlist();
  const updatedLocal = currentLocal.map((u) => {
    if (u.email?.toLowerCase() !== cleanEmail) return u;
    return {
      ...u,
      ...(status ? { status } : {}),
      ...(role ? { role } : {}),
      ...(department ? { department } : {}),
      ...(fullName ? { full_name: fullName } : {}),
      updated_at: new Date().toISOString()
    };
  });
  saveLocalAllowlist(updatedLocal);

  try {
    const res = await fetch('/api/admin/allowlist', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, status, role, department, fullName })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) return { success: true, warning: payload.error || 'Updated locally', localOnly: true };
    return { success: true };
  } catch {
    return { success: true, warning: 'Updated locally', localOnly: true };
  }
}

export async function toggleStrictAllowlistApi(strictAllowlist) {
  const enabled = Boolean(strictAllowlist);
  setLocalStrictAllowlist(enabled);
  try {
    const res = await fetch('/api/admin/allowlist', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ strictAllowlist: enabled })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) return { success: true, strictAllowlist: enabled, warning: payload.error || 'Saved locally' };
    return { success: true, strictAllowlist: enabled };
  } catch {
    return { success: true, strictAllowlist: enabled, warning: 'Saved locally' };
  }
}

export async function removeAllowlistEntryApi(email) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { success: false, error: 'Email is required.' };

  const currentLocal = getLocalAllowlist().filter((u) => u.email?.toLowerCase() !== cleanEmail);
  saveLocalAllowlist(currentLocal);

  try {
    const res = await fetch('/api/admin/allowlist', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) return { success: true, warning: payload.error || 'Removed locally', localOnly: true };
    return { success: true };
  } catch {
    return { success: true, warning: 'Removed locally', localOnly: true };
  }
}
