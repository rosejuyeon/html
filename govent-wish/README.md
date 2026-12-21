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

### 처음 설정 (배포 후 한 번)
1. https://one.dash.cloudflare.com 접속 → (처음이면) 팀 이름 정하기 (예: `govent`) → **Free** 플랜 선택.
   결제 수단 등록을 요구할 수 있지만, 50명 이하는 청구되지 않아요.
2. **Access → Applications → Add an application → Self-hosted**
   - Application name: `govent-wish admin`, Session duration: `24 hours`
   - Public hostname 두 줄 추가:
     - Domain `govent-wish.pages.dev`, Path `admin`
     - Domain `govent-wish.pages.dev`, Path `api/admin`
   - Identity providers: **One-time PIN** (기본값)
3. **Policy**: Name `admins`, Action **Allow**, Include → **Emails** → `jj@govent.kr` → Save
4. 저장한 앱의 Overview(또는 Basic information)에서 **Application Audience (AUD) Tag**를 복사해요.
   팀 도메인은 Settings → **Team name and domain**에 있어요(`<팀이름>.cloudflareaccess.com`).
5. `wrangler.toml`의 `[vars]`를 채우고 다시 배포해요.
   ```toml
   ACCESS_TEAM_DOMAIN = "govent.cloudflareaccess.com"
   ACCESS_AUD = "복사한 AUD 태그"
   ```
   ```bash
   npx wrangler pages deploy --branch=main
   ```
   (AUD는 비밀값이 아니에요. 그래도 저장소에 남기기 싫으면 `wrangler.toml`에서 빼고, 대시보드 Settings → Variables에 넣어도 돼요.)
6. 확인: 시크릿 창에서 `https://govent-wish.pages.dev/admin/` 접속 → 이메일 PIN 로그인 → 목록이 보이면 끝이에요.

미리보기 배포(`<해시>.govent-wish.pages.dev`)는 AUD가 맞지 않아서 코드에서 403이 나요.
그래도 Pages → Settings → General에서 **Preview deployments에 Access 정책 켜기**를 해 두면 더 안전해요.

### 관리자 이메일 추가·변경
1. Zero Trust → Access → Applications → `govent-wish admin` → **Policies** → `admins` 편집 →
   Include의 **Emails**에 주소 추가·삭제 → Save
2. 코드 쪽 허용 목록도 같이 바꿔요. `wrangler.toml`의 `ADMIN_EMAILS = "a@govent.kr,b@govent.kr"`를 수정하고
   `npx wrangler pages deploy --branch=main` 하세요. 값을 비우면 Access 정책만 따라요.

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

## QR 코드
`qr/govent-wish-qr.png` → `https://govent-wish.pages.dev/` (프로젝트 이름을 바꾸면 다시 만들어야 해요)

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
