import { type Env, json, errorResponse, withErrors } from '../_lib/http';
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
