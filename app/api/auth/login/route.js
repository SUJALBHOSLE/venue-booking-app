import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  parseIdentifierServer,
  verifyPassword,
  resolveServerUserRole,
  setSessionCookie,
  recordServerAuthTrace,
  checkServerRateLimit,
  recordServerFailedAttempt,
  clearServerRateLimit,
  getAllowedDomains,
  checkUserAllowlistStatus
} from '@/lib/serverAuth';

export async function POST(req) {
  try {
    const { identifier, password, localUserBackup, clientAllowlistEntry, clientStrictFlag } = await req.json();
    const parsed = parseIdentifierServer(identifier);

    if (!parsed.cleanUsername || !password) {
      return NextResponse.json({ success: false, error: 'Please enter both your Username/Email and Password.' }, { status: 400 });
    }

    if (!parsed.isAllowedDomain) {
      return NextResponse.json(
        { success: false, error: `Domain @${parsed.domain} is not authorized. Allowed domains: ${getAllowedDomains().map(d => `@${d}`).join(', ')}` },
        { status: 403 }
      );
    }

    const rate = checkServerRateLimit(parsed.email);
    if (rate.isLocked) {
      return NextResponse.json(
        { success: false, error: `Too many failed attempts. Account locked for ${rate.remainingSec}s.` },
        { status: 429 }
      );
    }

    const sb = getServerSupabase();

    // Enforce V-Office Authorized Portal Allowlist
    const allowCheck = await checkUserAllowlistStatus(sb, parsed.email, { clientAllowlistEntry, clientStrictFlag });
    if (!allowCheck.allowed) {
      await recordServerAuthTrace(sb, {
        eventType: 'ACCESS_DENIED_UNLISTED',
        username: parsed.cleanUsername,
        email: parsed.email,
        fullName: parsed.fullName,
        role: 'unauthorized',
        authMethod: 'portal_auth',
        status: 'failed',
        details: allowCheck.reason || 'Blocked by V-Office Authorized Allowlist',
        userAgent: req.headers.get('user-agent') || ''
      });
      return NextResponse.json(
        { success: false, error: allowCheck.reason },
        { status: 403 }
      );
    }

    let userRecord = null;
    let schemaMissing = false;

    if (sb) {
      const { data, error } = await sb
        .from('portal_users')
        .select('email, username, full_name, first_name, last_name, role, password_hash')
        .eq('email', parsed.email)
        .maybeSingle();

      if (error && (error.code === 'PGRST205' || error.message?.includes('portal_users'))) {
        schemaMissing = true;
      } else if (data) {
        userRecord = data;
      }
    }

    if (!userRecord && localUserBackup && localUserBackup.email === parsed.email && localUserBackup.passwordHash) {
      userRecord = {
        email: localUserBackup.email,
        username: localUserBackup.username || parsed.cleanUsername,
        full_name: localUserBackup.fullName || parsed.fullName,
        role: localUserBackup.role || 'faculty',
        password_hash: localUserBackup.passwordHash
      };
    }

    if (!userRecord || !userRecord.password_hash) {
      return NextResponse.json(
        { success: false, error: 'Account not found or password not configured. Please click "New User Register" to create your account.' },
        { status: 404 }
      );
    }

    const isValid = verifyPassword(password, userRecord.password_hash);
    if (!isValid) {
      const fail = recordServerFailedAttempt(parsed.email);
      await recordServerAuthTrace(sb, {
        eventType: 'USER_LOGIN_FAILED',
        username: parsed.cleanUsername,
        email: parsed.email,
        fullName: userRecord.full_name || parsed.fullName,
        role: userRecord.role || 'faculty',
        authMethod: 'portal_auth',
        status: 'failed',
        details: fail.isNowLocked ? 'Locked for 60s after 5 failed attempts' : `Incorrect password (${fail.remainingAttempts} remaining)`,
        userAgent: req.headers.get('user-agent') || ''
      });

      return NextResponse.json(
        {
          success: false,
          error: fail.isNowLocked
            ? 'Account temporarily locked for 60 seconds due to 5 consecutive failed attempts.'
            : `Incorrect password. ${fail.remainingAttempts} attempt(s) remaining before security lockout.`
        },
        { status: 401 }
      );
    }

    clearServerRateLimit(parsed.email);

    const { role, isMasterAdmin } = await resolveServerUserRole(sb, parsed.email);
    const effectiveRole = role !== 'faculty' ? role : (userRecord.role || 'faculty');
    const nowIso = new Date().toISOString();

    if (sb && !schemaMissing) {
      try {
        await sb.from('portal_users').update({
          last_login_at: nowIso,
          role: effectiveRole,
          updated_at: nowIso
        }).eq('email', parsed.email);
      } catch {}
    }

    const traceRes = await recordServerAuthTrace(sb, {
      eventType: 'USER_LOGIN',
      username: userRecord.username || parsed.cleanUsername,
      email: parsed.email,
      fullName: userRecord.full_name || parsed.fullName,
      role: effectiveRole,
      authMethod: 'portal_auth',
      status: 'success',
      details: 'Authenticated via server-verified credentials',
      userAgent: req.headers.get('user-agent') || ''
    });

    const userSession = {
      email: parsed.email,
      username: userRecord.username || parsed.cleanUsername,
      fullName: userRecord.full_name || parsed.fullName,
      role: effectiveRole,
      isMasterAdmin,
      authMethod: 'portal_auth'
    };

    const res = NextResponse.json({
      success: true,
      user: userSession,
      supabaseSynced: traceRes.synced,
      supabaseSchemaMissing: schemaMissing || traceRes.schemaMissing
    });

    setSessionCookie(res, userSession);
    return res;
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Sign in failed.' },
      { status: 500 }
    );
  }
}
