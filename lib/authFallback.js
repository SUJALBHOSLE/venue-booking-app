/**
 * Temporary Isolated Fallback Authentication System
 * Designed to mirror the Media Hub isolated authentication workflow.
 * Provides resilient access during Azure SSO downtime or configuration updates.
 * Vidyalankar School of Information Technology | Vidyalankar Dnyanpeeth Trust
 */

export const STORAGE_KEYS = {
  USERS: 'vdt_temporary_users',
  SESSION: 'vsit_auth_session',
  VDT_SESSION: 'vdt_auth_session',
  AUDIT: 'vdt_fallback_audit_log',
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

/**
 * Activates session tokens across window storage and dispatches live update event
 */
export function activateUserSession(user) {
  if (typeof window === 'undefined') return;

  const session = {
    type: 'fallback',
    role: user.role || 'faculty',
    username: user.username || user.email.split('@')[0],
    email: user.email,
    name: user.fullName || user.name || user.email.split('@')[0],
    id: (user.username || user.email.split('@')[0]).toUpperCase(),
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

  clearRateLimit(parsed.cleanUsername);
  activateUserSession(newUser);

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
      clearRateLimit(parsed.cleanUsername);
      activateUserSession(user);
      return { success: true, user };
    }
  } else {
    // 2. Check default credential format (e.g., Firstname@2026)
    if (cleanPass === parsed.defaultPassword || cleanPass === 'Media@2023') {
      const defaultUser = {
        username: parsed.cleanUsername,
        email: parsed.email,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        fullName: parsed.fullName,
        role: parsed.role,
        password: cleanPass,
        createdAt: new Date().toISOString()
      };
      users[parsed.cleanUsername] = defaultUser;
      users[parsed.email] = defaultUser;
      saveStoredFallbackUsers(users);

      clearRateLimit(parsed.cleanUsername);
      activateUserSession(defaultUser);
      return { success: true, user: defaultUser };
    }
  }

  const failResult = recordFailedAttempt(parsed.cleanUsername);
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
    return { success: true, user: adminUser };
  }

  recordFailedAttempt('admin');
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
