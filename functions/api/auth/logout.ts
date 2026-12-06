import { type Env, json, withErrors } from '../../_lib/http';
import { readSessionToken, destroySession, clearCookieHeader } from '../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) =>
  withErrors(async () => {
    const token = readSessionToken(request);
    if (token) await destroySession(env.DB, token);
    return json({ ok: true }, { headers: { 'set-cookie': clearCookieHeader() } });
  });
