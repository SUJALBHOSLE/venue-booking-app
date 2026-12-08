import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  parseIdentifierServer,
  hashPassword,
  resolveServerUserRole,
  setSessionCookie,
  recordServerAuthTrace,
  getAllowedDomains,
  checkUserAllowlistStatus
} from '@/lib/serverAuth';

export async function POST(req) {
  try {
    const { identifier, password, fullName, existingLocalUser, clientAllowlistEntry, clientStrictFlag } = await req.json();
    const parsed = parseIdentifierServer(identifier);

    if (!parsed.cleanUsername) {
      return NextResponse.json({ success: false, error: 'Please provide a valid username or institutional email.' }, { status: 400 });
    }

    if (!parsed.isAllowedDomain) {
      return NextResponse.json(
        { success: false, error: `Domain @${parsed.domain} is not authorized. Allowed domains: ${getAllowedDomains().map(d => `@${d}`).join(', ')}` },
        { status: 403 }
      );
    }

    if (!password || String(password).length < 6) {
      return NextResponse.json({ success: false, error: 'Password must be at least 6 characters long.' }, { status: 400 });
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

    let schemaMissing = false;

    if (sb) {
      const { data: existing, error: fetchErr } = await sb
        .from('portal_users')
        .select('email')
        .eq('email', parsed.email)
        .maybeSingle();

      if (fetchErr && (fetchErr.code === 'PGRST205' || fetchErr.message?.includes('portal_users'))) {
        schemaMissing = true;
      } else if (existing?.email) {
        return NextResponse.json(
          { success: false, error: 'An account with this email/username already exists. Please sign in.' },
          { status: 409 }
        );
      }
    }

    if (schemaMissing && existingLocalUser) {
      return NextResponse.json(
        { success: false, error: 'An account with this email/username already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const displayName = (fullName || '').trim() || parsed.fullName;
    const passwordHash = hashPassword(password);
    const { role, isMasterAdmin } = await resolveServerUserRole(sb, parsed.email);
    const nowIso = new Date().toISOString();

    let supabaseSynced = false;
    if (sb && !schemaMissing) {
      const { error: insertErr } = await sb.from('portal_users').upsert({
        email: parsed.email,
        username: parsed.cleanUsername,
        password_hash: passwordHash,
        full_name: displayName,
        first_name: parsed.firstName,
        last_name: parsed.lastName,
        role,
        auth_method: 'portal_auth',
        last_login_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso
      }, { onConflict: 'email' });

      if (!insertErr) supabaseSynced = true;
    }

    const traceRes = await recordServerAuthTrace(sb, {
      eventType: 'USER_REGISTER',
      username: parsed.cleanUsername,
      email: parsed.email,
      fullName: displayName,
      role,
      authMethod: 'portal_auth',
      status: 'success',
      details: 'New institutional account registered',
      userAgent: req.headers.get('user-agent') || ''
    });

    const userSession = {
      email: parsed.email,
      username: parsed.cleanUsername,
      fullName: displayName,
      role,
      isMasterAdmin,
      authMethod: 'portal_auth'
    };

    const res = NextResponse.json({
      success: true,
      user: userSession,
      supabaseSynced: supabaseSynced || traceRes.synced,
      supabaseSchemaMissing: schemaMissing || traceRes.schemaMissing,
      saltedUserRecord: {
        email: parsed.email,
        username: parsed.cleanUsername,
        fullName: displayName,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        role,
        isMasterAdmin,
        passwordHash,
        createdAt: nowIso
      }
    });

    setSessionCookie(res, userSession);
    return res;
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Registration failed.' },
      { status: 500 }
    );
  }
}
