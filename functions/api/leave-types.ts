import { type Env, json, errorResponse, withErrors } from '../_lib/http';
import type { CurrentUser } from '../_lib/auth';

export const onRequestGet: PagesFunction<Env> = ({ data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const { results } = await env.DB.prepare(
      'SELECT code, name FROM leave_types ORDER BY sort_order'
    ).all();
    return json({ leaveTypes: results });
  });
