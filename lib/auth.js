/**
 * lib/auth.js — RBAC for four teams via a signed JWT cookie (jose, edge-safe).
 * Teams: Operations, KAM, Business, Leads. Passwords come from env with dev
 * fallbacks. Usernames are the lowercased team name (an email works too if you
 * set the username env to the email).
 */
import { SignJWT, jwtVerify } from 'jose';

export const COOKIE = 'cb_session';
export const TEAMS = ['Operations', 'KAM', 'Business', 'Leads'];
const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-only-change-me-in-production');

// team -> { username, password }
export function credentials() {
  return {
    Operations: { username: (process.env.TEAM_OPERATIONS_USER || 'operations').toLowerCase(), password: process.env.TEAM_OPERATIONS_PASSWORD || 'carrybee@ops2026' },
    KAM:        { username: (process.env.TEAM_KAM_USER || 'kam').toLowerCase(),                password: process.env.TEAM_KAM_PASSWORD || 'carrybee@kam2026' },
    Business:   { username: (process.env.TEAM_BUSINESS_USER || 'business').toLowerCase(),      password: process.env.TEAM_BUSINESS_PASSWORD || 'carrybee@biz2026' },
    Leads:      { username: (process.env.TEAM_LEADS_USER || 'leads').toLowerCase(),            password: process.env.TEAM_LEADS_PASSWORD || 'carrybee@leads2026' },
  };
}

export function validate(username, password) {
  const u = String(username || '').trim().toLowerCase();
  const creds = credentials();
  for (const team of TEAMS) {
    if (creds[team].username === u && creds[team].password === password) return team;
  }
  return null;
}

export async function createToken(team) {
  return await new SignJWT({ team })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret());
}

export async function verifyToken(token) {
  if (!token) return null;
  try { const { payload } = await jwtVerify(token, secret()); return payload; }
  catch { return null; }
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 8,
};
