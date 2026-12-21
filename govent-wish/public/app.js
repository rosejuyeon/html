(() => {
  const $ = (id) => document.getElementById(id);
  const ERR = '보내지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  const status = (t, err) => { $('status').textContent = t; $('status').className = err ? 'err' : ''; };

  async function loadCount() {
    try {
      const r = await fetch('/api/count', { cache: 'no-store', credentials: 'omit' });
      if (!r.ok) return;
      const { count } = await r.json();
      if (Number.isInteger(count)) { $('n').textContent = count.toLocaleString('ko-KR'); $('tally').hidden = false; }
    } catch (e) { /* 개수는 보조 정보라 실패해도 조용히 넘어가요 */ }
  }

  $('f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('wish').value.trim();
    if (!text) { status('내용을 적어 주세요.', true); return; }
    if (text.length > 3000) { status('3000자 이내로 적어 주세요.', true); return; }
    $('send').disabled = true; status('보내는 중…');
    try {
      const r = await fetch('/api/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!r.ok) throw new Error(String(r.status));
      alert('보냈어요. 소중한 의견 고마워요!');
      $('f').reset(); $('f').style.display = 'none'; $('done').style.display = 'block'; status('');
      loadCount();
    } catch (err) {
      status(ERR, true);
    } finally {
      $('send').disabled = false;
    }
  });

  $('again').addEventListener('click', () => {
    $('done').style.display = 'none'; $('f').style.display = 'block'; $('wish').focus();
  });

  loadCount();
})();
