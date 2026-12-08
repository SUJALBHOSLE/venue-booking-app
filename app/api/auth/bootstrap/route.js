import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  checkAdminExistsInSupabase,
  parseIdentifierServer,
  hashPassword,
  setSessionCookie,
  recordServerAuthTrace,
  getMasterAdminEmailsFromEnv
} from '@/lib/serverAuth';

export async function POST(req) {
  try {
    const { identifier, fullName, password, clientHasLocalAdmin } = await req.json();
    const sb = getServerSupabase();
    const { hasAdmin, schemaMissing } = await checkAdminExistsInSupabase(sb);
    const envMasters = getMasterAdminEmailsFromEnv();

    if (hasAdmin || envMasters.length > 0 || (schemaMissing && clientHasLocalAdmin)) {
      return NextResponse.json(
        { success: false, error: 'Master Admin account already initialized. Please sign in with your Admin credentials.' },
        { status: 403 }
      );
    }

    const parsed = parseIdentifierServer(identifier);
    if (!parsed.cleanUsername || !parsed.isAllowedDomain) {
      return NextResponse.json(
        { success: false, error: 'Please provide an official institutional email address or username.' },
        { status: 400 }
      );
    }

    if (!password || String(password).length < 6) {
      return NextResponse.json(
        { success: false, error: 'Admin password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const displayName = (fullName || '').trim() || parsed.fullName;
    const passwordHash = hashPassword(password);
    const nowIso = new Date().toISOString();

    let supabaseSynced = false;
    if (sb) {
      const { error: userErr } = await sb.from('portal_users').upsert({
        email: parsed.email,
        username: parsed.cleanUsername,
        password_hash: passwordHash,
        full_name: displayName,
        first_name: parsed.firstName,
        last_name: parsed.lastName,
        role: 'admin',
        auth_method: 'admin_portal',
        last_login_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso
      }, { onConflict: 'email' });

      const { error: roleErr } = await sb.from('user_roles').upsert({
        email: parsed.email,
        role: 'admin',
        name: displayName,
        is_master_admin: true,
        department: 'Events',
        updated_at: nowIso
      }, { onConflict: 'email' });

      try {
        await sb.from('authorized_users').upsert({
          email: parsed.email,
          full_name: displayName,
          department: 'Events',
          designation: 'Master Administrator',
          role: 'admin',
          status: 'active',
          added_by: 'system_bootstrap',
          created_at: nowIso,
          updated_at: nowIso
        }, { onConflict: 'email' });

        await sb.from('portal_settings').upsert({
          key: 'security_policy',
          value: { strict_allowlist: true, quantum_encryption: 'ML-KEM-768+AES-256-GCM+ML-DSA-65' },
          updated_at: nowIso
        }, { onConflict: 'key' });
      } catch {}

      if (!userErr && !roleErr) {
        supabaseSynced = true;
      }
    }

    const traceRes = await recordServerAuthTrace(sb, {
      eventType: 'ADMIN_BOOTSTRAP',
      username: parsed.cleanUsername,
      email: parsed.email,
      fullName: displayName,
      role: 'admin',
      authMethod: 'admin_portal',
      status: 'success',
      details: 'Initialized first Master Admin account',
      userAgent: req.headers.get('user-agent') || ''
    });

    const userSession = {
      email: parsed.email,
      username: parsed.cleanUsername,
      fullName: displayName,
      role: 'admin',
      isMasterAdmin: true,
      authMethod: 'admin_portal'
    };

    const res = NextResponse.json({
      success: true,
      user: userSession,
      supabaseSynced: supabaseSynced || traceRes.synced,
      supabaseSchemaMissing: schemaMissing,
      saltedUserRecord: {
        email: parsed.email,
        username: parsed.cleanUsername,
        fullName: displayName,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        role: 'admin',
        isMasterAdmin: true,
        passwordHash,
        createdAt: nowIso
      }
    });

    setSessionCookie(res, userSession);
    return res;
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message || 'Bootstrap failed.' },
      { status: 500 }
    );
  }
}
