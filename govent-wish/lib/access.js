// Cloudflare Access JWT 검증 (Cf-Access-Jwt-Assertion 헤더).
// Access 앱이 /admin* 과 /api/admin/* 를 막고 있어도, 여기서 한 번 더 확인해요.
// 환경변수가 빠져 있으면 무조건 거부해요(fail closed).
//   ACCESS_TEAM_DOMAIN  예: govent.cloudflareaccess.com
//   ACCESS_AUD          Access 애플리케이션의 Application Audience (AUD) Tag
//   ADMIN_EMAILS        (선택) 쉼표로 구분한 허용 이메일. 비우면 Access 정책만 따라요.

const b64urlToBytes = (s) => {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const decodeJson = (s) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

let certCache = { domain: '', at: 0, keys: [] };

async function getKeys(domain) {
  const now = Date.now();
  if (certCache.domain === domain && now - certCache.at < 10 * 60 * 1000) return certCache.keys;
  const r = await fetch(`https://${domain}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error('certs fetch failed');
  const { keys } = await r.json();
  certCache = { domain, at: now, keys: keys || [] };
  return certCache.keys;
}

export async function verifyAccess(request, env) {
  const host = new URL(request.url).hostname;
  if (env.DEV_ADMIN_BYPASS === '1' && (host === 'localhost' || host === '127.0.0.1')) {
    return { email: 'dev@localhost' };
  }
  const domain = (env.ACCESS_TEAM_DOMAIN || '').trim();
  const aud = (env.ACCESS_AUD || '').trim();
  if (!domain || !aud) return null;

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeJson(parts[0]);
    const payload = decodeJson(parts[1]);
    if (header.alg !== 'RS256') return null;

    const jwk = (await getKeys(domain)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1]),
    );
    if (!ok) return null;

    const now = Math.floor(Date.now() / 1000);
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!auds.includes(aud)) return null;
    if (payload.iss !== `https://${domain}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp < now) return null;
    if (typeof payload.nbf === 'number' && payload.nbf > now + 60) return null;

    const email = String(payload.email || '').toLowerCase();
    const allow = (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (allow.length && !allow.includes(email)) return null;
    return { email };
  } catch (e) {
    return null;
  }
}

export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
