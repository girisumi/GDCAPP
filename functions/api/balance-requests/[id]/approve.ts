import { type Env, json, errorResponse, withErrors, HttpError } from '../../../_lib/http';
import type { CurrentUser } from '../../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid request id');

    const req = await env.DB.prepare(
      'SELECT id, staff_id, leave_type_code, amount, status, approver_id FROM balance_requests WHERE id = ?'
    )
      .bind(id)
      .first<{
        id: number;
        staff_id: number;
        leave_type_code: string;
        amount: number;
        status: string;
        approver_id: number | null;
      }>();
    if (!req) throw new HttpError(404, 'Balance request not found');
    if (req.status !== 'pending') throw new HttpError(400, 'This request is not pending');

    const authorized = user.role === 'admin' || user.staffId === req.approver_id;
    if (!authorized) throw new HttpError(403, 'You are not the approver for this request');

    await env.DB.prepare(
      `INSERT INTO leave_balances (staff_id, leave_type_code, balance) VALUES (?, ?, 0)
       ON CONFLICT(staff_id, leave_type_code) DO NOTHING`
    )
      .bind(req.staff_id, req.leave_type_code)
      .run();

    await env.DB.prepare(
      `UPDATE leave_balances SET balance = balance + ? WHERE staff_id = ? AND leave_type_code = ?`
    )
      .bind(req.amount, req.staff_id, req.leave_type_code)
      .run();

    await env.DB.prepare(
      `UPDATE balance_requests SET status = 'approved', acted_at = datetime('now') WHERE id = ?`
    )
      .bind(id)
      .run();

    return json({ ok: true, status: 'approved' });
  });
