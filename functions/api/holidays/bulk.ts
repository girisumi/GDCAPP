import { type Env, json, errorResponse, readJson, withErrors, HttpError } from '../../_lib/http';
import { parseCsvObjects } from '../../_lib/csv';
import type { CurrentUser } from '../../_lib/auth';

// Expected columns: date,name,type (type: public|restricted, defaults to public)
export const onRequestPost: PagesFunction<Env> = ({ request, data, env }) =>
  withErrors(async () => {
    const user = (data as any).user as CurrentUser | null;
    if (!user || user.role !== 'admin') return errorResponse(403, 'Admins only');

    const body = await readJson<{ csv?: string }>(request);
    if (!body.csv) throw new HttpError(400, 'csv field is required');

    const rows = parseCsvObjects(body.csv);
    const errors: { row: number; message: string }[] = [];
    let created = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const date = (r.date || '').trim();
      const name = (r.name || '').trim();
      const type = r.type?.trim().toLowerCase() === 'restricted' ? 'restricted' : 'public';

      if (!date || !name) {
        errors.push({ row: i + 2, message: 'Missing required field (date, name)' });
        continue;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        errors.push({ row: i + 2, message: `Invalid date format: ${date} (expected YYYY-MM-DD)` });
        continue;
      }

      try {
        await env.DB.prepare('INSERT INTO holidays (date, name, type) VALUES (?, ?, ?)')
          .bind(date, name, type)
          .run();
        created++;
      } catch (e) {
        errors.push({ row: i + 2, message: 'Could not create row' });
      }
    }

    return json({ created, errors });
  });
