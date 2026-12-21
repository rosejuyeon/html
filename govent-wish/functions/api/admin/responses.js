// GET /api/admin/responses — 관리자 전용 (Cloudflare Access + JWT 재검증).
import { verifyAccess, json } from '../../../lib/access.js';

export async function onRequestGet({ request, env }) {
  if (!(await verifyAccess(request, env))) return json({ error: 'forbidden' }, 403);
  const { results } = await env.DB
    .prepare('SELECT id, text, created_date FROM responses ORDER BY id DESC')
    .all();
  return json({ responses: results || [] });
}

export function onRequest() {
  return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET' });
}
