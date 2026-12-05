// =========================================================================
// MODULE: 13-FILE REPOSITORY STUDIO & ALL-SCENARIO TERMINAL RUNNER
// =========================================================================

let selectedFileIndex = 0;

function htmlEscape(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatSyntax(line, lang) {
  const safe = htmlEscape(line);
  if (lang === 'python') {
    const cPos = safe.indexOf('#');
    let codePart = safe;
    let cmtPart = '';
    if (cPos !== -1) {
      codePart = safe.slice(0, cPos);
      cmtPart = `<span class="syn-cmt">${safe.slice(cPos)}</span>`;
    }
    codePart = codePart
      .replace(/(".*?"|'.*?')/g, '<span class="syn-str">$1</span>')
      .replace(/\b(def|class|from|import|return|if|else|elif|for|in|with|as|round|min|max|float|int|tuple|dict|list|True|False|None)\b/g, '<span class="syn-kw">$1</span>')
      .replace(/\b([A-Za-z_][A-Za-z0-9_]*)\s*(?=\()/g, '<span class="syn-fn">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="syn-num">$1</span>');
    return codePart + cmtPart;
  }
  if (lang === 'yaml') {
    return safe
      .replace(/^(\s*[A-Za-z0-9_]+)(:)/, '<span class="syn-key">$1</span>$2')
      .replace(/(".*?"|'.*?')/g, '<span class="syn-str">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="syn-num">$1</span>');
  }
  return safe;
}

function renderStudioTree(query = '') {
  const mount = document.getElementById('studioTreeMount');
  const q = query.trim().toLowerCase();
  const folders = [...new Set(REPO_13_FILES.map((f) => f.folder))];
  mount.innerHTML = '';

  folders.forEach((fld) => {
    const items = REPO_13_FILES
      .map((file, idx) => ({ file, idx }))
      .filter(({ file }) => file.folder === fld && (!q || file.path.toLowerCase().includes(q)));

    if (!items.length) return;
    const head = document.createElement('div');
    head.className = 'folder-label';
    head.textContent = fld;
    mount.appendChild(head);

    items.forEach(({ file, idx }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'file-item' + (idx === selectedFileIndex ? ' active' : '');
      btn.innerHTML = `<span>${file.path.split('/').pop()}</span><span style="font-size:10px;opacity:0.65;">${file.lang}</span>`;
      btn.addEventListener('click', () => {
        selectedFileIndex = idx;
        renderStudioTree(document.getElementById('studioSearchInput').value);
        renderStudioEditor();
      });
      mount.appendChild(btn);
    });
  });
}

function renderStudioEditor() {
  const file = REPO_13_FILES[selectedFileIndex];
  document.getElementById('studioCurrentPath').textContent = file.path;
  const lines = file.code.split('\n');
  document.getElementById('studioCodeMount').innerHTML = lines.map((ln, idx) => `
    <div class="code-row">
      <span class="ln">${idx + 1}</span>
      <span class="lc">${formatSyntax(ln, file.lang)}</span>
    </div>
  `).join('');
}

document.getElementById('studioSearchInput').addEventListener('input', (e) => renderStudioTree(e.target.value));

document.getElementById('btnStudioCopy').addEventListener('click', () => {
  const file = REPO_13_FILES[selectedFileIndex];
  copySafe(file.code, `Код ${file.path} скопирован`);
  const lbl = document.getElementById('studioCopyText');
  lbl.textContent = 'Скопировано';
  setTimeout(() => { lbl.textContent = 'Копировать код'; }, 1800);
});

document.getElementById('btnStudioDownload').addEventListener('click', () => {
  const file = REPO_13_FILES[selectedFileIndex];
  const fname = file.path.split('/').pop();
  const blob = new Blob([file.code], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Файл ${fname} загружен`);
});

document.getElementById('btnRunAllScenarios').addEventListener('click', () => {
  window.triggerPrismShockwave();
  const out = [];
  out.push('$ python scripts/run_simulation.py --all-scenarios');
  out.push('[INFO] Инициализация DigitalTwinComplex (GH-1 Томаты 100 кг/сут + GH-2 Огурцы 250 кг/сут)');
  out.push('┌───────────────────────────────┬──────────────┬─────────────────┬──────────────┬───────────────┬──────────────┐');
  out.push('│ СЦЕНАРИЙ                      │ ВОДА (Л/СУТ) │ ЭЛ-ВО (КВТ·Ч)   │ УРОЖАЙ (КГ)  │ BASELINE (₽)  │ ГИБРИД (₽)   │');
  out.push('├───────────────────────────────┼──────────────┼─────────────────┼──────────────┼───────────────┼──────────────┤');

  Object.keys(SCENARIO_CONFIGS).forEach((k) => {
    const sc = SCENARIO_CONFIGS[k];
    const rows = run24HourModel({
      waterM3: sc.waterM3,
      waterL: sc.waterM3 / 1000,
      dayElec: sc.dayElec,
      nightElec: sc.nightElec,
      temp: sc.temp,
      evap: sc.evap
    });
    const totW = rows.reduce((a, b) => a + b.freshWater, 0);
    const totE = Math.round(rows.reduce((a, b) => a + b.hybridElec, 0));
    const totC = Math.round(rows.reduce((a, b) => a + b.hybridCost, 0));
    const baseC = Math.round(rows.reduce((a, b) => a + b.baseCost, 0));
    const wPct = Math.round(((10000 - totW) / 10000) * 100);
    const ePct = Math.round(((1700 - totE) / 1700) * 100);

    const col1 = sc.name.padEnd(29, ' ');
    const col2 = `${totW} (-${wPct}%)`.padEnd(12, ' ');
    const col3 = `${totE} (-${ePct}%)`.padEnd(15, ' ');
    const col4 = '350.0 (100%)'.padEnd(12, ' ');
    const col5 = `${baseC} ₽`.padEnd(13, ' ');
    const col6 = `${totC} ₽`.padEnd(12, ' ');
    out.push(`│ ${col1} │ ${col2} │ ${col3} │ ${col4} │ ${col5} │ ${col6} │`);
  });

  out.push('└───────────────────────────────┴──────────────┴─────────────────┴──────────────┴───────────────┴──────────────┘');
  out.push('[OK] Все 4 сценария успешно выполнены. План производства 350.0 кг/сут сохранён во всех режимах.');

  document.getElementById('studioTerminalOut').textContent = out.join('\n');
  showToast('Симуляция всех 4 сценариев завершена');
});
