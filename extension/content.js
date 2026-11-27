/* DE Coach content script: tooltips, guided tours, comparison panel and cell coach for Jupyter. */
(() => {
  if (globalThis.__decoachLoaded) return;
  globalThis.__decoachLoaded = true;

  const D = globalThis.DECOACH_DATA;
  const DEFAULTS = { tooltips: true, coach: true, focus: 'both' }; // focus: both | snowflake | databricks
  let settings = { ...DEFAULTS };
  let progress = { tours: {}, practice: {} };

  const store = {
    get: (area, defaults) => new Promise(r => { try { chrome.storage[area].get(defaults, v => r(v || defaults)); } catch { r(defaults); } }),
    set: (area, obj) => { try { chrome.storage[area].set(obj); } catch { /* extension reloaded */ } }
  };

  /* ---------- detection: only activate on Jupyter pages ---------- */
  const isJupyter = () => !!(document.getElementById('jupyter-config-data') ||
    document.querySelector('.jp-LabShell, body[data-jp-theme-name], #ipython-main-app, #notebook-container'));

  function waitFor(test, ms) {
    return new Promise(resolve => {
      if (test()) return resolve(true);
      const t0 = Date.now();
      const iv = setInterval(() => {
        if (test()) { clearInterval(iv); resolve(true); }
        else if (Date.now() - t0 > ms) { clearInterval(iv); resolve(false); }
      }, 300);
    });
  }

  /* ---------- tiny safe formatter: `code`, **bold**, blank line = paragraph ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inline = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const fmt = s => s.split(/\n{2,}/).map(p => `<p>${inline(p)}</p>`).join('');
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  const showSf = () => settings.focus !== 'databricks';
  const showDbx = () => settings.focus !== 'snowflake';

  function compareBlock({ jupyter, snowflake, databricks }) {
    let out = '<div class="cmp">';
    if (jupyter) out += `<div class="row"><span class="tag jp">Jupyter</span><div>${inline(jupyter)}</div></div>`;
    if (snowflake && showSf()) out += `<div class="row"><span class="tag sf">Snowflake</span><div>${inline(snowflake)}</div></div>`;
    if (databricks && showDbx()) out += `<div class="row"><span class="tag dbx">Databricks</span><div>${inline(databricks)}</div></div>`;
    return out + '</div>';
  }

  /* ---------- UI shell (shadow DOM) ---------- */
  let host, root, ui = {};

  function buildShell() {
    host = document.createElement('div');
    host.id = 'decoach-host';
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(Object.assign(document.createElement('style'), { textContent: globalThis.DECOACH_CSS }));
    root = h('<div class="root"></div>');
    shadow.appendChild(root);

    ui.launcher = h('<button class="launcher" title="DE Coach (Alt+Shift+C)"><span class="dot">?</span>DE Coach</button>');
    ui.panel = h(`<section class="panel" role="dialog" aria-label="DE Coach">
      <header>
        <h2>🎓 DE Coach <button class="close" title="Close" data-act="close">×</button></h2>
        <div class="sub">Jupyter ⇄ Snowflake ⇄ Databricks</div>
        <div class="controls">
          <div class="seg" data-role="focus">
            <button data-focus="both">Both</button><button data-focus="snowflake">Snowflake</button><button data-focus="databricks">Databricks</button>
          </div>
          <label><input type="checkbox" data-set="tooltips"> Hover tips</label>
          <label><input type="checkbox" data-set="coach"> Cell coach</label>
        </div>
        <nav class="tabs">
          <button data-tab="tours">Tours</button><button data-tab="compare">Compare</button>
          <button data-tab="sql">SQL</button><button data-tab="practice">Practice</button>
        </nav>
      </header>
      <div class="body"></div>
    </section>`);
    ui.tip = h('<div class="tip" role="tooltip"></div>');
    ui.shade = h('<div class="shade"></div>');
    ui.spot = h('<div class="spot"></div>');
    ui.tour = h('<div class="tour" role="dialog"></div>');
    ui.coach = h('<div class="coach"></div>');
    ui.toast = h('<div class="toast"></div>');
    Object.values(ui).forEach(el => root.appendChild(el));

    ui.launcher.addEventListener('click', () => togglePanel());
    ui.panel.addEventListener('click', onPanelClick);
    ui.panel.addEventListener('change', onPanelChange);
    ui.panel.addEventListener('input', e => { if (e.target.matches('.search')) renderCompare(e.target.value); });
    ui.tip.addEventListener('mouseenter', () => clearTimeout(timers.hide));
    ui.tip.addEventListener('mouseleave', () => hideTip());
    ui.tour.addEventListener('click', onTourClick);
    ui.coach.addEventListener('click', e => { if (e.target.closest('[data-act="dismiss-coach"]')) { coachDismissed = lastHintKey; ui.coach.classList.remove('show'); } });
    syncTheme();
    new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ['data-jp-theme-light'] });
  }

  function syncTheme() {
    root.classList.toggle('dark', document.body.getAttribute('data-jp-theme-light') === 'false');
  }

  function toast(msg) {
    ui.toast.textContent = msg; ui.toast.style.display = 'block';
    clearTimeout(timers.toast); timers.toast = setTimeout(() => (ui.toast.style.display = 'none'), 1800);
  }

  /* ---------- panel ---------- */
  let currentTab = 'tours';

  function togglePanel(force) {
    const open = force ?? !ui.panel.classList.contains('open');
    ui.panel.classList.toggle('open', open);
    if (open) { hideTip(); renderPanel(); }
  }

  function renderPanel() {
    ui.panel.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === currentTab));
    ui.panel.classList.toggle('wide', currentTab === 'sql');
    ui.panel.querySelectorAll('[data-focus]').forEach(b => b.classList.toggle('on', b.dataset.focus === settings.focus));
    ui.panel.querySelector('[data-set="tooltips"]').checked = settings.tooltips;
    ui.panel.querySelector('[data-set="coach"]').checked = settings.coach;
    const body = ui.panel.querySelector('.body');
    body.innerHTML = '';
    if (currentTab === 'tours') renderTours(body);
    if (currentTab === 'compare') { body.appendChild(h('<input class="search" placeholder="Search concepts… e.g. warehouse, secrets, clone">')); body.appendChild(h('<div data-role="glossary"></div>')); renderCompare(''); }
    if (currentTab === 'sql') renderDialect(body);
    if (currentTab === 'practice') renderPractice(body);
  }

  function renderTours(body) {
    const onNotebook = !!document.querySelector('.jp-Notebook, #notebook-container');
    if (!onNotebook) body.appendChild(h('<div class="card"><div class="meta">💡 Open a notebook (e.g. <code>00_welcome_and_connect.ipynb</code>) first. Most tour steps highlight notebook controls.</div></div>'));
    D.tours.forEach(t => {
      const done = progress.tours[t.id] ? '<span class="done">✓ done</span>' : '';
      body.appendChild(h(`<div class="card"><h3>${esc(t.title)} ${done}</h3>
        <div class="meta">${inline(t.summary)} · ${t.steps.length} steps · ~${t.minutes} min</div>
        <button class="btn" data-tour="${t.id}">${progress.tours[t.id] ? 'Replay' : 'Start'} tour</button></div>`));
    });
  }

  function renderCompare(q) {
    const box = ui.panel.querySelector('[data-role="glossary"]');
    if (!box) return;
    const needle = q.trim().toLowerCase();
    const items = D.glossary.filter(g => !needle || [g.term, g.tags, g.jupyter, g.snowflake, g.databricks].join(' ').toLowerCase().includes(needle));
    box.innerHTML = items.length ? '' : '<div class="meta">No matches.</div>';
    items.forEach(g => box.appendChild(h(`<div class="card"><h3>${esc(g.term)}</h3>${compareBlock(g)}</div>`)));
  }

  function renderDialect(body) {
    const cols = D.dialect.columns;
    const keep = [0, 1, ...(showSf() ? [2] : []), ...(showDbx() ? [3] : [])];
    let html = '<table class="dialect"><thead><tr>' + keep.map(i => `<th>${esc(cols[i])}</th>`).join('') + '</tr></thead><tbody>';
    D.dialect.rows.forEach(r => { html += '<tr>' + keep.map(i => `<td>${inline(r[i])}</td>`).join('') + '</tr>'; });
    body.appendChild(h(html + '</tbody></table>'));
  }

  function renderPractice(body) {
    const total = D.practice.length;
    const done = D.practice.filter(p => progress.practice[p.id]).length;
    body.appendChild(h(`<div><div class="meta">${done} of ${total} complete</div><div class="progress"><div style="width:${Math.round(100 * done / total)}%"></div></div></div>`));
    D.practice.forEach(p => body.appendChild(h(`<label class="check"><input type="checkbox" data-practice="${p.id}" ${progress.practice[p.id] ? 'checked' : ''}>
      <span><span class="t">${esc(p.title)}</span><br><span class="d">${inline(p.detail)}</span></span></label>`)));
  }

  function onPanelClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'close') togglePanel(false);
    if (b.dataset.tab) { currentTab = b.dataset.tab; renderPanel(); }
    if (b.dataset.focus) { saveSettings({ focus: b.dataset.focus }); renderPanel(); }
    if (b.dataset.tour) { togglePanel(false); startTour(b.dataset.tour); }
  }

  function onPanelChange(e) {
    const t = e.target;
    if (t.dataset.set) saveSettings({ [t.dataset.set]: t.checked });
    if (t.dataset.practice) {
      progress.practice[t.dataset.practice] = t.checked;
      store.set('local', { progress });
      renderPanel();
    }
  }

  function saveSettings(patch) {
    settings = { ...settings, ...patch };
    store.set('sync', { settings });
    if (!settings.tooltips) hideTip();
    if (!settings.coach) ui.coach.classList.remove('show');
  }

  /* ---------- hover tooltips ---------- */
  const timers = {};
  let tipEl = null;
  const rules = D.tooltips.map(r => ({ ...r, sel: r.selectors.join(',') }));

  function matchRule(target) {
    let el = target, depth = 0;
    while (el && el.nodeType === 1 && depth++ < 14) {
      for (const r of rules) {
        try { if (el.matches(r.sel)) return { rule: r, el }; } catch { /* bad selector */ }
      }
      el = el.parentElement;
    }
    return null;
  }

  function onMouseOver(e) {
    if (!settings.tooltips || tour.active || e.target === host) return;
    const hit = matchRule(e.target);
    if (!hit) { if (tipEl) scheduleHide(); clearTimeout(timers.show); return; }
    if (hit.el === tipEl) { clearTimeout(timers.hide); return; }
    clearTimeout(timers.show);
    timers.show = setTimeout(() => showTip(hit.rule, hit.el), 450);
  }

  function showTip(rule, el) {
    tipEl = el;
    ui.tip.innerHTML = `<h4>${esc(rule.title)}</h4>${compareBlock(rule)}${rule.tip ? `<div class="hint">💡 ${inline(rule.tip)}</div>` : ''}
      <div class="foot">DE Coach · Alt+Shift+T toggles tips</div>`;
    ui.tip.classList.add('show');
    const r = el.getBoundingClientRect(), tr = ui.tip.getBoundingClientRect();
    let top = r.bottom + 8;
    if (top + tr.height > innerHeight - 8) top = Math.max(8, r.top - tr.height - 8);
    const left = Math.min(Math.max(8, r.left + r.width / 2 - tr.width / 2), innerWidth - tr.width - 8);
    Object.assign(ui.tip.style, { top: `${top}px`, left: `${left}px` });
  }

  function scheduleHide() { clearTimeout(timers.hide); timers.hide = setTimeout(hideTip, 250); }
  function hideTip() { clearTimeout(timers.show); ui.tip.classList.remove('show'); tipEl = null; }

  /* ---------- guided tours ---------- */
  const tour = { active: false, t: null, i: 0, iv: null };

  function findTarget(selectors) {
    for (const s of selectors || []) {
      for (const el of document.querySelectorAll(s)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return el;
      }
    }
    return null;
  }

  function startTour(id) {
    const t = D.tours.find(x => x.id === id);
    if (!t) return;
    hideTip();
    Object.assign(tour, { active: true, t, i: 0 });
    clearInterval(tour.iv);
    tour.iv = setInterval(placeTour, 400);   // Jupyter re-lays-out often; keep the spotlight glued on
    renderStep();
  }

  function endTour(completed) {
    if (completed) { progress.tours[tour.t.id] = true; store.set('local', { progress }); toast('Tour complete ✓'); }
    tour.active = false; clearInterval(tour.iv);
    [ui.shade, ui.spot, ui.tour].forEach(el => (el.style.display = 'none'));
  }

  function renderStep() {
    const { t, i } = tour, s = t.steps[i], last = i === t.steps.length - 1;
    const target = findTarget(s.selectors);
    if (target) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const missing = s.selectors && !target
      ? `<div class="note">${s.requires === 'notebook' ? 'Open a notebook to see this part highlighted.' : 'This element isn\'t visible right now.'}</div>` : '';
    const extra = (s.snowflake || s.databricks) ? compareBlock({ snowflake: s.snowflake, databricks: s.databricks }) : '';
    ui.tour.innerHTML = `<h4>${esc(s.title)}</h4>${fmt(s.body)}${extra}${missing}
      <div class="nav"><span class="count">${esc(t.title)} · ${i + 1}/${t.steps.length}</span>
        <button class="btn ghost" data-nav="exit">Exit</button>
        ${i > 0 ? '<button class="btn ghost" data-nav="back">Back</button>' : ''}
        <button class="btn" data-nav="${last ? 'finish' : 'next'}">${last ? 'Finish' : 'Next'}</button></div>`;
    ui.tour.style.display = 'block';
    placeTour();
    ui.tour.querySelector('[data-nav="next"],[data-nav="finish"]').focus({ preventScroll: true });
  }

  function placeTour() {
    if (!tour.active) return;
    const s = tour.t.steps[tour.i];
    const target = findTarget(s.selectors);
    const card = ui.tour, cw = card.offsetWidth, ch = card.offsetHeight, pad = 6;
    if (!target) {
      ui.spot.style.display = 'none'; ui.shade.style.display = 'block';
      Object.assign(card.style, { left: `${(innerWidth - cw) / 2}px`, top: `${Math.max(16, (innerHeight - ch) / 2)}px` });
      return;
    }
    ui.shade.style.display = 'none';
    const r = target.getBoundingClientRect();
    Object.assign(ui.spot.style, { display: 'block', left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
    let left, top;
    if (r.right + 16 + cw < innerWidth) { left = r.right + 16; top = r.top; }            // right
    else if (r.bottom + 16 + ch < innerHeight) { left = r.left; top = r.bottom + 16; }   // below
    else if (r.left - 16 - cw > 0) { left = r.left - 16 - cw; top = r.top; }            // left
    else { left = r.left; top = r.top - 16 - ch; }                                       // above
    left = Math.min(Math.max(8, left), innerWidth - cw - 8);
    top = Math.min(Math.max(8, top), innerHeight - ch - 8);
    Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
  }

  function onTourClick(e) {
    const nav = e.target.closest('[data-nav]')?.dataset.nav;
    if (!nav) return;
    if (nav === 'exit') endTour(false);
    if (nav === 'back') { tour.i--; renderStep(); }
    if (nav === 'next') { tour.i++; renderStep(); }
    if (nav === 'finish') endTour(true);
  }

  /* ---------- cell coach ---------- */
  const hints = D.cellHints.map(x => ({ ...x, re: new RegExp(x.pattern, (x.flags || '') + 'm') }));
  let lastHintKey = '', coachDismissed = '';

  function cellText(cell) {
    const ed = cell.querySelector('.cm-content, .CodeMirror-code, .jp-InputArea-editor');
    return ed ? ed.innerText : '';
  }

  function runCoach() {
    if (!settings.coach || tour.active) return;
    const cell = document.querySelector('.jp-Notebook .jp-Cell.jp-mod-active, .cell.selected');
    if (!cell || !cell.matches('.jp-CodeCell, .code_cell')) { ui.coach.classList.remove('show'); return; }
    const text = cellText(cell);
    const found = hints.filter(x => x.re.test(text)).slice(0, 3);
    const key = found.map(x => x.id).join('|');
    lastHintKey = key;
    if (!found.length || key === coachDismissed) { ui.coach.classList.remove('show'); return; }
    ui.coach.innerHTML = `<div class="hd">Cell coach<button class="close" data-act="dismiss-coach" title="Dismiss">×</button></div>` +
      found.map(x => `<div class="item"><span class="ttl">${esc(x.title)}</span>${inline(x.body)}</div>`).join('');
    ui.coach.classList.add('show');
  }
  const coachSoon = () => { clearTimeout(timers.coach); timers.coach = setTimeout(runCoach, 600); };

  /* ---------- keyboard ---------- */
  function onKey(e) {
    if (tour.active) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); endTour(false); return; }
      if (e.key === 'ArrowRight' && tour.i < tour.t.steps.length - 1) { e.stopPropagation(); e.preventDefault(); tour.i++; renderStep(); return; }
      if (e.key === 'ArrowLeft' && tour.i > 0) { e.stopPropagation(); e.preventDefault(); tour.i--; renderStep(); return; }
    }
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      if (e.code === 'KeyT') { e.preventDefault(); saveSettings({ tooltips: !settings.tooltips }); toast(`Hover tips ${settings.tooltips ? 'on' : 'off'}`); if (ui.panel.classList.contains('open')) renderPanel(); }
      if (e.code === 'KeyC') { e.preventDefault(); togglePanel(); }
    }
  }

  /* ---------- boot ---------- */
  async function init() {
    const s = await store.get('sync', { settings: DEFAULTS });
    settings = { ...DEFAULTS, ...s.settings };
    const p = await store.get('local', { progress });
    progress = { tours: {}, practice: {}, ...p.progress };

    buildShell();
    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keyup', coachSoon, true);
    document.addEventListener('click', coachSoon, true);
    addEventListener('resize', () => { hideTip(); placeTour(); });

    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes.settings) { settings = { ...DEFAULTS, ...changes.settings.newValue }; if (ui.panel.classList.contains('open')) renderPanel(); if (!settings.tooltips) hideTip(); if (!settings.coach) ui.coach.classList.remove('show'); }
        if (area === 'local' && changes.progress) { progress = { tours: {}, practice: {}, ...changes.progress.newValue }; if (ui.panel.classList.contains('open')) renderPanel(); }
      });
      chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
        if (msg?.type === 'decoach:ping') reply({ ok: true });
        if (msg?.type === 'decoach:open-panel') { togglePanel(true); reply({ ok: true }); }
        if (msg?.type === 'decoach:start-tour') { startTour(msg.id); reply({ ok: true }); }
      });
    } catch { /* not running as an extension (e.g. tests) */ }

    // First visit: point the trainee at the basics tour.
    const seen = await store.get('local', { welcomed: false });
    if (!seen.welcomed) { store.set('local', { welcomed: true }); setTimeout(() => toast('DE Coach is on: hover toolbar buttons, or click DE Coach ↘'), 1500); }
  }

  waitFor(isJupyter, 15000).then(ok => { if (ok) init(); });
})();
