import type { Env } from './_lib/http';
import { getCurrentUser } from './_lib/auth';

// Attaches the current logged-in user (or null) to context.data for API
// routes. Static page requests skip the DB lookup entirely.
export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  if (url.pathname.startsWith('/api/')) {
    (context.data as any).user = await getCurrentUser(context.env.DB, context.request);
  }
  return context.next();
};
