# 고벤트에게 바라는 점 — 익명 설문

Cloudflare Pages + Pages Functions + D1.

| 경로 | 공개 여부 | 설명 |
|---|---|---|
| `/` | 공개 | 응답 페이지 (총 제안 개수 표시) |
| `POST /api/responses` | 공개 | 응답 저장. text 1~3000자, 분당 전체 30건 제한 |
| `GET /api/count` | 공개 | 응답 **개수만** 반환 |
| `/admin/` | 관리자 | 전체 응답 (최신순, 전체 복사, CSV) |
| `GET /api/admin/responses` | 관리자 | 전체 응답 JSON |

## 익명성
- 저장하는 값: `text`, `created_date`(KST, 일 단위). 그 외 컬럼은 없어요.
- IP·User-Agent·쿠키를 읽거나 기록하는 코드가 없어요. `console.log`도 없어요.
- 레이트 리밋은 식별자 없이 "분 단위 전체 제출 수"만 세요(`rate_counter`, 10분 뒤 삭제).
- 폰트(Pretendard)는 직접 호스팅해요. 외부 CDN, 분석, 트래킹 요청이 전혀 없어요(CSP로 막혀 있어요).
- 참고: Cloudflare 엣지는 요청을 전달하는 과정에서 IP를 잠깐 처리해요. Pages 프로젝트의 **Web Analytics는 꺼 둔 상태로 유지**해 주세요.

## 관리자 보호 (Cloudflare Access)
Access 정책은 HTTP 메서드를 구분하지 못해요. 그래서 조회 API를 `/api/admin/*`으로 분리했어요.
Access가 지키는 경로는 `/admin*`, `/api/admin/*`이고, 코드에서도 `Cf-Access-Jwt-Assertion`을 다시 검증해요.
`ACCESS_TEAM_DOMAIN`이나 `ACCESS_AUD`가 비어 있으면 관리자 경로는 **항상 403**이에요.

### 관리자 이메일 추가·변경
1. Cloudflare 대시보드 → **Zero Trust** → Access → Applications → `govent-wish admin` → **Policies**
2. `admins` 정책 편집 → Include의 **Emails**에 주소 추가·삭제 → Save
3. 코드에도 허용 목록(`ADMIN_EMAILS`)이 있어서 이중으로 확인해요. 둘 다 바꿔 주세요.
   Workers & Pages → `govent-wish` → Settings → Variables and Secrets → `ADMIN_EMAILS`를
   쉼표로 구분해 수정 → 재배포. 값을 비우면 Access 정책만 따라요.
   (`wrangler.toml`의 `[vars]`도 같은 값으로 맞춰 두면 다음 배포 때 덮어써지지 않아요.)

로그인 방식: 허용된 이메일로 One-time PIN이 가요.

## 백업·내보내기
- 관리자 페이지의 **CSV 다운로드**를 쓰면 돼요. Excel에서 바로 열려요(UTF-8 BOM 포함).
- 아래처럼 SQL 덤프를 받을 수도 있어요.
  ```bash
  npx wrangler d1 export govent-wish --remote --no-schema --table=responses --output=backup.sql
  ```
- CSV로 직접 뽑으려면 JSON으로 받은 뒤 변환하면 돼요.
  ```bash
  npx wrangler d1 execute govent-wish --remote --json --command "SELECT id, created_date, text FROM responses ORDER BY id" > backup.json
  ```
- D1 Time Travel로 최근 30일 안의 시점으로 복원할 수 있어요: `npx wrangler d1 time-travel info govent-wish`

## 응답 삭제
```bash
npx wrangler d1 execute govent-wish --remote --command "DELETE FROM responses WHERE id = 123"
```

## 배포
```bash
npm install
npx wrangler d1 create govent-wish            # 나온 database_id를 wrangler.toml에 넣어요
npx wrangler d1 execute govent-wish --remote --file=schema.sql
npx wrangler pages project create govent-wish --production-branch=main
npx wrangler pages deploy --branch=main
```

## 로컬 개발
```bash
echo 'DEV_ADMIN_BYPASS="1"' > .dev.vars        # localhost에서만 관리자 확인을 건너뛰어요
npm run db:init:local && npm run dev
```
