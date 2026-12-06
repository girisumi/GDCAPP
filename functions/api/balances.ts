import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../_lib/http';
import type { CurrentUser } from '../_lib/auth';

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const url = new URL(request.url);
    const scope = url.searchParams.get('scope') || 'mine';
    const department = url.searchParams.get('department');

    const typesRes = await env.DB.prepare('SELECT code FROM leave_types ORDER BY sort_order').all<{ code: string }>();
    const codes = typesRes.results.map((r) => r.code);

    if (scope === 'all') {
      if (user.role !== 'admin') return errorResponse(403, 'Admins only');

      let staffQuery = `SELECT id, name, employee_code as employeeCode, department FROM staff WHERE status = 'active'`;
      const binds: unknown[] = [];
      if (department) {
        staffQuery += ' AND department = ?';
        binds.push(department);
      }
      staffQuery += ' ORDER BY name';

      const staffRes = await env.DB.prepare(staffQuery).bind(...binds).all<any>();
      const balRes = await env.DB.prepare('SELECT staff_id, leave_type_code, balance FROM leave_balances').all<any>();

      const byStaff = new Map<number, Record<string, number>>();
      for (const b of balRes.results) {
        if (!byStaff.has(b.staff_id)) byStaff.set(b.staff_id, {});
        byStaff.get(b.staff_id)![b.leave_type_code] = b.balance;
      }

      const staff = staffRes.results.map((s: any) => {
        const bal = byStaff.get(s.id) || {};
        const total = codes.reduce((sum, c) => sum + (bal[c] || 0), 0);
        return { ...s, balances: bal, total };
      });

      return json({ leaveTypeCodes: codes, staff });
    }

    // scope === 'mine'
    const balRes = await env.DB.prepare(
      'SELECT leave_type_code, balance FROM leave_balances WHERE staff_id = ?'
    )
      .bind(user.staffId)
      .all<any>();
    const balances: Record<string, number> = {};
    for (const b of balRes.results) balances[b.leave_type_code] = b.balance;

    return json({ leaveTypeCodes: codes, balances });
  });

// Admin-only: manually add to (or subtract from) a staff member's leave balance.
export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const body = await readJson<{ staffId?: number; leaveTypeCode?: string; delta?: number }>(request);
    const staffId = Number(body.staffId);
    const leaveTypeCode = (body.leaveTypeCode || '').trim().toUpperCase();
    const delta = Number(body.delta);

    if (!staffId || !leaveTypeCode || !Number.isFinite(delta) || delta === 0) {
      throw new HttpError(400, 'staffId, leaveTypeCode and a non-zero delta are required');
    }

    const type = await env.DB.prepare('SELECT code FROM leave_types WHERE code = ?').bind(leaveTypeCode).first();
    if (!type) throw new HttpError(400, 'Unknown leave type');

    const staff = await env.DB.prepare('SELECT id FROM staff WHERE id = ?').bind(staffId).first();
    if (!staff) throw new HttpError(404, 'Staff member not found');

    await env.DB.prepare(
      `INSERT INTO leave_balances (staff_id, leave_type_code, balance) VALUES (?, ?, 0)
       ON CONFLICT(staff_id, leave_type_code) DO NOTHING`
    )
      .bind(staffId, leaveTypeCode)
      .run();

    await env.DB.prepare(
      `UPDATE leave_balances SET balance = balance + ? WHERE staff_id = ? AND leave_type_code = ?`
    )
      .bind(delta, staffId, leaveTypeCode)
      .run();

    const updated = await env.DB.prepare(
      'SELECT balance FROM leave_balances WHERE staff_id = ? AND leave_type_code = ?'
    )
      .bind(staffId, leaveTypeCode)
      .first<{ balance: number }>();

    return json({ ok: true, balance: updated?.balance ?? 0 });
  });
