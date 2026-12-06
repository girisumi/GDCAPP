import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import { hashPassword } from '../../_lib/auth';
import type { CurrentUser } from '../../_lib/auth';

const STAFF_SELECT = `
  SELECT s.id, s.employee_code as employeeCode, s.name, s.email, s.department,
         s.approval_level as approvalLevel, s.status,
         s.manager_id as managerId, s.hr_id as hrId,
         m.name as managerName, h.name as hrName
  FROM staff s
  LEFT JOIN staff m ON m.id = s.manager_id
  LEFT JOIN staff h ON h.id = s.hr_id
`;

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const url = new URL(request.url);
    const dept = url.searchParams.get('department');
    let query = STAFF_SELECT + ' WHERE 1=1';
    const binds: unknown[] = [];
    if (dept) {
      query += ' AND s.department = ?';
      binds.push(dept);
    }
    query += ' ORDER BY s.name';

    const { results } = await env.DB.prepare(query)
      .bind(...binds)
      .all();
    return json({ staff: results });
  });

export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const body = await readJson<{
      name?: string;
      email?: string;
      employeeCode?: string;
      department?: string;
      approvalLevel?: number;
      managerId?: number | null;
      hrId?: number | null;
    }>(request);

    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const employeeCode = (body.employeeCode || '').trim();
    const department = (body.department || '').trim();
    const approvalLevel = body.approvalLevel === 1 ? 1 : 2;

    if (!name || !email || !employeeCode || !department) {
      throw new HttpError(400, 'name, email, employeeCode and department are required');
    }

    const result = await env.DB.prepare(
      `INSERT INTO staff (employee_code, name, email, department, approval_level, manager_id, hr_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
    )
      .bind(employeeCode, name, email, department, approvalLevel, body.managerId ?? null, body.hrId ?? null)
      .run();

    const staffId = result.meta.last_row_id;
    const passwordHash = await hashPassword('password123');
    await env.DB.prepare(
      `INSERT INTO users (staff_id, email, password_hash, role) VALUES (?, ?, ?, 'staff')`
    )
      .bind(staffId, email, passwordHash)
      .run();

    return json({ ok: true, staffId, defaultPassword: 'password123' }, { status: 201 });
  });
