import { type Env, json, errorResponse, withErrors, HttpError } from '../../../_lib/http';
import type { CurrentUser } from '../../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid request id');

    const req = await env.DB.prepare(
      `SELECT id, status, manager_id, hr_id FROM leave_requests WHERE id = ?`
    )
      .bind(id)
      .first<{ id: number; status: string; manager_id: number | null; hr_id: number | null }>();
    if (!req) throw new HttpError(404, 'Leave request not found');

    if (req.status !== 'pending_l1' && req.status !== 'pending_l2') {
      throw new HttpError(400, 'This request is not pending approval');
    }

    const requiredApproverId = req.status === 'pending_l1' ? req.manager_id : req.hr_id;
    const authorized = user.role === 'admin' || user.staffId === requiredApproverId;
    if (!authorized) throw new HttpError(403, 'You are not the approver for this request');

    const now = new Date().toISOString();
    const actionField = req.status === 'pending_l1' ? 'manager_action' : 'hr_action';
    const actedAtField = req.status === 'pending_l1' ? 'manager_acted_at' : 'hr_acted_at';

    await env.DB.prepare(
      `UPDATE leave_requests SET status = 'rejected', ${actionField} = 'rejected', ${actedAtField} = ? WHERE id = ?`
    )
      .bind(now, id)
      .run();

    return json({ ok: true, status: 'rejected' });
  });
