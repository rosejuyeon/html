// POST /api/responses — 공개. 응답 내용(text)과 제출 날짜(일 단위, KST)만 저장해요.
// IP·User-Agent·쿠키 등 요청자 정보는 읽지도, 저장하지도, 로그로 남기지도 않아요.
import { json } from '../../lib/access.js';
import { isClosed } from '../../lib/deadline.js';

const MAX_LEN = 3000;
const MAX_BODY = 32 * 1024;
// 레이트 리밋: 식별자 없이 "분 단위 전체 제출 수"만 세요. (환경변수 RATE_LIMIT_PER_MIN으로 조정)
const DEFAULT_LIMIT_PER_MIN = 30;

const kstDate = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

export async function onRequestPost({ request, env }) {
  if (isClosed(env)) return json({ error: 'closed' }, 410);

  const ct = request.headers.get('Content-Type') || '';
  if (!ct.toLowerCase().startsWith('application/json')) return json({ error: 'bad_request' }, 415);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);

  let text;
  try { text = JSON.parse(raw).text; } catch (e) { return json({ error: 'bad_request' }, 400); }
  if (typeof text !== 'string') return json({ error: 'bad_request' }, 400);
  text = text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (text.length < 1 || text.length > MAX_LEN) return json({ error: 'invalid_length' }, 400);

  const limit = Number(env.RATE_LIMIT_PER_MIN) || DEFAULT_LIMIT_PER_MIN;
  const minute = Math.floor(Date.now() / 60000);
  const [counter] = await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO rate_counter (minute, n) VALUES (?1, 1) ON CONFLICT(minute) DO UPDATE SET n = n + 1 RETURNING n',
    ).bind(minute),
    env.DB.prepare('DELETE FROM rate_counter WHERE minute < ?1').bind(minute - 10),
  ]);
  const n = counter.results?.[0]?.n ?? 0;
  if (n > limit) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });

  await env.DB.prepare('INSERT INTO responses (text, created_date) VALUES (?1, ?2)').bind(text, kstDate()).run();
  return json({ ok: true }, 201);
}

export function onRequest() {
  return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' });
}
