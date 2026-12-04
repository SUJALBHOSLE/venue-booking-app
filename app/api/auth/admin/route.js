import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  getEnvAdminConfig,
  parseIdentifierServer,
  verifyPassword,
  resolveServerUserRole,
  setSessionCookie,
  recordServerAuthTrace,
  checkServerRateLimit,
  recordServerFailedAttempt,
  clearServerRateLimit
} from '@/lib/serverAuth';

function safeStringCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req) {
  try {
    const { identifier, password, localAdminBackup } = await req.json();
    const cleanId = (identifier || '').trim();
    const cleanPass = String(password || '');

    if (!cleanId || !cleanPass) {
      return NextResponse.json(
        { success: false, error: 'Please enter both Admin Identifier and Password.' },
        { status: 400 }
      );
    }

    const rate = checkServerRateLimit('admin:' + cleanId.toLowerCase());
    if (rate.isLocked) {
      return NextResponse.json(
        { success: false, error: `Admin login locked due to repeated failures. Wait ${rate.remainingSec}s.` },
        { status: 429 }
      );
    }

    const sb = getServerSupabase();
    const parsed = parseIdentifierServer(cleanId);
    const envAdmin = getEnvAdminConfig();

    // 1. Check Server Environment Admin Credentials (if configured)
    if (envAdmin) {
      const idMatches =
        cleanId.toLowerCase() === envAdmin.id.toLowerCase() ||
        cleanId.toLowerCase() === envAdmin.email.toLowerCase() ||
        parsed.email === envAdmin.email.toLowerCase();

      if (idMatches && safeStringCompare(cleanPass, envAdmin.password)) {
        clearServerRateLimit('admin:' + cleanId.toLowerCase());
        const traceRes = await recordServerAuthTrace(sb, {
          eventType: 'ADMIN_LOGIN',
          username: envAdmin.id,
          email: envAdmin.email,
          fullName: envAdmin.name,
          role: 'admin',
          authMethod: 'admin_portal',
          status: 'success',
          details: 'Admin authenticated via server environment policy',
          userAgent: req.headers.get('user-agent') || ''
        });

        const userSession = {
          email: envAdmin.email,
          username: envAdmin.id,
          fullName: envAdmin.name,
          role: 'admin',
          isMasterAdmin: true,
          authMethod: 'admin_portal'
        };

        const res = NextResponse.json({
          success: true,
          user: userSession,
          supabaseSynced: traceRes.synced,
          supabaseSchemaMissing: traceRes.schemaMissing
        });
        setSessionCookie(res, userSession);
        return res;
      }
    }

    // 2. Check Supabase portal_users + user_roles
    let adminRecord = null;
    let schemaMissing = false;

    if (sb) {
      const { data, error } = await sb
        .from('portal_users')
        .select('email, username, full_name, role, password_hash')
        .or(`email.eq.${parsed.email},username.eq.${parsed.cleanUsername}`)
        .maybeSingle();

      if (error && (error.code === 'PGRST205' || error.message?.includes('portal_users'))) {
        schemaMissing = true;
      } else if (data) {
        adminRecord = data;
      }
    }

    if (!adminRecord && localAdminBackup && localAdminBackup.passwordHash) {
      adminRecord = {
        email: localAdminBackup.email,
        username: localAdminBackup.username,
        full_name: localAdminBackup.fullName,
        role: localAdminBackup.role || 'admin',
        password_hash: localAdminBackup.passwordHash
      };
    }

    if (adminRecord && adminRecord.password_hash) {
      const { role, isMasterAdmin } = await resolveServerUserRole(sb, adminRecord.email);
      const effectiveRole = role === 'admin' || adminRecord.role === 'admin' ? 'admin' : role;

      if (effectiveRole === 'admin' && verifyPassword(cleanPass, adminRecord.password_hash)) {
        clearServerRateLimit('admin:' + cleanId.toLowerCase());

        if (sb && !schemaMissing) {
          try {
            await sb.from('portal_users').update({
              last_login_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            }).eq('email', adminRecord.email);
          } catch {}
        }

        const traceRes = await recordServerAuthTrace(sb, {
          eventType: 'ADMIN_LOGIN',
          username: adminRecord.username,
          email: adminRecord.email,
          fullName: adminRecord.full_name || 'Administrator',
          role: 'admin',
          authMethod: 'admin_portal',
          status: 'success',
          details: 'Admin authenticated via verified credential hash',
          userAgent: req.headers.get('user-agent') || ''
        });

        const userSession = {
          email: adminRecord.email,
          username: adminRecord.username,
          fullName: adminRecord.full_name || 'Administrator',
          role: 'admin',
          isMasterAdmin: isMasterAdmin || true,
          authMethod: 'admin_portal'
        };

        const res = NextResponse.json({
          success: true,
          user: userSession,
          supabaseSynced: traceRes.synced,
          supabaseSchemaMissing: schemaMissing || traceRes.schemaMissing
        });
        setSessionCookie(res, userSession);
        return res;
      }
    }

    const fail = recordServerFailedAttempt('admin:' + cleanId.toLowerCase());
    await recordServerAuthTrace(sb, {
      eventType: 'ADMIN_LOGIN_FAILED',
      username: cleanId,
      email: parsed.email || cleanId.toLowerCase(),
      fullName: 'Unverified Admin Attempt',
      role: 'admin',
      authMethod: 'admin_portal',
      status: 'failed',
      details: fail.isNowLocked ? 'Admin login locked for 60s' : 'Invalid Admin identifier or password',
      userAgent: req.headers.get('user-agent') || ''
    });

    return NextResponse.json(
      {
        success: false,
        error: fail.isNowLocked
          ? 'Admin login temporarily locked for 60 seconds due to multiple failed attempts.'
          : 'Invalid Admin credentials. Access denied.'
      },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Admin authentication failed.' },
      { status: 500 }
    );
  }
}
