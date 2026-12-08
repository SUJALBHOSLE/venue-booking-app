import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { quantumSignRecord, quantumVerifyRecord } from './quantumCrypto.js';

export const SESSION_COOKIE_NAME = 'vdt_portal_session';

export const DEFAULT_ALLOWED_DOMAINS = [
  'vsit.edu.in',
  'vit.edu.in',
  'vidyalankar.org',
  'vpt.edu.in',
  'vcp.edu.in',
  'vdt.edu.in',
  'vdt.org'
];

export function getAllowedDomains() {
  const raw = process.env.ALLOWED_INSTITUTE_DOMAINS || process.env.NEXT_PUBLIC_ALLOWED_DOMAINS || '';
  if (!raw.trim()) return DEFAULT_ALLOWED_DOMAINS;
  return raw
    .split(',')
    .map(d => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
}

export function getMasterAdminEmailsFromEnv() {
  const raw = process.env.MASTER_ADMIN_EMAILS || process.env.NEXT_PUBLIC_MASTER_ADMIN_EMAILS || '';
  return raw
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean);
}

export function getEnvAdminConfig() {
  const adminId = (process.env.PORTAL_ADMIN_ID || '').trim();
  const adminEmail = (process.env.PORTAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.PORTAL_ADMIN_PASSWORD || '';
  if (!adminPassword || (!adminId && !adminEmail)) return null;
  return {
    id: adminId || adminEmail,
    email: adminEmail || (adminId.includes('@') ? adminId.toLowerCase() : `${adminId.toLowerCase().replace(/\s+/g, '.')}@vsit.edu.in`),
    password: adminPassword,
    name: process.env.PORTAL_ADMIN_NAME || 'Portal Administrator'
  };
}

export function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('mock.supabase.co')) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function parseIdentifierServer(identifier) {
  const clean = (identifier || '').trim().toLowerCase();
  if (!clean) {
    return { cleanUsername: '', email: '', domain: '', firstName: 'User', lastName: '', fullName: 'User', isAllowedDomain: false };
  }
  const allowedDomains = getAllowedDomains();
  const defaultDomain = allowedDomains[0] || 'vsit.edu.in';
  const username = clean.includes('@') ? clean.split('@')[0] : clean;
  const domain = clean.includes('@') ? clean.split('@')[1] : defaultDomain;
  const email = clean.includes('@') ? clean : `${username}@${domain}`;
  const isAllowedDomain = allowedDomains.some(d => domain === d || domain.endsWith(`.${d}`));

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

  return {
    cleanUsername: username,
    email,
    domain,
    firstName,
    lastName,
    fullName,
    isAllowedDomain
  };
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getSessionSecret() {
  if (process.env.AUTH_SESSION_SECRET) return process.env.AUTH_SESSION_SECRET;
  const seed = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_URL || 'vdt-portal-runtime';
  return crypto.createHash('sha256').update(`vdt-hmac:${seed}`).digest('hex');
}

export function signSessionToken(payload) {
  const data = {
    ...payload,
    pqcSuite: 'ML-KEM-768+AES-256-GCM+ML-DSA-65',
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 12 // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const pqcSeal = quantumSignRecord(data);
  const pqcEncoded = Buffer.from(JSON.stringify({ digest: pqcSeal.digest, signature: pqcSeal.signature, keyId: pqcSeal.keyId }), 'utf8').toString('base64url');
  return `${encoded}.${sig}.${pqcEncoded}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  const [encoded, sig, pqcEncoded] = parts;
  if (!encoded || !sig) return null;
  try {
    const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp < Date.now()) return null;

    // Zero-tolerance Post-Quantum ML-DSA-65 verification when seal is present
    if (pqcEncoded) {
      const sealObj = JSON.parse(Buffer.from(pqcEncoded, 'base64url').toString('utf8'));
      if (!quantumVerifyRecord(decoded, sealObj)) {
        return null;
      }
    }
    return decoded;
  } catch {
    return null;
  }
}

export function setSessionCookie(response, sessionPayload) {
  const token = signSessionToken(sessionPayload);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12
  });
  return token;
}

export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0
  });
}

// In-memory rate limit map per serverless instance (supplemented by client lockout)
const rateLimitMap = new Map();

export function checkServerRateLimit(key) {
  const rec = rateLimitMap.get(key);
  if (!rec) return { isLocked: false, remainingSec: 0 };
  const now = Date.now();
  if (rec.lockedUntil && rec.lockedUntil > now) {
    return { isLocked: true, remainingSec: Math.ceil((rec.lockedUntil - now) / 1000) };
  }
  return { isLocked: false, remainingSec: 0 };
}

export function recordServerFailedAttempt(key) {
  const now = Date.now();
  const rec = rateLimitMap.get(key) || { attempts: 0, firstAt: now };
  if (now - rec.firstAt > 15 * 60 * 1000) {
    rec.attempts = 1;
    rec.firstAt = now;
    rec.lockedUntil = null;
  } else {
    rec.attempts += 1;
  }
  if (rec.attempts >= 5) {
    rec.lockedUntil = now + 60 * 1000;
    rateLimitMap.set(key, rec);
    return { isNowLocked: true, remainingAttempts: 0 };
  }
  rateLimitMap.set(key, rec);
  return { isNowLocked: false, remainingAttempts: Math.max(0, 5 - rec.attempts) };
}

export function clearServerRateLimit(key) {
  rateLimitMap.delete(key);
}

export async function recordServerAuthTrace(sb, {
  eventType,
  username,
  email,
  fullName,
  role = 'faculty',
  authMethod = 'portal_auth',
  status = 'success',
  details = '',
  userAgent = ''
}) {
  if (!sb) return { synced: false, schemaMissing: true };
  try {
    const { error } = await sb.from('auth_logs').insert({
      event_type: eventType,
      username: username || (email ? email.split('@')[0] : 'unknown'),
      email: (email || '').trim().toLowerCase(),
      full_name: fullName || username || 'Portal User',
      role,
      auth_method: authMethod,
      status,
      details,
      user_agent: userAgent || 'server-api',
      created_at: new Date().toISOString()
    });
    if (error) {
      return {
        synced: false,
        schemaMissing: error.code === 'PGRST205' || Boolean(error.message?.includes('auth_logs'))
      };
    }
    return { synced: true, schemaMissing: false };
  } catch {
    return { synced: false, schemaMissing: false };
  }
}

export async function resolveServerUserRole(sb, email) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { role: 'faculty', isMasterAdmin: false };
  const envMasters = getMasterAdminEmailsFromEnv();
  if (envMasters.includes(cleanEmail)) {
    return { role: 'admin', isMasterAdmin: true };
  }
  if (sb) {
    try {
      const { data, error } = await sb
        .from('user_roles')
        .select('role, is_master_admin')
        .eq('email', cleanEmail)
        .maybeSingle();
      if (!error && data?.role) {
        return { role: data.role.toLowerCase(), isMasterAdmin: data.is_master_admin === true };
      }
    } catch {}
    try {
      const { data, error } = await sb
        .from('authorized_users')
        .select('role, status')
        .eq('email', cleanEmail)
        .maybeSingle();
      if (!error && data?.role && data?.status !== 'suspended') {
        return { role: data.role.toLowerCase(), isMasterAdmin: false };
      }
    } catch {}
    try {
      const { data, error } = await sb
        .from('portal_users')
        .select('role')
        .eq('email', cleanEmail)
        .maybeSingle();
      if (!error && data?.role) {
        return { role: data.role.toLowerCase(), isMasterAdmin: false };
      }
    } catch {}
  }
  return { role: 'faculty', isMasterAdmin: false };
}

/**
 * Reads V-Office Strict Allowlist setting (defaults to true in production).
 */
export async function getStrictAllowlistPolicy(sb, clientStrictFlag = null) {
  if (sb) {
    try {
      const { data, error } = await sb
        .from('portal_settings')
        .select('value')
        .eq('key', 'security_policy')
        .maybeSingle();
      if (!error && data?.value && typeof data.value.strict_allowlist === 'boolean') {
        return data.value.strict_allowlist;
      }
    } catch {}
  }
  if (typeof clientStrictFlag === 'boolean') return clientStrictFlag;
  return true;
}

/**
 * Checks whether an institutional email is on the V-Office Authorized Access Allowlist.
 */
export async function checkUserAllowlistStatus(sb, email, { clientAllowlistEntry = null, clientStrictFlag = null } = {}) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) {
    return { allowed: false, status: 'unlisted', reason: 'Email address is required.' };
  }

  // Env-configured Master Admins & Portal Admin are always allowed
  const envMasters = getMasterAdminEmailsFromEnv();
  const envAdmin = getEnvAdminConfig();
  if (envMasters.includes(cleanEmail) || (envAdmin && envAdmin.email === cleanEmail)) {
    return { allowed: true, status: 'active', role: 'admin', isMasterAdmin: true };
  }

  let schemaMissing = false;
  if (sb) {
    try {
      const { data: authRow, error: authErr } = await sb
        .from('authorized_users')
        .select('email, full_name, role, status, department')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (authErr && (authErr.code === 'PGRST205' || authErr.message?.includes('authorized_users'))) {
        schemaMissing = true;
      } else if (authRow) {
        if (authRow.status === 'suspended') {
          return {
            allowed: false,
            status: 'suspended',
            reason: 'Access Suspended: Your account has been suspended on the V-Office Authorized Access List.'
          };
        }
        return {
          allowed: true,
          status: 'active',
          role: (authRow.role || 'faculty').toLowerCase(),
          fullName: authRow.full_name,
          department: authRow.department
        };
      }
    } catch {}

    // Also allow users explicitly granted a role in user_roles (e.g., Master Admins / Moderators)
    try {
      const { data: roleRow, error: roleErr } = await sb
        .from('user_roles')
        .select('email, role, is_master_admin, name')
        .eq('email', cleanEmail)
        .maybeSingle();
      if (!roleErr && roleRow) {
        return {
          allowed: true,
          status: 'active',
          role: (roleRow.role || 'faculty').toLowerCase(),
          isMasterAdmin: roleRow.is_master_admin === true,
          fullName: roleRow.name
        };
      }
    } catch {}
  }

  // Fallback check if Supabase authorized_users table hasn't been created yet
  if (clientAllowlistEntry && clientAllowlistEntry.email === cleanEmail) {
    if (clientAllowlistEntry.status === 'suspended') {
      return {
        allowed: false,
        status: 'suspended',
        schemaMissing,
        reason: 'Access Suspended: Your account has been suspended on the V-Office Authorized Access List.'
      };
    }
    return {
      allowed: true,
      status: 'active',
      schemaMissing,
      role: (clientAllowlistEntry.role || 'faculty').toLowerCase(),
      fullName: clientAllowlistEntry.full_name || clientAllowlistEntry.fullName
    };
  }

  const strict = await getStrictAllowlistPolicy(sb, clientStrictFlag);
  if (strict) {
    return {
      allowed: false,
      status: 'unlisted',
      schemaMissing,
      reason: `Access Restricted: ${cleanEmail} is not on the V-Office Authorized Portal Allowlist. Please request access from your Campus Administrator.`
    };
  }

  return { allowed: true, status: 'active', role: 'faculty', schemaMissing };
}

/**
 * Extracts and verifies the authenticated user from the HttpOnly session cookie.
 */
export async function getAuthenticatedSessionFromRequest(req) {
  const token = req.cookies?.get?.(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = verifySessionToken(token);
  if (!decoded || !decoded.email) return null;
  const sb = getServerSupabase();
  const { role, isMasterAdmin } = await resolveServerUserRole(sb, decoded.email);
  return {
    ...decoded,
    role: role !== 'faculty' ? role : (decoded.role || 'faculty'),
    isMasterAdmin: isMasterAdmin || decoded.isMasterAdmin === true
  };
}

export async function checkAdminExistsInSupabase(sb) {
  if (getEnvAdminConfig()) return { hasAdmin: true, schemaMissing: false };
  if (!sb) return { hasAdmin: false, schemaMissing: true };

  try {
    const { data, error } = await sb
      .from('user_roles')
      .select('email')
      .eq('role', 'admin')
      .limit(1);
    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('user_roles')) {
        return { hasAdmin: false, schemaMissing: true };
      }
      return { hasAdmin: false, schemaMissing: false };
    }
    if (Array.isArray(data) && data.length > 0) {
      return { hasAdmin: true, schemaMissing: false };
    }
  } catch {}

  try {
    const { data, error } = await sb
      .from('portal_users')
      .select('email')
      .eq('role', 'admin')
      .limit(1);
    if (!error && Array.isArray(data) && data.length > 0) {
      return { hasAdmin: true, schemaMissing: false };
    }
  } catch {}

  return { hasAdmin: false, schemaMissing: false };
}
