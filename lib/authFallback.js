/**
 * Temporary Isolated Fallback Authentication System
 * Designed to mirror the Media Hub isolated authentication workflow.
 * Provides resilient access during Azure SSO downtime or configuration updates,
 * while recording authentication & login traces in Supabase (`auth_logs` & `portal_users`).
 * Vidyalankar School of Information Technology | Vidyalankar Dnyanpeeth Trust
 */

import { supabase } from './supabaseClient.js';

export const STORAGE_KEYS = {
  USERS: 'vdt_temporary_users',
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

export const ALLOWED_INSTITUTE_DOMAINS = [
  'vsit.edu.in',
  'vit.edu.in',
  'vidyalankar.org',
  'vpt.edu.in',
  'vcp.edu.in',
  'vdt.edu.in',
  'vdt.org'
];

// Admin authentication targets (Compatible with Media Hub standards)
const ADMIN_TARGETS = [
  { id: 'VSIT MEDIA ADMIN', pass: 'Media@2023', email: 'media.admin@vsit.edu.in', name: 'VSIT Media Admin' },
  { id: 'ADMIN-VSIT', pass: 'Media@2023', email: 'media.admin@vsit.edu.in', name: 'VSIT Venue Admin' },
  { id: 'ADMIN', pass: 'Media@2023', email: 'admin@vsit.edu.in', name: 'System Administrator' },
  { id: 'sujal.bhosle1@vsit.edu.in', pass: 'Media@2023', email: 'sujal.bhosle1@vsit.edu.in', name: 'Sujal Bhosle (Master Admin)' },
  { id: 'sujal.bhosle1@vsit.edu.in', pass: 'Admin@2026', email: 'sujal.bhosle1@vsit.edu.in', name: 'Sujal Bhosle (Master Admin)' },
  { id: 'asif.rampurawala@vsit.edu.in', pass: 'Media@2023', email: 'asif.rampurawala@vsit.edu.in', name: 'Dr. Asif Rampurawala' },
  { id: 'asif.rampurawala@vsit.edu.in', pass: 'Admin@2026', email: 'asif.rampurawala@vsit.edu.in', name: 'Dr. Asif Rampurawala' }
];

/**
 * Extracts and parses user identity details from username or email.
 * e.g., 'rohit.sharma' -> FirstName: 'Rohit', LastName: 'Sharma', Email: 'rohit.sharma@vsit.edu.in'
 */
export function parseUserIdentifier(identifier) {
  const clean = (identifier || '').trim().toLowerCase();
  if (!clean) {
    return {
      cleanUsername: '',
      email: '',
      firstName: 'User',
      lastName: '',
      fullName: 'User',
      role: 'faculty',
      defaultPassword: 'User@2026'
    };
  }

  const username = clean.includes('@') ? clean.split('@')[0] : clean;
  const domain = clean.includes('@') ? clean.split('@')[1] : 'vsit.edu.in';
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

  // Determine role based on presence of numeric pattern (PRN / Student ID convention)
  const isStudent = /\d/.test(username);
  const role = isStudent ? 'student' : 'faculty';
  const defaultPassword = `${firstName}@2026`;

  return {
    cleanUsername: username,
    email,
    firstName,
    lastName,
    fullName,
    role,
    defaultPassword
  };
}

/**
 * Retrieve all registered temporary fallback users from localStorage
 */
export function getStoredFallbackUsers() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    return raw ? JSON.parse(raw) : {};
  } catch (err) {
    console.error('Failed to parse temporary users:', err);
    return {};
  }
}

/**
 * Save users registry to localStorage
 */
export function saveStoredFallbackUsers(users) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch (err) {
    console.error('Failed to persist temporary users:', err);
  }
}

/**
 * Rate limiting & brute-force protection
 */
export function checkRateLimit(key) {
  if (typeof window === 'undefined') return { isLocked: false, remainingSec: 0 };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LOCKOUT + key);
    if (!raw) return { isLocked: false, remainingSec: 0 };
    const data = JSON.parse(raw);
    const now = Date.now();
    if (data.lockedUntil && data.lockedUntil > now) {
      return {
        isLocked: true,
        remainingSec: Math.ceil((data.lockedUntil - now) / 1000)
      };
    }
    return { isLocked: false, remainingSec: 0 };
  } catch {
    return { isLocked: false, remainingSec: 0 };
  }
}

export function recordFailedAttempt(key) {
  if (typeof window === 'undefined') return { isNowLocked: false, remainingAttempts: 5 };
  try {
    const now = Date.now();
    const raw = localStorage.getItem(STORAGE_KEYS.LOCKOUT + key);
    const data = raw ? JSON.parse(raw) : { attempts: 0, firstAttemptTime: now };

    if (now - data.firstAttemptTime > 15 * 60 * 1000) {
      data.attempts = 1;
      data.firstAttemptTime = now;
    } else {
      data.attempts = (data.attempts || 0) + 1;
    }

    if (data.attempts >= 5) {
      data.lockedUntil = now + 60 * 1000; // 60 seconds lockout
      localStorage.setItem(STORAGE_KEYS.LOCKOUT + key, JSON.stringify(data));
      return { isNowLocked: true, remainingAttempts: 0 };
    }

    localStorage.setItem(STORAGE_KEYS.LOCKOUT + key, JSON.stringify(data));
    return { isNowLocked: false, remainingAttempts: Math.max(0, 5 - data.attempts) };
  } catch {
    return { isNowLocked: false, remainingAttempts: 5 };
  }
}

export function clearRateLimit(key) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEYS.LOCKOUT + key);
  } catch {}
}

const MASTER_ADMIN_EMAILS = [
  'sujal.bhosle1@vsit.edu.in',
  'asif.rampurawala@vsit.edu.in',
  'media.admin@vsit.edu.in',
  'admin@vsit.edu.in'
];

export function resolveEffectiveAclRole(email, fallbackRole = 'faculty') {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return fallbackRole;
  if (MASTER_ADMIN_EMAILS.includes(cleanEmail)) return 'admin';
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

/**
 * Activates session tokens across window storage and dispatches live update event
 */
export function activateUserSession(user) {
  if (typeof window === 'undefined') return;

  const cleanEmail = (user.email || '').trim().toLowerCase();
  const effectiveRole = resolveEffectiveAclRole(cleanEmail, user.role || 'faculty');

  const session = {
    type: 'fallback',
    role: effectiveRole,
    username: user.username || cleanEmail.split('@')[0],
    email: cleanEmail,
    name: user.fullName || user.name || cleanEmail.split('@')[0],
    id: (user.username || cleanEmail.split('@')[0]).toUpperCase(),
    isFallback: true,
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

  // Broadcast immediate event for reactive synchronization
  window.dispatchEvent(new CustomEvent('vdt-auth-change', {
    detail: { userEmail: session.email, userRole: session.role }
  }));
}

/**
 * Register a new temporary fallback user account
 */
export function registerFallbackUser(identifier, password) {
  const cleanId = (identifier || '').trim();
  const cleanPass = (password || '').trim();

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please provide both username and password.' };
  }

  if (cleanPass.length < 4) {
    return { success: false, error: 'Password must be at least 4 characters.' };
  }

  const parsed = parseUserIdentifier(cleanId);
  const users = getStoredFallbackUsers();

  if (users[parsed.cleanUsername] || users[parsed.email]) {
    return { success: false, error: 'An account with this username/email already exists. Please sign in.' };
  }

  const newUser = {
    username: parsed.cleanUsername,
    email: parsed.email,
    firstName: parsed.firstName,
    lastName: parsed.lastName,
    fullName: parsed.fullName,
    role: parsed.role,
    password: cleanPass,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  users[parsed.cleanUsername] = newUser;
  users[parsed.email] = newUser;
  saveStoredFallbackUsers(users);

  const resolvedRole = resolveEffectiveAclRole(newUser.email, newUser.role);
  newUser.role = resolvedRole;

  clearRateLimit(parsed.cleanUsername);
  activateUserSession(newUser);
  recordAuthTrace({
    eventType: 'USER_REGISTER',
    username: newUser.username,
    email: newUser.email,
    fullName: newUser.fullName,
    role: resolvedRole,
    authMethod: 'media_hub_fallback',
    status: 'success',
    details: 'New fallback portal account registered and activated'
  });

  return { success: true, user: newUser };
}

/**
 * Authenticates user credentials with username/email and password
 */
export function authenticateFallbackUser(identifier, enteredPassword) {
  const cleanId = (identifier || '').trim();
  const cleanPass = (enteredPassword || '').trim();

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter both Username and Password.' };
  }

  const parsed = parseUserIdentifier(cleanId);
  const rateLimit = checkRateLimit(parsed.cleanUsername);

  if (rateLimit.isLocked) {
    return {
      success: false,
      error: `Too many failed login attempts. Security lockout active. Please wait ${rateLimit.remainingSec}s.`
    };
  }

  const users = getStoredFallbackUsers();
  const user = users[parsed.cleanUsername] || users[parsed.email];

  // 1. Check against registered user
  if (user) {
    if (user.password === cleanPass) {
      const resolvedRole = resolveEffectiveAclRole(user.email, user.role);
      const effectiveUser = { ...user, role: resolvedRole };
      clearRateLimit(parsed.cleanUsername);
      activateUserSession(effectiveUser);
      recordAuthTrace({
        eventType: 'USER_LOGIN',
        username: effectiveUser.username,
        email: effectiveUser.email,
        fullName: effectiveUser.fullName,
        role: resolvedRole,
        authMethod: 'media_hub_fallback',
        status: 'success',
        details: 'Authenticated via registered fallback credentials',
        passwordForSupabaseSync: cleanPass
      });
      return { success: true, user: effectiveUser };
    }
  } else {
    // 2. Check default credential format (e.g., Firstname@2026)
    if (cleanPass === parsed.defaultPassword || cleanPass === 'Media@2023') {
      const resolvedRole = resolveEffectiveAclRole(parsed.email, parsed.role);
      const defaultUser = {
        username: parsed.cleanUsername,
        email: parsed.email,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        fullName: parsed.fullName,
        role: resolvedRole,
        password: cleanPass,
        createdAt: new Date().toISOString()
      };
      users[parsed.cleanUsername] = defaultUser;
      users[parsed.email] = defaultUser;
      saveStoredFallbackUsers(users);

      clearRateLimit(parsed.cleanUsername);
      activateUserSession(defaultUser);
      recordAuthTrace({
        eventType: 'USER_LOGIN',
        username: defaultUser.username,
        email: defaultUser.email,
        fullName: defaultUser.fullName,
        role: resolvedRole,
        authMethod: 'media_hub_fallback',
        status: 'success',
        details: 'First-time fallback sign-in provisioned',
        passwordForSupabaseSync: cleanPass
      });
      return { success: true, user: defaultUser };
    }
  }

  const failResult = recordFailedAttempt(parsed.cleanUsername);
  recordAuthTrace({
    eventType: 'USER_LOGIN_FAILED',
    username: parsed.cleanUsername,
    email: parsed.email,
    fullName: parsed.fullName,
    role: parsed.role,
    authMethod: 'media_hub_fallback',
    status: 'failed',
    details: failResult.isNowLocked
      ? 'Account locked for 60s after 5 failed attempts'
      : `Incorrect password (${failResult.remainingAttempts} attempts remaining)`
  });

  if (failResult.isNowLocked) {
    return {
      success: false,
      error: 'Account temporarily locked for 60 seconds due to 5 consecutive failed login attempts.'
    };
  }

  return {
    success: false,
    error: `Invalid credentials. Please click 'New User Register' if you have not created an account yet.`
  };
}

/**
 * Authenticates Admin credentials
 */
export function authenticateAdminFallback(adminId, adminPassword) {
  const cleanId = (adminId || '').trim();
  const cleanPass = (adminPassword || '').trim();

  if (!cleanId || !cleanPass) {
    return { success: false, error: 'Please enter both Admin Identifier and Password.' };
  }

  const rateLimit = checkRateLimit('admin');
  if (rateLimit.isLocked) {
    return {
      success: false,
      error: `Admin login locked due to multiple failed attempts. Please wait ${rateLimit.remainingSec}s.`
    };
  }

  const matchedTarget = ADMIN_TARGETS.find(target => {
    const idMatch = target.id.toLowerCase() === cleanId.toLowerCase() || 
                    target.email.toLowerCase() === cleanId.toLowerCase();
    const passMatch = target.pass === cleanPass;
    return idMatch && passMatch;
  });

  if (matchedTarget) {
    clearRateLimit('admin');
    const adminUser = {
      username: matchedTarget.id,
      email: matchedTarget.email,
      fullName: matchedTarget.name,
      role: 'admin'
    };
    activateUserSession(adminUser);
    recordAuthTrace({
      eventType: 'ADMIN_LOGIN',
      username: adminUser.username,
      email: adminUser.email,
      fullName: adminUser.fullName,
      role: 'admin',
      authMethod: 'admin_portal',
      status: 'success',
      details: `Admin portal unlocked using ${matchedTarget.id}`
    });
    return { success: true, user: adminUser };
  }

  recordFailedAttempt('admin');
  recordAuthTrace({
    eventType: 'ADMIN_LOGIN_FAILED',
    username: cleanId,
    email: cleanId.includes('@') ? cleanId.toLowerCase() : `${cleanId.toLowerCase()}@vsit.edu.in`,
    fullName: 'Unverified Admin Attempt',
    role: 'admin',
    authMethod: 'admin_portal',
    status: 'failed',
    details: 'Invalid Admin identifier or password'
  });
  return { success: false, error: 'Invalid Admin credentials. Access denied.' };
}

/**
 * Retrieves current fallback session if valid
 */
export function getFallbackAuthSession() {
  if (typeof window === 'undefined') return null;
  try {
    const isFallback = localStorage.getItem(STORAGE_KEYS.IS_FALLBACK) === 'true' ||
                       sessionStorage.getItem(STORAGE_KEYS.IS_FALLBACK) === 'true';
    if (!isFallback) return null;
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Clears all fallback authentication session tokens
 */
export function clearFallbackAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    const active = getFallbackAuthSession();
    if (active && active.email) {
      recordAuthTrace({
        eventType: 'USER_LOGOUT',
        username: active.username || active.email.split('@')[0],
        email: active.email,
        fullName: active.name || active.email,
        role: active.role || 'faculty',
        authMethod: 'media_hub_fallback',
        status: 'success',
        details: 'Session signed out cleanly'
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
    console.warn('Error clearing fallback session:', err);
  }
}

/**
 * Returns local fallback auth audit traces
 */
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

/**
 * Returns current Supabase Auth Trace Sync status ('synced' | 'schema_required' | 'error' | 'unknown')
 */
export function getSupabaseAuthSyncStatus() {
  if (typeof window === 'undefined') return 'unknown';
  try {
    return localStorage.getItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS) || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Records an authentication / login trace locally and asynchronously syncs it to Supabase (`auth_logs` & `portal_users`).
 */
export function recordAuthTrace({
  eventType,
  username,
  email,
  fullName,
  role = 'faculty',
  authMethod = 'media_hub_fallback',
  status = 'success',
  details = '',
  passwordForSupabaseSync = null
}) {
  if (typeof window === 'undefined') return;

  const entry = {
    id: `trace-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    event_type: eventType,
    username: username || (email ? email.split('@')[0] : 'unknown'),
    email: (email || '').trim().toLowerCase(),
    full_name: fullName || username || 'Portal User',
    role: role || 'faculty',
    auth_method: authMethod,
    status,
    details,
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    created_at: new Date().toISOString(),
    synced_to_supabase: false
  };

  try {
    const existing = getLocalAuthTraces();
    const updated = [entry, ...existing].slice(0, 250);
    localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('vdt-auth-traces-updated', { detail: { entry } }));
  } catch (err) {
    console.warn('Failed to persist local auth trace:', err);
  }

  // Non-blocking background sync to Supabase
  (async () => {
    try {
      const { error: logErr } = await supabase.from('auth_logs').insert({
        event_type: entry.event_type,
        username: entry.username,
        email: entry.email,
        full_name: entry.full_name,
        role: entry.role,
        auth_method: entry.auth_method,
        status: entry.status,
        details: entry.details,
        user_agent: entry.user_agent,
        created_at: entry.created_at
      });

      if (logErr) {
        if (logErr.code === 'PGRST205' || logErr.message?.includes('auth_logs')) {
          localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'schema_required');
        } else {
          localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'error');
        }
      } else {
        localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'synced');
        // Mark local trace as synced
        try {
          const current = getLocalAuthTraces();
          const marked = current.map(t => t.id === entry.id ? { ...t, synced_to_supabase: true } : t);
          localStorage.setItem(STORAGE_KEYS.AUDIT, JSON.stringify(marked));
          window.dispatchEvent(new CustomEvent('vdt-auth-traces-updated'));
        } catch {}
      }

      // Sync user record into `portal_users` on successful login/registration
      if (status === 'success' && entry.email) {
        const parsedName = parseUserIdentifier(entry.username || entry.email);
        await supabase.from('portal_users').upsert({
          email: entry.email,
          username: entry.username,
          full_name: entry.full_name,
          first_name: parsedName.firstName,
          last_name: parsedName.lastName,
          role: entry.role,
          auth_method: entry.auth_method,
          last_login_at: entry.created_at,
          updated_at: entry.created_at
        }, { onConflict: 'email' });
      }

      // Silent Supabase Auth password sign-in check so existing Supabase Auth accounts update `last_sign_in_at`
      if (passwordForSupabaseSync && entry.email && eventType === 'USER_LOGIN') {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          if (!sessionData?.session) {
            await supabase.auth.signInWithPassword({
              email: entry.email,
              password: passwordForSupabaseSync
            });
          }
        } catch {}
      }
    } catch {
      try {
        localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, 'error');
      } catch {}
    }
  })();
}

/**
 * Fetches merged login/authentication traces from Supabase `auth_logs` + local audit storage.
 */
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
      if (error.code === 'PGRST205' || error.message?.includes('auth_logs')) {
        syncStatus = 'schema_required';
      } else {
        syncStatus = 'error';
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.SUPABASE_SYNC_STATUS, syncStatus);
      }
    }
  } catch {
    syncStatus = 'error';
  }

  // Merge remote and local traces deduplicated by (created_at + email + event_type)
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
