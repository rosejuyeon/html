// GET /api/count — 공개. 응답 "개수"와 마감 여부만 돌려줘요. 내용은 절대 포함하지 않아요.
import { json } from '../../lib/access.js';
import { closesAt, isClosed } from '../../lib/deadline.js';

export async function onRequestGet({ env }) {
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM responses').first();
  return json({
    count: Number(row?.n ?? 0),
    open: !isClosed(env),
    closes_at: new Date(closesAt(env)).toISOString(),
  });
}

export function onRequest() {
  return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET' });
}
