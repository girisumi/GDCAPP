import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import type { CurrentUser } from '../../_lib/auth';

export const onRequestGet: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user) return errorResponse(401, 'Not signed in');

    const url = new URL(request.url);
    const year = url.searchParams.get('year');

    let query = 'SELECT id, date, name, type FROM holidays';
    const binds: unknown[] = [];
    if (year) {
      query += ' WHERE date LIKE ?';
      binds.push(`${year}-%`);
    }
    query += ' ORDER BY date';

    const { results } = await env.DB.prepare(query).bind(...binds).all();
    return json({ holidays: results });
  });

export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const body = await readJson<{ date?: string; name?: string; type?: string }>(request);
    const date = (body.date || '').trim();
    const name = (body.name || '').trim();
    const type = body.type === 'restricted' ? 'restricted' : 'public';

    if (!date || !name) throw new HttpError(400, 'Date and name are required');

    const result = await env.DB.prepare(
      'INSERT INTO holidays (date, name, type) VALUES (?, ?, ?)'
    )
      .bind(date, name, type)
      .run();

    return json({ ok: true, holidayId: result.meta.last_row_id }, { status: 201 });
  });
