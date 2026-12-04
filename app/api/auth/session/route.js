import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  getServerSupabase,
  resolveServerUserRole
} from '@/lib/serverAuth';

export async function GET(req) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  const decoded = verifySessionToken(token);
  if (!decoded || !decoded.email) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  const sb = getServerSupabase();
  const { role, isMasterAdmin } = await resolveServerUserRole(sb, decoded.email);

  return NextResponse.json({
    authenticated: true,
    user: {
      email: decoded.email,
      username: decoded.username,
      fullName: decoded.fullName,
      role: role !== 'faculty' ? role : (decoded.role || 'faculty'),
      isMasterAdmin: isMasterAdmin || decoded.isMasterAdmin === true,
      authMethod: decoded.authMethod || 'portal_auth'
    }
  });
}
