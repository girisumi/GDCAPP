import { type Env, json, errorResponse, readJson, withErrors } from '../../_lib/http';
import { verifyPassword, createSession, sessionCookieHeader } from '../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) =>
  withErrors(async () => {
    const body = await readJson<{ email?: string; password?: string }>(request);
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (!email || !password) return errorResponse(400, 'Email and password are required');

    const user = await env.DB.prepare('SELECT * FROM users WHERE lower(email) = ?').bind(email).first<any>();
    if (!user) return errorResponse(401, 'Invalid email or password');

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return errorResponse(401, 'Invalid email or password');

    const staff = await env.DB.prepare('SELECT * FROM staff WHERE id = ?').bind(user.staff_id).first<any>();
    if (!staff || staff.status !== 'active') return errorResponse(403, 'This account has been deactivated');

    const token = await createSession(env.DB, user.id);
    return json(
      { ok: true, user: { email: user.email, role: user.role, name: staff.name } },
      { headers: { 'set-cookie': sessionCookieHeader(token) } }
    );
  });
