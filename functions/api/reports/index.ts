import { type Env, json, errorResponse, withErrors, HttpError, csvResponse } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';
import { toCsv } from '../../_lib/csv';

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const url = new URL(request.url);
    const from = (url.searchParams.get('from') || '').trim();
    const to = (url.searchParams.get('to') || '').trim();
    const departments = (url.searchParams.get('departments') || '')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
    const types = (url.searchParams.get('types') || '')
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter(Boolean);
    const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';

    if (!from || !to) throw new HttpError(400, 'from and to dates are required');

    let query = `
      SELECT s.name as staffName, s.employee_code as employeeCode, s.department,
             lr.leave_type_code as leaveTypeCode, lt.name as leaveTypeName,
             lr.day_type as dayType, lr.start_date as startDate, lr.end_date as endDate,
             lr.days, lr.status, lr.reason
      FROM leave_requests lr
      JOIN staff s ON s.id = lr.staff_id
      JOIN leave_types lt ON lt.code = lr.leave_type_code
      WHERE lr.start_date <= ? AND lr.end_date >= ?
    `;
    const binds: unknown[] = [to, from];

    if (departments.length > 0) {
      query += ` AND s.department IN (${departments.map(() => '?').join(',')})`;
      binds.push(...departments);
    }
    if (types.length > 0) {
      query += ` AND lr.leave_type_code IN (${types.map(() => '?').join(',')})`;
      binds.push(...types);
    }
    query += ' ORDER BY lr.start_date, s.name';

    const { results } = await env.DB.prepare(query).bind(...binds).all<any>();

    if (format === 'csv') {
      const rows = [
        ['Employee', 'Code', 'Department', 'Leave Type', 'Day Type', 'From', 'To', 'Days', 'Status', 'Reason'],
        ...results.map((r: any) => [
          r.staffName,
          r.employeeCode,
          r.department,
          r.leaveTypeName,
          r.dayType,
          r.startDate,
          r.endDate,
          String(r.days),
          r.status,
          r.reason,
        ]),
      ];
      return csvResponse(toCsv(rows), `leave-report_${from}_to_${to}.csv`);
    }

    return json({ rows: results });
  });
