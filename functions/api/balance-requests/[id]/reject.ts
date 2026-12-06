import { type Env, json, errorResponse, withErrors, HttpError } from '../../../_lib/http';
import type { CurrentUser } from '../../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid request id');

    const req = await env.DB.prepare(
      'SELECT id, status, approver_id FROM balance_requests WHERE id = ?'
    )
      .bind(id)
      .first<{ id: number; status: string; approver_id: number | null }>();
    if (!req) throw new HttpError(404, 'Balance request not found');
    if (req.status !== 'pending') throw new HttpError(400, 'This request is not pending');

    const authorized = user.role === 'admin' || user.staffId === req.approver_id;
    if (!authorized) throw new HttpError(403, 'You are not the approver for this request');

    await env.DB.prepare(
      `UPDATE balance_requests SET status = 'rejected', acted_at = datetime('now') WHERE id = ?`
    )
      .bind(id)
      .run();

    return json({ ok: true, status: 'rejected' });
  });
