import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  checkAdminExistsInSupabase,
  getAllowedDomains,
  getMasterAdminEmailsFromEnv,
  getStrictAllowlistPolicy
} from '@/lib/serverAuth';

export async function GET() {
  const sb = getServerSupabase();
  const { hasAdmin, schemaMissing } = await checkAdminExistsInSupabase(sb);
  const envMasters = getMasterAdminEmailsFromEnv();
  const strictAllowlist = await getStrictAllowlistPolicy(sb);

  return NextResponse.json({
    needsAdminBootstrap: !hasAdmin && envMasters.length === 0,
    supabaseSchemaMissing: schemaMissing,
    strictAllowlist,
    allowedDomains: getAllowedDomains()
  });
}
