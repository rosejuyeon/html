-- 응답: 내용과 제출 날짜(일 단위, KST)만 저장해요. 요청자 정보 컬럼은 없어요.
CREATE TABLE IF NOT EXISTS responses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  text         TEXT    NOT NULL CHECK (length(text) BETWEEN 1 AND 3000),
  created_date TEXT    NOT NULL  -- 'YYYY-MM-DD'
);

-- 레이트 리밋용 분 단위 전체 카운터 (식별자 없음, 10분 지나면 삭제)
CREATE TABLE IF NOT EXISTS rate_counter (
  minute INTEGER PRIMARY KEY,
  n      INTEGER NOT NULL
);
