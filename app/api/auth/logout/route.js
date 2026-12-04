import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  clearSessionCookie,
  getServerSupabase,
  recordServerAuthTrace
} from '@/lib/serverAuth';

export async function POST(req) {
  let decoded = null;
  try {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (token) decoded = verifySessionToken(token);
  } catch {}

  if (decoded?.email) {
    const sb = getServerSupabase();
    await recordServerAuthTrace(sb, {
      eventType: 'USER_LOGOUT',
      username: decoded.username || decoded.email.split('@')[0],
      email: decoded.email,
      fullName: decoded.fullName || decoded.email,
      role: decoded.role || 'faculty',
      authMethod: decoded.authMethod || 'portal_auth',
      status: 'success',
      details: 'Session signed out cleanly',
      userAgent: req.headers.get('user-agent') || ''
    });
  }

  const res = NextResponse.json({ success: true });
  clearSessionCookie(res);
  return res;
}
