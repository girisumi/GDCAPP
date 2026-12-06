import { type Env, json, errorResponse, withErrors, HttpError } from '../../../_lib/http';
import type { CurrentUser } from '../../../_lib/auth';

export const onRequestPost: PagesFunction<Env> = ({ params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid request id');

    const req = await env.DB.prepare(
      `SELECT id, staff_id, leave_type_code, days, status, manager_id, hr_id FROM leave_requests WHERE id = ?`
    )
      .bind(id)
      .first<{
        id: number;
        staff_id: number;
        leave_type_code: string;
        days: number;
        status: string;
        manager_id: number | null;
        hr_id: number | null;
      }>();
    if (!req) throw new HttpError(404, 'Leave request not found');

    if (req.status !== 'pending_l1' && req.status !== 'pending_l2') {
      throw new HttpError(400, 'This request is not pending approval');
    }

    const requiredApproverId = req.status === 'pending_l1' ? req.manager_id : req.hr_id;
    const authorized = user.role === 'admin' || user.staffId === requiredApproverId;
    if (!authorized) throw new HttpError(403, 'You are not the approver for this request');

    const now = new Date().toISOString();

    if (req.status === 'pending_l1') {
      await env.DB.prepare(
        `UPDATE leave_requests SET status = 'pending_l2', manager_action = 'approved', manager_acted_at = ? WHERE id = ?`
      )
        .bind(now, id)
        .run();
      return json({ ok: true, status: 'pending_l2' });
    }

    // pending_l2 -> final approval, deduct balance
    await env.DB.prepare(
      `INSERT INTO leave_balances (staff_id, leave_type_code, balance) VALUES (?, ?, 0)
       ON CONFLICT(staff_id, leave_type_code) DO NOTHING`
    )
      .bind(req.staff_id, req.leave_type_code)
      .run();

    await env.DB.prepare(
      `UPDATE leave_balances SET balance = balance - ? WHERE staff_id = ? AND leave_type_code = ?`
    )
      .bind(req.days, req.staff_id, req.leave_type_code)
      .run();

    await env.DB.prepare(
      `UPDATE leave_requests SET status = 'approved', hr_action = 'approved', hr_acted_at = ? WHERE id = ?`
    )
      .bind(now, id)
      .run();

    return json({ ok: true, status: 'approved' });
  });
