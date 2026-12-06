import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import { parseCsvObjects } from '../../_lib/csv';
import { hashPassword } from '../../_lib/auth';
import type { CurrentUser } from '../../_lib/auth';

// Expected columns: name,email,employee_code,department,approval_level,manager_email,hr_email
export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const body = await readJson<{ csv?: string }>(request);
    if (!body.csv) throw new HttpError(400, 'csv field is required');

    const rows = parseCsvObjects(body.csv);
    const errors: { row: number; message: string }[] = [];
    let created = 0;
    const passwordHash = await hashPassword('password123');

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const name = (r.name || '').trim();
      const email = (r.email || '').trim().toLowerCase();
      const employeeCode = (r.employee_code || '').trim();
      const department = (r.department || '').trim();
      const approvalLevel = r.approval_level?.trim() === '1' ? 1 : 2;
      const managerEmail = (r.manager_email || '').trim().toLowerCase();
      const hrEmail = (r.hr_email || '').trim().toLowerCase();

      if (!name || !email || !employeeCode || !department) {
        errors.push({ row: i + 2, message: 'Missing required field (name, email, employee_code, department)' });
        continue;
      }

      try {
        let managerId: number | null = null;
        let hrId: number | null = null;
        if (managerEmail) {
          const m = await env.DB.prepare('SELECT id FROM staff WHERE lower(email) = ?').bind(managerEmail).first<{ id: number }>();
          if (!m) {
            errors.push({ row: i + 2, message: `manager_email ${managerEmail} not found` });
            continue;
          }
          managerId = m.id;
        }
        if (hrEmail) {
          const h = await env.DB.prepare('SELECT id FROM staff WHERE lower(email) = ?').bind(hrEmail).first<{ id: number }>();
          if (!h) {
            errors.push({ row: i + 2, message: `hr_email ${hrEmail} not found` });
            continue;
          }
          hrId = h.id;
        }

        const result = await env.DB.prepare(
          `INSERT INTO staff (employee_code, name, email, department, approval_level, manager_id, hr_id, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
        )
          .bind(employeeCode, name, email, department, approvalLevel, managerId, hrId)
          .run();

        await env.DB.prepare(
          `INSERT INTO users (staff_id, email, password_hash, role) VALUES (?, ?, ?, 'staff')`
        )
          .bind(result.meta.last_row_id, email, passwordHash)
          .run();

        created++;
      } catch (e: any) {
        const message = String(e?.message || e).includes('UNIQUE')
          ? 'Duplicate email or employee_code'
          : 'Could not create row';
        errors.push({ row: i + 2, message });
      }
    }

    return json({ created, errors, defaultPassword: 'password123' });
  });
