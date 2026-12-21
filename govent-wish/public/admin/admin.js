(() => {
  const $ = (id) => document.getElementById(id);
  const status = (t, err) => { $('status').textContent = t; $('status').className = err ? 'err' : ''; $('status').hidden = !t; };
  let rows = [];

  function render() {
    const list = $('list');
    list.replaceChildren();
    for (const r of rows) {
      const li = document.createElement('li');
      const t = document.createElement('time');
      t.dateTime = r.created_date;
      t.textContent = r.created_date;          // textContent only — never innerHTML
      li.append(t, document.createTextNode(r.text));
      list.append(li);
    }
    $('count').textContent = rows.length.toLocaleString('ko-KR');
    $('none').hidden = rows.length > 0;
    $('groups').hidden = false;
    $('copy').disabled = $('csv').disabled = rows.length === 0;
  }

  async function load() {
    status('불러오는 중…');
    try {
      const r = await fetch('/api/admin/responses', { cache: 'no-store', credentials: 'same-origin', redirect: 'manual' });
      if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) {
        status('관리자 로그인이 필요해요. 페이지를 새로고침해 다시 로그인해 주세요.', true); return;
      }
      if (!r.ok) throw new Error(String(r.status));
      const data = await r.json();
      rows = Array.isArray(data.responses) ? data.responses : [];
      render(); status('');
    } catch (e) {
      status('불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.', true);
    }
  }

  function flash(btn, msg, orig) { btn.textContent = msg; setTimeout(() => { btn.textContent = orig; }, 1600); }

  $('copy').addEventListener('click', async () => {
    const txt = rows.map((r) => '- ' + r.text.replace(/\s*\r?\n\s*/g, ' ')).join('\n');
    try { await navigator.clipboard.writeText(txt); flash($('copy'), '복사했어요', '전체 복사'); }
    catch (e) { flash($('copy'), '복사 실패', '전체 복사'); }
  });

  // Excel에서 수식으로 해석되지 않도록 =,+,-,@ 등으로 시작하는 값 앞에 ' 를 붙여요.
  const cell = (v) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  $('csv').addEventListener('click', () => {
    const lines = [['번호', '제출일', '내용'].map(cell).join(',')];
    rows.forEach((r, i) => lines.push([rows.length - i, r.created_date, r.text].map(cell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'govent-wish-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('reload').addEventListener('click', load);
  load();
})();
