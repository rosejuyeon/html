// 응답 마감 시각. wrangler.toml 의 CLOSES_AT(ISO 8601)로 바꿀 수 있어요.
export const DEFAULT_CLOSES_AT = '2026-12-24T17:00:00+09:00';
export const closesAt = (env) => {
  const t = Date.parse(env.CLOSES_AT || DEFAULT_CLOSES_AT);
  return Number.isFinite(t) ? t : Date.parse(DEFAULT_CLOSES_AT);
};
export const isClosed = (env) => Date.now() >= closesAt(env);
