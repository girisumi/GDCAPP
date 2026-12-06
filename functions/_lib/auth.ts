import type { Env } from './http';

// Demo-grade password hashing (SHA-256 + static pepper). Good enough for a
// test deployment; swap for a proper KDF (scrypt/argon2) before real use.
const PEPPER = 'leaveflow-demo-pepper-v1';
const SESSION_COOKIE = 'session';
const SESSION_DAYS = 7;

export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(password + PEPPER);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return (await hashPassword(password)) === hash;
}

export interface CurrentUser {
  userId: number;
  staffId: number;
  email: string;
  role: 'admin' | 'staff';
  name: string;
  employeeCode: string;
  department: string;
  approvalLevel: number;
  managerId: number | null;
  hrId: number | null;
  status: string;
}

export async function createSession(db: D1Database, userId: number): Promise<string> {
  const token = crypto.randomUUID();
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await db
    .prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(token, userId, expires)
    .run();
  return token;
}

export async function destroySession(db: D1Database, token: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
}

export function readSessionToken(request: Request): string | null {
  const cookie = request.headers.get('cookie') || '';
  const match = cookie.match(/(?:^|;\s*)session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function sessionCookieHeader(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`;
}

export function clearCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function getCurrentUser(db: D1Database, request: Request): Promise<CurrentUser | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const row = await db
    .prepare(
      `SELECT u.id as userId, u.email, u.role, s.id as staffId, s.name, s.employee_code as employeeCode,
              s.department, s.approval_level as approvalLevel, s.manager_id as managerId, s.hr_id as hrId,
              s.status
       FROM sessions se
       JOIN users u ON u.id = se.user_id
       JOIN staff s ON s.id = u.staff_id
       WHERE se.token = ? AND se.expires_at > datetime('now')`
    )
    .bind(token)
    .first<CurrentUser>();

  return row ?? null;
}
