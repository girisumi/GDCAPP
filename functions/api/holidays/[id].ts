import { type Env, json, errorResponse, withErrors, HttpError } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';

export const onRequestDelete: PagesFunction<Env> = ({ params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid holiday id');

    await env.DB.prepare('DELETE FROM holidays WHERE id = ?').bind(id).run();
    return json({ ok: true });
  });
