import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  getAuthenticatedSessionFromRequest,
  parseIdentifierServer,
  getStrictAllowlistPolicy,
  recordServerAuthTrace
} from '@/lib/serverAuth';

async function requireAdminSession(req) {
  const session = await getAuthenticatedSessionFromRequest(req);
  if (!session) {
    return { error: NextResponse.json({ success: false, error: 'Authentication required.' }, { status: 401 }) };
  }
  if (session.role !== 'admin' && !session.isMasterAdmin) {
    return { error: NextResponse.json({ success: false, error: 'Administrator privileges required.' }, { status: 403 }) };
  }
  return { session };
}

export async function GET(req) {
  const auth = await requireAdminSession(req);
  if (auth.error) return auth.error;

  const sb = getServerSupabase();
  const strictAllowlist = await getStrictAllowlistPolicy(sb);

  if (!sb) {
    return NextResponse.json({ success: true, users: [], strictAllowlist, schemaMissing: true });
  }

  const { data, error } = await sb
    .from('authorized_users')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({
      success: true,
      users: [],
      strictAllowlist,
      schemaMissing: error.code === 'PGRST205' || Boolean(error.message?.includes('authorized_users'))
    });
  }

  return NextResponse.json({
    success: true,
    users: data || [],
    strictAllowlist,
    schemaMissing: false
  });
}

export async function POST(req) {
  const auth = await requireAdminSession(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const rawEntries = Array.isArray(body.entries)
      ? body.entries
      : [{ email: body.email, fullName: body.fullName, role: body.role, department: body.department, designation: body.designation }];

    const sb = getServerSupabase();
    const nowIso = new Date().toISOString();
    const normalizedEntries = [];
    const rejectedEntries = [];

    for (const item of rawEntries) {
      const parsed = parseIdentifierServer(item.email || item.identifier || '');
      if (!parsed.cleanUsername || !parsed.isAllowedDomain) {
        rejectedEntries.push({ email: item.email || '', reason: 'Invalid or unauthorized institutional domain' });
        continue;
      }
      const roleVal = (item.role || 'faculty').trim().toLowerCase();
      if (roleVal === 'admin' && !auth.session.isMasterAdmin) {
        rejectedEntries.push({ email: parsed.email, reason: 'Only Master Admin can assign admin role on allowlist' });
        continue;
      }
      normalizedEntries.push({
        email: parsed.email,
        full_name: (item.fullName || item.full_name || '').trim() || parsed.fullName,
        department: (item.department || '').trim() || null,
        designation: (item.designation || '').trim() || null,
        role: roleVal,
        status: 'active',
        added_by: auth.session.email,
        created_at: nowIso,
        updated_at: nowIso
      });
    }

    if (normalizedEntries.length === 0) {
      return NextResponse.json(
        { success: false, error: rejectedEntries[0]?.reason || 'No valid institutional emails provided.', rejectedEntries },
        { status: 400 }
      );
    }

    let schemaMissing = false;
    if (sb) {
      const { error: upErr } = await sb
        .from('authorized_users')
        .upsert(normalizedEntries, { onConflict: 'email' });
      if (upErr && (upErr.code === 'PGRST205' || upErr.message?.includes('authorized_users'))) {
        schemaMissing = true;
      }

      if (!schemaMissing) {
        const roleRows = normalizedEntries.map(e => ({
          email: e.email,
          role: e.role,
          name: e.full_name,
          is_master_admin: false,
          department: e.department,
          updated_at: nowIso
        }));
        await sb.from('user_roles').upsert(roleRows, { onConflict: 'email' });
      }
    }

    await recordServerAuthTrace(sb, {
      eventType: 'ALLOWLIST_UPDATED',
      username: auth.session.username,
      email: auth.session.email,
      fullName: auth.session.fullName,
      role: auth.session.role,
      authMethod: 'admin_portal',
      status: 'success',
      details: `Added/updated ${normalizedEntries.length} user(s) on V-Office Allowlist`,
      userAgent: req.headers.get('user-agent') || ''
    });

    return NextResponse.json({
      success: true,
      added: normalizedEntries,
      rejected: rejectedEntries,
      schemaMissing
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message || 'Allowlist update failed.' }, { status: 500 });
  }
}

export async function PATCH(req) {
  const auth = await requireAdminSession(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const sb = getServerSupabase();
    const nowIso = new Date().toISOString();

    if (typeof body.strictAllowlist === 'boolean') {
      if (sb) {
        await sb.from('portal_settings').upsert({
          key: 'security_policy',
          value: { strict_allowlist: body.strictAllowlist, quantum_encryption: 'ML-KEM-768+AES-256-GCM+ML-DSA-65' },
          updated_at: nowIso
        }, { onConflict: 'key' });
      }
      return NextResponse.json({ success: true, strictAllowlist: body.strictAllowlist });
    }

    const cleanEmail = (body.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: 'Email is required.' }, { status: 400 });
    }

    const updatePatch = { updated_at: nowIso };
    if (body.status === 'active' || body.status === 'suspended') updatePatch.status = body.status;
    if (body.role) updatePatch.role = body.role.trim().toLowerCase();

    if (sb) {
      await sb.from('authorized_users').update(updatePatch).eq('email', cleanEmail);
      if (updatePatch.role) {
        await sb.from('user_roles').update({ role: updatePatch.role, updated_at: nowIso }).eq('email', cleanEmail);
      }
    }

    return NextResponse.json({ success: true, email: cleanEmail, ...updatePatch });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message || 'Update failed.' }, { status: 500 });
  }
}

export async function DELETE(req) {
  const auth = await requireAdminSession(req);
  if (auth.error) return auth.error;

  try {
    const { email } = await req.json();
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return NextResponse.json({ success: false, error: 'Email is required.' }, { status: 400 });
    }
    if (cleanEmail === auth.session.email) {
      return NextResponse.json({ success: false, error: 'Cannot remove your own active admin account.' }, { status: 400 });
    }

    const sb = getServerSupabase();
    if (sb) {
      await sb.from('authorized_users').delete().eq('email', cleanEmail);
    }

    return NextResponse.json({ success: true, removed: cleanEmail });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message || 'Delete failed.' }, { status: 500 });
  }
}
