import { type Env, json, errorResponse, withErrors } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = ({ data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const approverRow = await env.DB.prepare(
      `SELECT COUNT(*) as n FROM staff WHERE (manager_id = ? OR hr_id = ?) AND status = 'active'`
    )
      .bind(user.staffId, user.staffId)
      .first<{ n: number }>();

    return json({
      staffId: user.staffId,
      email: user.email,
      name: user.name,
      employeeCode: user.employeeCode,
      department: user.department,
      role: user.role,
      isAdmin: user.role === 'admin',
      isApprover: user.role === 'admin' || (approverRow?.n ?? 0) > 0,
    });
  });
