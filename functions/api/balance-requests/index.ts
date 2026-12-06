import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';

const SELECT = `
  SELECT br.id, br.leave_type_code as leaveTypeCode, lt.name as leaveTypeName,
         br.amount, br.reason, br.status, br.created_at as createdAt, br.acted_at as actedAt,
         s.id as staffId, s.name as staffName, s.department,
         a.name as approverName
  FROM balance_requests br
  JOIN staff s ON s.id = br.staff_id
  JOIN leave_types lt ON lt.code = br.leave_type_code
  LEFT JOIN staff a ON a.id = br.approver_id
`;

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const url = new URL(request.url);
    const scope = url.searchParams.get('scope') || 'mine';

    if (scope === 'mine') {
      const { results } = await env.DB.prepare(SELECT + ' WHERE br.staff_id = ? ORDER BY br.created_at DESC')
        .bind(user.staffId)
        .all();
      return json({ requests: results });
    }

    if (scope === 'pending') {
      let query = SELECT + ` WHERE br.status = 'pending'`;
      const binds: unknown[] = [];
      if (user.role !== 'admin') {
        query += ' AND br.approver_id = ?';
        binds.push(user.staffId);
      }
      query += ' ORDER BY br.created_at ASC';
      const { results } = await env.DB.prepare(query).bind(...binds).all();
      return json({ requests: results });
    }

    return errorResponse(400, 'Unknown scope');
  });

export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const body = await readJson<{ leaveTypeCode?: string; amount?: number; reason?: string }>(request);
    const leaveTypeCode = (body.leaveTypeCode || '').trim().toUpperCase();
    const amount = Number(body.amount);
    const reason = (body.reason || '').trim();

    if (!reason) throw new HttpError(400, 'Reason is required');
    if (!Number.isFinite(amount) || amount <= 0) throw new HttpError(400, 'Amount must be a positive number');

    const type = await env.DB.prepare('SELECT code FROM leave_types WHERE code = ?').bind(leaveTypeCode).first();
    if (!type) throw new HttpError(400, 'Unknown leave type');

    const approverId = user.managerId ?? user.hrId;
    if (!approverId) {
      throw new HttpError(400, 'No manager or HR is configured for your account; contact admin');
    }

    const result = await env.DB.prepare(
      `INSERT INTO balance_requests (staff_id, leave_type_code, amount, reason, status, approver_id)
       VALUES (?, ?, ?, ?, 'pending', ?)`
    )
      .bind(user.staffId, leaveTypeCode, amount, reason, approverId)
      .run();

    return json({ ok: true, requestId: result.meta.last_row_id }, { status: 201 });
  });
