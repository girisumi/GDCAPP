import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';

export const onRequestPatch: PagesFunction<Env> = ({ request, params, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const id = Number(params.id);
    if (!id) throw new HttpError(400, 'Invalid staff id');

    const body = await readJson<{
      status?: 'active' | 'inactive';
      department?: string;
      approvalLevel?: number;
      managerId?: number | null;
      hrId?: number | null;
    }>(request);

    const sets: string[] = [];
    const binds: unknown[] = [];
    if (body.status === 'active' || body.status === 'inactive') {
      sets.push('status = ?');
      binds.push(body.status);
    }
    if (body.department) {
      sets.push('department = ?');
      binds.push(body.department);
    }
    if (body.approvalLevel === 1 || body.approvalLevel === 2) {
      sets.push('approval_level = ?');
      binds.push(body.approvalLevel);
    }
    if ('managerId' in body) {
      sets.push('manager_id = ?');
      binds.push(body.managerId ?? null);
    }
    if ('hrId' in body) {
      sets.push('hr_id = ?');
      binds.push(body.hrId ?? null);
    }
    if (sets.length === 0) throw new HttpError(400, 'No changes supplied');

    binds.push(id);
    await env.DB.prepare(`UPDATE staff SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...binds)
      .run();

    return json({ ok: true });
  });
