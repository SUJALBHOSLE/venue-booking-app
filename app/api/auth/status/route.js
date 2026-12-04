import { NextResponse } from 'next/server';
import {
  getServerSupabase,
  checkAdminExistsInSupabase,
  getAllowedDomains,
  getMasterAdminEmailsFromEnv
} from '@/lib/serverAuth';

export async function GET() {
  const sb = getServerSupabase();
  const { hasAdmin, schemaMissing } = await checkAdminExistsInSupabase(sb);
  const envMasters = getMasterAdminEmailsFromEnv();

  return NextResponse.json({
    needsAdminBootstrap: !hasAdmin && envMasters.length === 0,
    supabaseSchemaMissing: schemaMissing,
    allowedDomains: getAllowedDomains()
  });
}
