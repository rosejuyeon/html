// /admin 정적 페이지도 Access JWT가 없으면 내보내지 않아요 (데이터는 없지만 이중 확인).
import { verifyAccess } from '../../lib/access.js';

export async function onRequest({ request, env, next }) {
  if (!(await verifyAccess(request, env))) {
    return new Response('관리자만 볼 수 있어요.', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', 'no-store');
  return out;
}
