import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';
import { daysBetweenInclusive, initialStatus } from '../../_lib/leave';

const REQUEST_SELECT = `
  SELECT lr.id, lr.leave_type_code as leaveTypeCode, lt.name as leaveTypeName,
         lr.day_type as dayType, lr.half_session as halfSession,
         lr.start_date as startDate, lr.end_date as endDate, lr.days, lr.reason,
         lr.status, lr.approval_level_required as approvalLevelRequired,
         lr.created_at as createdAt,
         s.id as staffId, s.name as staffName, s.department,
         m.name as managerName, h.name as hrName
  FROM leave_requests lr
  JOIN staff s ON s.id = lr.staff_id
  JOIN leave_types lt ON lt.code = lr.leave_type_code
  LEFT JOIN staff m ON m.id = lr.manager_id
  LEFT JOIN staff h ON h.id = lr.hr_id
`;

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const url = new URL(request.url);
    const scope = url.searchParams.get('scope') || 'mine';

    if (scope === 'mine') {
      const { results } = await env.DB.prepare(
        REQUEST_SELECT + ' WHERE lr.staff_id = ? ORDER BY lr.created_at DESC'
      )
        .bind(user.staffId)
        .all();
      return json({ requests: results });
    }

    if (scope === 'pending') {
      let query = REQUEST_SELECT + ` WHERE (
        (lr.status = 'pending_l1' AND lr.manager_id = ?) OR
        (lr.status = 'pending_l2' AND lr.hr_id = ?)`;
      const binds: unknown[] = [user.staffId, user.staffId];
      if (user.role === 'admin') {
        query += ` OR lr.status IN ('pending_l1','pending_l2')`;
      }
      query += ') ORDER BY lr.created_at ASC';
      const { results } = await env.DB.prepare(query).bind(...binds).all();
      return json({ requests: results });
    }

    return errorResponse(400, 'Unknown scope');
  });

export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const body = await readJson<{
      leaveTypeCode?: string;
      dayType?: 'full' | 'half';
      halfSession?: 'first' | 'second';
      startDate?: string;
      endDate?: string;
      reason?: string;
    }>(request);

    const leaveTypeCode = (body.leaveTypeCode || '').trim().toUpperCase();
    const reason = (body.reason || '').trim();
    const dayType = body.dayType === 'half' ? 'half' : 'full';

    if (!reason) throw new HttpError(400, 'Reason / remarks is required');

    const type = await env.DB.prepare('SELECT code FROM leave_types WHERE code = ?').bind(leaveTypeCode).first();
    if (!type) throw new HttpError(400, 'Unknown leave type');

    let startDate = (body.startDate || '').trim();
    let endDate = (body.endDate || '').trim();
    let days: number;
    let halfSession: string | null = null;

    if (dayType === 'half') {
      if (!startDate) throw new HttpError(400, 'Date is required');
      if (body.halfSession !== 'first' && body.halfSession !== 'second') {
        throw new HttpError(400, 'Select first or second half');
      }
      halfSession = body.halfSession;
      endDate = startDate;
      days = 0.5;
    } else {
      if (!startDate || !endDate) throw new HttpError(400, 'From and to dates are required');
      if (endDate < startDate) throw new HttpError(400, 'To date must be on or after from date');
      days = daysBetweenInclusive(startDate, endDate);
    }

    const balRow = await env.DB.prepare(
      'SELECT balance FROM leave_balances WHERE staff_id = ? AND leave_type_code = ?'
    )
      .bind(user.staffId, leaveTypeCode)
      .first<{ balance: number }>();
    const available = balRow?.balance ?? 0;
    if (available < days) {
      throw new HttpError(400, `Insufficient ${leaveTypeCode} balance: ${available} available, ${days} requested`);
    }

    const status = initialStatus({
      approvalLevel: user.approvalLevel,
      managerId: user.managerId,
      hrId: user.hrId,
    });

    const result = await env.DB.prepare(
      `INSERT INTO leave_requests
        (staff_id, leave_type_code, day_type, half_session, start_date, end_date, days, reason,
         status, approval_level_required, manager_id, hr_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        user.staffId,
        leaveTypeCode,
        dayType,
        halfSession,
        startDate,
        endDate,
        days,
        reason,
        status,
        user.approvalLevel,
        user.managerId,
        user.hrId
      )
      .run();

    return json({ ok: true, requestId: result.meta.last_row_id, status, days }, { status: 201 });
  });
