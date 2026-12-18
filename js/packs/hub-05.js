
;/* 25-bulk.js */
try {
(() => {
    'use strict';

    const SECTIONS = {
        cds:       { grid: 'cd-grid',       title: 'CD' },
        vinyls:    { grid: 'vinyl-grid',    title: 'Винил' },
        stuff:     { grid: 'stuff-grid',    title: 'Вещи' },
        wishlists: { grid: 'wishlist-grid', title: 'Желаемое' },
        games:     { grid: 'games-grid',    title: 'Игры' }
    };
    const KEYS = Object.keys(SECTIONS);
    const MOVE_TARGETS = { cds: '💿 CD', vinyls: '💽 Винил', stuff: '📦 Вещи', wishlists: '🎁 Желаемое' };
    const $ = id => document.getElementById(id);

    let selKey = null;            // раздел, в котором включён режим выбора
    const sel = new Set();        // id выбранных предметов
    let lastId = null;            // для выбора диапазона по Shift

    /* ---------- стили ---------- */
    const style = document.createElement('style');
    style.textContent = `
    .bulk-tools{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:0 0 1.25rem}
    .bulk-tools button{font-size:.75rem;padding:.45rem .85rem;border-radius:.7rem;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d1d5db;font-weight:700;cursor:pointer;transition:all .15s}
    .bulk-tools button:hover{color:#fff;background:rgba(255,255,255,.1)}
    .bulk-tools button.is-on{border-color:#8b5cf6;background:rgba(139,92,246,.2);color:#fff}
    .bulk-hint{font-size:.7rem;color:#9ca3af}
    [data-bulk-active] > [data-mid], [data-bulk-active] > .game-card{cursor:pointer;user-select:none;-webkit-user-select:none}
    [data-bulk-active] .group-hover\\:opacity-100, [data-bulk-active] .game-ov, [data-bulk-active] .game-act{display:none!important}
    .bulk-check{position:absolute;left:.5rem;top:.5rem;width:1.6rem;height:1.6rem;border-radius:999px;border:2px solid rgba(255,255,255,.75);background:rgba(0,0,0,.55);z-index:40;display:none;align-items:center;justify-content:center;font-size:.9rem;font-weight:900;color:#fff;pointer-events:none}
    [data-bulk-active] .bulk-check{display:flex}
    .bulk-sel{outline:3px solid #22d3ee;outline-offset:4px;border-radius:1.25rem}
    .bulk-sel .bulk-check{background:#06b6d4;border-color:#06b6d4}
    .bulk-sel .bulk-check::after{content:'✓'}
    .bulk-bar{position:fixed;left:50%;bottom:calc(1rem + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:65;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:center;max-width:calc(100vw - 1.5rem);padding:.6rem .8rem;background:rgba(17,17,27,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.12);border-radius:1.1rem;box-shadow:0 10px 40px rgba(0,0,0,.5)}
    .bulk-bar.hidden,.bulk-undo.hidden{display:none}
    .bulk-bar .bulk-count{font-size:.8rem;font-weight:800;color:#67e8f9;padding:0 .4rem}
    .bulk-bar button,.bulk-bar select,.bulk-undo button{font-size:.75rem;padding:.5rem .8rem;border-radius:.7rem;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.07);color:#e5e7eb;font-weight:700;cursor:pointer}
    .bulk-bar select option{background:#1a1a2e;color:#fff}
    .bulk-bar button:hover:not(:disabled),.bulk-undo button:hover{background:rgba(255,255,255,.15)}
    .bulk-bar button:disabled,.bulk-bar select:disabled{opacity:.4;cursor:not-allowed}
    .bulk-bar .is-danger{background:rgba(239,68,68,.2);border-color:rgba(239,68,68,.4);color:#fca5a5}
    .bulk-undo{position:fixed;left:50%;bottom:calc(5.5rem + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:66;display:flex;gap:.75rem;align-items:center;padding:.6rem .9rem;background:rgba(17,17,27,.96);border:1px solid rgba(255,255,255,.12);border-radius:1rem;font-size:.8rem;color:#e5e7eb;box-shadow:0 10px 40px rgba(0,0,0,.5)}
    @media (max-width:767px){.bulk-bar{bottom:calc(5rem + env(safe-area-inset-bottom,0px))}.bulk-undo{bottom:calc(9.5rem + env(safe-area-inset-bottom,0px))}}
    `;
    document.head.appendChild(style);

    /* ---------- вспомогательное ---------- */
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const gridOf = key => $(SECTIONS[key].grid);
    const CARD_SEL = '[data-mid], .game-card';

    function cardOf(target, grid) {
        if (!target || !target.closest || !grid) return null;
        let el = target.closest(CARD_SEL);
        while (el && el.parentElement !== grid) el = el.parentElement && el.parentElement.closest(CARD_SEL);
        return el && grid.contains(el) ? el : null;
    }
    const idOf = (el, key) => Number(key === 'games' ? el.dataset.gid : el.dataset.mid);
    function cards(key) {
        const g = gridOf(key);
        return g ? [...g.children].filter(el => el.matches && el.matches(CARD_SEL)) : [];
    }
    const visibleIds = key => cards(key).map(el => idOf(el, key)).filter(Number.isFinite);
    const sectionOf = el => { const s = el.closest && el.closest('main > section'); return s && SECTIONS[s.id] ? s.id : null; };
    const plural = n => { const m = n % 10, c = n % 100; return (m === 1 && c !== 11) ? 'предмет' : (m >= 2 && m <= 4 && (c < 12 || c > 14)) ? 'предмета' : 'предметов'; };

    /* ---------- режим выбора ---------- */
    function mark() {
        KEYS.forEach(key => {
            const g = gridOf(key);
            if (!g) return;
            const active = selKey === key;
            g.toggleAttribute('data-bulk-active', active);
            cards(key).forEach(el => {
                if (active) {
                    if (!el.querySelector(':scope > .bulk-check')) {
                        const c = document.createElement('span');
                        c.className = 'bulk-check';
                        c.setAttribute('aria-hidden', 'true');
                        el.appendChild(c);
                    }
                    el.classList.toggle('bulk-sel', sel.has(idOf(el, key)));
                } else {
                    el.classList.remove('bulk-sel');
                    el.querySelector(':scope > .bulk-check')?.remove();
                }
            });
        });
    }

    function enter(key) {
        if (selKey) exit();
        selKey = key; sel.clear(); lastId = null;
        buildMoveOptions();
        mark(); renderBar(); refreshAll();
    }
    function exit() {
        selKey = null; sel.clear(); lastId = null;
        mark(); renderBar(); refreshAll();
    }
    function toggle(id, shift) {
        if (shift && lastId != null && lastId !== id) {
            const ids = visibleIds(selKey), a = ids.indexOf(lastId), b = ids.indexOf(id);
            if (a > -1 && b > -1) ids.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(x => sel.add(x));
        } else {
            sel.has(id) ? sel.delete(id) : sel.add(id);
        }
        lastId = id;
        mark(); renderBar();
    }

    /* ---------- нижняя панель ---------- */
    function renderBar() {
        let bar = $('bulk-bar');
        if (!selKey) { bar && bar.classList.add('hidden'); return; }
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'bulk-bar';
            bar.className = 'bulk-bar hidden';
            bar.setAttribute('role', 'toolbar');
            bar.setAttribute('aria-label', 'Массовые действия');
            bar.innerHTML = `
                <span class="bulk-count" id="bulk-count" aria-live="polite"></span>
                <button type="button" data-b="all">Выбрать все</button>
                <button type="button" data-b="none">Снять</button>
                <select id="bulk-move" aria-label="Перенести выбранное"></select>
                <button type="button" data-b="hide">🙈 Скрыть</button>
                <button type="button" data-b="unhide">👁 Вернуть</button>
                <button type="button" data-b="del" class="is-danger">🗑 Удалить</button>
                <button type="button" data-b="exit">Готово</button>`;
            document.body.appendChild(bar);
            bar.addEventListener('click', e => {
                const b = e.target.closest('[data-b]');
                if (!b) return;
                if (b.dataset.b === 'all') { visibleIds(selKey).forEach(x => sel.add(x)); mark(); renderBar(); }
                else if (b.dataset.b === 'none') { sel.clear(); mark(); renderBar(); }
                else if (b.dataset.b === 'hide' || b.dataset.b === 'unhide') hideSelected(b.dataset.b === 'hide');
                else if (b.dataset.b === 'del') removeSelected();
                else if (b.dataset.b === 'exit') exit();
            });
            bar.querySelector('#bulk-move').addEventListener('change', e => {
                const dest = e.target.value;
                e.target.value = '';
                if (dest) moveSelected(dest);
            });
        }
        bar.classList.remove('hidden');
        const n = sel.size;
        $('bulk-count').textContent = n ? `Выбрано: ${n}` : 'Нажимайте на карточки';
        bar.querySelector('[data-b="del"]').disabled = !n;
        const mv = $('bulk-move');
        mv.disabled = !n;
        mv.style.display = selKey === 'games' ? 'none' : '';
        // «Скрыть» / «Вернуть» — только для игр; «Вернуть» имеет смысл, когда скрытые видны (фильтр «Показывать скрытые»)
        const hb = bar.querySelector('[data-b="hide"]'), ub = bar.querySelector('[data-b="unhide"]');
        hb.style.display = selKey === 'games' ? '' : 'none';
        ub.style.display = selKey === 'games' && window.mhShowHidden ? '' : 'none';
        hb.disabled = ub.disabled = !n;
    }
    function hideSelected(flag) {
        if (selKey !== 'games' || !sel.size || !window.MirvelHidden) return;
        const ids = [...sel];
        sel.clear();
        MirvelHidden.set(ids, flag);
    }
    function buildMoveOptions() {
        renderBar();
        const mv = $('bulk-move');
        if (!mv || selKey === 'games') return;
        mv.innerHTML = '<option value="">Перенести в…</option>' +
            Object.keys(MOVE_TARGETS).filter(k => k !== selKey).map(k => `<option value="${k}">${MOVE_TARGETS[k]}</option>`).join('');
    }

    /* ---------- «Отменить» ---------- */
    let undoTimer = null;
    function showUndo(msg, fn) {
        let el = $('bulk-undo');
        if (!el) { el = document.createElement('div'); el.id = 'bulk-undo'; el.className = 'bulk-undo hidden'; document.body.appendChild(el); }
        el.innerHTML = '';
        const span = document.createElement('span'); span.textContent = msg;
        const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = '↩ Отменить';
        btn.onclick = () => { clearTimeout(undoTimer); el.classList.add('hidden'); fn(); };
        el.append(span, btn);
        el.classList.remove('hidden');
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => el.classList.add('hidden'), 10000);
    }

    /* ---------- массовое удаление ---------- */
    function removeSelected() {
        const key = selKey, ids = new Set(sel);
        if (!key || !ids.size) return;
        const removed = [];
        data[key].forEach((it, idx) => { if (ids.has(it.id)) removed.push({ it, idx }); });
        data[key] = data[key].filter(it => !ids.has(it.id));
        sel.clear();
        window.__mirvelBulkOp = true;      // свою кнопку «Отменить» показываем сами — одиночную «Вернуть» (17-convenience.js) глушим
        try { save(); } finally { window.__mirvelBulkOp = false; }
        toast(`Удалено: ${removed.length}`);
        showUndo(`Удалено: ${removed.length}`, () => {
            removed.sort((a, b) => a.idx - b.idx).forEach(({ it, idx }) => data[key].splice(Math.min(idx, data[key].length), 0, it));
            save();
            toast('Возвращено ↩');
        });
    }

    /* ---------- массовый перенос ---------- */
    function uniqueId(arr) { let id = Date.now(); while (arr.some(x => x.id === id)) id++; return id; }

    function moveSelected(dest) {
        const src = selKey, ids = new Set(sel);
        if (!src || !ids.size || !MOVE_TARGETS[dest] || dest === src) return;
        if (!Array.isArray(data[dest])) data[dest] = [];
        const target = data[dest];
        const moved = [];
        data[src].forEach((it, idx) => { if (ids.has(it.id)) moved.push({ orig: it, idx }); });

        moved.forEach(m => {
            const n = { ...m.orig };
            if (target.some(x => x.id === n.id)) n.id = uniqueId(target);
            if (dest === 'cds' || dest === 'vinyls') {
                n.category = 'music';
                if (n.playCount == null) n.playCount = 0;
                if (n.lastPlayed == null) n.lastPlayed = '';
                if (n.note == null) n.note = '';
                if (!n.imgPos) n.imgPos = 'center';
            } else if (dest === 'stuff') {
                if (!n.category || ['music', 'cd', 'vinyl'].includes(n.category)) n.category = 'other';
                if (n.note == null) n.note = '';
            } else if (dest === 'wishlists') {
                if (!n.tags) n.tags = [];
                if (n.priority == null) n.priority = '';
                if (!n.category || n.category === 'music') n.category = src === 'vinyls' ? 'vinyl' : src === 'cds' ? 'cd' : 'merch';
            }
            m.copy = n;
            target.push(n);
        });
        data[src] = data[src].filter(it => !ids.has(it.id));
        sel.clear();
        save();
        const label = MOVE_TARGETS[dest];
        toast(`Перенесено в «${label}»: ${moved.length}`, 'success');
        showUndo(`Перенесено в «${label}»: ${moved.length}`, () => {
            const copies = new Set(moved.map(m => m.copy));
            data[dest] = data[dest].filter(x => !copies.has(x));
            moved.sort((a, b) => a.idx - b.idx).forEach(m => data[src].splice(Math.min(m.idx, data[src].length), 0, m.orig));
            save();
            toast('Возвращено ↩');
        });
    }

    /* ---------- интерфейс в разделах ---------- */
    function ensureTools() {
        KEYS.forEach(key => {
            const grid = gridOf(key);
            const section = grid && grid.closest('section');
            if (!grid || !section || section.querySelector(`[data-bulk-tools="${key}"]`)) return;
            const row = document.createElement('div');
            row.className = 'bulk-tools';
            row.dataset.bulkTools = key;
            row.innerHTML = `<button type="button" data-b="select">☑️ Выбрать</button>`;
            grid.insertAdjacentElement('beforebegin', row);
        });
    }

    function refresh(key) {
        const grid = gridOf(key);
        if (!grid) return;
        if (selKey === key) {
            const vis = new Set(visibleIds(key));
            [...sel].forEach(id => { if (!vis.has(id)) sel.delete(id); });   // выбранное, что пропало с экрана (фильтр/поиск), не трогаем
            mark(); renderBar();
        }
        const row = grid.closest('section')?.querySelector(`[data-bulk-tools="${key}"]`);
        if (row) {
            const selBtn = row.querySelector('[data-b="select"]');
            if (selBtn) { selBtn.classList.toggle('is-on', selKey === key); selBtn.textContent = selKey === key ? '✕ Отмена выбора' : '☑️ Выбрать'; }
        }
    }
    const refreshAll = () => KEYS.forEach(refresh);

    /* ---------- события ---------- */
    window.addEventListener('click', e => {
        const t = e.target;
        if (!t || !t.closest) return;

        // кнопки в строке инструментов раздела
        const tool = t.closest('[data-bulk-tools] [data-b]');
        if (tool) {
            const key = tool.closest('[data-bulk-tools]').dataset.bulkTools;
            if (tool.dataset.b === 'select') selKey === key ? exit() : enter(key);
            return;
        }

        // в режиме выбора клик по карточке только отмечает её
        if (!selKey) return;
        const card = cardOf(t, gridOf(selKey));
        if (!card) return;
        e.preventDefault(); e.stopPropagation();
        const id = idOf(card, selKey);
        if (Number.isFinite(id)) toggle(id, e.shiftKey);
    }, true);

    window.addEventListener('keydown', e => {
        if (!selKey) return;
        if (e.key === 'Escape' && !document.querySelector('.fixed:not(.hidden)[role="dialog"]')) { exit(); return; }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = cardOf(e.target, gridOf(selKey));
        if (card && e.target === card) {
            e.preventDefault(); e.stopPropagation();
            const id = idOf(card, selKey);
            if (Number.isFinite(id)) toggle(id, e.shiftKey);
        }
    }, true);

    // уходим со страницы — выключаем режим выбора
    const origShowPage = window.showPage;
    if (typeof origShowPage === 'function') {
        window.showPage = function (id, ...rest) {
            if (selKey && id !== selKey) exit();
            const r = origShowPage.call(this, id, ...rest);
            ensureTools();
            return r;
        };
    }

    // сетки перерисовываются на каждый updateUI() — после каждой перерисовки возвращаем отметки
    function init() {
        // если раньше был включён «Мой порядок» — возвращаем обычную сортировку
        if (data.sortMode) Object.keys(data.sortMode).forEach(k => {
            if (data.sortMode[k] === 'manual') data.sortMode[k] = k === 'wishlists' ? 'priority' : 'title';
        });
        ensureTools();
        KEYS.forEach(key => {
            const g = gridOf(key);
            if (g) new MutationObserver(() => { ensureTools(); refresh(key); }).observe(g, { childList: true });
        });
        refreshAll();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    window.MirvelBulk = { enter, exit, selected: () => [...sel], undo: showUndo };
})();
} catch (err) { console.error('[MIRVEL] 25-bulk.js', err); }

;/* 27-design.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const imgOk = v => { v = String(v || ''); return (/^data:image\//i.test(v) || /^https?:\/\//i.test(v)) ? v : ''; };
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* 1. прогресс по платформам */
    .mh-plat{margin-bottom:1.5rem}
    .mh-plat.hidden{display:none}
    .mh-plat-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem;font-size:.75rem;margin-bottom:.9rem}
    .mh-plat-head b{text-transform:uppercase;letter-spacing:.12em;color:#6b7280;font-weight:900}
    .mh-plat-head span{font-family:ui-monospace,monospace;font-weight:700;color:#22d3ee}
    .mh-plat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.55rem .9rem}
    .mh-plat-row{display:block;width:100%;text-align:left;background:none;border:0;padding:.4rem .5rem;border-radius:.7rem;cursor:pointer;color:inherit;transition:background .15s}
    .mh-plat-row:hover,.mh-plat-row:focus-visible{background:rgba(255,255,255,.06);outline:none}
    .mh-plat-top{display:flex;justify-content:space-between;gap:.5rem;font-size:.75rem;margin-bottom:.35rem}
    .mh-plat-top b{font-weight:800;color:#e5e7eb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-plat-top span{color:#9ca3af;font-family:ui-monospace,monospace;white-space:nowrap}
    .mh-bar{height:.5rem;border-radius:999px;background:rgba(255,255,255,.07);overflow:hidden}
    .mh-bar i{display:block;height:100%;border-radius:999px;background:var(--pc,#8b5cf6);transition:width .8s cubic-bezier(.2,.8,.2,1)}
    .mh-bar.is-done i{box-shadow:0 0 10px var(--pc,#8b5cf6)}

    /* 2. мобильная навигация */
    .mh-float{transition:bottom .2s}
    @media (max-width:767px){
      .nav-list{position:fixed!important;left:0;right:0;bottom:0;top:auto!important;z-index:50;display:flex!important;flex-direction:row!important;gap:.2rem!important;overflow-x:auto;
        padding:.4rem .5rem calc(.4rem + env(safe-area-inset-bottom,0px))!important;margin:0!important;background:rgba(12,12,20,.94);
        -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-top:1px solid rgba(255,255,255,.09);scrollbar-width:none}
      .nav-list::-webkit-scrollbar{display:none}
      .nav-list .nav-btn{flex:0 0 auto;width:auto!important;display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:.1rem!important;
        min-width:3.7rem;padding:.35rem .5rem!important;border:0;border-radius:.8rem;background:transparent;color:#9ca3af;font-size:.6rem!important;font-weight:700;line-height:1.1;text-align:center;cursor:pointer}
      .nav-list .nav-btn .nav-ico{font-size:1.25rem;line-height:1}
      .nav-list .nav-btn.is-active{background:color-mix(in srgb,var(--theme-btn,#8b5cf6) 28%,transparent);color:#fff}
      main{padding-bottom:6rem!important}
      .mh-float{bottom:calc(4.8rem + env(safe-area-inset-bottom,0px))!important}
    }

    /* 3. появление карточек */
    @keyframes mh-rise{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:no-preference){
      .mh-stagger [id$="-grid"] > *{animation:mh-rise .45s cubic-bezier(.2,.8,.2,1) backwards}
      ${Array.from({ length: 12 }, (_, i) => `.mh-stagger [id$="-grid"] > *:nth-child(${i + 1}){animation-delay:${i * 45}ms}`).join('\n')}
    }

    /* 4. пустые состояния */
    .mh-empty{grid-column:1/-1;text-align:center;padding:3rem 1.5rem;border-radius:1.5rem;border:1px dashed rgba(255,255,255,.14);background:rgba(255,255,255,.03)}
    .mh-empty .e-ico{font-size:3rem;line-height:1;display:block;margin-bottom:.8rem;animation:mh-float 3.5s ease-in-out infinite}
    .mh-empty .e-t{font-weight:900;font-size:1.05rem;color:#e5e7eb}
    .mh-empty .e-s{font-size:.8rem;color:#9ca3af;margin-top:.3rem}
    @keyframes mh-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
    @media (prefers-reduced-motion:reduce){.mh-empty .e-ico{animation:none}}

    /* кнопки модуля */
    .mh-btn{font-size:.75rem;padding:.45rem .85rem;border-radius:.7rem;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d1d5db;font-weight:700;cursor:pointer;transition:all .15s}
    .mh-btn:hover{color:#fff;background:rgba(255,255,255,.1)}
    .mh-btn.is-on{border-color:#8b5cf6;background:rgba(139,92,246,.2);color:#fff}
    .mh-toolrow{display:flex;flex-wrap:wrap;gap:.5rem;margin:0 0 1.25rem}

    .mh-flash{outline:3px solid #22d3ee;outline-offset:4px;border-radius:1.25rem;transition:outline-color .4s}
    `;
    document.head.appendChild(css);

    /* =========================================================
       1. Прогресс по платформам
       ========================================================= */
    const NOT_COUNTED = ['online', 'sandbox', 'skipped', 'app'];
    const platColor = n => {
        n = String(n || '');
        if (/^(playstation|ps\b|psp)/i.test(n)) return '#3b82f6';
        if (/^xbox/i.test(n)) return '#22c55e';
        if (/nintendo|wii|switch|snes|game boy|\bds\b|3ds/i.test(n)) return '#ef4444';
        if (/sega/i.test(n)) return '#06b6d4';
        if (/^steam/i.test(n)) return '#1b9ad6';
        if (/epic|gog|^pc/i.test(n)) return '#9ca3af';
        return '#a78bfa';
    };

    function renderPlat() {
        const grid = $('games-grid');
        if (!grid) return;
        let box = $('mh-plat');
        const games = Array.isArray(data.games) ? data.games : [];
        if (!games.length) { box && box.classList.add('hidden'); return; }
        if (!box) {
            box = document.createElement('div');
            box.id = 'mh-plat';
            box.className = 'glass no-hover rounded-2xl p-5 mh-plat';
            const strip = $('game-strip');
            const ref = strip || $('game-platform-filters') || grid;
            ref.insertAdjacentElement(strip ? 'afterend' : 'beforebegin', box);
            box.addEventListener('click', e => {
                const row = e.target.closest('[data-plat-name]');
                if (!row) return;
                const name = row.dataset.platName;
                const btn = [...document.querySelectorAll('#game-platform-filters [data-plat]')].find(b => b.getAttribute('data-plat') === name);
                if (btn) btn.click();
                $('game-platform-filters')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            });
        }
        box.classList.remove('hidden');

        const by = new Map();
        games.forEach(g => {
            const p = g.platform || 'Другое';
            const r = by.get(p) || { name: p, total: 0, countable: 0, done: 0 };
            r.total++;
            if (!NOT_COUNTED.includes(g.status)) { r.countable++; if (g.status === 'completed') r.done++; }
            by.set(p, r);
        });
        const rows = [...by.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ru'));
        const all = rows.reduce((s, r) => ({ c: s.c + r.countable, d: s.d + r.done }), { c: 0, d: 0 });
        const pctAll = all.c ? Math.round(all.d / all.c * 100) : 0;

        box.innerHTML = `
            <div class="mh-plat-head"><b>Прогресс по платформам</b><span>Всего пройдено: ${all.d} из ${all.c} · ${pctAll}%</span></div>
            <div class="mh-bar ${pctAll === 100 ? 'is-done' : ''}" style="--pc:#22d3ee;margin-bottom:1rem" role="img" aria-label="Всего пройдено ${pctAll}%"><i style="width:${pctAll}%"></i></div>
            <div class="mh-plat-grid">${rows.map(r => {
                const pct = r.countable ? Math.round(r.done / r.countable * 100) : 0;
                const extra = r.total - r.countable;
                return `<button type="button" class="mh-plat-row" data-plat-name="${E(r.name)}" title="Показать только ${E(r.name)}">
                    <div class="mh-plat-top"><b>${E(r.name)}</b><span>${r.done} из ${r.countable}${extra ? ` (+${extra})` : ''} · ${pct}%</span></div>
                    <div class="mh-bar ${pct === 100 ? 'is-done' : ''}" style="--pc:${platColor(r.name)}"><i style="width:${pct}%"></i></div>
                </button>`;
            }).join('')}</div>`;
    }

    /* =========================================================
       2. Мобильная навигация: переносим .nav-list в body (у .sidebar может быть blur,
          из-за него fixed-элементы внутри «прилипают» к сайдбару)
       ========================================================= */
    function setupNav() {
        const nav = document.querySelector('.nav-list');
        if (!nav || !nav.parentNode) return;
        const ph = document.createComment('nav-list');
        nav.parentNode.insertBefore(ph, nav);
        const mq = window.matchMedia('(max-width:767px)');
        const place = () => {
            if (mq.matches) document.body.appendChild(nav);
            else if (ph.parentNode) ph.parentNode.insertBefore(nav, ph.nextSibling);
        };
        (mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place));
        place();
        document.querySelector('button[onclick="toggleNotes()"]')?.parentElement?.classList.add('mh-float');
    }

    /* =========================================================
       4. Пустые состояния
       ========================================================= */
    const EMPTY = {
        cds:       { grid: 'cd-grid',       ico: '💿', t: 'На полке пока тихо',       s: 'Добавь первый диск кнопкой «+ Новый CD»' },
        vinyls:    { grid: 'vinyl-grid',    ico: '💽', t: 'Виниловая полка пуста',     s: 'Нажми «+ Новая пластинка», чтобы поставить первую' },
        stuff:     { grid: 'stuff-grid',    ico: '📦', t: 'Здесь пока нет вещей',      s: 'Мерч, техника и всё остальное добавляется кнопкой «+ Новый предмет»' },
        wishlists: { grid: 'wishlist-grid', ico: '🎁', t: 'Список желаний пуст',       s: 'Добавь то, о чём мечтаешь, и сайт посчитает, за сколько месяцев это реально' }
    };
    function syncEmpty(key) {
        const cfg = EMPTY[key], g = $(cfg.grid);
        if (!g) return;
        const real = [...g.children].filter(c => !c.classList.contains('mh-empty'));
        const ex = g.querySelector(':scope > .mh-empty');
        if (real.length) { ex && ex.remove(); return; }
        const filtered = (data[key] || []).length > 0;
        const k = filtered ? 'f' : 'e';
        if (ex && ex.dataset.k === k) return;
        ex && ex.remove();
        const d = document.createElement('div');
        d.className = 'mh-empty';
        d.dataset.k = k;
        d.innerHTML = filtered
            ? `<span class="e-ico" aria-hidden="true">🔎</span><div class="e-t">Ничего не нашлось</div><div class="e-s">Попробуй изменить поиск или сбросить фильтры</div>`
            : `<span class="e-ico" aria-hidden="true">${cfg.ico}</span><div class="e-t">${cfg.t}</div><div class="e-s">${cfg.s}</div>`;
        g.appendChild(d);
    }

    /* =========================================================
       5. Конфетти
       ========================================================= */
    function confetti() {
        if (reduce()) return;
        const c = document.createElement('canvas');
        c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:95';
        c.width = innerWidth; c.height = innerHeight;
        document.body.appendChild(c);
        const ctx = c.getContext('2d');
        const theme = (getComputedStyle(document.body).getPropertyValue('--theme-btn') || '').trim();
        const colors = [theme || '#8b5cf6', '#22d3ee', '#f472b6', '#facc15', '#34d399', '#ffffff'];
        const P = Array.from({ length: 150 }, () => ({
            x: innerWidth / 2 + (Math.random() - .5) * 240, y: innerHeight * .4,
            vx: (Math.random() - .5) * 15, vy: -Math.random() * 14 - 4,
            s: 5 + Math.random() * 7, r: Math.random() * 6.28, vr: (Math.random() - .5) * .4,
            c: colors[(Math.random() * colors.length) | 0]
        }));
        const t0 = performance.now(), DUR = 2800;
        (function frame(t) {
            const dt = t - t0;
            ctx.clearRect(0, 0, c.width, c.height);
            P.forEach(p => {
                p.vy += .36; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += p.vr;
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
                ctx.globalAlpha = Math.max(0, 1 - dt / DUR); ctx.fillStyle = p.c;
                ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); ctx.restore();
            });
            if (dt < DUR) requestAnimationFrame(frame); else c.remove();
        })(t0);
    }
    let base = null;
    const snap = () => ({ lvl: Math.floor((Number(data.xp) || 0) / 500) + 1, ach: (data.unlockedAchievements || []).length });
    function milestones() {
        if (!base) return;
        const now = snap();
        const up = now.lvl > base.lvl || now.ach > base.ach;
        base = now;
        if (up) confetti();
    }
    ['save', 'addXP'].forEach(name => {
        const orig = window[name];
        if (typeof orig !== 'function') return;
        window[name] = function (...a) { const r = orig.apply(this, a); try { milestones(); } catch (_) {} return r; };
    });
    document.addEventListener('mirvel-ready', () => { base = snap(); }, { once: true });

    /* =========================================================
       Цвет обложки (для корешков)
       ========================================================= */
    const colorCache = new Map();
    function domColor(src, cb) {
        if (colorCache.has(src)) return cb(colorCache.get(src));
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            let res = null;
            try {
                const cv = document.createElement('canvas'); cv.width = cv.height = 24;
                const cx = cv.getContext('2d', { willReadFrequently: true });
                cx.drawImage(img, 0, 0, 24, 24);
                const d = cx.getImageData(0, 0, 24, 24).data;
                let r = 0, g = 0, b = 0, w = 0;
                for (let i = 0; i < d.length; i += 4) {
                    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), l = (mx + mn) / 2;
                    if (d[i + 3] < 128 || l < 25 || l > 235) continue;
                    const k = (mx - mn) + 12;
                    r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
                }
                if (w) {
                    r = Math.round(r / w); g = Math.round(g / w); b = Math.round(b / w);
                    res = { css: `rgb(${r},${g},${b})`, dark: (0.299 * r + 0.587 * g + 0.114 * b) < 150 };
                }
            } catch (_) { /* картинка с чужого сайта без CORS — берём запасной цвет */ }
            colorCache.set(src, res); cb(res);
        };
        img.onerror = () => { colorCache.set(src, null); cb(null); };
        img.src = src;
    }
    const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

    /* =========================================================
       Запуск
       ========================================================= */
    // плавное появление при смене страницы
    const origShowPage = window.showPage;
    if (typeof origShowPage === 'function') {
        window.showPage = function (id, ...rest) {
            const r = origShowPage.call(this, id, ...rest);
            const sec = $(id);
            if (sec && !reduce()) {
                sec.classList.add('mh-stagger');
                setTimeout(() => sec.classList.remove('mh-stagger'), 900);
            }
            return r;
        };
    }

    function init() {
        setupNav();

        const games = $('games-grid');
        if (games) { new MutationObserver(renderPlat).observe(games, { childList: true }); renderPlat(); }

        Object.keys(EMPTY).forEach(key => {
            const g = $(EMPTY[key].grid);
            if (!g) return;
            new MutationObserver(() => { syncEmpty(key); }).observe(g, { childList: true });
            syncEmpty(key);
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
} catch (err) { console.error('[MIRVEL] 27-design.js', err); }

;/* 28-appearance.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const LS = {
        get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } },
        set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} }
    };
    const K_ACCENT = 'mirvel_accent', K_SCHEME = 'mirvel_scheme', K_COVER = 'mirvel_cover_theme';

    /* ---------- цвет ---------- */
    const hexToRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const rgbToHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
        let h = 0, s = 0;
        if (d) {
            s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
            h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
            h /= 6;
        }
        return [h, s, l];
    }
    function hslToRgb(h, s, l) {
        const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
        if (!s) return [l * 255, l * 255, l * 255];
        const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
        return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
    }
    /* делаем цвет «акцентным»: достаточно яркий и насыщенный, чтобы читался на тёмном фоне */
    function tune(rgb, minS = .5, light = .58) {
        const [h, s, l] = rgbToHsl(...rgb);
        return hslToRgb(h, Math.max(s, minS), Math.min(Math.max(l, light - .08), light + .08));
    }
    const lighten = rgb => { const [h, s, l] = rgbToHsl(...rgb); return hslToRgb(h, s, Math.min(.8, l + .16)); };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* светлая тема: инвертируем страницу, картинки возвращаем обратно */
    html.mh-light{filter:invert(1) hue-rotate(180deg);background:#030307}
    html.mh-light img,html.mh-light video,html.mh-light canvas,html.mh-light iframe,html.mh-light [style*="background-image"]{filter:invert(1) hue-rotate(180deg)}
    html.mh-light .glass{box-shadow:inset 0 1px 1px rgba(255,255,255,.05),0 8px 30px rgba(0,0,0,.45)}

    /* свой цвет акцента: то же, что делают body.theme-blue/green/pink */
    body.theme-custom .text-purple-400{color:rgb(var(--theme-rgb))!important}
    body.theme-custom .text-purple-300{color:var(--accent-light)!important}
    body.theme-custom .bg-purple-600{background-color:var(--theme-btn)!important}
    body.theme-custom .bg-purple-600:hover{filter:brightness(1.12)}
    body.theme-custom .border-purple-500\\/30{border-color:rgba(var(--theme-rgb),.3)!important}
    body.theme-custom .from-purple-400{--tw-gradient-from:var(--accent-light)!important;--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)!important}
    body.theme-custom .logo{background-image:linear-gradient(90deg,var(--accent-light),#22d3ee)}

    /* страница релиза: подкрашивается от обложки */
    #music-detail-modal .gd-panel,#game-detail-modal .gd-panel{transition:background .5s,border-color .5s,box-shadow .5s}
    #music-detail-modal.mh-tinted .gd-panel,#game-detail-modal.mh-tinted .gd-panel{border-color:rgba(var(--theme-rgb),.3);box-shadow:0 0 70px rgba(var(--theme-rgb),.16)}
    #music-detail-modal.mh-tinted .text-purple-300,#game-detail-modal.mh-tinted .text-purple-300{color:var(--accent-light)!important}
    #music-detail-modal.mh-tinted .gd-cover,#game-detail-modal.mh-tinted .gd-cover{box-shadow:0 18px 50px rgba(var(--theme-rgb),.45)}

    .ap-scope{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 0 28px}
    .ap-scope button{padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .ap-scope button.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:rgba(var(--theme-rgb,139,92,246),.25)}
    .ap-scope.is-off,.ap-bright.is-off{opacity:.4;pointer-events:none}
    .ap-bright{margin-left:28px;display:flex;flex-direction:column;gap:6px}

    /* карточка в настройках */
    .ap-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    .ap-swatch{width:30px;height:30px;border-radius:999px;border:1px solid rgba(255,255,255,.25);cursor:pointer;transition:transform .2s}
    .ap-swatch:hover{transform:scale(1.15)}
    .ap-swatch.is-on{box-shadow:0 0 0 2px #030307,0 0 0 4px rgba(255,255,255,.85)}
    .ap-color{width:44px;height:34px;padding:0;border:0;background:none;cursor:pointer}
    `;
    document.head.appendChild(css);

    /* =====================================================
       Светлая тема
       ===================================================== */
    const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
    function applyScheme() {
        const s = LS.get(K_SCHEME) || 'dark';
        const light = s === 'light' || (s === 'auto' && mq && mq.matches);
        document.documentElement.classList.toggle('mh-light', light);
        document.querySelectorAll('[data-ap-scheme]').forEach(b => b.classList.toggle('is-on', b.dataset.apScheme === s));
    }
    if (mq && mq.addEventListener) mq.addEventListener('change', applyScheme);

    /* =====================================================
       Свой цвет акцента
       ===================================================== */
    const PRESETS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#22c55e', '#eab308', '#f97316', '#ef4444', '#ec4899'];
    function applyAccent() {
        const b = document.body, hex = LS.get(K_ACCENT), rgb = hexToRgb(hex);
        if (!rgb) {
            b.classList.remove('theme-custom');
            ['--theme-rgb', '--theme-btn', '--theme-color', '--neon-shadow', '--accent-light'].forEach(p => b.style.removeProperty(p));
        } else {
            const t = tune(rgb, .35, .55), l = lighten(t);
            b.classList.add('theme-custom');
            b.style.setProperty('--theme-rgb', t.map(Math.round).join(', '));
            b.style.setProperty('--theme-btn', `rgb(${t.map(Math.round).join(', ')})`);
            b.style.setProperty('--theme-color', `rgba(${t.map(Math.round).join(', ')}, 0.4)`);
            b.style.setProperty('--neon-shadow', `0 0 15px rgba(${t.map(Math.round).join(', ')}, 0.4)`);
            b.style.setProperty('--accent-light', rgbToHex(l));
        }
        document.querySelectorAll('.ap-swatch').forEach(s => s.classList.toggle('is-on', !!hex && s.dataset.hex === hex));
        const ci = $('ap-color'); if (ci && hex) ci.value = hex;
    }
    /* выбрал готовую тему-кружок в боковой панели → свой цвет выключается */
    document.addEventListener('click', e => {
        if (e.target.closest && e.target.closest('[data-theme-btn]') && LS.get(K_ACCENT)) { LS.set(K_ACCENT, null); applyAccent(); }
    }, true);

    /* =====================================================
       Тема страницы релиза от обложки
       ===================================================== */
    const K_BRIGHT = 'mirvel_cover_bright';   // яркость 0–100 (50 = как раньше)
    const bright = () => { const v = Number(LS.get(K_BRIGHT)); return Number.isFinite(v) && LS.get(K_BRIGHT) !== null ? Math.max(0, Math.min(100, v)) : 50; };
    const K_SCOPE = 'mirvel_cover_scope';                       // 'music' (CD/винил) | 'games' | 'both'
    const scope = () => { const v = LS.get(K_SCOPE); return v === 'games' || v === 'both' ? v : 'music'; };
    const MODALS = [
        { el: $('music-detail-modal'), kind: 'music', body: '#md-body' },
        { el: $('game-detail-modal'), kind: 'games', body: '#gd-body' }
    ];
    const colorCache = new Map();
    const keyOf = s => s.length + ':' + s.slice(-40);

    function dominant(src) {
        const k = keyOf(src);
        if (colorCache.has(k)) return Promise.resolve(colorCache.get(k));
        return new Promise(res => {
            const im = new Image();
            im.crossOrigin = 'anonymous';
            im.onload = () => {
                let out = null;
                try {
                    const N = 24, c = document.createElement('canvas'); c.width = c.height = N;
                    const x = c.getContext('2d'); x.drawImage(im, 0, 0, N, N);
                    const d = x.getImageData(0, 0, N, N).data;
                    let r = 0, g = 0, b = 0, w = 0;
                    for (let i = 0; i < d.length; i += 4) {
                        const [, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
                        const wt = (s * s + .02) * (1 - Math.abs(l - .5) * 1.4 > 0 ? 1 - Math.abs(l - .5) * 1.4 : .05);
                        r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
                    }
                    if (w) out = [r / w, g / w, b / w];
                } catch (_) { out = null; }
                colorCache.set(k, out); res(out);
            };
            im.onerror = () => { colorCache.set(k, null); res(null); };
            im.src = src;
        });
    }
    function paint(m, rgb) {
        const detail = m.el, panel = detail.querySelector('.gd-panel');
        if (!panel) return;
        if (!rgb) { unpaint(m); return; }
        const bv = bright(), k = .4 + bv * .012;      // k: сила заливки (0 → слабая, 50 → как раньше, 100 → яркая)
        const t = tune(rgb, .45, .3 + bv * .0056).map(Math.round), l = rgbToHex(lighten(t)), s = t.join(', ');
        if (!detail.classList.contains('mh-tinted')) detail.classList.add('mh-tinted');
        detail.style.setProperty('--theme-rgb', s);
        detail.style.setProperty('--theme-btn', `rgb(${s})`);
        detail.style.setProperty('--accent-light', l);
        detail.style.background = `radial-gradient(ellipse at 50% 0%, rgba(${s}, ${Math.min(.9, .38 * k).toFixed(2)}), rgba(0,0,0,0.8) 70%)`;
        panel.style.backgroundImage = `linear-gradient(165deg, rgba(${s}, ${Math.min(.8, .26 * k).toFixed(2)}), rgba(3,3,7,0.55) 55%)`;
    }
    function unpaint(m) {
        const detail = m.el; if (!detail) return;
        if (detail.classList.contains('mh-tinted')) detail.classList.remove('mh-tinted');
        ['--theme-rgb', '--theme-btn', '--accent-light', 'background'].forEach(p => detail.style.removeProperty(p));
        const panel = detail.querySelector('.gd-panel'); if (panel) panel.style.backgroundImage = '';
    }
    async function tintOne(m) {
        const detail = m.el;
        if (!detail || detail.classList.contains('hidden')) return;
        const sc = scope();
        if (LS.get(K_COVER) === '0' || (sc !== 'both' && sc !== m.kind)) { unpaint(m); return; }
        const img = detail.querySelector('.gd-cover img');
        if (!img || !img.getAttribute('src')) { unpaint(m); return; }
        const src = img.getAttribute('src');
        const hit = colorCache.get(keyOf(src));
        if (hit !== undefined) { paint(m, hit); return; }
        const rgb = await dominant(src);
        if (!detail.classList.contains('hidden')) paint(m, rgb);
    }
    const tint = () => MODALS.forEach(m => { if (m.el) tintOne(m); });
    /* модалка игры создаётся скриптом 16-games.js — ищем её, если на момент загрузки этого файла её ещё нет */
    function wire(m) {
        if (!m.el || m.wired) return;
        m.wired = true;
        const body = m.el.querySelector(m.body);
        if (body) new MutationObserver(() => tintOne(m)).observe(body, { childList: true });
        /* реагируем только на реальное открытие/закрытие, а не на свои же правки класса (иначе бесконечный цикл) */
        let wasHidden = m.el.classList.contains('hidden');
        new MutationObserver(() => {
            const h = m.el.classList.contains('hidden');
            if (h === wasHidden) return;
            wasHidden = h;
            if (h) unpaint(m); else tintOne(m);
        }).observe(m.el, { attributes: true, attributeFilter: ['class'] });
    }
    function wireAll() { MODALS.forEach(m => { if (!m.el) m.el = $(m.kind === 'music' ? 'music-detail-modal' : 'game-detail-modal'); wire(m); }); }
    wireAll();
    if (MODALS.some(m => !m.wired)) { let n = 0; const iv = setInterval(() => { wireAll(); if (MODALS.every(m => m.wired) || ++n > 40) clearInterval(iv); }, 500); }

    /* =====================================================
       Страница коллекции (один HTML-файл)
       ===================================================== */
    const imgOk = v => { v = String(v || ''); return (/^data:image\//i.test(v) || /^https?:\/\//i.test(v)) ? v : ''; };
    function thumb(src) {
        return new Promise(res => {
            if (!src) return res('');
            const im = new Image(); im.crossOrigin = 'anonymous';
            im.onload = () => {
                try {
                    const sc = Math.min(1, 320 / Math.max(im.width, im.height)), c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc));
                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                    res(c.toDataURL('image/jpeg', 0.78));
                } catch (_) { res(/^https?:/i.test(src) ? src : ''); }
            };
            im.onerror = () => res(/^https?:/i.test(src) ? src : '');
            im.src = src;
        });
    }
    const stars = n => { n = Math.max(0, Math.min(5, Number(n) || 0)); return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : ''; };

    async function exportPage() {
        const sections = [
            { key: 'cds', name: '💿 CD' }, { key: 'vinyls', name: '💽 Винил' }, { key: 'games', name: '🎮 Игры' }
        ].map(s => ({ ...s, items: (data[s.key] || []) })).filter(s => s.items.length);
        if (!sections.length) { showToast('В коллекции пока пусто', 'error'); return; }
        showToast('Собираю страницу коллекции…');
        const owner = ($('display-name')?.textContent || '').trim() || 'Моя коллекция';
        const rgb = (getComputedStyle(document.body).getPropertyValue('--theme-rgb') || '139, 92, 246').trim();
        let tabs = '', grids = '', total = 0;
        for (let si = 0; si < sections.length; si++) {
            const s = sections[si];
            const cards = [];
            for (const it of s.items) {
                const src = await thumb(imgOk(it.img));
                const sub = s.key === 'games' ? (it.platform || '') : (it.artist || '');
                const meta = [it.year].filter(Boolean).join(' • ');
                const hay = [it.title, sub, it.year].join(' ').toLowerCase();
                cards.push(`<article class="c" data-h="${E(hay)}"><div class="a">${src ? `<img src="${E(src)}" alt="" loading="lazy">` : `<span>${s.name.slice(0, 2)}</span>`}</div><h3>${E(it.title || 'Без названия')}</h3>${sub ? `<p class="s">${E(sub)}</p>` : ''}${meta ? `<p class="m">${E(meta)}</p>` : ''}${it.rating ? `<p class="r">${stars(it.rating)}</p>` : ''}</article>`);
            }
            total += cards.length;
            tabs += `<button class="t${si ? '' : ' on'}" data-t="${s.key}">${E(s.name)} <b>${cards.length}</b></button>`;
            grids += `<section class="g${si ? ' off' : ''}" id="g-${s.key}">${cards.join('')}</section>`;
        }
        const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(owner)} — коллекция</title>
<style>
:root{--a:${rgb}}*{box-sizing:border-box}body{margin:0;background:#030307;color:#fff;font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;min-height:100vh}
body:before{content:'';position:fixed;inset:-20vmax auto auto -20vmax;width:70vmax;height:70vmax;border-radius:50%;background:radial-gradient(circle,rgba(var(--a),.22),transparent 65%);z-index:-1}
header{max-width:1100px;margin:0 auto;padding:48px 20px 16px}h1{margin:0;font-size:clamp(1.8rem,5vw,3rem);letter-spacing:-.02em}header p{color:#9ca3af;margin:8px 0 0}
.bar{max-width:1100px;margin:0 auto;padding:12px 20px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.t{padding:9px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#d1d5db;font-weight:700;cursor:pointer}.t b{opacity:.6;margin-left:4px}
.t.on{background:rgba(var(--a),.3);border-color:rgb(var(--a));color:#fff}
input{flex:1;min-width:180px;padding:10px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff;font-size:14px}
.g{max-width:1100px;margin:0 auto;padding:12px 20px 60px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px}.off{display:none}
.c{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:10px;transition:transform .25s,border-color .25s}.c:hover{transform:translateY(-4px);border-color:rgba(var(--a),.6)}
.a{aspect-ratio:1;border-radius:12px;overflow:hidden;background:rgba(var(--a),.2);display:flex;align-items:center;justify-content:center;font-size:2.4rem}.a img{width:100%;height:100%;object-fit:cover}
h3{margin:10px 2px 2px;font-size:14px;line-height:1.25;overflow-wrap:anywhere}.s{margin:0 2px;font-size:12px;color:#c4b5fd}.m{margin:2px;font-size:11px;color:#6b7280}.r{margin:4px 2px 0;font-size:12px;color:#facc15}
footer{text-align:center;color:#4b5563;font-size:12px;padding:0 0 40px}
</style></head><body>
<header><h1>${E(owner)}</h1><p>Коллекция: ${total} шт.</p></header>
<div class="bar">${tabs}<input id="q" type="search" placeholder="Поиск…" aria-label="Поиск"></div>
${grids}<footer>MIRVEL HUB</footer>
<script>
(function(){var tabs=document.querySelectorAll('.t'),q=document.getElementById('q');
function cur(){var t=document.querySelector('.t.on');return t?t.getAttribute('data-t'):''}
function f(){var v=q.value.trim().toLowerCase();document.querySelectorAll('.c').forEach(function(c){c.style.display=!v||c.getAttribute('data-h').indexOf(v)>-1?'':'none'})}
tabs.forEach(function(b){b.onclick=function(){tabs.forEach(function(x){x.classList.remove('on')});b.classList.add('on');document.querySelectorAll('.g').forEach(function(g){g.classList.toggle('off',g.id!=='g-'+b.getAttribute('data-t'))});f()}});
q.oninput=f})();
<\/script></body></html>`;
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = 'mirvel-collection.html';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast(`Страница готова (${Math.round(blob.size / 1024)} КБ) 🌐`, 'success');
    }
    window.exportCollectionPage = exportPage;

    /* =====================================================
       Карточка «Внешний вид» в настройках
       ===================================================== */
    function buildCard() {
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host || $('appearance-card')) return !!$('appearance-card');
        const card = document.createElement('div');
        card.id = 'appearance-card';
        card.className = 'glass p-8 rounded-3xl space-y-6';
        card.innerHTML = `
            <h3 class="font-bold text-xl">Внешний вид</h3>
            <div>
                <label class="text-xs text-gray-400 font-bold block mb-2 uppercase">Оформление</label>
                <div class="hx-seg">
                    <button type="button" data-ap-scheme="dark">🌙 Тёмная</button>
                    <button type="button" data-ap-scheme="light">☀️ Светлая</button>
                    <button type="button" data-ap-scheme="auto">🖥️ Как в системе</button>
                </div>
            </div>
            <div>
                <label class="text-xs text-gray-400 font-bold block mb-2 uppercase">Свой цвет акцента</label>
                <div class="ap-row">
                    ${PRESETS.map(h => `<button type="button" class="ap-swatch" data-hex="${h}" style="background:${h}" aria-label="Цвет ${h}"></button>`).join('')}
                    <input type="color" id="ap-color" class="ap-color" value="#8b5cf6" aria-label="Любой цвет">
                    <button type="button" id="ap-reset" class="text-xs text-gray-400 hover:text-white px-2 py-1">Сбросить</button>
                </div>
            </div>
            <label class="flex items-start gap-3 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" id="ap-cover" class="mt-1">
                <span>Страница релиза / игры окрашивается в цвет обложки</span>
            </label>
            <div class=\"ap-scope\" id=\"ap-scope\" role=\"group\" aria-label=\"Где применять\">
                <button type=\"button\" data-sc=\"music\">💿 CD и винил</button>
                <button type=\"button\" data-sc=\"games\">🎮 Игры</button>
                <button type=\"button\" data-sc=\"both\">✨ Везде</button>
            </div>
            <div class=\"ap-bright\" id=\"ap-bright-box\">
                <label class=\"text-xs text-gray-400 font-bold uppercase flex justify-between\"><span>Яркость цвета</span><output id=\"ap-bright-out\" class=\"text-white\"></output></label>
                <input type=\"range\" id=\"ap-bright\" min=\"0\" max=\"100\" step=\"1\" class=\"w-full\" style=\"accent-color:var(--theme-btn,#8b5cf6)\">
            </div>
            <label class="flex items-start gap-3 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" id="ap-haptics" class="mt-1">
                <span>Вибро-отклик на телефоне (добавление, избранное)</span>
            </label>
            <div class="pt-4 border-t border-white/10 space-y-3">
                <p class="text-sm text-gray-400">Красивая страница коллекции: один HTML-файл с обложками и поиском. Скачай и выложи куда угодно (GitHub Pages, любой хостинг) или просто отправь файл другу.</p>
                <button type="button" id="ap-export" class="w-full bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">🌐 Скачать страницу коллекции</button>
            </div>`;
        host.insertBefore(card, host.firstChild);
        card.addEventListener('click', e => {
            const sch = e.target.closest('[data-ap-scheme]');
            if (sch) { LS.set(K_SCHEME, sch.dataset.apScheme); applyScheme(); return; }
            const sw = e.target.closest('.ap-swatch');
            if (sw) { LS.set(K_ACCENT, sw.dataset.hex); applyAccent(); return; }
            if (e.target.closest('#ap-reset')) { LS.set(K_ACCENT, null); applyAccent(); return; }
            if (e.target.closest('#ap-export')) exportPage();
        });
        $('ap-color').addEventListener('input', e => { LS.set(K_ACCENT, e.target.value); applyAccent(); });
        const cb = $('ap-cover');
        cb.checked = LS.get(K_COVER) !== '0';
        const paintScope = () => { const sc = scope(); document.querySelectorAll('#ap-scope [data-sc]').forEach(b => b.classList.toggle('is-on', b.dataset.sc === sc)); $('ap-scope')?.classList.toggle('is-off', !cb.checked); };
        cb.addEventListener('change', () => { LS.set(K_COVER, cb.checked ? '1' : '0'); paintScope(); tint(); });
        $('ap-scope')?.addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (!b) return; LS.set(K_SCOPE, b.dataset.sc); paintScope(); tint(); });
        const bo = () => { $('ap-bright').value = bright(); $('ap-bright-out').textContent = bright() + '%'; $('ap-bright-box').classList.toggle('is-off', !cb.checked); };
        $('ap-bright').addEventListener('input', e => { LS.set(K_BRIGHT, e.target.value); bo(); tint(); });
        cb.addEventListener('change', bo);
        paintScope(); bo();
        const hp = $('ap-haptics');
        hp.checked = LS.get('mirvel_haptics') !== '0';
        hp.addEventListener('change', () => { LS.set('mirvel_haptics', hp.checked ? '1' : '0'); if (hp.checked && navigator.vibrate) { try { navigator.vibrate(20); } catch (_) {} } });
        applyScheme(); applyAccent();
        return true;
    }

    applyScheme();
    applyAccent();
    if (!buildCard()) {
        const prof = $('profile');
        if (prof) { const mo = new MutationObserver(() => { if (buildCard()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
    }
    /* на случай, если другой модуль сбросит классы темы при старте */
    document.addEventListener('mirvel-ready', () => setTimeout(() => { applyAccent(); applyScheme(); }, 300), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 28-appearance.js', err); }

;/* 29-games-page.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const BLOCKS = [
        { k: 'stats',   t: 'Карточки статистики (платформы, пройдено, оценка)' },
        { k: 'plat',    t: 'Прогресс по платформам' },
        { k: 'filters', t: 'Фильтр по платформам' },
        { k: 'sort',    t: 'Сортировка' },
        { k: 'strip',   t: 'Полоса над списком', optional: 'game-strip' }
    ];
    const COMPACT = ['stats', 'plat', 'strip'];

    const css = document.createElement('style');
    css.textContent = `
    #games.mh-h-stats .mh-blk-stats,
    #games.mh-h-plat #mh-plat,
    #games.mh-h-filters #game-platform-filters,
    #games.mh-h-sort .mh-blk-sort,
    #games.mh-h-strip #game-strip{display:none!important}
    #mh-games-panel{margin-bottom:1.5rem;padding:1.25rem 1.4rem;border-radius:1.25rem}
    #mh-games-panel.hidden{display:none}
    .mgp-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:.9rem}
    .mgp-head b{font-weight:900}
    .mgp-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.2rem 2rem}
    .mgp-title{font-size:10px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:#9ca3af;margin-bottom:.5rem}
    .mgp-row{display:flex;align-items:center;gap:.6rem;font-size:.85rem;color:#d1d5db;padding:.25rem 0;cursor:pointer}
    .mgp-row input{accent-color:var(--theme-btn,#8b5cf6);width:16px;height:16px;cursor:pointer}
    .mgp-btns{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.9rem}
    `;
    document.head.appendChild(css);

    const view = () => {
        if (!data.gamesView || typeof data.gamesView !== 'object') data.gamesView = {};
        if (!data.gamesView.hide || typeof data.gamesView.hide !== 'object') data.gamesView.hide = {};
        return data.gamesView;
    };
    const save = () => { try { persistData(); } catch (_) {} };

    function apply() {
        const sec = $('games');
        if (!sec) return;
        const v = data.gamesView || {}, hide = v.hide || {};
        BLOCKS.forEach(b => sec.classList.toggle('mh-h-' + b.k, !!hide[b.k]));
        sec.classList.remove('mh-sized');            // размер карточек убран из настроек — на случай старого сохранённого значения
        sec.style.removeProperty('--mh-card');
    }

    function sync(panel) {
        const v = view();
        panel.querySelectorAll('[data-blk]').forEach(cb => { cb.checked = !v.hide[cb.dataset.blk]; });
        panel.querySelectorAll('[data-blk-row]').forEach(r => {
            const opt = BLOCKS.find(b => b.k === r.dataset.blkRow)?.optional;
            r.style.display = opt && !$(opt) ? 'none' : '';
        });
    }

    function build() {
        const sec = $('games');
        if (!sec || $('mh-games-panel')) return;
        const head = sec.firstElementChild;
        const viewBtn = $('game-view-btn');
        if (!head) return;

        const panel = document.createElement('div');
        panel.id = 'mh-games-panel';
        panel.className = 'glass no-hover hidden';
        panel.innerHTML = `
            <div class="mgp-head"><b>🎛️ Настроить страницу «Игры»</b>
                <button type="button" class="mh-btn" data-mgp="close" aria-label="Закрыть">✕</button></div>
            <div class="mgp-cols">
                <div>
                    <p class="mgp-title">Показывать блоки</p>
                    ${BLOCKS.map(b => `<label class="mgp-row" data-blk-row="${b.k}"><input type="checkbox" data-blk="${b.k}"><span>${b.t}</span></label>`).join('')}
                </div>
            </div>
            <div class="mgp-btns">
                <button type="button" class="mh-btn" data-mgp="compact">🧹 Компактно</button>
                <button type="button" class="mh-btn" data-mgp="all">👁 Показать всё</button>
            </div>`;
        head.insertAdjacentElement('afterend', panel);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'mh-games-cfg-btn';
        btn.className = viewBtn ? viewBtn.className : 'mh-btn';
        btn.textContent = '🎛️ Настроить';
        if (viewBtn) viewBtn.insertAdjacentElement('beforebegin', btn); else head.appendChild(btn);
        btn.addEventListener('click', () => {
            const show = panel.classList.contains('hidden');
            panel.classList.toggle('hidden', !show);
            if (show) sync(panel);
        });

        panel.addEventListener('change', e => {
            const cb = e.target.closest('[data-blk]');
            if (!cb) return;
            view().hide[cb.dataset.blk] = !cb.checked;
            apply(); save();
        });
        panel.addEventListener('click', e => {
            const a = e.target.closest('[data-mgp]');
            if (!a) return;
            const v = view();
            switch (a.dataset.mgp) {
                case 'close': panel.classList.add('hidden'); return;
                case 'compact': BLOCKS.forEach(b => { v.hide[b.k] = COMPACT.includes(b.k); }); break;
                case 'all': BLOCKS.forEach(b => { v.hide[b.k] = false; }); break;
            }
            apply(); save(); sync(panel);
        });
    }

    function tag() {
        $('games-platform-count')?.closest('.grid')?.classList.add('mh-blk-stats');
        $('game-sort-title')?.parentElement?.classList.add('mh-blk-sort');
    }

    function init() { tag(); build(); apply(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(apply, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 29-games-page.js', err); }

;/* 30-collection-ui.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const imgOk = v => { v = String(v || ''); return (/^data:image\//i.test(v) || /^https?:\/\//i.test(v)) ? v : ''; };
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const save = () => { try { persistData(); } catch (_) {} };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const K_HAPTIC = 'mirvel_haptics';
    const buzz = p => {
        let on = '1'; try { on = localStorage.getItem(K_HAPTIC); } catch (_) {}
        if (on !== '0' && navigator.vibrate) { try { navigator.vibrate(p); } catch (_) {} }
    };

    const SECTIONS = {
        cds:       { page: 'cds',       grid: 'cd-grid',       attr: 'mid', ico: '💿', label: 'CD' },
        vinyls:    { page: 'vinyls',    grid: 'vinyl-grid',    attr: 'mid', ico: '💽', label: 'Винил' },
        games:     { page: 'games',     grid: 'games-grid',    attr: 'gid', ico: '🎮', label: 'Игры' },
        stuff:     { page: 'stuff',     grid: 'stuff-grid',    attr: 'mid', ico: '📦', label: 'Вещи' },
        wishlists: { page: 'wishlists', grid: 'wishlist-grid', attr: 'mid', ico: '🎁', label: 'Желаемое' }
    };
    const itemOf = (key, id) => (data[key] || []).find(x => x.id === Number(id));
    const cardOf = (key, id) => document.querySelector(`#${SECTIONS[key].grid} [data-${SECTIONS[key].attr}="${id}"]`);

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    [data-mh-hidden]{display:none!important}

    /* избранное */
    .mh-fav{position:absolute;top:8px;left:8px;z-index:25;width:32px;height:32px;border-radius:999px;font-size:17px;line-height:1;color:#fff;
      display:flex;align-items:center;justify-content:center;cursor:pointer;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.22);
      -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transform:scale(.85);transition:opacity .2s,transform .25s cubic-bezier(.2,.8,.2,1),color .2s}
    *:hover > .mh-fav,.mh-fav:focus-visible,.mh-fav.is-on{opacity:1;transform:none}
    .mh-fav.is-on{color:#facc15;border-color:rgba(250,204,21,.65);box-shadow:0 0 14px rgba(250,204,21,.35)}
    @media (hover:none){.mh-fav{opacity:1;transform:none}}
    /* v21.04: звёздочка сидит в самом углу карточки и не закрывает обложку */
    .game-card > .mh-fav{top:3px;left:3px;width:26px;height:26px;font-size:14px}
    .game-card > .mh-fav:hover{color:#fde047;border-color:#facc15;background:rgba(40,30,0,.85);animation:mhFavHover .7s cubic-bezier(.3,1.4,.5,1) both,mhFavGlow 1.3s ease-in-out .7s infinite}
    .game-card > .mh-fav:hover::after{animation:mhFavRing .8s ease-out}
    @keyframes mhFavHover{0%{transform:scale(1) rotate(0)}55%{transform:scale(1.32) rotate(230deg)}80%{transform:scale(1.1) rotate(372deg)}100%{transform:scale(1.18) rotate(360deg)}}
    @keyframes mhFavGlow{0%,100%{transform:scale(1.18);box-shadow:0 0 8px rgba(250,204,21,.45)}50%{transform:scale(1.26);box-shadow:0 0 20px rgba(250,204,21,.85)}}
    /* плитки-обложки: звёздка в правом верхнем углу, не поверх названия и кнопок */
    .game-card.aspect-square > .mh-fav{top:6px;right:6px;left:auto;width:26px;height:26px;font-size:14px}
    /* анимация: звёздка «выпрыгивает» с вращением и кольцом-вспышкой; при снятии — сжимается */
    .mh-fav{position:absolute}
    .mh-fav::after{content:'';position:absolute;inset:-2px;border-radius:50%;pointer-events:none;opacity:0;border:2px solid #facc15;
      box-shadow:0 -22px 0 -9px #fde047,0 22px 0 -9px #fde047,22px 0 0 -9px #fbbf24,-22px 0 0 -9px #fbbf24,16px 16px 0 -10px #fde047,-16px -16px 0 -10px #fde047,16px -16px 0 -10px #fbbf24,-16px 16px 0 -10px #fbbf24}
    .mh-fav.is-pop{animation:mhFavPop .65s cubic-bezier(.2,1.1,.3,1) both}
    .mh-fav.is-pop::after{animation:mhFavRing .65s ease-out both}
    .mh-fav.is-unpop{animation:mhFavOff .35s ease both}
    @keyframes mhFavPop{0%{transform:scale(.5) rotate(-50deg)}45%{transform:scale(1.5) rotate(18deg)}70%{transform:scale(.9) rotate(-6deg)}100%{transform:scale(1) rotate(0)}}
    @keyframes mhFavRing{0%{opacity:.95;transform:scale(.6)}100%{opacity:0;transform:scale(2)}}
    @keyframes mhFavOff{0%{transform:scale(1)}40%{transform:scale(.7) rotate(25deg)}100%{transform:scale(1)}}
    @media (prefers-reduced-motion:reduce){.game-card > .mh-fav:hover,.mh-fav.is-pop,.mh-fav.is-unpop,.mh-fav.is-pop::after{animation:none}}
    .mh-fav-row-box{padding:1.25rem 1.4rem;border-radius:1.5rem;margin-bottom:2.5rem}
    .mh-fav-scroll{display:flex;gap:.8rem;overflow-x:auto;padding:.3rem .1rem .6rem;scrollbar-width:thin}
    .mh-fav-tile{flex:0 0 auto;width:112px;text-align:left;background:none;border:0;padding:0;cursor:pointer;color:inherit}
    .mh-fav-tile .cv{position:relative;aspect-ratio:1;border-radius:.9rem;overflow:hidden;background:rgba(var(--theme-rgb),.2);display:flex;align-items:center;justify-content:center;font-size:2.2rem;
      box-shadow:0 8px 22px rgba(0,0,0,.4);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
    .mh-fav-tile:hover .cv,.mh-fav-tile:focus-visible .cv{transform:translateY(-4px) scale(1.03)}
    .mh-fav-tile .cv img{width:100%;height:100%;object-fit:cover}
    .mh-fav-tile b{display:block;margin-top:.45rem;font-size:.72rem;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-fav-tile small{display:block;font-size:.65rem;color:#9ca3af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

    /* список */
    .mh-listed{display:none!important}
    .mh-list{display:flex;flex-direction:column;gap:6px;padding:.5rem .25rem}
    .mh-row{display:grid;grid-template-columns:48px minmax(0,1fr) auto auto auto auto;align-items:center;gap:12px;padding:6px 12px 6px 6px;border-radius:14px;cursor:pointer;
      background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);transition:background-color .2s,border-color .2s,transform .2s cubic-bezier(.2,.8,.2,1)}
    .mh-row:hover,.mh-row:focus-visible{background:rgba(var(--theme-rgb),.14);border-color:rgba(var(--theme-rgb),.4);transform:translateX(3px);outline:none}
    .mh-row-img{width:48px;height:48px;border-radius:10px;overflow:hidden;background:rgba(var(--theme-rgb),.2);display:flex;align-items:center;justify-content:center;font-size:1.3rem}
    .mh-row-img img{width:100%;height:100%;object-fit:cover}
    .mh-row-main{min-width:0}
    .mh-row-main b{display:block;font-size:.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-row-main span{display:block;font-size:.72rem;color:#9ca3af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-row-year{font-size:.75rem;color:#9ca3af;font-family:ui-monospace,monospace}
    .mh-row-price{font-size:.8rem;font-weight:800;color:#22d3ee;font-family:ui-monospace,monospace;white-space:nowrap}
    .mh-row-rate{font-size:.72rem;color:#facc15;letter-spacing:1px;white-space:nowrap}
    .mh-row .mh-fav{position:static;opacity:1;transform:none;width:30px;height:30px;font-size:15px}
    @media (max-width:640px){.mh-row{grid-template-columns:44px minmax(0,1fr) auto auto;gap:10px}.mh-row-year,.mh-row-rate{display:none}}

    /* приземление новой карточки */
    @keyframes mh-land{0%{opacity:0;transform:translateY(-46px) scale(.86) rotate(-2.5deg)}55%{opacity:1;transform:translateY(8px) scale(1.03) rotate(.6deg)}78%{transform:translateY(-3px) scale(.995)}100%{opacity:1;transform:none}}
    .mh-land{animation:mh-land .85s cubic-bezier(.2,.8,.2,1) both!important;z-index:5}
    @media (prefers-reduced-motion:reduce){.mh-land{animation:none!important}}

    /* настройка страниц */
    .mh-home-tools{position:relative;height:0;margin:0;z-index:30}
    .mh-home-tools .mh-gear{position:absolute;top:12px;right:12px;width:36px;height:36px}
    /* шестерёнка «Настройки» */
    .mh-gear{position:relative;flex:none;width:40px;height:40px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:18px;line-height:1;cursor:pointer;color:#e5e7eb;
      background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);transition:background-color .2s,border-color .2s}
    .mh-gear .mh-gear-ico{display:block;transition:transform .55s cubic-bezier(.2,.8,.2,1)}
    .mh-gear:hover,.mh-gear:focus-visible{background:rgba(var(--theme-rgb),.25);border-color:rgba(var(--theme-rgb),.6);outline:none}
    .mh-gear:hover .mh-gear-ico,.mh-gear:focus-visible .mh-gear-ico{transform:rotate(90deg)}
    .mh-gear::after{content:attr(data-tip);position:absolute;top:calc(100% + 8px);right:0;padding:4px 10px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;color:#fff;
      background:rgba(10,10,18,.96);border:1px solid rgba(255,255,255,.14);box-shadow:0 8px 20px rgba(0,0,0,.45);opacity:0;transform:translateY(-4px);pointer-events:none;transition:opacity .15s,transform .15s;z-index:40}
    .mh-gear:hover::after,.mh-gear:focus-visible::after{opacity:1;transform:none}
    @media (prefers-reduced-motion:reduce){.mh-gear .mh-gear-ico{transition:none}}

    /* окно артиста: крестик в углу */
    #artist-stats-modal .ax-x-wrap{position:sticky;top:0;height:0;z-index:8;overflow:visible}
    #artist-stats-modal .ax-close{position:absolute;right:-8px;top:-6px;width:38px;height:38px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1;color:#e5e7eb;cursor:pointer;
      background:rgba(14,14,24,.92);border:1px solid rgba(255,255,255,.18);transition:background-color .2s,transform .25s cubic-bezier(.2,.8,.2,1)}
    #artist-stats-modal .ax-close:hover,#artist-stats-modal .ax-close:focus-visible{background:rgba(239,68,68,.35);transform:rotate(90deg);outline:none}
    #artist-stats-modal > .glass > .ax-x-wrap + *{margin-top:0!important}
    #artist-stats-title{padding-right:44px}
    .mh-cfg-panel{margin-bottom:1.5rem;padding:1.25rem 1.4rem;border-radius:1.25rem}
    .mh-cfg-panel.hidden{display:none}
    #cds.mh-sized #cd-grid,#vinyls.mh-sized #vinyl-grid,#stuff.mh-sized #stuff-grid,#wishlists.mh-sized #wishlist-grid{
      grid-template-columns:repeat(auto-fill,minmax(min(var(--mh-card,300px),100%),1fr))!important}

    /* диск за обложкой на странице релиза */
    .mh-disc-row{position:relative}
    .mh-disc{position:absolute;z-index:-1;pointer-events:none;border-radius:50%;animation:mh-slide .95s cubic-bezier(.2,.8,.2,1) .25s both}
    .mh-disc i{display:block;width:100%;height:100%;border-radius:50%;animation:mh-spin 6s linear infinite 1.2s;box-shadow:0 10px 28px rgba(0,0,0,.55)}
    .mh-disc.is-still{animation:none;transform:translateX(var(--peek))}
    .mh-disc.is-vinyl i{background:radial-gradient(circle,var(--theme-btn,#8b5cf6) 0 17%,#07070b 18% 21%,transparent 22%),repeating-radial-gradient(circle,#0b0b10 0 2px,#1f1f2a 2px 3px)}
    .mh-disc.is-cd i{background:radial-gradient(circle,#05050a 0 8%,transparent 9%),radial-gradient(circle,rgba(255,255,255,.92) 0 19%,transparent 20%),conic-gradient(#dfe7f3,#8fa3c0,#f4f8ff,#9db0cb,#dfe7f3,#7f93b0,#f4f8ff,#dfe7f3)}
    .mh-cover-in{animation:mh-cover-in .7s cubic-bezier(.2,.8,.2,1) both}
    @keyframes mh-slide{from{transform:translateX(0) rotate(-140deg)}to{transform:translateX(var(--peek)) rotate(0)}}
    @keyframes mh-spin{to{transform:rotate(360deg)}}
    @keyframes mh-cover-in{from{opacity:0;transform:translateX(-18px) scale(.93)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:reduce){.mh-disc{animation:none;transform:translateX(var(--peek))}.mh-disc i,.mh-cover-in{animation:none}}
    `;
    document.head.appendChild(css);

    /* =====================================================
       1. Избранное
       ===================================================== */
    function syncFavButtons(root = document) {
        // Один индекс на раздел и проход. После импорта/правки старые записи не удерживаются.
        const indexes = new Map();
        const lookup = b => {
            const k = b.dataset.k;
            if (!indexes.has(k)) indexes.set(k, new Map((data[k] || []).map(i => [String(i.id), i])));
            return indexes.get(k).get(b.dataset.id);
        };
        root.querySelectorAll('.mh-fav').forEach(b => {
            const on = !!lookup(b)?.fav;
            if (b.getAttribute('aria-pressed') === String(on)) return;
            b.classList.toggle('is-on', on);
            b.textContent = on ? '★' : '☆';
            b.setAttribute('aria-pressed', String(on));
            b.setAttribute('aria-label', on ? 'Убрать из избранного' : 'В избранное');
        });
        root.querySelectorAll('[data-mh-fav]').forEach(b => {
            const text = lookup(b)?.fav ? '★ В избранном' : '☆ В избранное';
            if (b.textContent !== text) b.textContent = text;
        });
    }

    function decorateCards(key) {
        const cfg = SECTIONS[key], grid = $(cfg.grid);
        if (!grid) return;
        if (key === 'wishlists') return;      // в «Желаемом» избранное не нужно (кнопка ⭐ мешала 🛒 набора покупки)
        // быстрый поиск вместо itemOf на каждую карточку (раньше — O(n²)) + чтение стилей и запись в DOM разведены по фазам,
        // иначе getComputedStyle после каждой вставки заставлял браузер пересчитывать раскладку заново (на 200+ играх — сотни мс)
        const ids = new Set((data[key] || []).map(x => x.id));
        const todo = [];
        for (const card of grid.children) {
            const id = card.dataset && card.dataset[cfg.attr];
            if (!id || card.hasAttribute('data-stub') || card.hasAttribute('data-pending-card') ||
                !ids.has(Number(id)) || card.querySelector(':scope > .mh-fav')) continue;
            todo.push([card, id]);
        }
        if (!todo.length) return;
        // карточки с классом Tailwind `relative` (у игр он всегда есть) уже позиционированы — getComputedStyle для них не нужен,
        // а на 500 карточках он принудительно считал стили и раскладку всей сетки (десятки мс)
        const needRel = todo.map(([card]) => !card.classList.contains('relative') && !card.classList.contains('mh-st-card') && getComputedStyle(card).position === 'static');   // фаза чтения
        todo.forEach(([card, id], i) => {                                                      // фаза записи
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mh-fav'; b.dataset.k = key; b.dataset.id = id;
            card.appendChild(b);
            if (needRel[i]) card.style.position = 'relative';
        });
    }

    function toggleFav(key, id) {
        const it = itemOf(key, id);
        if (!it) return;
        if (it.fav) delete it.fav; else it.fav = true;
        save();
        buzz(12);
        syncFavButtons();
        document.querySelectorAll('.mh-fav').forEach(b => {
            if (b.dataset.k !== key || String(b.dataset.id) !== String(id)) return;
            b.classList.remove('is-pop', 'is-unpop'); void b.offsetWidth;
            b.classList.add(it.fav ? 'is-pop' : 'is-unpop');
            b.addEventListener('animationend', ev => { if (ev.target === b) b.classList.remove('is-pop', 'is-unpop'); }, { once: true });
        });
        renderFavRow();
        toast(it.fav ? 'Добавлено в избранное ⭐' : 'Убрано из избранного');
    }
    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('.mh-fav, [data-mh-fav]');
        if (!t) return;
        e.preventDefault(); e.stopPropagation();
        toggleFav(t.dataset.k, t.dataset.id);
    }, true);

    function openItem(key, id) {
        if ((key === 'cds' || key === 'vinyls') && typeof window.openMusicDetail === 'function') {
            if (typeof showPage === 'function') showPage(SECTIONS[key].page);
            window.openMusicDetail(key, id);
            return;
        }
        if (typeof showPage === 'function') showPage(SECTIONS[key].page);
        setTimeout(() => {
            const c = cardOf(key, id);
            if (!c) return;
            c.scrollIntoView({ block: 'center', behavior: 'smooth' });
            c.classList.add('mh-flash'); setTimeout(() => c.classList.remove('mh-flash'), 1800);
            if (key === 'games') c.click();
        }, 150);
    }

    function buildFavRow() {
        const home = $('home');
        if (!home || $('mh-fav-row')) return;
        const box = document.createElement('div');
        box.id = 'mh-fav-row';
        box.className = 'glass no-hover mh-fav-row-box';
        box.hidden = true;
        const anchor = $('stat-music-col-val')?.closest('.grid');
        if (anchor) anchor.insertAdjacentElement('afterend', box); else home.appendChild(box);
        box.addEventListener('click', e => {
            const t = e.target.closest('[data-fk]');
            if (t) openItem(t.dataset.fk, t.dataset.fid);
        });
    }
    /* Блок «Любимое» живёт на главной. Пока главная скрыта, перерисовывать его незачем (раньше он собирался заново при каждой
       перерисовке «Игр» / «CD» / «Винила» — с картинками-base64 внутри). Запоминаем, что он устарел, и строим при возвращении на главную. */
    let favStale = false;
    function renderFavRow() {
        const box = $('mh-fav-row');
        if (!box) return;
        const homeEl = $('home');
        // пока грузятся модули, страница из адреса (#games) ещё не показана — главная выглядит открытой; строим блок после mirvel-ready
        if ((homeEl && homeEl.classList.contains('hidden')) || (window.MirvelStore && window.MirvelStore.booting)) { favStale = true; return; }
        favStale = false;
        const favs = [];
        ['cds', 'vinyls', 'games', 'stuff'].forEach(k => (data[k] || []).forEach(i => { if (i && i.fav) favs.push({ k, i }); }));
        box.hidden = !favs.length;
        if (!favs.length) { box.innerHTML = ''; return; }
        box.innerHTML = `<h3 class="text-gray-400 text-sm uppercase tracking-wider font-bold mb-3">⭐ Любимое <span class="text-gray-600">· ${favs.length}</span></h3>
            <div class="mh-fav-scroll">${favs.map(({ k, i }) => {
                const sub = i.artist || i.platform || SECTIONS[k].label;
                return `<button type="button" class="mh-fav-tile" data-fk="${k}" data-fid="${i.id}" title="${E(i.title)}">
                    <div class="cv">${imgOk(i.img) ? `<img alt="" loading="lazy" decoding="async" style="${window.mhFitCss(i.imgFit?.sq)}">` : SECTIONS[k].ico}</div>
                    <b>${E(i.title || 'Без названия')}</b><small>${E(sub)}</small></button>`;
            }).join('')}</div>`;
        // Не копируем base64 в строку разметки и не пропускаем её через HTML-парсер.
        box.querySelectorAll('.mh-fav-tile').forEach((tile, idx) => {
            const img = tile.querySelector('.cv img');
            if (img) img.src = imgOk(favs[idx].i.img);
        });
    }

    /* кнопка ⭐ на странице релиза */
    function decorateDetail() {
        const body = $('md-body');
        if (!body) return;
        const sh = body.querySelector('[data-act="share"]');
        if (!sh || body.querySelector('[data-mh-fav]')) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'gd-tool'; b.dataset.mhFav = '1'; b.dataset.k = sh.dataset.k; b.dataset.id = sh.dataset.id;
        sh.insertAdjacentElement('beforebegin', b);
        syncFavButtons();
    }

    /* =====================================================
       2. Режим «Список»
       ===================================================== */
    const listOn = k => !!(data.listMode && data.listMode[k]);
    const stars = n => { n = Math.max(0, Math.min(5, Number(n) || 0)); return n ? '★'.repeat(n) : ''; };
    function priceOf(i) {
        try { if (typeof fmtPrice === 'function') return String(fmtPrice(i)); } catch (_) {}
        return i.price ? String(i.price) : '';
    }

    function buildList(key) {
        const cfg = SECTIONS[key], grid = $(cfg.grid);
        if (!grid) return;
        const on = listOn(key);
        grid.classList.toggle('mh-listed', on);
        let box = $('mh-list-' + key);
        syncListBtn(key);
        if (!on) {
            if (box) { window.MirvelLazy?.imageBatch?.(box, 0); box.remove(); }
            return;
        }
        if (!box) {
            box = document.createElement('div');
            box.id = 'mh-list-' + key;
            box.className = 'mh-list';
            grid.insertAdjacentElement('afterend', box);
            const go = row => { const c = cardOf(key, row.dataset.lid); c && c.click(); };
            box.addEventListener('click', e => { const row = e.target.closest('[data-lid]'); if (row) go(row); });
            box.addEventListener('keydown', e => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const row = e.target.closest('[data-lid]');
                if (row && e.target === row) { e.preventDefault(); go(row); }
            });
        }
        const ids = [...grid.children].filter(c => c.dataset && c.dataset[cfg.attr]).map(c => Number(c.dataset[cfg.attr]));
        const byId = new Map((data[key] || []).map(i => [Number(i.id), i]));
        const items = ids.map(id => byId.get(id)).filter(Boolean);
        const images = window.MirvelLazy?.imageBatch?.(box, items.length);
        if (!items.length) {
            box.innerHTML = `<div class="mh-empty"><span class="e-ico" aria-hidden="true">${(data[key] || []).length ? '🔎' : cfg.ico}</span><div class="e-t">${(data[key] || []).length ? 'Ничего не нашлось' : 'Пока пусто'}</div></div>`;
            return;
        }
        box.innerHTML = items.map(i => {
            const src = imgOk(i.img), sub = i.artist || i.platform || '';
            return `<div class="mh-row" role="button" tabindex="0" data-lid="${i.id}">
                <div class="mh-row-img">${src ? `<img alt="" loading="lazy" decoding="async">` : cfg.ico}</div>
                <div class="mh-row-main"><b>${E(i.title || 'Без названия')}</b>${sub ? `<span>${E(sub)}</span>` : ''}</div>
                <span class="mh-row-year">${E(i.year || '')}</span>
                <span class="mh-row-price">${E(priceOf(i))}</span>
                <span class="mh-row-rate">${stars(i.rating)}</span>
                ${key === 'wishlists' ? '' : `<button type="button" class="mh-fav" data-k="${key}" data-id="${i.id}"></button>`}
            </div>`;
        }).join('');
        box.querySelectorAll('.mh-row').forEach((row, index) => {
            const img = row.querySelector('.mh-row-img img');
            if (!img) return;
            const src = imgOk(items[index].img);
            if (images) images(row, img, src, index); else img.src = src;
        });
        syncFavButtons(box);
    }

    function ensureListBtn(key) {
        const grid = $(SECTIONS[key].grid);
        if (!grid) return;
        const section = grid.closest('section');
        if (!section || section.querySelector(`[data-mh-list="${key}"]`)) return;
        let row = section.querySelector(`[data-bulk-tools="${key}"]`) || section.querySelector('.mh-toolrow');
        if (!row) {
            row = document.createElement('div');
            row.className = 'mh-toolrow';
            grid.insertAdjacentElement('beforebegin', row);
        }
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mh-btn'; b.dataset.mhList = key;
        row.appendChild(b);
        b.addEventListener('click', () => {
            if (!data.listMode) data.listMode = {};
            const next = !listOn(key);
            data.listMode[key] = next;
            save();
            toast(next ? 'Режим «Список»: компактные строки ☰' : 'Обычный вид');
            buildList(key);
        });
        syncListBtn(key);
    }
    function syncListBtn(key) {
        const b = document.querySelector(`[data-mh-list="${key}"]`);
        if (!b) return;
        b.classList.toggle('is-on', listOn(key));
        b.textContent = listOn(key) ? '☰ Список: вкл' : '☰ Список';
    }
    /* =====================================================
       4. Приземление новой карточки
       ===================================================== */
    const seen = {};
    function snapshot() { Object.keys(SECTIONS).forEach(k => { seen[k] = new Set((data[k] || []).map(x => x.id)); }); }
    function landing(key) {
        const cfg = SECTIONS[key], grid = $(cfg.grid);
        if (!grid || !seen[key]) return;
        const fresh = [];
        for (const c of grid.children) {
            const id = Number(c.dataset && c.dataset[cfg.attr]);
            if (!id || seen[key].has(id)) continue;
            seen[key].add(id);
            fresh.push(c);
        }
        if (!fresh.length || fresh.length > 3) return;      // много сразу = импорт / восстановление, не анимируем
        fresh.forEach(c => { c.classList.add('mh-land'); setTimeout(() => c.classList.remove('mh-land'), 1100); });
        buzz([18, 50, 18]);
    }

    /* =====================================================
       Наблюдатель за сетками
       ===================================================== */
    function decorateMore(grid) {
        if (!grid) return;
        const key = Object.keys(SECTIONS).find(k => SECTIONS[k].grid === grid.id);
        if (key) { decorateCards(key); syncFavButtons(grid); }
    }
    document.addEventListener('mh-game-cards-ready', () => decorateMore($('games-grid')));
    document.addEventListener('mh-more-cards', e => decorateMore(e.detail));

    function watch(key) {
        const grid = $(SECTIONS[key].grid);
        if (!grid) return;
        let raf = 0;
        const run = () => {
            raf = 0;
            decorateCards(key);
            ensureListBtn(key);
            buildList(key);
            landing(key);
            syncFavButtons(grid);
            renderFavRow();
        };
        new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(run); }).observe(grid, { childList: true });
        // режим выбора из 25-bulk.js работает с обычной сеткой — на это время выключаем «Список»
        new MutationObserver(() => {
            if (grid.hasAttribute('data-bulk-active') && listOn(key)) { data.listMode[key] = false; save(); buildList(key); }
        }).observe(grid, { attributes: true, attributeFilter: ['data-bulk-active'] });
        run();
    }

    /* =====================================================
       3. «Настроить» для страниц
       ===================================================== */
    const toolsRow = key => { const s = $(SECTIONS[key].page); return s && (s.querySelector(`[data-bulk-tools="${key}"]`) || s.querySelector('.mh-toolrow')); };
    const musicLike = key => ({
        sec: SECTIONS[key].page, name: SECTIONS[key].label, grid: SECTIONS[key].grid,
        blocks: () => [
            { k: 'summary', t: 'Сумма и количество под заголовком', el: $('total-' + key)?.parentElement },
            { k: 'search', t: 'Строка поиска', el: $('search-' + key) },
            { k: 'sort', t: 'Панель сортировки', el: $('sort-' + key + '-title')?.parentElement },
            { k: 'tools', t: 'Кнопки «Список» и выбор', el: toolsRow(key) }
        ]
    });
    const PAGES = {
        home: {
            sec: 'home', name: 'Главная',
            blocks: () => {
                const g = $('stat-music-col-val')?.closest('.grid');
                const out = [
                    { k: 'banner', t: 'Приветствие, уровень, кнопки', el: $('greeting-banner') },
                    { k: 'sprofile', t: '🪪 Профиль (значки, рамка)', el: $('home-sprofile') },
                    { k: 'fav', t: 'Ряд «Любимое»', el: $('mh-fav-row') },
                    { k: 'goal', t: '🎯 Цели (день и месяц)', el: $('home-goal') },
                    { k: 'ygoals', t: '🗓️ Цели на год', el: $('home-ygoals') },
                    { k: 'activity', t: '🕒 Лента активности', el: $('home-activity') },
                    { k: 'plat', t: '🏆 Платины', el: $('home-ach'), soft: true },
                    { k: 'prog', t: '🎯 В процессе (ачивки)', el: $('home-ach'), soft: true },
                    { k: 'otd', t: '📅 Этот день в прошлом', el: $('home-ach'), soft: true },
                    { k: 'stats', t: 'ВСЕ карточки статистики сразу', el: g },
                    { k: 'month', t: 'Артист и альбом месяца', el: $('fav-artist-img-wrapper')?.closest('.grid') },
                    { k: 'artists', t: 'Статистика по артистам', el: $('artist-stats-grid')?.closest('.glass') },
                    { k: 'quote', t: 'Цитата дня', el: $('quote-card-container')?.closest('.glass') },
                    { k: 'sites', t: 'Сайты', el: $('music-sites-grid')?.closest('.glass') }
                ];
                if (g) [...g.children].forEach(c => {
                    const h = c.querySelector('h3'), p = c.querySelector('p');
                    if (h && h.id) out.push({ k: 'c:' + h.id, t: p ? p.textContent.replace(/\s+/g, ' ').trim() : h.id, el: c, group: 'Отдельные карточки статистики' });
                });
                return out;
            }
        },
        analytics: { sec: 'analytics', name: 'Статистика', blocks: () => (typeof window.mhAnalyticsBlocks === 'function' ? window.mhAnalyticsBlocks() : []) },
        cds: musicLike('cds'),
        vinyls: musicLike('vinyls'),
        stuff: musicLike('stuff'),
        wishlists: (() => {
            const p = musicLike('wishlists');
            const base = p.blocks;
            p.blocks = () => {
                const b = base().filter(x => x.k !== 'sort');
                b.splice(2, 0,
                    { k: 'budget', t: 'Планировщик бюджета', el: $('hobby-budget-slider')?.closest('.glass') },
                    { k: 'filters', t: 'Категории и теги', el: $('filter-bar') });
                return b;
            };
            return p;
        })()
    };

    const pv = page => {
        if (!data.pageView || typeof data.pageView !== 'object') data.pageView = {};
        const o = data.pageView[page] || (data.pageView[page] = {});
        if (!o.hide || typeof o.hide !== 'object') o.hide = {};
        return o;
    };

    function applyPage(page) {
        const cfg = PAGES[page], sec = $(cfg.sec);
        if (!sec) return;
        const v = (data.pageView && data.pageView[page]) || {}, hide = v.hide || {};
        cfg.blocks().forEach(b => { if (b.el && !b.soft) b.el.toggleAttribute('data-mh-hidden', !!hide[b.k]); });
        // «мягкие» блоки (карточки внутри общей полосы «Достижения») прячет сам модуль, который их рисует
        if (page === 'home') { try { typeof window.mhRenderHomeAch === 'function' && window.mhRenderHomeAch(); } catch (_) {} }
        if (cfg.grid) {
            const card = Number(v.card) || 0;
            sec.classList.toggle('mh-sized', card > 0);
            if (card > 0) sec.style.setProperty('--mh-card', card + 'px'); else sec.style.removeProperty('--mh-card');
        }
    }

    window.mhApplyHome = () => { try { applyPage('home'); } catch (_) {} };

    function fillPanel(page, panel) {
        const cfg = PAGES[page], v = pv(page);
        const blocks = cfg.blocks().filter(b => b.el);
        const groups = {};
        blocks.forEach(b => { (groups[b.group || 'Показывать блоки'] = groups[b.group || 'Показывать блоки'] || []).push(b); });
        panel.querySelector('.mh-cfg-blocks').innerHTML = Object.entries(groups).map(([g, list]) =>
            `<p class="mgp-title" style="margin-top:.4rem">${E(g)}</p>` +
            list.map(b => `<label class="mgp-row"><input type="checkbox" data-k="${E(b.k)}" ${v.hide[b.k] ? '' : 'checked'}><span>${E(b.t)}</span></label>`).join('')
        ).join('');
        const rg = panel.querySelector('.mh-cfg-card');
        if (rg) {
            const card = Number(v.card) || 0;
            rg.value = card || 300;
            panel.querySelector('.mh-cfg-out').textContent = card ? card + ' px' : 'авто';
        }
    }

    /* кнопка-шестерёнка: при наведении подпись «Настройки» */
    function gearify(b) {
        b.type = 'button';
        b.className = 'mh-gear';
        b.dataset.tip = 'Настройки';
        b.setAttribute('aria-label', 'Настройки');
        b.removeAttribute('title');
        b.innerHTML = '<span class="mh-gear-ico" aria-hidden="true">⚙️</span>';
    }
    // старая кнопка «🎛️ Настроить» на странице игр (из 29-games-page.js) тоже превращается в шестерёнку
    function regear() {
        document.querySelectorAll('#games button').forEach(b => {
            if (b.querySelector('.mh-gear-ico')) return;
            if (/^\s*(?:🎛️\uFE0F?)?\s*Настроить\s*$/.test(b.textContent)) gearify(b);
        });
    }

    function buildPanel(page) {
        const cfg = PAGES[page], sec = $(cfg.sec);
        if (!sec || $('mh-panel-' + page)) return;
        const head = page === 'home' ? null : sec.firstElementChild;

        const panel = document.createElement('div');
        panel.id = 'mh-panel-' + page;
        panel.className = 'glass no-hover mh-cfg-panel hidden';
        panel.innerHTML = `
            <div class="mgp-head"><b>⚙️ Настройки: ${E(cfg.name)}</b>
                <button type="button" class="mh-btn" data-act="close" aria-label="Закрыть">✕</button></div>
            <div class="mgp-cols">
                <div class="mh-cfg-blocks"></div>
                ${cfg.grid ? `<div>
                    <p class="mgp-title">Размер карточек</p>
                    <div class="mgp-size"><input type="range" class="mh-cfg-card" min="160" max="520" step="10" value="300" aria-label="Размер карточек"><output class="mh-cfg-out">авто</output></div>
                    <p class="text-[11px] text-gray-500 mt-2">Меньше значение — больше карточек в ряду.</p>
                    <div class="mgp-btns"><button type="button" class="mh-btn" data-act="auto">Размер: авто</button></div>
                </div>` : ''}
            </div>
            <div class="mgp-btns"><button type="button" class="mh-btn" data-act="all">👁 Показать всё</button></div>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'mh-cfg-btn-' + page;
        gearify(btn);

        if (page === 'home') {
            const bar = document.createElement('div');
            bar.className = 'mh-home-tools';
            bar.appendChild(btn);
            sec.insertBefore(bar, sec.firstChild);
            bar.insertAdjacentElement('afterend', panel);
        } else {
            const last = head && head.lastElementChild;
            const first = last && (last.tagName === 'BUTTON' ? last : last.firstElementChild);
            if (first) first.insertAdjacentElement('beforebegin', btn); else if (head) head.appendChild(btn);
            head.insertAdjacentElement('afterend', panel);
        }

        btn.addEventListener('click', () => {
            const show = panel.classList.contains('hidden');
            panel.classList.toggle('hidden', !show);
            if (show) fillPanel(page, panel);
        });
        panel.addEventListener('change', e => {
            const cb = e.target.closest('input[data-k]');
            if (!cb) return;
            pv(page).hide[cb.dataset.k] = !cb.checked;
            applyPage(page); save();
        });
        const rg = panel.querySelector('.mh-cfg-card');
        if (rg) {
            rg.addEventListener('input', () => {
                pv(page).card = Number(rg.value);
                panel.querySelector('.mh-cfg-out').textContent = rg.value + ' px';
                applyPage(page);
            });
            rg.addEventListener('change', save);
        }
        panel.addEventListener('click', e => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            const v = pv(page);
            if (a.dataset.act === 'close') { panel.classList.add('hidden'); return; }
            if (a.dataset.act === 'auto') v.card = 0;
            if (a.dataset.act === 'all') { v.hide = {}; v.card = 0; }
            applyPage(page); save(); fillPanel(page, panel);
        });
    }

    /* =====================================================
       5. Диск за обложкой на странице релиза
       ===================================================== */
    let shownFor = null;
    function disc() {
        const detail = $('music-detail-modal'), body = $('md-body');
        if (!detail || !body || detail.classList.contains('hidden')) return;
        const cover = body.querySelector('.gd-cover'), sh = body.querySelector('[data-act="share"]');
        if (!cover || !sh) return;
        const row = cover.parentElement;
        row.querySelectorAll(':scope > .mh-disc').forEach(n => n.remove());
        const rr = row.getBoundingClientRect(), cr = cover.getBoundingClientRect();
        if (!cr.width) return;
        const sig = sh.dataset.k + ':' + sh.dataset.id, first = shownFor !== sig;
        shownFor = sig;
        row.classList.add('mh-disc-row');
        if (first) cover.classList.add('mh-cover-in');
        const d = Math.round(cr.width * 0.94);
        const w = document.createElement('div');
        w.className = 'mh-disc ' + (sh.dataset.k === 'cds' ? 'is-cd' : 'is-vinyl') + (first ? '' : ' is-still');
        w.style.cssText = `width:${d}px;height:${d}px;left:${Math.round(cr.left - rr.left + (cr.width - d) / 2)}px;top:${Math.round(cr.top - rr.top + (cr.height - d) / 2)}px;--peek:${Math.round(cr.width * 0.32)}px`;
        w.innerHTML = '<i></i>';
        row.insertBefore(w, row.firstChild);
    }
    function watchDetail() {
        const detail = $('music-detail-modal'), body = $('md-body');
        if (!detail || !body) return;
        new MutationObserver(() => { decorateDetail(); requestAnimationFrame(disc); }).observe(body, { childList: true });
        let wasHidden = detail.classList.contains('hidden');
        new MutationObserver(() => {
            const h = detail.classList.contains('hidden');
            if (h === wasHidden) return;
            wasHidden = h;
            if (h) shownFor = null; else { decorateDetail(); requestAnimationFrame(() => requestAnimationFrame(disc)); }
        }).observe(detail, { attributes: true, attributeFilter: ['class'] });
    }

    /* =====================================================
       Запуск
       ===================================================== */
    function init() {
        snapshot();
        buildFavRow();
        Object.keys(SECTIONS).forEach(watch);
        Object.keys(PAGES).forEach(p => { buildPanel(p); applyPage(p); });
        watchDetail();
        renderFavRow();
        const homeEl = $('home');
        if (homeEl) new MutationObserver(() => { if (favStale && !homeEl.classList.contains('hidden')) renderFavRow(); }).observe(homeEl, { attributes: true, attributeFilter: ['class'] });
        regear();
        const gp = $('games');
        if (gp) new MutationObserver(regear).observe(gp, { childList: true, subtree: true, characterData: true });
        if (data.shelfMode) { delete data.shelfMode; delete data.shelfScale; save(); }   // «Полки» больше нет
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(() => { Object.keys(PAGES).forEach(applyPage); renderFavRow(); regear(); }, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 30-collection-ui.js', err); }

;/* 31-analytics-charts.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const persist = () => { try { persistData(); } catch (_) {} };

    const KINDS = [
        { key: 'cds',    label: '💿 CD',    color: '#a855f7' },
        { key: 'vinyls', label: '💽 Винил', color: '#22d3ee' },
        { key: 'games',  label: '🎮 Игры',  color: '#fbbf24' },
        { key: 'stuff',  label: '📦 Вещи',  color: '#34d399' }
    ];
    const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const money = n => Math.round(n).toLocaleString('ru-RU') + ' ₴';

    let range = 12;   // 6 | 12 | 0 (всё время)

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* графики */
    .ac-note{font-size:11px;color:#6b7280;margin-top:4px}
    .ac-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
    .ac-donut{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:18px}
    .ac-donut svg{width:150px;height:150px;flex:none}
    .ac-leg{display:flex;flex-direction:column;gap:8px;min-width:140px;flex:1}
    .ac-leg div{display:flex;align-items:center;gap:8px;font-size:12px;color:#d1d5db}
    .ac-leg i{width:10px;height:10px;border-radius:50%;flex:none}
    .ac-leg b{margin-left:auto;font-family:ui-monospace,monospace;color:#fff}
    .ac-leg small{color:#6b7280;font-family:ui-monospace,monospace}
    .ac-seg{cursor:default;transition:opacity .2s}
    .ac-seg:hover{opacity:.75}
    .ac-btns{display:flex;gap:6px}
    .ac-btn{padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;cursor:pointer;
        background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);transition:background-color .2s,color .2s,border-color .2s}
    .ac-btn:hover{color:#fff;background:rgba(255,255,255,.09)}
    .ac-btn.is-on{color:#fff;border-color:rgba(var(--theme-rgb),.8);background:rgba(var(--theme-rgb),.25)}
    .ac-line{width:100%;height:auto;display:block;overflow:visible}
    .ac-line .dot{cursor:default;transition:r .15s}
    .ac-line .dot:hover{r:6}
    .ac-readout{min-height:20px;font-size:12px;color:#9ca3af;margin-top:6px}
    .ac-readout b{color:#fff}
    .ac-scroll{overflow-x:auto;padding-bottom:6px}
    .ac-heat{display:block;min-width:640px;width:100%;height:auto}
    .ac-cell{cursor:default}
    .ac-cell:hover{stroke:#fff;stroke-width:1}
    .ac-lbl{fill:#6b7280;font-size:9px;font-family:ui-monospace,monospace}
    [data-an-empty]{display:none!important}
    .ac-bars{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:18px}
    .ac-bar{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}
    .ac-bar i{display:block;width:100%;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,var(--theme-btn,#a855f7),rgba(var(--theme-rgb,139,92,246),.35));min-height:2px;transition:height .5s}
    .ac-bar b{font-size:10px;color:#e5e7eb;font-family:ui-monospace,monospace}
    .ac-bar span{font-size:9px;color:#6b7280;font-family:ui-monospace,monospace}
    .ac-top{display:flex;flex-direction:column;gap:10px}
    .ac-top-row{display:grid;grid-template-columns:22px 1fr auto;align-items:center;gap:8px;font-size:12px;color:#d1d5db}
    .ac-top-row .n{color:#6b7280;font-family:ui-monospace,monospace}
    .ac-top-row .t{min-width:0}
    .ac-top-row .t p{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff;font-weight:700}
    .ac-top-row .t div{height:5px;border-radius:999px;background:rgba(255,255,255,.08);margin-top:4px;overflow:hidden}
    .ac-top-row .t div i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--theme-btn,#a855f7),#22d3ee)}
    .ac-top-row b{font-family:ui-monospace,monospace;color:#fff}
    .ac-empty{padding:34px 10px;text-align:center;font-size:12px;font-style:italic;color:#6b7280}

    /* заголовок страницы с кнопками справа */
    .an-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px}
    .an-tools{display:flex;align-items:center;gap:10px;margin-left:auto}
    .an-move{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border-radius:999px;font-size:12px;font-weight:800;color:#e5e7eb;cursor:pointer;
        background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);transition:background-color .2s,border-color .2s,color .2s}
    .an-move:hover{background:rgba(255,255,255,.12)}
    .an-move.is-on{color:#fff;border-color:rgba(var(--theme-rgb),.85);background:rgba(var(--theme-rgb),.3);box-shadow:0 0 18px rgba(var(--theme-rgb),.3)}

    /* доска блоков */
    #an-board{position:relative;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-flow:row dense;gap:1.5rem}
    #an-board > .an-card{grid-column:span var(--an-span,3);position:relative;min-width:0;margin:0!important}
    @media (max-width:1023px){#an-board{grid-template-columns:minmax(0,1fr)}#an-board > .an-card{grid-column:auto}}
    .an-handle{display:none;position:absolute;top:10px;right:12px;z-index:6;width:30px;height:30px;border-radius:10px;align-items:center;justify-content:center;font-size:15px;color:#fff;
        background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.22);cursor:grab;touch-action:none;user-select:none}
    #an-board.an-edit .an-handle{display:flex}

    /* режим перемещения */
    #an-board.an-edit > .an-card{cursor:grab;user-select:none;-webkit-user-select:none;outline:2px dashed rgba(var(--theme-rgb),.5);outline-offset:-2px;animation:an-wig 1s ease-in-out infinite}
    #an-board.an-edit > .an-card:nth-child(even){animation-delay:-.5s;animation-direction:reverse}
    #an-board.an-edit > .an-card:focus-visible{outline:2px solid #22d3ee}
    #an-board.an-edit > .an-card > *:not(.an-handle){pointer-events:none}
    @keyframes an-wig{0%,100%{transform:rotate(-.35deg)}50%{transform:rotate(.35deg)}}
    #an-board > .an-card.an-drag{z-index:60;cursor:grabbing;animation:none!important;transition:none!important;transform-origin:0 0;outline:2px solid rgba(var(--theme-rgb),.9);
        box-shadow:0 34px 70px rgba(0,0,0,.6),0 0 40px rgba(var(--theme-rgb),.35);will-change:transform}
    #an-board > .an-card.an-drop{z-index:60}
    .an-ghost{position:absolute;left:0;top:0;pointer-events:none;border-radius:1.5rem;border:2px dashed rgba(var(--theme-rgb),.75);background:rgba(var(--theme-rgb),.1);opacity:0;z-index:0}
    .an-ghost.is-ready{opacity:1;transition:left .38s cubic-bezier(.2,.8,.2,1),top .38s cubic-bezier(.2,.8,.2,1),width .38s cubic-bezier(.2,.8,.2,1),height .38s cubic-bezier(.2,.8,.2,1),opacity .2s}
    .an-ghost.is-out{opacity:0;transition:opacity .25s}
    @media (prefers-reduced-motion:reduce){#an-board.an-edit > .an-card{animation:none}.an-ghost.is-ready{transition:none}}
    `;
    document.head.appendChild(css);

    /* ---------- данные ---------- */
    // Все предметы с датой (дата = момент создания id). Подозрительные id (не похожие на дату) пропускаются.
    function collect() {
        const now = Date.now(), min = new Date(2000, 0, 1).getTime(), max = now + 86400000;
        const out = [];
        KINDS.forEach(k => (data[k.key] || []).forEach(it => {
            const id = Number(it && it.id);
            const price = Number(it && it.price) || 0;
            out.push({ kind: k.key, price, ts: (id >= min && id <= max) ? id : null });
        }));
        return out;
    }
    const monthKey = d => d.getFullYear() * 12 + d.getMonth();

    /* ---------- блоки доски ---------- */
    const mk = html => { const d = document.createElement('div'); d.className = 'glass p-6 rounded-3xl'; d.innerHTML = html; return d; };
    // span — ширина в шестых долях (6 = вся строка)
    const CARDS = [
        { k: 'budget',    t: 'Бюджет по категориям',        span: 4, find: () => $('analytics-categories') },
        { k: 'media',     t: 'Соотношение CD и винила',     span: 2, find: () => $('analytics-total-music') },
        { k: 'donut',     t: 'Кольцо «по форматам»',        span: 2, make: () => mk(`<h3 class="text-lg font-black text-white mb-4">🍩 По форматам</h3><div id="ac-donut" class="ac-donut"></div>`) },
        { k: 'spend',     t: 'Траты по месяцам',            span: 4, make: () => mk(`
            <div class="ac-head">
                <div><h3 class="text-lg font-black text-white">📈 Траты по месяцам</h3><p class="ac-note">Дата берётся из момента добавления предмета в хаб.</p></div>
                <div class="ac-btns" id="ac-range">
                    <button type="button" class="ac-btn" data-r="6">6 мес.</button>
                    <button type="button" class="ac-btn" data-r="12">12 мес.</button>
                    <button type="button" class="ac-btn" data-r="0">Всё время</button>
                </div>
            </div>
            <div id="ac-line" class="mt-4"></div><div id="ac-readout" class="ac-readout"></div>`) },
        { k: 'heat',      t: 'Календарь «когда покупал»',   span: 6, make: () => mk(`
            <h3 class="text-lg font-black text-white">🔥 Когда я покупал</h3>
            <p class="ac-note mb-3">Каждая клетка — один день за последний год. Чем ярче, тем больше предметов добавлено.</p>
            <div id="ac-heat" class="ac-scroll"></div>`) },
        { k: 'actcal',    t: 'Календарь активности',        span: 6, make: () => mk(`
            <h3 class="text-lg font-black text-white">🟩 Календарь активности</h3>
            <p class="ac-note mb-3">Каждая клетка — один день за последний год: полученные ачивки и добавленные предметы.</p>
            <div id="ac-act" class="ac-scroll"></div>`) },
        { k: 'achmonth',  t: 'Ачивки по месяцам',           span: 3, make: () => mk(`
            <h3 class="text-lg font-black text-white">🏆 Ачивки по месяцам</h3>
            <p class="ac-note mb-3">Сколько ачивок получено за последние 12 месяцев.</p>
            <div id="ac-achm"></div>`) },
        { k: 'achtop',    t: 'Топ игр по ачивкам',          span: 3, make: () => mk(`
            <h3 class="text-lg font-black text-white">🎮 Топ-5 игр по ачивкам</h3>
            <p class="ac-note mb-3">В каких играх получено больше всего ачивок.</p>
            <div id="ac-achtop"></div>`) },
        { k: 'epochs',    t: 'Музыкальные эпохи',           span: 4, find: () => $('analytics-decades-chart') },
        { k: 'volume',    t: 'Физический объём полок',      span: 2, find: () => $('shelf-width-est') },
        { k: 'expensive', t: 'Самые дорогие приобретения',  span: 3, find: () => $('analytics-top-expensive') },
        { k: 'played',    t: 'Топ прослушиваний',           span: 3, find: () => $('analytics-top-played') }
    ];
    window.mhAnalyticsBlocks = () => CARDS.filter(c => c.el).map(c => ({ k: c.k, t: c.t, el: c.el }));

    const view = () => {
        if (!data.pageView || typeof data.pageView !== 'object') data.pageView = {};
        const o = data.pageView.analytics || (data.pageView.analytics = {});
        if (!o.hide || typeof o.hide !== 'object') o.hide = {};
        return o;
    };
    let board = null, moveBtn = null, edit = false, drag = null;
    const cardsInDom = () => [...board.children].filter(el => el.classList.contains('an-card') && !el.hasAttribute('data-mh-hidden') && !el.hasAttribute('data-an-empty'));

    function applyHidden() {
        const hide = (data.pageView && data.pageView.analytics && data.pageView.analytics.hide) || {};
        CARDS.forEach(c => { if (c.el) c.el.toggleAttribute('data-mh-hidden', !!hide[c.k]); });
    }
    function applyOrder() {
        const saved = Array.isArray(view().order) ? view().order : [];
        const known = CARDS.filter(c => c.el).map(c => c.k);
        const seq = [...saved.filter(k => known.includes(k)), ...known.filter(k => !saved.includes(k))];
        seq.forEach(k => board.appendChild(CARDS.find(c => c.k === k).el));
    }
    function saveOrder() {
        view().order = [...board.children].filter(el => el.classList.contains('an-card')).map(el => el.dataset.an);
        persist();
    }

    /* ---------- сборка страницы ---------- */
    function buildBoard() {
        if ($('an-board')) return true;
        const page = $('analytics');
        const head = page && page.firstElementChild;
        if (!head) return false;

        board = document.createElement('div');
        board.id = 'an-board';
        const parents = new Set();
        CARDS.forEach(c => {
            let el = null;
            if (c.find) {
                const inner = c.find();
                el = inner && inner.closest('.glass');
                if (!el) return;
                if (el.parentElement) parents.add(el.parentElement);
            } else el = c.make();
            el.classList.add('an-card');
            el.dataset.an = c.k;
            el.style.setProperty('--an-span', c.span);
            const h = document.createElement('span');
            h.className = 'an-handle'; h.setAttribute('aria-hidden', 'true'); h.textContent = '⠿';
            el.appendChild(h);
            c.el = el;
            board.appendChild(el);
        });
        parents.forEach(p => { if (p !== page && p !== board && !p.querySelector(':scope > .glass')) p.remove(); });

        // шапка: заголовок слева, кнопки справа
        head.classList.add('an-head');
        const title = document.createElement('div');
        while (head.firstChild) title.appendChild(head.firstChild);
        head.appendChild(title);
        const tools = document.createElement('div');
        tools.className = 'an-tools';
        moveBtn = document.createElement('button');
        moveBtn.type = 'button'; moveBtn.className = 'an-move';
        moveBtn.addEventListener('click', () => setEdit(!edit));
        tools.appendChild(moveBtn);
        head.appendChild(tools);
        const gear = $('mh-cfg-btn-analytics');       // шестерёнку создал 30-collection-ui.js
        if (gear) tools.appendChild(gear);
        syncMoveBtn();

        (($('mh-panel-analytics')) || head).insertAdjacentElement('afterend', board);
        applyOrder();
        applyHidden();

        // кнопка «Сбросить порядок» в панели настроек
        const panelBtns = document.querySelector('#mh-panel-analytics .mgp-btns');
        if (panelBtns && !$('an-reset-order')) {
            const r = document.createElement('button');
            r.type = 'button'; r.id = 'an-reset-order'; r.className = 'mh-btn'; r.textContent = '↺ Сбросить порядок';
            r.addEventListener('click', () => {
                delete view().order;
                applyOrder(); persist();
                toast('Порядок блоков сброшен');
            });
            panelBtns.appendChild(r);
        }
        // «Показать всё» и галочки из панели настроек — применить скрытие
        const panel = $('mh-panel-analytics');
        if (panel) {
            panel.addEventListener('click', () => setTimeout(applyHidden, 0));
            panel.addEventListener('change', () => setTimeout(applyHidden, 0));
        }

        const rg = $('ac-range');
        if (rg) rg.addEventListener('click', e => {
            const b = e.target.closest('.ac-btn');
            if (!b) return;
            range = Number(b.dataset.r);
            drawLine(collect());
        });
        initDrag();
        return true;
    }

    /* =====================================================
       Перетаскивание блоков
       ===================================================== */
    function syncMoveBtn() {
        if (!moveBtn) return;
        moveBtn.classList.toggle('is-on', edit);
        moveBtn.setAttribute('aria-pressed', String(edit));
        moveBtn.innerHTML = edit ? '✓ Готово' : '<span aria-hidden="true">↕</span> Перемещать блоки';
    }
    function setEdit(on) {
        if (!board) return;
        edit = !!on;
        board.classList.toggle('an-edit', edit);
        board.querySelectorAll(':scope > .an-card').forEach(c => { if (edit) c.setAttribute('tabindex', '0'); else c.removeAttribute('tabindex'); });
        syncMoveBtn();
        if (edit) toast('Тяни блоки мышью (на телефоне за значок ⠿). Стрелки на клавиатуре тоже работают', 'info');
        else toast('Порядок сохранён ✨', 'success');
    }

    // «перелёт» остальных блоков на новые места (FLIP)
    function swapWith(card, target) {
        const kids = cardsInDom();
        const others = kids.filter(c => c !== card);
        const first = new Map(others.map(c => [c, c.getBoundingClientRect()]));
        others.forEach(c => c.getAnimations().forEach(a => { if (!('animationName' in a)) a.cancel(); }));
        if (kids.indexOf(card) < kids.indexOf(target)) target.after(card); else target.before(card);
        if (reduce()) return;
        others.forEach(c => {
            const f = first.get(c), l = c.getBoundingClientRect();
            const dx = f.left - l.left, dy = f.top - l.top;
            const sx = l.width ? f.width / l.width : 1, sy = l.height ? f.height / l.height : 1;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
            c.animate(
                [{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transformOrigin: '0 0', transform: 'none' }],
                { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
        });
    }

    function place() {
        const d = drag, c = d.card;
        c.style.transform = 'none';
        const r = c.getBoundingClientRect();
        d.tf = `translate(${d.x - d.offX - r.left}px,${d.y - d.offY - r.top}px) scale(1.02) rotate(-.6deg)`;
        c.style.transform = d.tf;
        if (d.ghost) {
            const b = board.getBoundingClientRect();
            const key = [r.left - b.left, r.top - b.top, r.width, r.height].map(Math.round).join();
            if (key !== d.ghKey) {
                d.ghKey = key;
                Object.assign(d.ghost.style, { left: (r.left - b.left) + 'px', top: (r.top - b.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
            }
        }
    }
    function check() {
        const d = drag, now = performance.now();
        if (now - d.last < 160) return;
        const t = cardsInDom().find(c => {
            if (c === d.card) return false;
            const r = c.getBoundingClientRect(), px = r.width * 0.18, py = r.height * 0.18;
            return d.x > r.left + px && d.x < r.right - px && d.y > r.top + py && d.y < r.bottom - py;
        });
        if (!t) return;
        d.last = now;
        swapWith(d.card, t);
    }
    function tick() {
        if (!drag || !drag.on) return;
        const sc = $('main');
        const scrolls = sc && sc.scrollHeight > sc.clientHeight + 2;
        const sr = scrolls ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        const edge = 70;
        let v = 0;
        if (drag.y < sr.top + edge) v = -(1 - Math.max(0, drag.y - sr.top) / edge) * 18;
        else if (drag.y > sr.bottom - edge) v = (1 - Math.max(0, sr.bottom - drag.y) / edge) * 18;
        if (v) { if (scrolls) sc.scrollTop += v; else window.scrollBy(0, v); }
        place();
        check();
        drag.raf = requestAnimationFrame(tick);
    }
    function begin() {
        const d = drag;
        d.on = true;
        d.card.classList.add('an-drag');
        board.classList.add('an-dragging');
        d.ghost = document.createElement('div');
        d.ghost.className = 'an-ghost';
        board.appendChild(d.ghost);
        place();
        requestAnimationFrame(() => d.ghost && d.ghost.classList.add('is-ready'));
        d.raf = requestAnimationFrame(tick);
    }
    function onMove(e) {
        if (!drag || e.pointerId !== drag.pid) return;
        drag.x = e.clientX; drag.y = e.clientY;
        if (!drag.on && Math.hypot(drag.x - drag.sx, drag.y - drag.sy) > 5) begin();
    }
    function onUp(e) {
        if (!drag || e.pointerId !== drag.pid) return;
        const d = drag, card = d.card;
        card.removeEventListener('pointermove', onMove);
        card.removeEventListener('pointerup', onUp);
        card.removeEventListener('pointercancel', onUp);
        try { card.releasePointerCapture(d.pid); } catch (_) {}
        drag = null;
        if (!d.on) return;
        cancelAnimationFrame(d.raf);
        const from = card.style.transform || 'none';
        card.classList.remove('an-drag');
        card.style.transform = '';
        board.classList.remove('an-dragging');
        if (d.ghost) { d.ghost.classList.add('is-out'); setTimeout(() => d.ghost.remove(), 260); }
        if (reduce()) saveOrder();
        else {
            card.classList.add('an-drop');
            const a = card.animate(
                [{ transformOrigin: '0 0', transform: from }, { transformOrigin: '0 0', transform: 'none' }],
                { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
            a.onfinish = a.oncancel = () => card.classList.remove('an-drop');
            saveOrder();
        }
    }
    function initDrag() {
        board.addEventListener('pointerdown', e => {
            if (!edit || drag || e.button > 0) return;
            const card = e.target.closest('.an-card');
            if (!card || card.parentElement !== board) return;
            if (e.pointerType === 'touch' && !e.target.closest('.an-handle')) return;   // на телефоне тянем только за ⠿, чтобы страница листалась
            const r = card.getBoundingClientRect();
            drag = { card, pid: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, on: false, last: 0, raf: 0, ghost: null, ghKey: '', tf: '' };
            try { card.setPointerCapture(e.pointerId); } catch (_) {}
            card.addEventListener('pointermove', onMove);
            card.addEventListener('pointerup', onUp);
            card.addEventListener('pointercancel', onUp);
            if (e.pointerType !== 'touch') e.preventDefault();
        });
        // с клавиатуры: стрелки двигают выбранный блок
        board.addEventListener('keydown', e => {
            if (!edit || !e.target.classList || !e.target.classList.contains('an-card')) return;
            const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
            if (!dir) return;
            e.preventDefault();
            const kids = cardsInDom(), i = kids.indexOf(e.target), t = kids[i + dir];
            if (!t) return;
            swapWith(e.target, t);
            e.target.focus();
            saveOrder();
        });
        window.addEventListener('keydown', e => { if (e.key === 'Escape' && edit && !drag) setEdit(false); });
    }

    /* ---------- 1. кольцо ---------- */
    function drawDonut(items) {
        const box = $('ac-donut');
        if (!box) return;
        const rows = KINDS.map(k => {
            const list = items.filter(i => i.kind === k.key);
            return { ...k, n: list.length, sum: list.reduce((s, i) => s + i.price, 0) };
        });
        const total = rows.reduce((s, r) => s + r.n, 0);
        if (!total) { box.innerHTML = '<p class="ac-empty">Пока нет предметов в коллекции</p>'; return; }

        const R = 56, C = 2 * Math.PI * R;
        const active = rows.filter(r => r.n);
        let offset = 0;
        const segs = active.map(r => {
            const len = (r.n / total) * C, gap = active.length > 1 ? 2 : 0;
            const s = `<circle class="ac-seg" cx="75" cy="75" r="${R}" fill="none" stroke="${r.color}" stroke-width="18"
                stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 75 75)">
                <title>${E(r.label)}: ${r.n} шт. (${Math.round(r.n / total * 100)}%)</title></circle>`;
            offset += len;
            return s;
        }).join('');

        box.innerHTML = `
        <svg viewBox="0 0 150 150" role="img" aria-label="Распределение по форматам">
            <circle cx="75" cy="75" r="${R}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="18"/>
            ${segs}
            <text x="75" y="73" text-anchor="middle" fill="#fff" font-size="26" font-weight="900">${total}</text>
            <text x="75" y="90" text-anchor="middle" fill="#6b7280" font-size="9" font-weight="700">ПРЕДМЕТОВ</text>
        </svg>
        <div class="ac-leg">${rows.map(r => `
            <div><i style="background:${r.color}"></i>${E(r.label)}<b>${r.n}</b><small>${money(r.sum)}</small></div>`).join('')}
        </div>`;
    }

    /* ---------- 2. линия трат ---------- */
    function drawLine(items) {
        const box = $('ac-line'), ro = $('ac-readout');
        if (!box) return;
        document.querySelectorAll('#ac-range .ac-btn').forEach(b => b.classList.toggle('is-on', Number(b.dataset.r) === range));
        if (ro) ro.innerHTML = '';

        const dated = items.filter(i => i.ts);
        if (!dated.length) { box.innerHTML = '<p class="ac-empty">Добавьте предметы с ценой, и здесь появится график трат</p>'; return; }

        const nowK = monthKey(new Date());
        let startK = range ? nowK - (range - 1) : Math.min(...dated.map(i => monthKey(new Date(i.ts))));
        if (!range && nowK - startK > 59) startK = nowK - 59;   // не больше 5 лет, чтобы график читался
        const n = nowK - startK + 1;
        const sums = new Array(n).fill(0), cnt = new Array(n).fill(0);
        dated.forEach(i => {
            const idx = monthKey(new Date(i.ts)) - startK;
            if (idx >= 0 && idx < n) { sums[idx] += i.price; cnt[idx]++; }
        });
        const labels = sums.map((_, i) => { const k = startK + i; return { m: MONTHS[k % 12], y: Math.floor(k / 12) }; });
        const maxV = Math.max(...sums, 1);

        const W = 640, H = 200, pl = 8, pr = 8, pt = 14, pb = 28;
        const iw = W - pl - pr, ih = H - pt - pb;
        const x = i => pl + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
        const y = v => pt + ih - (v / maxV) * ih;
        const pts = sums.map((v, i) => [x(i), y(v)]);
        const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
        const area = `${path} L${x(n - 1).toFixed(1)} ${pt + ih} L${x(0).toFixed(1)} ${pt + ih} Z`;
        const step = Math.max(1, Math.ceil(n / 12));

        const grid = [0, .5, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${pt + ih - f * ih}" y2="${pt + ih - f * ih}" stroke="rgba(255,255,255,.07)"/>`).join('');
        const ticks = labels.map((l, i) => (i % step === 0 || i === n - 1)
            ? `<text class="ac-lbl" x="${x(i)}" y="${H - 8}" text-anchor="middle">${l.m}${(l.m === 'янв' || i === 0) ? ' ' + String(l.y).slice(2) : ''}</text>` : '').join('');
        const dots = pts.map((p, i) => `<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${sums[i] ? 4 : 2.5}"
            fill="${sums[i] ? '#fff' : 'rgba(255,255,255,.25)'}" stroke="var(--theme-btn,#8b5cf6)" stroke-width="2.5" data-i="${i}"><title>${labels[i].m} ${labels[i].y}: ${money(sums[i])}</title></circle>`).join('');

        box.innerHTML = `
        <svg class="ac-line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Траты по месяцам">
            <defs><linearGradient id="ac-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="var(--theme-btn,#8b5cf6)" stop-opacity=".45"/>
                <stop offset="1" stop-color="var(--theme-btn,#8b5cf6)" stop-opacity="0"/></linearGradient></defs>
            ${grid}
            <path d="${area}" fill="url(#ac-grad)"/>
            <path d="${path}" fill="none" stroke="var(--theme-btn,#8b5cf6)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            ${dots}${ticks}
        </svg>`;

        const total = sums.reduce((a, b) => a + b, 0), best = sums.indexOf(maxV);
        const def = () => {
            if (!ro) return;
            ro.innerHTML = total
                ? `За период: <b>${money(total)}</b> · пик: <b>${labels[best].m} ${labels[best].y}</b> (${money(maxV)})`
                : 'За этот период трат нет';
        };
        def();
        box.querySelectorAll('.dot').forEach(d => {
            const i = Number(d.dataset.i);
            d.addEventListener('mouseenter', () => { if (ro) ro.innerHTML = `<b>${labels[i].m} ${labels[i].y}</b>: ${money(sums[i])} · предметов: ${cnt[i]}`; });
            d.addEventListener('mouseleave', def);
        });
    }

    const DFMT = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });   // один форматтер вместо ~700 toLocaleDateString

    /* ---------- 3. тепловая карта ---------- */
    function drawHeat(items) {
        const box = $('ac-heat');
        if (!box) return;
        const dated = items.filter(i => i.ts);
        if (!dated.length) { box.innerHTML = '<p class="ac-empty">Здесь появится календарь, когда добавите первые предметы</p>'; return; }

        const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        const byDay = {};
        dated.forEach(i => { const k = dayKey(new Date(i.ts)); byDay[k] = (byDay[k] || 0) + 1; });

        const today = new Date(); today.setHours(0, 0, 0, 0);
        const dow = (today.getDay() + 6) % 7;                    // 0 = Пн
        const start = new Date(today); start.setDate(start.getDate() - dow - 52 * 7);
        const cell = 11, gap = 3, left = 22, top = 16;
        const W = left + 53 * (cell + gap), H = top + 7 * (cell + gap);
        const maxC = Math.max(...Object.values(byDay), 1);
        const shade = c => {
            if (!c) return 'rgba(255,255,255,.06)';
            const a = 0.28 + 0.72 * Math.min(1, c / Math.max(maxC, 3));
            return `rgba(var(--theme-rgb,139,92,246),${a.toFixed(2)})`;
        };

        let rects = '', monthLbl = '', lastM = -1;
        for (let w = 0; w < 53; w++) {
            for (let d = 0; d < 7; d++) {
                const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
                if (dt > today) continue;
                const c = byDay[dayKey(dt)] || 0;
                const label = DFMT.format(dt);
                rects += `<rect class="ac-cell" x="${left + w * (cell + gap)}" y="${top + d * (cell + gap)}" width="${cell}" height="${cell}" rx="3" fill="${shade(c)}"><title>${label}: ${c ? c + ' шт.' : 'ничего'}</title></rect>`;
            }
            const first = new Date(start); first.setDate(start.getDate() + w * 7);
            if (first.getMonth() !== lastM && first.getDate() <= 7) {
                lastM = first.getMonth();
                monthLbl += `<text class="ac-lbl" x="${left + w * (cell + gap)}" y="10">${MONTHS[lastM]}</text>`;
            }
        }
        const dayLbl = [0, 2, 4].map(d => `<text class="ac-lbl" x="0" y="${top + d * (cell + gap) + cell - 2}">${DAYS[d]}</text>`).join('');

        const activeDays = Object.keys(byDay).length;
        const topDow = new Array(7).fill(0);
        dated.forEach(i => { topDow[(new Date(i.ts).getDay() + 6) % 7]++; });
        const bestDow = topDow.indexOf(Math.max(...topDow));
        box.innerHTML = `
        <svg class="ac-heat" viewBox="0 0 ${W} ${H}" role="img" aria-label="Календарь покупок">${monthLbl}${dayLbl}${rects}</svg>
        <p class="ac-note">Дней с пополнением: <b style="color:#fff">${activeDays}</b> · чаще всего вы добавляете предметы в <b style="color:#fff">${['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'][bestDow]}</b></p>`;
    }


    /* ---------- H: активность (ачивки + добавленные предметы), ачивки по месяцам, топ игр ---------- */
    const ruWord = (n, a, b, c) => { const m = n % 100, k = n % 10; return (m > 10 && m < 20) ? c : k === 1 ? a : (k >= 2 && k <= 4) ? b : c; };
    function achEvents() {
        const out = [];
        (data.games || []).forEach(g => (Array.isArray(g.achList) ? g.achList : []).forEach(a => {
            const ts = Number(a && a.ts);
            if (a && a.done && ts > 946684800000 && ts <= Date.now() + 864e5) out.push({ ts, gid: g.id, title: g.title });
        }));
        return out;
    }
    function setEmpty(key, empty) { const c = CARDS.find(x => x.k === key); if (c && c.el) c.el.toggleAttribute('data-an-empty', !!empty); }
    function drawActivity(items, ach) {
        const box = $('ac-act');
        if (!box) return;
        const dk = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
        const byDay = {};
        ach.forEach(e => { const k = dk(new Date(e.ts)); (byDay[k] = byDay[k] || { a: 0, i: 0 }).a++; });
        items.filter(i => i.ts).forEach(i => { const k = dk(new Date(i.ts)); (byDay[k] = byDay[k] || { a: 0, i: 0 }).i++; });
        const keys = Object.keys(byDay);
        setEmpty('actcal', !keys.length);
        if (!keys.length) { box.innerHTML = ''; return; }
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const dow = (today.getDay() + 6) % 7;
        const start = new Date(today); start.setDate(start.getDate() - dow - 52 * 7);
        const cell = 11, gap = 3, left = 22, top = 16;
        const W = left + 53 * (cell + gap), H = top + 7 * (cell + gap);
        const tot = k => byDay[k].a + byDay[k].i;
        const maxC = Math.max(...keys.map(tot), 1);
        const shade = c => !c ? 'rgba(255,255,255,.06)' : `rgba(var(--theme-rgb,139,92,246),${(0.28 + 0.72 * Math.min(1, c / Math.max(maxC, 3))).toFixed(2)})`;
        let rects = '', monthLbl = '', lastM = -1, inYear = 0, achYear = 0, activeDays = 0;
        for (let w = 0; w < 53; w++) {
            for (let d = 0; d < 7; d++) {
                const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
                if (dt > today) continue;
                const v = byDay[dk(dt)], c = v ? v.a + v.i : 0;
                if (c) { activeDays++; inYear += c; achYear += v.a; }
                const label = DFMT.format(dt);
                const txt = c ? [v.a ? `${v.a} ${ruWord(v.a, 'ачивка', 'ачивки', 'ачивок')}` : '', v.i ? `${v.i} ${ruWord(v.i, 'предмет', 'предмета', 'предметов')}` : ''].filter(Boolean).join(', ') : 'ничего';
                rects += `<rect class="ac-cell" x="${left + w * (cell + gap)}" y="${top + d * (cell + gap)}" width="${cell}" height="${cell}" rx="3" fill="${shade(c)}"><title>${label}: ${txt}</title></rect>`;
            }
            const first = new Date(start); first.setDate(start.getDate() + w * 7);
            if (first.getMonth() !== lastM && first.getDate() <= 7) { lastM = first.getMonth(); monthLbl += `<text class="ac-lbl" x="${left + w * (cell + gap)}" y="10">${MONTHS[lastM]}</text>`; }
        }
        const dayLbl = [0, 2, 4].map(d => `<text class="ac-lbl" x="0" y="${top + d * (cell + gap) + cell - 2}">${DAYS[d]}</text>`).join('');
        box.innerHTML = `<svg class="ac-heat" viewBox="0 0 ${W} ${H}" role="img" aria-label="Календарь активности">${monthLbl}${dayLbl}${rects}</svg>
        <p class="ac-note">Активных дней: <b style="color:#fff">${activeDays}</b> · событий за год: <b style="color:#fff">${inYear}</b>${achYear ? ` (ачивок: ${achYear})` : ''}</p>`;
    }
    function drawAchMonths(ach) {
        const box = $('ac-achm');
        if (!box) return;
        const now = new Date(), months = [];
        for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); months.push({ y: d.getFullYear(), m: d.getMonth(), n: 0 }); }
        ach.forEach(e => { const d = new Date(e.ts), r = months.find(x => x.y === d.getFullYear() && x.m === d.getMonth()); if (r) r.n++; });
        const max = Math.max(...months.map(x => x.n), 0);
        setEmpty('achmonth', !max);
        if (!max) { box.innerHTML = ''; return; }
        box.innerHTML = `<div class="ac-bars">${months.map(x => `<div class="ac-bar" title="${MONTHS[x.m]} ${x.y}: ${x.n}"><b>${x.n || ''}</b><i style="height:${Math.max(x.n ? 4 : 0, Math.round(x.n / max * 100))}%"></i><span>${MONTHS[x.m]}</span></div>`).join('')}</div>`;
    }
    function drawAchTop(ach) {
        const box = $('ac-achtop');
        if (!box) return;
        const by = new Map();
        ach.forEach(e => { const r = by.get(e.gid) || { title: e.title, n: 0 }; r.n++; by.set(e.gid, r); });
        const top = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 5);
        setEmpty('achtop', !top.length);
        if (!top.length) { box.innerHTML = ''; return; }
        const max = top[0].n;
        box.innerHTML = `<div class="ac-top">${top.map((r, i) => `<div class="ac-top-row"><span class="n">${i + 1}</span><div class="t"><p>${E(r.title)}</p><div><i style="width:${Math.round(r.n / max * 100)}%"></i></div></div><b>${r.n}</b></div>`).join('')}</div>`;
    }

    /* ---------- общий рендер ---------- */
    function render() {
        try {
            if (!buildBoard()) return;
            const items = collect();
            drawDonut(items);
            drawLine(items);
            drawHeat(items);
            const ach = achEvents();
            drawActivity(items, ach);
            drawAchMonths(ach);
            drawAchTop(ach);
        } catch (e) { console.warn('[MIRVEL] Статистика:', e); }
    }

    // Подцепляемся к существующей отрисовке вкладки (её вызывает renderAll из 11-render.js)
    const orig = window.renderAnalyticsTab;
    const anHidden = () => { const s = $('analytics'); return !!(s && s.classList.contains('hidden')); };
    window.renderAnalyticsTab = function () {
        if (anHidden()) return;          // страница статистики не открыта — не рисуем графики (откроют → showPage → renderAll перерисует)
        let r;
        if (typeof orig === 'function') r = orig.apply(this, arguments);
        render();
        return r;
    };
    if (typeof data !== 'undefined' && !anHidden()) render();
})();
} catch (err) { console.error('[MIRVEL] 31-analytics-charts.js', err); }

;/* 32-game-bundles.js */
try {
(() => {
    const $ = id => document.getElementById(id);

    const KIND_LABEL = { free: '🆓 Бесплатно', gift: '🎁 Подарок', family: '👨‍👩‍👧 Семья', code: '🔑 Активировано кодом' };
    const KIND_PROP = { free: 'priceFree', gift: 'priceGift', family: 'priceFamily', code: 'priceCode' };
    const ALL_FLAGS = ['priceFree', 'priceGift', 'priceFamily', 'priceCode', 'priceBundle', 'priceUnknown', 'psPlus'];

    const bundles = () => { if (!Array.isArray(data.gameBundles)) data.gameBundles = []; return data.gameBundles; };
    const bundleById = id => bundles().find(b => b.id === id);
    const membersOf = id => (data.games || []).filter(g => g.bundleId === id);
    const gameById = id => (data.games || []).find(g => String(g.id) === String(id));

    const priceText = b => KIND_LABEL[b.kind] || (b.unknown || !(Number(b.price) > 0)
        ? 'цена неизвестна' : `${b.approx ? '~' : ''}${Number(b.price)} ₴ за набор`);
    const gamesWord = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'игра' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'игры' : 'игр'}`;

    /* =====================================================
       Пересчёт: цена набора → цены его игр
       ===================================================== */
    function sync() {
        const list = bundles();
        const games = (window.mhAllGames ? mhAllGames() : data.games) || [];   // скрытые игры тоже входят в наборы
        const byId = new Map();
        games.forEach(g => {
            if (g.bundleId == null) return;
            if (!byId.has(g.bundleId)) byId.set(g.bundleId, []);
            byId.get(g.bundleId).push(g);
        });
        data.gameBundles = list.filter(b => b && byId.has(b.id));       // набор без игр исчезает
        const alive = new Set(data.gameBundles.map(b => b.id));
        games.forEach(g => { if (g.bundleId != null && !alive.has(g.bundleId)) delete g.bundleId; });

        data.gameBundles.forEach(b => {
            const m = byId.get(b.id).sort((x, y) => (x.id || 0) - (y.id || 0));
            const kind = KIND_PROP[b.kind] ? b.kind : '';
            const total = (b.unknown || kind) ? 0 : Math.max(0, Number(b.price) || 0);
            const scale = Number.isInteger(total) ? 1 : 100;            // целая цена делится целыми — суммы не «плывут»
            const units = Math.round(total * scale);
            const base = Math.floor(units / m.length), rem = units - base * m.length;
            m.forEach((g, idx) => {
                g.price = (base + (idx < rem ? 1 : 0)) / scale;
                ALL_FLAGS.forEach(f => { delete g[f]; });
                if (kind) g[KIND_PROP[kind]] = true;
                else if (b.unknown || total === 0) g.priceUnknown = true;
                if (b.approx && !kind && !b.unknown) g.priceApprox = true; else delete g.priceApprox;
            });
        });
    }
    window.syncGameBundles = sync;

    /* =====================================================
       Окно «Набор»: создать / изменить
       ===================================================== */
    let editId = null;            // id изменяемого набора (null — новый)
    let picked = new Set();       // выбранные игры (строки id)
    let syncPriceInput = () => {};   // блокировка поля цены при «Не помню» / «Подарок» и т.п. (задаётся в buildModal)

    function buildModal() {
        const m = document.createElement('div');
        m.id = 'game-bundle-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[57] p-4';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.innerHTML = `
        <div class="glass no-hover w-full max-w-md rounded-3xl p-6 space-y-3 max-h-[92vh] overflow-y-auto border border-white/10">
            <div class="flex items-center justify-between">
                <h3 id="gb-title" class="text-xl font-black">📦 Набор</h3>
                <button type="button" class="text-gray-400 hover:text-white p-1" aria-label="Закрыть" onclick="closeModal('game-bundle-modal')">✕</button>
            </div>
            <input id="gb-name" maxlength="80" placeholder="Название набора (например, Сталкер Трилогия)" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm focus:outline-none">
            <div class="grid grid-cols-2 gap-3">
                <input id="gb-price" type="number" min="0" step="any" placeholder="Цена набора ₴" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm focus:outline-none">
                <select id="gb-kind" class="w-full bg-[#0d0d14] p-3.5 rounded-xl border border-white/10 text-white text-sm">
                    <option value="">Обычная цена</option>
                    <option value="gift">🎁 Подарок</option>
                    <option value="family">👨‍👩‍👧 Семья</option>
                    <option value="free">🆓 Бесплатно</option>
                    <option value="code">🔑 Активировано кодом</option>
                </select>
            </div>
            <div class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-300">
                <label class="flex items-center gap-2"><input type="checkbox" id="gb-unknown" class="accent-purple-500"> Не помню цену</label>
                <label class="flex items-center gap-2"><input type="checkbox" id="gb-approx" class="accent-purple-500"> ≈ примерная</label>
            </div>
            <p class="text-[11px] text-gray-500">Цена набора считается в коллекции один раз — она делится между играми внутри набора.</p>
            <input id="gb-search" type="search" placeholder="🔍 Найти игру…" class="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-white text-sm focus:outline-none">
            <div id="gb-list" class="max-h-56 overflow-y-auto space-y-1 pr-1"></div>
            <p id="gb-picked" class="text-xs text-gray-400"></p>
            <div class="flex gap-2">
                <button type="button" id="gb-cancel" class="flex-1 bg-white/10 hover:bg-white/15 py-3 rounded-xl text-sm font-bold">Отмена</button>
                <button type="button" id="gb-save" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white">Сохранить набор</button>
            </div>
        </div>`;
        document.body.appendChild(m);

        m.querySelector('#gb-cancel').onclick = () => closeModal('game-bundle-modal');
        m.querySelector('#gb-save').onclick = saveModal;
        m.querySelector('#gb-search').addEventListener('input', renderPickList);
        m.querySelector('#gb-list').addEventListener('change', e => {
            const cb = e.target.closest('input[data-gid]');
            if (!cb) return;
            cb.checked ? picked.add(cb.dataset.gid) : picked.delete(cb.dataset.gid);
            updatePickedText();
        });
        syncPriceInput = () => {
            const off = $('gb-unknown').checked || !!$('gb-kind').value;
            const price = $('gb-price');
            price.disabled = off;
            if (off) price.value = '';
            if (off) $('gb-approx').checked = false;
            $('gb-approx').disabled = off;
        };
        $('gb-unknown').addEventListener('change', () => { if ($('gb-unknown').checked) $('gb-kind').value = ''; syncPriceInput(); });
        $('gb-kind').addEventListener('change', () => { if ($('gb-kind').value) $('gb-unknown').checked = false; syncPriceInput(); });
    }

    function updatePickedText() {
        const el = $('gb-picked');
        if (el) el.textContent = picked.size ? `Выбрано: ${gamesWord(picked.size)}` : 'Отметьте игры, которые входят в набор';
    }

    function renderPickList() {
        const q = ($('gb-search').value || '').trim().toLowerCase();
        const games = [...(data.games || [])].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ru'));
        const rows = games
            .filter(g => picked.has(String(g.id)) || !q || (g.title || '').toLowerCase().includes(q) || (g.platform || '').toLowerCase().includes(q))
            .map(g => {
                const other = g.bundleId != null && g.bundleId !== editId ? bundleById(g.bundleId) : null;
                return `<label class="flex items-center gap-2 p-2 rounded-lg text-sm ${other ? 'opacity-50' : 'hover:bg-white/5 cursor-pointer'}">
                    <input type="checkbox" class="accent-purple-500" data-gid="${esc(g.id)}"${picked.has(String(g.id)) ? ' checked' : ''}${other ? ' disabled' : ''}>
                    <span class="truncate flex-1">${esc(g.title)}</span>
                    <span class="text-[10px] text-gray-500 shrink-0">${other ? 'в наборе «' + esc(other.name) + '»' : esc(g.platform || '')}</span></label>`;
            }).join('');
        $('gb-list').innerHTML = rows || '<p class="text-xs text-gray-500 italic p-2">Игры не найдены. Сначала добавьте игры в коллекцию.</p>';
        updatePickedText();
    }

    function openModal(id, preselect = []) {
        editId = id == null ? null : id;
        const b = editId != null ? bundleById(editId) : null;
        picked = new Set(b ? membersOf(b.id).map(g => String(g.id)) : preselect.map(String));
        $('gb-title').textContent = b ? '📦 Изменить набор' : '📦 Новый набор';
        $('gb-name').value = b ? b.name : '';
        $('gb-kind').value = b && KIND_PROP[b.kind] ? b.kind : '';
        $('gb-unknown').checked = !!(b && b.unknown && !b.kind);
        $('gb-approx').checked = !!(b && b.approx);
        $('gb-price').value = b && !b.unknown && !b.kind && Number(b.price) > 0 ? b.price : '';
        $('gb-search').value = '';
        syncPriceInput();
        renderPickList();
        $('game-bundle-modal').classList.remove('hidden');
        $('gb-name').focus();
    }
    window.openGameBundleModal = openModal;

    function saveModal() {
        const name = $('gb-name').value.trim();
        if (!name) { showToast('Дайте набору название', 'error'); $('gb-name').focus(); return; }
        if (!picked.size) { showToast('Отметьте хотя бы одну игру набора', 'error'); return; }
        const kind = $('gb-kind').value;
        const price = Math.max(0, parseFloat($('gb-price').value) || 0);
        const unknown = !kind && ($('gb-unknown').checked || !price);
        let b = editId != null ? bundleById(editId) : null;
        if (!b) { b = { id: Date.now() }; bundles().push(b); }
        Object.assign(b, { name, kind, unknown, price: kind || unknown ? 0 : price, approx: !kind && !unknown && $('gb-approx').checked });

        (data.games || []).forEach(g => {
            const on = picked.has(String(g.id));
            if (on) g.bundleId = b.id;
            else if (g.bundleId === b.id) delete g.bundleId;       // игра осталась с той ценой, что досталась ей от набора
        });
        closeModal('game-bundle-modal');
        sync();
        save();
        showToast(`Набор «${esc(name)}» сохранён`, 'success');
        refreshDetail();
    }

    function removeFromBundle(gid) {
        const g = gameById(gid);
        if (!g) return;
        delete g.bundleId;
        save();
        refreshDetail();
    }

    async function dissolve(id) {
        const b = bundleById(id);
        if (!b || !(await mhConfirm(`Распустить набор «${b.name}»?\n\nИгры останутся в коллекции и сохранят цены, которые им досталась от набора.`, { title: 'Распустить набор?', okText: 'Распустить', danger: true }))) return;
        membersOf(id).forEach(g => { delete g.bundleId; });
        save();
        refreshDetail();
    }

    function openGame(gid) {
        const g = gameById(gid);
        if (!g) return;
        if (typeof window.openGameDetail === 'function') { window.openGameDetail(g.id); return; }
        const q = $('search-games');
        if (q) { q.value = g.title || ''; updateUI(); }
    }

    /* =====================================================
       Панель «Наборы» на странице игр
       ===================================================== */
    let rootOpen = false, lastPanel = '';

    function platTag(g) { return `<span class="gb-plat">${esc(g.platform || '')}</span>`; }

    function panelHTML() {
        const sets = bundles().filter(b => membersOf(b.id).length);   // набор, все игры которого скрыты, в панели не показываем
        const inSets = sets.reduce((n, b) => n + membersOf(b.id).length, 0);
        const body = sets.map(b => {
            const m = membersOf(b.id).sort((x, y) => (x.title || '').localeCompare(y.title || '', 'ru'));
            return `<div class="gb-set">
                <div class="gb-set-head">
                    <div class="min-w-0"><b class="gb-name">📦 ${esc(b.name)}</b>
                        <span class="gd-chip">${esc(priceText(b))}</span><span class="gd-chip">${gamesWord(m.length)}</span></div>
                    <div class="gb-actions">
                        <button type="button" class="gd-tool" data-gb="edit" data-id="${esc(b.id)}" aria-label="Изменить набор">✏️</button>
                        <button type="button" class="gd-tool is-danger" data-gb="dissolve" data-id="${esc(b.id)}" aria-label="Распустить набор">🗑</button>
                    </div>
                </div>
                <ul class="gb-games">${m.map(g => `<li>
                    <button type="button" class="gb-open" data-gb="open" data-gid="${esc(g.id)}">${esc(g.title)}</button>${platTag(g)}
                    <button type="button" class="gb-x" data-gb="remove" data-gid="${esc(g.id)}" aria-label="Убрать из набора" title="Убрать из набора">✕</button></li>`).join('')}</ul>
            </div>`;
        }).join('');
        return `<details class="gb-root"${rootOpen ? ' open' : ''}>
            <summary class="gb-sum"><span>📦 Наборы</span><span class="gd-chip">${sets.length}</span>
                <span class="gb-hint">${sets.length ? `игр в наборах: ${inSets}` : 'несколько игр с одной общей ценой'}</span></summary>
            <div class="gb-body">
                ${body || '<p class="gb-empty">Наборов пока нет. Их можно добавить списком в «＋ Быстро добавить»: строка «Набор: Название платформа, цена», ниже игры набора.</p>'}
                <button type="button" class="gd-tool" data-gb="new">＋ Новый набор</button>
            </div>
        </details>`;
    }

    function ensurePanel() {
        let el = $('game-bundles-panel');
        if (el && el.isConnected) return el;
        const anchor = $('game-platform-filters') || $('games-grid');
        if (!anchor || !anchor.parentElement) return null;
        el = document.createElement('div');
        el.id = 'game-bundles-panel';
        el.className = 'gb-panel';
        anchor.parentElement.insertBefore(el, anchor);
        el.addEventListener('toggle', e => { if (e.target.classList.contains('gb-root')) rootOpen = e.target.open; }, true);
        el.addEventListener('click', e => {
            const b = e.target.closest('[data-gb]');
            if (!b) return;
            const act = b.dataset.gb;
            if (act === 'new') openModal(null);
            else if (act === 'edit') openModal(Number(b.dataset.id));
            else if (act === 'dissolve') dissolve(Number(b.dataset.id));
            else if (act === 'remove') removeFromBundle(b.dataset.gid);
            else if (act === 'open') openGame(b.dataset.gid);
        });
        lastPanel = '';
        return el;
    }

    function renderPanel() {
        const el = ensurePanel();
        if (!el) return;
        const html = panelHTML();
        if (html === lastPanel && el.firstChild) return;     // не перерисовываем зря — раскрытая панель не схлопнется
        lastPanel = html;
        el.innerHTML = html;
    }

    /* =====================================================
       Блок «Набор» на странице игры
       ===================================================== */
    function detailBlock(g) {
        const b = g.bundleId != null ? bundleById(g.bundleId) : null;
        if (b) {
            const m = membersOf(b.id).sort((x, y) => (x.title || '').localeCompare(y.title || '', 'ru'));
            return `<p class="gd-sec-title">Набор</p>
                <div class="flex flex-wrap items-center gap-2">
                    <span class="gd-chip is-online">📦 ${esc(b.name)}</span><span class="gd-chip">${esc(priceText(b))}</span>
                    <button type="button" class="gd-tool" data-gb="edit" data-id="${esc(b.id)}">✏️ Изменить набор</button>
                    <button type="button" class="gd-tool" data-gb="remove" data-gid="${esc(g.id)}">Убрать игру из набора</button>
                </div>
                <p class="text-xs text-gray-500 mt-3 mb-1.5">В набор входят (${m.length}):</p>
                <div class="flex flex-wrap gap-2">${m.map(x => x.id === g.id
                    ? `<span class="gd-chip is-ok">${esc(x.title)} · эта игра</span>`
                    : `<button type="button" class="gd-chip gb-chip-btn" data-gb="open" data-gid="${esc(x.id)}">${esc(x.title)}</button>`).join('')}</div>`;
        }
        const sets = bundles();
        return `<p class="gd-sec-title">Набор <span class="normal-case tracking-normal font-semibold text-gray-600">· необязательно</span></p>
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="gd-tool" data-gb="new-with" data-gid="${esc(g.id)}">📦 Создать набор с этой игрой</button>
                ${sets.length ? `<select id="gb-detail-pick" class="gd-input !w-auto" aria-label="Добавить в набор">
                    <option value="">Добавить в набор…</option>${sets.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>` : ''}
            </div>`;
    }

    function decorateDetail() {
        const modal = $('game-detail-modal');
        if (!modal || modal.classList.contains('hidden')) return;
        const body = modal.querySelector('#gd-body') || modal;
        if (body.querySelector('#gb-detail')) return;
        const share = body.querySelector('[data-act="share"][data-id]');
        const anchor = body.querySelector('.gd-sec');
        const g = share && gameById(share.dataset.id);
        if (!g || !anchor) return;
        const sec = document.createElement('div');
        sec.id = 'gb-detail';
        sec.className = 'gd-sec mt-5';
        sec.innerHTML = detailBlock(g);
        sec.addEventListener('click', e => {
            const b = e.target.closest('[data-gb]');
            if (!b) return;
            const act = b.dataset.gb;
            if (act === 'edit') openModal(Number(b.dataset.id));
            else if (act === 'remove') removeFromBundle(b.dataset.gid);
            else if (act === 'open') openGame(b.dataset.gid);
            else if (act === 'new-with') openModal(null, [b.dataset.gid]);
        });
        sec.addEventListener('change', e => {
            if (e.target.id !== 'gb-detail-pick' || !e.target.value) return;
            g.bundleId = Number(e.target.value);
            save();
            refreshDetail();
        });
        anchor.insertAdjacentElement('beforebegin', sec);
    }

    function refreshDetail() {
        $('gb-detail')?.remove();
        decorateDetail();
    }

    /* =====================================================
       Стили и подключение
       ===================================================== */
    function addStyles() {
        const st = document.createElement('style');
        st.textContent = `
        .gb-panel { margin-bottom: 1.25rem; }
        .gb-root { border-radius: 1rem; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.08); padding: .7rem 1rem; }
        .gb-sum { cursor: pointer; display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; font-weight: 800; font-size: .85rem; list-style: none; }
        .gb-sum::-webkit-details-marker { display: none; }
        .gb-hint { color: #6b7280; font-weight: 600; font-size: .75rem; }
        .gb-body { margin-top: .8rem; display: grid; gap: .6rem; }
        .gb-empty { color: #6b7280; font-size: .8rem; font-style: italic; }
        .gb-set { padding: .7rem .8rem; border-radius: .9rem; background: rgba(139,92,246,.08); border: 1px solid rgba(139,92,246,.22); }
        .gb-set-head { display: flex; justify-content: space-between; align-items: flex-start; gap: .6rem; flex-wrap: wrap; }
        .gb-set-head .gd-chip { margin-left: .4rem; }
        .gb-name { font-size: .9rem; }
        .gb-actions { display: flex; gap: .4rem; flex-shrink: 0; }
        .gb-games { list-style: none; margin: .55rem 0 0; padding: 0; display: grid; gap: .25rem; }
        .gb-games li { display: flex; align-items: center; gap: .5rem; font-size: .8rem; }
        .gb-open { text-align: left; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #e5e7eb; }
        .gb-open:hover, .gb-chip-btn:hover { color: #fff; text-decoration: underline; }
        .gb-plat { font-size: .65rem; color: #6b7280; flex-shrink: 0; }
        .gb-x { margin-left: auto; color: #9ca3af; font-size: .7rem; padding: .1rem .35rem; border-radius: .4rem; }
        .gb-x:hover { color: #fca5a5; background: rgba(239,68,68,.15); }
        .gb-chip-btn { cursor: pointer; }
        `;
        document.head.appendChild(st);
    }

    // пересчёт цен при каждом сохранении (persistData вызывают save(), быстрое добавление, формы игр…)
    if (typeof persistData === 'function') {
        const persistBase = persistData;
        persistData = function (...args) {
            try { sync(); } catch (e) { console.warn('[MIRVEL] наборы: пересчёт не удался', e); }
            return persistBase.apply(this, args);
        };
    }

    const renderAllBase = renderAll;
    renderAll = function () {
        try { sync(); } catch (e) { console.warn('[MIRVEL] наборы: пересчёт не удался', e); }
        renderAllBase();
        try { renderPanel(); decorateDetail(); } catch (e) { console.warn('[MIRVEL] наборы: панель не отрисована', e); }
    };

    addStyles();
    buildModal();

    // страница игры перерисовывается сама (смена статуса, оценки…) — возвращаем блок «Набор»
    const dm = $('game-detail-modal');
    if (dm) new MutationObserver(() => decorateDetail()).observe(dm, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 32-game-bundles.js', err); }

;/* 33-hidden-games.js */
try {
(() => {
    const $ = id => document.getElementById(id);

    let real = null;              // полный список игр, пока data.games подменён на время отрисовки
    let depth = 0;
    let pendingPersist = false;   // кто-то попросил сохранить, пока список был подменён

    window.mhShowHidden = false;
    window.mhAllGames = () => real || (data && data.games) || [];

    const hiddenCount = () => mhAllGames().filter(g => g && g.hidden).length;

    /* ---------- Защита от потери данных ---------- */
    // Пока data.games подменён, на диск ничего не пишем: иначе скрытые игры пропали бы из сохранения.
    if (typeof persistData === 'function') {
        const persistBase = persistData;
        persistData = function (...args) {
            if (real) { pendingPersist = true; return true; }
            return persistBase.apply(this, args);
        };
    }
    if (window.MirvelStore && typeof MirvelStore.save === 'function') {
        const saveBase = MirvelStore.save;
        MirvelStore.save = function (...args) {
            if (real) { pendingPersist = true; return true; }
            return saveBase.apply(this, args);
        };
    }

    /* ---------- Отрисовка без скрытых игр ---------- */
    const renderBase = renderAll;
    renderAll = function (...args) {
        if (window.mhShowHidden && !hiddenCount()) window.mhShowHidden = false;   // скрытых не осталось — обычный режим

        const d = data;
        const list = d && d.games;
        const needSwap = depth === 0 && !window.mhShowHidden && Array.isArray(list) && list.some(g => g && g.hidden);
        if (!needSwap) {
            const res = renderBase.apply(this, args);
            afterRender();
            return res;
        }

        real = list;
        depth++;
        d.games = list.filter(g => !(g && g.hidden));
        try {
            return renderBase.apply(this, args);
        } finally {
            d.games = real;            // игры всегда возвращаются на место, даже если отрисовка упала
            real = null;
            depth--;
            if (pendingPersist) { pendingPersist = false; try { persistData(); } catch (e) { console.warn('[MIRVEL]', e); } }
            afterRender();
        }
    };

    /* ---------- Скрыть / вернуть ---------- */
    const gameTitle = g => String(g.title || 'Без названия');

    function set(ids, flag) {
        const want = new Set([...ids].map(Number));
        const changed = mhAllGames().filter(g => g && want.has(Number(g.id)) && !!g.hidden !== !!flag);
        if (!changed.length) return 0;
        changed.forEach(g => { if (flag) g.hidden = true; else delete g.hidden; });
        save();

        const n = changed.length;
        const msg = flag
            ? (n === 1 ? `Скрыта: ${gameTitle(changed[0])}` : `Скрыто игр: ${n}`)
            : (n === 1 ? `Возвращена в список: ${gameTitle(changed[0])}` : `Возвращено игр: ${n}`);
        showUndo(msg, () => set(changed.map(g => g.id), !flag));
        return n;
    }

    window.MirvelHidden = {
        set,
        hide: ids => set(ids, true),
        show: ids => set(ids, false),
        toggle: id => { const g = mhAllGames().find(x => Number(x.id) === Number(id)); return g ? set([g.id], !g.hidden) : 0; },
        count: hiddenCount
    };

    /* ---------- «↩ Отменить» ---------- */
    let undoTimer = null;
    function showUndo(msg, fn) {
        let el = $('mh-undo');
        if (!el) {
            el = document.createElement('div');
            el.id = 'mh-undo';
            el.className = 'mh-undo hidden';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.textContent = '';
        const span = document.createElement('span');
        span.textContent = msg;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = '↩ Отменить';
        btn.onclick = () => { clearTimeout(undoTimer); el.classList.add('hidden'); fn(); };
        el.append(span, btn);
        el.classList.remove('hidden');
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => el.classList.add('hidden'), 10000);
    }

    /* ---------- Клики по 🙈 (карточка и страница игры) ---------- */
    document.addEventListener('click', e => {
        const btn = e.target.closest && e.target.closest('[data-act="hidegame"]');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();          // чтобы клик не открыл страницу игры и не ушёл в другие обработчики
        const id = btn.dataset.id || btn.closest('[data-gid]')?.dataset.gid;
        if (id == null) return;
        const inDetail = !!btn.closest('#game-detail-modal');
        const game = mhAllGames().find(x => Number(x.id) === Number(id));
        if (!game) return;
        const hiding = !game.hidden;
        set([game.id], hiding);
        if (inDetail) {
            if (hiding && !window.mhShowHidden) $('game-detail-modal')?.classList.add('hidden');   // скрытая игра исчезает из списка — закрываем её страницу
            else if (typeof window.openGameDetail === 'function') window.openGameDetail(game.id);  // перерисовать кнопку
        }
    }, true);

    /* ---------- Фильтр «Показывать скрытые» ---------- */
    function ensureFilter() {
        const row = $('game-filter-ext');
        if (!row) return null;
        let grp = $('mh-group');
        if (!grp) {
            grp = document.createElement('div');
            grp.id = 'mh-group';
            grp.className = 'hidden flex flex-wrap items-center gap-2';
            grp.innerHTML = '<span class="gf-label">Скрытые</span><button type="button" id="mh-toggle" class="gf-chip" aria-pressed="false"></button>';
            row.insertBefore(grp, $('game-reset-filters') || null);
            grp.addEventListener('click', e => {
                if (!e.target.closest('#mh-toggle')) return;
                window.mhShowHidden = !window.mhShowHidden;
                updateUI();
            });
        }
        return grp;
    }

    function afterRender() {
        try {
            const grp = ensureFilter();
            if (!grp) return;
            const n = hiddenCount();
            grp.classList.toggle('hidden', n === 0);
            const b = $('mh-toggle');
            if (b) {
                b.textContent = `🙈 Показывать скрытые ${n}`;
                b.classList.toggle('is-on', !!window.mhShowHidden);
                b.setAttribute('aria-pressed', String(!!window.mhShowHidden));
            }
        } catch (e) { console.warn('[MIRVEL] скрытые игры: фильтр не отрисован', e); }
    }

    /* ---------- Стили ---------- */
    const st = document.createElement('style');
    st.textContent = `
    .game-card.is-hidden-game { opacity: .55; filter: grayscale(.55); border-style: dashed; }
    .game-card.is-hidden-game:hover, .game-card.is-hidden-game:focus-within { opacity: 1; filter: none; }
    .game-hid-badge { position: absolute; left: 50%; bottom: 6px; transform: translateX(-50%); z-index: 2; white-space: nowrap;
        padding: 2px 8px; border-radius: 999px; font-size: 9px; font-weight: 800; color: #e5e7eb;
        background: rgba(0,0,0,.78); border: 1px solid rgba(255,255,255,.2); }
    /* ряд кнопок на плитке-обложке: если не влезает — переносится на вторую строку, а не уезжает за край (раньше 🙈 обрезалась) */
    .game-card .game-ov > div:last-child { flex-wrap: wrap; justify-content: flex-end; gap: 3px; }
    .game-card .game-ov > div:last-child > button { padding: 3px 6px; min-width: 26px; min-height: 26px; }
    .game-card .game-ov > div:first-child { min-height: 0; overflow: hidden; }
    .game-card .game-ov > div:last-child { flex-shrink: 0; position: relative; z-index: 30; }   /* кнопки выше ⭐ избранного */
    .game-card .game-act { z-index: 30; }
    .mh-undo { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 75;
        display: flex; align-items: center; gap: 12px; max-width: min(92vw, 460px);
        padding: 10px 12px 10px 16px; border-radius: 16px; font-size: 13px; color: #fff;
        background: rgba(10,10,18,.96); border: 1px solid rgba(255,255,255,.14); box-shadow: 0 16px 44px rgba(0,0,0,.55); }
    .mh-undo.hidden { display: none; }
    .mh-undo span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mh-undo button { flex-shrink: 0; padding: 7px 14px; border-radius: 10px; font-size: 12px; font-weight: 800; color: #fff; background: var(--theme-btn, #7c3aed); }
    .mh-undo button:hover { filter: brightness(1.12); }
    @media print { .mh-undo { display: none !important; } }`;
    document.head.appendChild(st);

    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 33-hidden-games.js', err); }

;/* 34-platform-logos.js */
try {
(() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /* ---------- Короткие коды (как в 16-games.js) ---------- */
    const CODES = {
        'PlayStation 1': 'PS1', 'PlayStation 2': 'PS2', 'PlayStation 3': 'PS3', 'PlayStation 4': 'PS4', 'PlayStation 5': 'PS5',
        'PSP': 'PSP', 'PS Vita': 'VITA', 'Xbox': 'XBOX', 'Xbox 360': 'X360', 'Xbox One': 'XONE', 'Xbox Series': 'XSX',
        'Nintendo GameCube': 'GC', 'Nintendo Wii': 'WII', 'Nintendo Wii U': 'WIIU', 'Nintendo Switch': 'NSW', 'Nintendo Switch 2': 'NSW2',
        'Nintendo DS': 'DS', 'Nintendo 3DS': '3DS', 'Nintendo 64': 'N64', 'SNES': 'SNES', 'Game Boy': 'GB', 'Game Boy Advance': 'GBA',
        'Sega Dreamcast': 'DC', 'Sega Mega Drive': 'MD', 'Sega Saturn': 'SAT',
        'PC CD/DVD': 'PC', 'Steam': 'STEAM', 'Epic Games': 'EPIC', 'GOG': 'GOG',
        'Battle.net': 'BNET', 'EA App': 'EA', 'Ubisoft Connect': 'UBI', 'Xbox App': 'XAPP', 'Rockstar Launcher': 'RSG', 'itch.io': 'ITCH', 'iOS': 'IOS', 'Android': 'AND'
    };

    /* ---------- Логотипы: круг 64×64 + знак (упрощённые, нарисованы вручную) ---------- */
    const F = 'font-family="Arial, Helvetica, sans-serif" font-weight="900" fill="#fff" text-anchor="middle"';
    const LOGOS = {
        steam: { color: '#1b9ad6', body:
            '<circle cx="32" cy="32" r="32" fill="#171a21"/>' +
            '<circle cx="40" cy="25" r="10" fill="none" stroke="#fff" stroke-width="5"/>' +
            '<path d="M24 41 L33 33" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' +
            '<circle cx="22" cy="43" r="8" fill="#fff"/><circle cx="22" cy="43" r="3" fill="#171a21"/>' },
        ps: { color: '#3b82f6', body:
            '<circle cx="32" cy="32" r="32" fill="#003791"/>' +
            `<text x="32" y="41" font-size="27" font-style="italic" ${F}>PS</text>` },
        xbox: { color: '#22c55e', body:
            '<circle cx="32" cy="32" r="32" fill="#107c10"/>' +
            '<circle cx="32" cy="32" r="22" fill="none" stroke="#fff" stroke-width="4"/>' +
            '<path d="M22 22 L42 42 M42 22 L22 42" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' },
        nin: { color: '#ef4444', body:
            '<circle cx="32" cy="32" r="32" fill="#e60012"/>' +
            '<rect x="14" y="20" width="36" height="24" rx="12" fill="none" stroke="#fff" stroke-width="5"/>' +
            '<circle cx="25" cy="32" r="4.5" fill="#fff"/><circle cx="39" cy="32" r="2.5" fill="#fff"/>' },
        epic: { color: '#e5e7eb', body:
            '<circle cx="32" cy="32" r="32" fill="#2b2b2b"/>' +
            '<path d="M18 15 H46 V37 L32 50 L18 37 Z" fill="#fff"/>' +
            `<text x="32" y="38" font-size="22" ${F.replace('fill="#fff"', 'fill="#2b2b2b"')}>E</text>` },
        gog: { color: '#a855f7', body:
            '<circle cx="32" cy="32" r="32" fill="#86328a"/>' +
            `<text x="32" y="39" font-size="21" ${F}>GOG</text>` },
        sega: { color: '#06b6d4', body:
            '<circle cx="32" cy="32" r="32" fill="#0057b8"/>' +
            `<text x="32" y="38" font-size="16" font-style="italic" ${F}>SEGA</text>` },
        pc: { color: '#9ca3af', body:
            '<circle cx="32" cy="32" r="32" fill="#4b5563"/>' +
            '<rect x="15" y="17" width="34" height="23" rx="3" fill="none" stroke="#fff" stroke-width="4"/>' +
            '<path d="M25 48 H39 M32 40 V48" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' },
        bnet: { color: '#148eff', body:
            '<circle cx="32" cy="32" r="32" fill="#0b1d33"/><path d="M32 14 C40 20 46 28 44 36 C42 44 34 48 32 52 C30 48 22 44 20 36 C18 28 24 20 32 14Z" fill="none" stroke="#38a3ff" stroke-width="4" stroke-linejoin="round"/>' },
        ea: { color: '#ff4747', body:
            '<circle cx="32" cy="32" r="32" fill="#1b1b1f"/><text x="32" y="40" font-size="24" ' + F + '>EA</text>' },
        ubi: { color: '#0070ff', body:
            '<circle cx="32" cy="32" r="32" fill="#0b2a5a"/><circle cx="32" cy="32" r="14" fill="none" stroke="#fff" stroke-width="4"/><path d="M32 32 m-6 3 a8 8 0 1 0 8-8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' },
        rock: { color: '#fcaf17', body:
            '<circle cx="32" cy="32" r="32" fill="#fcaf17"/><text x="32" y="43" font-size="30" font-family="Arial, Helvetica, sans-serif" font-weight="900" fill="#111" text-anchor="middle">R</text>' },
        itch: { color: '#fa5c5c', body:
            '<circle cx="32" cy="32" r="32" fill="#fa5c5c"/><path d="M18 26 L22 18 H42 L46 26 V30 H18Z M20 32 H44 V46 H20Z" fill="#fff"/>' },
        ios: { color: '#e5e7eb', body:
            '<circle cx="32" cy="32" r="32" fill="#2b2b30"/><path d="M32 20 C36 14 42 16 42 16 C42 21 38 24 34 24 M32 26 C28 24 22 26 22 34 C22 42 27 50 31 50 C33 50 33 49 35 49 C37 49 37 50 39 50 C43 50 47 43 47 38 C41 36 41 29 46 27 C44 24 38 23 32 26Z" fill="#fff"/>' },
        android: { color: '#3ddc84', body:
            '<circle cx="32" cy="32" r="32" fill="#143d27"/><path d="M18 38 A14 14 0 0 1 46 38Z" fill="#3ddc84"/><circle cx="26" cy="33" r="1.8" fill="#143d27"/><circle cx="38" cy="33" r="1.8" fill="#143d27"/><path d="M22 24 L26 29 M42 24 L38 29" stroke="#3ddc84" stroke-width="2.6" stroke-linecap="round"/>' },
        other: { color: '#a78bfa', body:
            '<circle cx="32" cy="32" r="32" fill="#7c3aed"/>' +
            '<path d="M32 18 V46 M18 32 H46" stroke="#fff" stroke-width="6" stroke-linecap="round"/>' }
    };

    /* свои логотипы (загружаются в настройках): data.platPrefs.logos[название] = dataURL круглой картинки */
    const custom = name => { try { return (data.platPrefs && data.platPrefs.logos && data.platPrefs.logos[name]) || ''; } catch (_) { return ''; } };
    function keyOf(name, noCustom) {
        const n = String(name || '').toLowerCase();
        if (!noCustom && custom(name)) return 'c:' + name;
        if (/battle\.?net/.test(n)) return 'bnet';
        if (/^ea\b|ea app|origin/.test(n)) return 'ea';
        if (/ubisoft|uplay/.test(n)) return 'ubi';
        if (/rockstar/.test(n)) return 'rock';
        if (/itch/.test(n)) return 'itch';
        if (/^ios$|iphone|ipad/.test(n)) return 'ios';
        if (/android/.test(n)) return 'android';
        if (/steam/.test(n)) return 'steam';
        if (/epic/.test(n)) return 'epic';
        if (/gog/.test(n)) return 'gog';
        if (/playstation|^ps\d?\b|^psp|vita/.test(n)) return 'ps';
        if (/xbox/.test(n)) return 'xbox';
        if (/nintendo|switch|wii|\bds\b|3ds|game ?boy|snes|n64|gamecube/.test(n)) return 'nin';
        if (/sega|dreamcast|saturn|mega drive/.test(n)) return 'sega';
        if (/\bpc\b/.test(n)) return 'pc';
        return 'other';
    }
    function meta(name) {
        const key = keyOf(name);
        const label = String(name || '').trim() || 'Другое';
        const base = key.startsWith('c:') ? keyOf(name, true) : key;
        return { key, color: LOGOS[base].color, label, code: CODES[name] || label.slice(0, 5).toUpperCase() };
    }
    const svgText = (key, px) => {
        if (key.startsWith('c:')) {
            const u = custom(key.slice(2));
            return `<img src="${esc(u)}" alt="" width="${px}" height="${px}" style="width:${px}px;height:${px}px;border-radius:50%;object-fit:cover;display:block">`;
        }
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}">${LOGOS[key].body}</svg>`;
    };
    const svg = (name, px = 20) => svgText(keyOf(name), px);

    /* HTML-плашка: логотип + название платформы (для «Игры дня») */
    function pill(name, cls = '') {
        const m = meta(name);
        return `<span class="mh-plat-pill ${cls}" style="--pc:${m.color}" title="${esc(m.label)}">${svgText(m.key, 22)}<span>${esc(m.label)}</span></span>`;
    }

    /* Картинки для canvas: SVG → Image (data-URL не «портит» холст). Кеш по ключу логотипа. */
    const cache = new Map();
    function loadKey(key) {
        const ck = key.startsWith('c:') ? key + '|' + custom(key.slice(2)) : key;
        if (cache.has(ck)) return cache.get(ck);
        const p = new Promise(res => {
            const im = new Image();
            im.onerror = () => res(null);
            if (key.startsWith('c:')) {
                im.onload = () => {                       // уже круглая картинка → рисуем на холсте 128×128
                    const c = document.createElement('canvas'); c.width = c.height = 128;
                    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
                    g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.clip(); g.drawImage(im, 0, 0, 128, 128);
                    res(c);
                };
                im.src = custom(key.slice(2));
            } else {
                im.onload = () => res(im);
                im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText(key, 128));
            }
        });
        cache.set(ck, p);
        return p;
    }
    /* names → { [key]: Image|null } */
    async function load(names) {
        const keys = [...new Set((names || []).map(n => keyOf(n)))];
        const imgs = await Promise.all(keys.map(loadKey));
        const out = {};
        keys.forEach((k, i) => { out[k] = imgs[i]; });
        return out;
    }

    window.mhPlatLogo = { meta, keyOf, svg, pill, load, hasCustom: custom };

    const st = document.createElement('style');
    st.textContent = `
    .mh-plat-pill { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; vertical-align: middle;
        padding: 2px 10px 2px 3px; border-radius: 999px; font-size: 12px; font-weight: 800; color: #fff; white-space: nowrap;
        background: color-mix(in srgb, var(--pc) 18%, transparent); border: 1px solid color-mix(in srgb, var(--pc) 55%, transparent); }
    .mh-plat-pill svg { flex-shrink: 0; display: block; }
    .mh-plat-pill span { overflow: hidden; text-overflow: ellipsis; }`;
    document.head.appendChild(st);

    /* «Игра дня» могла отрисоваться раньше, чем загрузился этот файл — перерисуем с логотипом */
    try { if (typeof window.gotdRender === 'function') window.gotdRender(); } catch (_) {}
})();
} catch (err) { console.error('[MIRVEL] 34-platform-logos.js', err); }

;/* 35-copy-games.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s)
        : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };

    /* ---------- Настройки ---------- */
    const DEF = { format: 'lines', sort: 'alpha', dedupe: true, smart: false, plat: false, year: false, hidden: false, preset: 'none', custom: '' };
    let S = { ...DEF };
    const plats = new Set();          // выбранные платформы (пусто = все)
    const manual = new Map();         // id → 'keep' | 'drop' — ручной выбор строк
    let rows = [];                    // строки текущего списка
    let tab = 'list';
    let lastFocus = null;
    let closeTimer = null;

    const FORMATS = [['lines', 'Строки'], ['numbered', '1. 2. 3.'], ['bullets', '• Маркеры'], ['comma', 'Через запятую'], ['json', 'JSON']];
    const SORTS = [['alpha', 'А → Я'], ['coll', 'Как в коллекции'], ['plat', 'По платформам']];
    const PRESETS = {
        none:      { l: 'Без вступления' },
        recommend: { l: '🎯 Во что поиграть дальше', t: n => `Вот список игр из моей коллекции (${n} шт.). Посоветуй, во что мне поиграть дальше, и коротко объясни почему:` },
        similar:   { l: '🔎 Похожие игры', t: n => `Вот игры из моей коллекции (${n} шт.). Посоветуй 10 похожих игр, которых в этом списке нет:` },
        taste:     { l: '🧠 Разбор моего вкуса', t: n => `Вот игры из моей коллекции (${n} шт.). Проанализируй мой игровой вкус: какие жанры и серии я люблю, и чего мне не хватает?` },
        custom:    { l: '✍️ Свой текст' }
    };

    const loadCfg = () => ({ ...DEF, ...((data && typeof data.copyGamesCfg === 'object' && data.copyGamesCfg) || {}) });
    const saveCfg = () => { try { data.copyGamesCfg = { ...S }; persistData(); } catch (_) {} };

    /* ---------- Поиск повторок ---------- */
    const EDITION_WORDS = /\b(deluxe|goty|game of the year|complete|definitive|ultimate|standard|collector'?s|special|gold|premium|director'?s cut|legendary|anniversary|edition|издание|полное|расширенное)\b/g;
    function normTitle(t, smart) {
        let s = String(t || '').replace(/[™®©℠]/g, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        s = s.replace(/&/g, ' and ');
        if (smart) s = s.replace(/[(\[][^)\]]*[)\]]/g, ' ').replace(/^the\s+/, '').replace(EDITION_WORDS, ' ');
        return s.replace(/[^\p{L}\p{N}]+/gu, '');
    }

    /* ---------- Данные ---------- */
    const allGames = () => (typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []));
    function baseGames() {
        return allGames().filter(g => g && String(g.title || '').trim() && (S.hidden || !g.hidden));
    }

    function buildRows() {
        const base = baseGames().map((g, i) => ({ g, i }));
        const list = plats.size ? base.filter(x => plats.has(x.g.platform || 'Другое')) : base;
        const cmpTitle = (a, b) => String(a.g.title).localeCompare(String(b.g.title), ['ru', 'en'], { numeric: true, sensitivity: 'base' });
        if (S.sort === 'alpha') list.sort(cmpTitle);
        else if (S.sort === 'plat') list.sort((a, b) => String(a.g.platform || '').localeCompare(String(b.g.platform || ''), 'ru') || cmpTitle(a, b));
        const groups = new Map();
        rows = list.map(({ g }) => {
            const key = normTitle(g.title, S.smart) || ('#' + g.id);
            const r = { id: String(g.id), title: String(g.title).trim(), plat: g.platform || 'Другое', year: String(g.year || '').trim(), key, first: true, count: 1, all: [] };
            const grp = groups.get(key);
            if (grp) { r.first = false; grp.count++; grp.rows.push(r); } else groups.set(key, { count: 1, rows: [r], head: r });
            return r;
        });
        groups.forEach(grp => {
            grp.rows.forEach(r => { r.count = grp.count; r.head = grp.head; });
            grp.head.all = [...new Set(grp.rows.map(r => r.plat))];
        });
    }

    const kept = r => {
        const m = manual.get(r.id);
        if (m) return m === 'keep';
        return !(S.dedupe && !r.first);
    };

    /* ---------- Текст для копирования ---------- */
    function buildText(list) {
        const items = list.map(r => {
            const p = S.plat ? (S.dedupe ? r.head.all.join(' / ') : r.plat) : '';
            return { title: r.title, platform: p, year: S.year ? r.year : '' };
        });
        const line = it => {
            const extra = [it.platform, it.year].filter(Boolean).join(', ');
            return extra ? `${it.title} (${extra})` : it.title;
        };
        let body = '';
        if (S.format === 'json') {
            body = JSON.stringify(S.plat || S.year ? items.map(it => Object.fromEntries(Object.entries(it).filter(([, v]) => v))) : items.map(it => it.title), null, 2);
        } else if (S.format === 'comma') body = items.map(line).join(', ');
        else if (S.format === 'numbered') body = items.map((it, i) => `${i + 1}. ${line(it)}`).join('\n');
        else if (S.format === 'bullets') body = items.map(it => `- ${line(it)}`).join('\n');
        else body = items.map(line).join('\n');
        let head = '';
        if (S.preset === 'custom') head = String(S.custom || '').replace(/\{n\}/g, list.length).trim();
        else if (PRESETS[S.preset]?.t) head = PRESETS[S.preset].t(list.length);
        return head ? head + '\n\n' + body : body;
    }

    /* ---------- Стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    body.cg-lock{overflow:hidden}
    #cg-root{position:fixed;inset:0;z-index:49;display:none;align-items:center;justify-content:center;padding:1rem}
    #cg-root.is-mounted{display:flex}
    .cg-back{position:absolute;inset:0;background:rgba(5,5,10,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);opacity:0;transition:opacity .25s}
    #cg-root.is-open .cg-back{opacity:1}
    .cg-card{position:relative;width:100%;max-width:760px;max-height:min(880px,94vh);display:flex;flex-direction:column;overflow:hidden;border-radius:1.6rem;
        background:linear-gradient(180deg,rgba(28,28,40,.97),rgba(15,15,22,.98));border:1px solid rgba(255,255,255,.1);
        box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(var(--theme-rgb,139,92,246),.12),0 0 70px rgba(var(--theme-rgb,139,92,246),.14);
        opacity:0;transform:translateY(22px) scale(.95);transition:transform .38s cubic-bezier(.2,1.2,.3,1),opacity .25s;outline:none}
    #cg-root.is-open .cg-card{opacity:1;transform:none}
    .cg-card::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,transparent,rgb(var(--theme-rgb,139,92,246)),#22d3ee,transparent);background-size:200% 100%;animation:cg-flow 4s linear infinite}
    @keyframes cg-flow{to{background-position:-200% 0}}
    .cg-head{display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;padding:1.3rem 1.5rem .6rem}
    .cg-head h3{font-size:1.35rem;font-weight:900;line-height:1.2}
    .cg-head p{font-size:.78rem;color:#9ca3af;margin-top:.2rem}
    .cg-x{flex:none;width:2.1rem;height:2.1rem;border-radius:.7rem;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#d1d5db;cursor:pointer;transition:all .2s}
    .cg-x:hover{background:rgba(255,255,255,.12);color:#fff;transform:rotate(90deg)}
    .cg-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:.4rem 1.5rem 1rem;display:flex;flex-direction:column;gap:.95rem}
    .cg-lbl{font-size:10px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:#9ca3af;margin-bottom:.4rem}

    /* главная галочка */
    .cg-dd{display:flex;align-items:center;gap:.85rem;padding:.85rem 1rem;border-radius:1.1rem;cursor:pointer;user-select:none;
        background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:border-color .25s,background .25s,box-shadow .25s}
    .cg-dd:hover{background:rgba(255,255,255,.07)}
    .cg-dd.is-on{border-color:rgba(var(--theme-rgb,139,92,246),.55);background:rgba(var(--theme-rgb,139,92,246),.12);box-shadow:0 0 26px rgba(var(--theme-rgb,139,92,246),.16)}
    .cg-dd input{position:absolute;opacity:0;pointer-events:none}
    .cg-box{flex:none;width:1.65rem;height:1.65rem;border-radius:.55rem;border:2px solid rgba(255,255,255,.25);display:grid;place-items:center;transition:all .25s cubic-bezier(.3,1.5,.5,1)}
    .cg-box svg{width:1rem;height:1rem;stroke:#fff;stroke-width:3.5;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:24;stroke-dashoffset:24;transition:stroke-dashoffset .3s .08s}
    .cg-dd.is-on .cg-box,.cg-opt.is-on .cg-box{background:rgb(var(--theme-rgb,139,92,246));border-color:transparent;transform:scale(1.08)}
    .cg-dd.is-on .cg-box svg,.cg-opt.is-on .cg-box svg{stroke-dashoffset:0}
    .cg-dd b{display:block;font-weight:900;font-size:.98rem}
    .cg-dd small{display:block;font-size:.76rem;color:#9ca3af;margin-top:.1rem}
    .cg-found{margin-left:auto;flex:none;font-size:.72rem;font-weight:900;padding:.3rem .65rem;border-radius:999px;white-space:nowrap;background:rgba(255,255,255,.07);color:#9ca3af;transition:all .25s}
    .cg-found.has{background:rgba(251,191,36,.16);color:#fbbf24;animation:cg-pulse 2s ease-in-out infinite}
    @keyframes cg-pulse{50%{box-shadow:0 0 0 6px rgba(251,191,36,0)}0%{box-shadow:0 0 0 0 rgba(251,191,36,.4)}}

    /* мелкие опции */
    .cg-opts{display:flex;flex-wrap:wrap;gap:.45rem}
    .cg-opt{display:inline-flex;align-items:center;gap:.5rem;font-size:.78rem;font-weight:700;color:#d1d5db;padding:.4rem .75rem .4rem .5rem;border-radius:.75rem;cursor:pointer;user-select:none;
        border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);transition:all .2s}
    .cg-opt:hover{background:rgba(255,255,255,.09);color:#fff}
    .cg-opt.is-on{border-color:rgba(var(--theme-rgb,139,92,246),.5);color:#fff}
    .cg-opt input{position:absolute;opacity:0;pointer-events:none}
    .cg-opt .cg-box{width:1.1rem;height:1.1rem;border-radius:.35rem;border-width:1.5px}
    .cg-opt .cg-box svg{width:.7rem;height:.7rem}

    /* сегменты и чипы */
    .cg-seg{display:flex;flex-wrap:wrap;gap:.35rem}
    .cg-seg button,.cg-chip{font-size:.76rem;font-weight:700;padding:.4rem .75rem;border-radius:.7rem;cursor:pointer;color:#c4c8d0;
        border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);transition:all .18s}
    .cg-seg button:hover,.cg-chip:hover{background:rgba(255,255,255,.1);color:#fff;transform:translateY(-1px)}
    .cg-seg button.is-on,.cg-chip.is-on{background:rgba(var(--theme-rgb,139,92,246),.25);border-color:rgb(var(--theme-rgb,139,92,246));color:#fff}
    .cg-chip i{font-style:normal;opacity:.55;margin-left:.3rem;font-size:.68rem}
    .cg-chips{display:flex;flex-wrap:wrap;gap:.35rem;max-height:6.2rem;overflow-y:auto}
    .cg-select,.cg-ta{width:100%;font-size:.82rem;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:.8rem;padding:.6rem .8rem;outline:none;transition:border-color .2s}
    .cg-select:focus,.cg-ta:focus{border-color:rgba(var(--theme-rgb,139,92,246),.6)}
    .cg-select option{background:#17171f}
    .cg-ta{resize:vertical;min-height:3.4rem;margin-top:.45rem;font-family:inherit}
    .cg-two{display:grid;grid-template-columns:1fr 1fr;gap:.95rem}

    /* просмотр */
    .cg-tabs{position:relative;display:inline-flex;padding:.2rem;border-radius:.85rem;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
    .cg-tabs button{position:relative;z-index:1;font-size:.76rem;font-weight:800;padding:.4rem 1rem;color:#9ca3af;cursor:pointer;transition:color .2s}
    .cg-tabs button.is-on{color:#fff}
    .cg-tabs .cg-ind{position:absolute;top:.2rem;bottom:.2rem;left:.2rem;width:calc(50% - .2rem);border-radius:.65rem;background:rgba(var(--theme-rgb,139,92,246),.4);transition:transform .3s cubic-bezier(.3,1.3,.5,1)}
    .cg-tabs.is-text .cg-ind{transform:translateX(100%)}
    .cg-prev-head{display:flex;justify-content:space-between;align-items:center;gap:.6rem;flex-wrap:wrap}
    .cg-reset{font-size:.72rem;color:#a78bfa;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
    .cg-list{list-style:none;margin:0;padding:.35rem;border-radius:1rem;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07);max-height:15.5rem;overflow-y:auto;overscroll-behavior:contain}
    .cg-row{display:flex;align-items:center;gap:.6rem;padding:.42rem .6rem;border-radius:.65rem;cursor:pointer;font-size:.83rem;transition:background .15s,opacity .3s,transform .3s}
    .cg-row:hover{background:rgba(255,255,255,.06)}
    .cg-list.cg-enter .cg-row{animation:cg-in .38s both;animation-delay:calc(var(--i,0)*18ms)}
    @keyframes cg-in{from{opacity:0;transform:translateX(-12px)}}
    .cg-n{flex:none;width:1.9rem;text-align:right;font-size:.68rem;color:#6b7280;font-variant-numeric:tabular-nums}
    .cg-main{flex:1;min-width:0}
    .cg-t{display:block;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;position:relative;width:fit-content;max-width:100%}
    .cg-t::after{content:"";position:absolute;left:0;top:52%;height:2px;width:100%;background:#f87171;transform:scaleX(0);transform-origin:left;transition:transform .35s}
    .cg-m{display:block;font-size:.68rem;color:#6b7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cg-m .all{display:none}
    #cg-root.is-dd .cg-m .all{display:inline}
    #cg-root.is-dd .cg-m .own.has-all{display:none}
    .cg-bd{flex:none;font-size:.62rem;font-weight:900;padding:.15rem .45rem;border-radius:999px;background:rgba(251,191,36,.16);color:#fbbf24}
    .cg-bd.ghost{background:rgba(248,113,113,.14);color:#f87171}
    .cg-tick{flex:none;width:1.1rem;height:1.1rem;border-radius:50%;display:grid;place-items:center;background:rgb(var(--theme-rgb,139,92,246));transition:all .25s cubic-bezier(.3,1.5,.5,1)}
    .cg-tick::after{content:"✓";font-size:.65rem;font-weight:900;color:#fff}
    .cg-row.is-off{opacity:.42}
    .cg-row.is-off .cg-t::after{transform:scaleX(1)}
    .cg-row.is-off .cg-tick{background:transparent;border:1.5px solid rgba(255,255,255,.22)}
    .cg-row.is-off .cg-tick::after{content:""}
    .cg-empty{padding:2rem 1rem;text-align:center;color:#6b7280;font-size:.85rem}
    .cg-out{width:100%;height:15.5rem;resize:none;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;color:#e5e7eb;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08);border-radius:1rem;padding:.8rem 1rem;outline:none}
    .cg-pane{animation:cg-fade .25s}
    @keyframes cg-fade{from{opacity:0;transform:translateY(6px)}}

    /* низ */
    .cg-foot{display:flex;align-items:center;gap:.7rem;flex-wrap:wrap;padding:.9rem 1.5rem 1.2rem;border-top:1px solid rgba(255,255,255,.07);background:rgba(0,0,0,.18)}
    .cg-stats{flex:1 1 150px;font-size:.75rem;color:#9ca3af;line-height:1.45}
    .cg-stats b{color:#fff;font-weight:900;font-size:1rem;font-variant-numeric:tabular-nums}
    .cg-sec{font-size:.8rem;font-weight:800;padding:.7rem 1rem;border-radius:.9rem;cursor:pointer;color:#d1d5db;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);transition:all .2s}
    .cg-sec:hover{background:rgba(255,255,255,.12);color:#fff}
    .cg-copy{position:relative;display:inline-flex;align-items:center;gap:.5rem;font-weight:900;font-size:.9rem;padding:.8rem 1.6rem;border-radius:1rem;cursor:pointer;color:#fff;border:0;overflow:visible;
        background:linear-gradient(135deg,rgb(var(--theme-rgb,139,92,246)),#06b6d4);box-shadow:0 8px 26px rgba(var(--theme-rgb,139,92,246),.4);transition:transform .2s,box-shadow .2s,background .3s}
    .cg-copy:hover{transform:translateY(-2px) scale(1.03);box-shadow:0 12px 34px rgba(var(--theme-rgb,139,92,246),.55)}
    .cg-copy:active{transform:scale(.96)}
    .cg-copy.is-done{background:linear-gradient(135deg,#10b981,#22c55e);box-shadow:0 8px 26px rgba(16,185,129,.45)}
    .cg-copy.is-empty{opacity:.45;cursor:not-allowed;animation:cg-shake .4s}
    @keyframes cg-shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
    .cg-copy .ico{display:inline-grid;width:1.1rem;height:1.1rem}
    .cg-copy .ico>*{grid-area:1/1;transition:transform .3s,opacity .3s}
    .cg-copy .ico .ok{opacity:0;transform:scale(.3) rotate(-60deg)}
    .cg-copy.is-done .ico .cp{opacity:0;transform:scale(.3) rotate(60deg)}
    .cg-copy.is-done .ico .ok{opacity:1;transform:none}
    .cg-spark{position:absolute;left:50%;top:50%;width:7px;height:7px;border-radius:50%;pointer-events:none;background:var(--c);animation:cg-spark .75s ease-out forwards}
    @keyframes cg-spark{to{transform:translate(var(--x),var(--y)) scale(.2);opacity:0}}
    .cg-btn-copy-main{gap:.4rem}

    @media (max-width:640px){
        #cg-root{align-items:flex-end;padding:0}
        .cg-card{max-width:none;max-height:94vh;border-radius:1.6rem 1.6rem 0 0;transform:translateY(100%)}
        .cg-two{grid-template-columns:1fr}
        .cg-head,.cg-body,.cg-foot{padding-left:1rem;padding-right:1rem}
        .cg-copy{flex:1 1 100%;justify-content:center}
    }
    @media (prefers-reduced-motion:reduce){
        .cg-card,.cg-back,.cg-row,.cg-box,.cg-tick,.cg-ind,.cg-t::after{transition:none!important}
        .cg-card::before,.cg-found.has,.cg-list.cg-enter .cg-row,.cg-pane{animation:none!important}
    }`;
    document.head.appendChild(css);

    /* ---------- Каркас окна ---------- */
    const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
    const seg = (name, arr) => `<div class="cg-seg" data-seg="${name}">${arr.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>`;
    const opt = (k, t) => `<label class="cg-opt" data-opt="${k}"><input type="checkbox" data-k="${k}"><span class="cg-box">${CHECK}</span>${t}</label>`;

    function ensure() {
        if ($('cg-root')) return;
        const root = document.createElement('div');
        root.id = 'cg-root';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Копировать список игр');
        root.innerHTML = `
        <div class="cg-back" data-act="close"></div>
        <div class="cg-card" id="cg-card" tabindex="-1">
            <div class="cg-head">
                <div><h3>📋 Копировать список игр</h3><p>Соберите названия и отправьте в ChatGPT, Claude, Gemini — одним кликом</p></div>
                <button type="button" class="cg-x" data-act="close" aria-label="Закрыть">✕</button>
            </div>
            <div class="cg-body">
                <label class="cg-dd" id="cg-dd">
                    <input type="checkbox" data-k="dedupe">
                    <span class="cg-box">${CHECK}</span>
                    <span><b>Убрать повторки?</b><small id="cg-dd-sub">Одинаковые игры попадут в список только один раз</small></span>
                    <span class="cg-found" id="cg-found">—</span>
                </label>

                <div class="cg-opts">
                    ${opt('smart', '🧠 Умное сравнение (Deluxe, GOTY, Complete = та же игра)')}
                    ${opt('plat', '🎮 Добавить платформу')}
                    ${opt('year', '📅 Добавить год')}
                    <span id="cg-hid-wrap">${opt('hidden', '🙈 Включить скрытые')}</span>
                </div>

                <div><p class="cg-lbl">Платформы <span id="cg-plat-hint" style="text-transform:none;letter-spacing:0;font-weight:600"></span></p><div class="cg-chips" id="cg-plats"></div></div>

                <div class="cg-two">
                    <div><p class="cg-lbl">Формат</p>${seg('format', FORMATS)}</div>
                    <div><p class="cg-lbl">Порядок</p>${seg('sort', SORTS)}</div>
                </div>

                <div>
                    <p class="cg-lbl">Вступление для нейросети</p>
                    <select class="cg-select" id="cg-preset">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.l}</option>`).join('')}</select>
                    <textarea class="cg-ta" id="cg-custom" rows="2" placeholder="Ваш текст. {n} — подставит количество игр" style="display:none"></textarea>
                </div>

                <div>
                    <div class="cg-prev-head">
                        <div class="cg-tabs" id="cg-tabs"><span class="cg-ind"></span>
                            <button type="button" data-tab="list" class="is-on">Список</button><button type="button" data-tab="text">Текст</button></div>
                        <span class="cg-reset" id="cg-reset" data-act="reset" style="display:none">↺ сбросить ручной выбор</span>
                    </div>
                    <p style="font-size:.7rem;color:#6b7280;margin:.45rem 0" id="cg-tip">Нажмите на строку, чтобы убрать или вернуть игру вручную</p>
                    <div class="cg-pane" id="cg-pane"></div>
                </div>
            </div>
            <div class="cg-foot">
                <div class="cg-stats" id="cg-stats"></div>
                <button type="button" class="cg-sec" data-act="download">⬇ Файл</button>
                <button type="button" class="cg-copy" id="cg-copy" data-act="copy">
                    <span class="ico">
                        <svg class="cp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>
                        <svg class="ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
                    </span><span id="cg-copy-t">Копировать</span>
                </button>
            </div>
        </div>`;
        document.body.appendChild(root);

        root.addEventListener('click', onClick);
        root.addEventListener('change', onChange);
        root.addEventListener('input', e => {
            if (e.target.id === 'cg-custom') { S.custom = e.target.value; saveCfg(); paint(); }
        });
        document.addEventListener('keydown', e => {
            if (!root.classList.contains('is-open')) return;
            if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); doCopy(); }
        });
    }

    /* ---------- События ---------- */
    function onClick(e) {
        const t = e.target;
        const act = t.closest('[data-act]');
        if (act) {
            const a = act.dataset.act;
            if (a === 'close') return close();
            if (a === 'copy') return doCopy();
            if (a === 'download') return doDownload();
            if (a === 'reset') { manual.clear(); return paint(); }
        }
        const sg = t.closest('[data-seg] button');
        if (sg) { S[sg.parentElement.dataset.seg] = sg.dataset.v; saveCfg(); rebuild(); return; }
        const chip = t.closest('.cg-chip');
        if (chip) {
            const v = chip.dataset.p;
            if (v === '') plats.clear(); else if (plats.has(v)) plats.delete(v); else plats.add(v);
            return rebuild();
        }
        const tb = t.closest('[data-tab]');
        if (tb) { tab = tb.dataset.tab; return paintPane(true); }
        const row = t.closest('.cg-row');
        if (row) {
            const r = rows.find(x => x.id === row.dataset.id);
            if (r) { manual.set(r.id, kept(r) ? 'drop' : 'keep'); paint(); }
        }
    }

    function onChange(e) {
        const el = e.target;
        if (el.dataset.k) {
            S[el.dataset.k] = el.checked;
            saveCfg();
            if (el.dataset.k === 'dedupe' || el.dataset.k === 'plat' || el.dataset.k === 'year') { syncControls(); paint(); }
            else rebuild();
        } else if (el.id === 'cg-preset') {
            S.preset = el.value; saveCfg(); syncControls(); paint();
        }
    }

    /* ---------- Отрисовка ---------- */
    function syncControls() {
        const root = $('cg-root');
        root.querySelectorAll('input[data-k]').forEach(i => {
            i.checked = !!S[i.dataset.k];
            i.closest('.cg-dd,.cg-opt')?.classList.toggle('is-on', i.checked);
        });
        root.querySelectorAll('[data-seg]').forEach(g => g.querySelectorAll('button').forEach(b => b.classList.toggle('is-on', S[g.dataset.seg] === b.dataset.v)));
        $('cg-preset').value = S.preset;
        const ta = $('cg-custom');
        ta.style.display = S.preset === 'custom' ? '' : 'none';
        if (document.activeElement !== ta) ta.value = S.custom || '';
        root.classList.toggle('is-dd', !!S.dedupe);
        $('cg-hid-wrap').style.display = allGames().some(g => g && g.hidden) ? '' : 'none';
    }

    function renderChips() {
        const base = baseGames();
        const cnt = new Map();
        base.forEach(g => { const p = g.platform || 'Другое'; cnt.set(p, (cnt.get(p) || 0) + 1); });
        [...plats].forEach(p => { if (!cnt.has(p)) plats.delete(p); });
        const list = [...cnt.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'));
        $('cg-plats').innerHTML = `<button type="button" class="cg-chip${plats.size ? '' : ' is-on'}" data-p="">Все<i>${base.length}</i></button>` +
            list.map(([p, n]) => `<button type="button" class="cg-chip${plats.has(p) ? ' is-on' : ''}" data-p="${E(p)}">${E(p)}<i>${n}</i></button>`).join('');
        $('cg-plat-hint').textContent = plats.size ? `· выбрано ${plats.size}` : '';
    }

    function rebuild(animate) {
        buildRows();
        renderChips();
        syncControls();
        const pane = $('cg-pane');
        pane.dataset.built = '';
        paintPane(!!animate, true);
        paint();
    }

    function paintPane(animate, force) {
        const pane = $('cg-pane');
        $('cg-tabs').classList.toggle('is-text', tab === 'text');
        $('cg-tabs').querySelectorAll('button').forEach(b => b.classList.toggle('is-on', b.dataset.tab === tab));
        $('cg-tip').style.display = tab === 'list' ? '' : 'none';
        if (tab === 'text') {
            pane.innerHTML = '<textarea class="cg-out" id="cg-out" readonly spellcheck="false"></textarea>';
            $('cg-out').addEventListener('focus', e => e.target.select());
            if (animate) { pane.classList.remove('cg-pane'); void pane.offsetWidth; pane.classList.add('cg-pane'); }
            paint();
            return;
        }
        if (!rows.length) { pane.innerHTML = '<div class="cg-empty">Игр не найдено 🕳️<br>Добавьте диски или измените выбор платформ</div>'; return; }
        pane.innerHTML = `<ul class="cg-list${animate ? ' cg-enter' : ''}">` + rows.map((r, n) => {
            const dup = r.count > 1;
            const hasAll = r.first && r.all.length > 1;
            const meta = `<span class="own${hasAll ? ' has-all' : ''}">${E(r.plat)}</span>${hasAll ? `<span class="all">${r.all.map(E).join(' · ')}</span>` : ''}${r.year ? ' · ' + E(r.year) : ''}`;
            return `<li class="cg-row" data-id="${E(r.id)}" style="--i:${Math.min(n, 24)}">
                <span class="cg-n">${n + 1}</span>
                <span class="cg-main"><span class="cg-t">${E(r.title)}</span><span class="cg-m">${meta}</span></span>
                ${dup ? (r.first ? `<span class="cg-bd" title="Эта игра встречается ${r.count} р.">×${r.count}</span>` : '<span class="cg-bd ghost">повтор</span>') : ''}
                <span class="cg-tick"></span></li>`;
        }).join('') + '</ul>';
        paint();
    }

    function paint() {
        const root = $('cg-root');
        if (!root) return;
        const keptRows = rows.filter(kept);
        // строки списка
        root.querySelectorAll('.cg-row').forEach(el => {
            const r = rows.find(x => x.id === el.dataset.id);
            if (r) el.classList.toggle('is-off', !kept(r));
        });
        // повторки
        const groups = new Set(rows.filter(r => r.count > 1).map(r => r.key));
        const extra = rows.filter(r => !r.first).length;
        const found = $('cg-found');
        found.classList.toggle('has', extra > 0);
        found.textContent = extra ? `найдено: ${extra}` : 'повторов нет ✨';
        $('cg-dd-sub').textContent = extra
            ? (S.dedupe ? `Уберём ${extra} лишн. из ${groups.size} игр${S.smart ? '' : ' — включите «умное сравнение» для изданий'}` : `${groups.size} игр встречаются несколько раз — они подсвечены в списке`)
            : 'Одинаковые игры попадут в список только один раз';
        // текст и статистика
        const text = buildText(keptRows);
        const out = $('cg-out');
        if (out) out.value = text;
        const chars = text.length;
        const tokens = Math.round(chars / 3.6);
        $('cg-stats').innerHTML = `<b>${keptRows.length}</b> из ${rows.length} игр<br>${chars.toLocaleString('ru-RU')} симв. · ≈ ${tokens.toLocaleString('ru-RU')} токенов`;
        $('cg-reset').style.display = manual.size ? '' : 'none';
        $('cg-copy').classList.toggle('is-empty', !keptRows.length);
        root._text = text;
        root._count = keptRows.length;
    }

    /* ---------- Копирование ---------- */
    async function writeClipboard(text) {
        try {
            if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
        } catch (_) {}
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (_) {}
        ta.remove();
        return ok;
    }

    function burst(btn) {
        const colors = ['#fbbf24', '#22d3ee', '#a78bfa', '#34d399', '#f472b6', '#fff'];
        for (let i = 0; i < 16; i++) {
            const s = document.createElement('span');
            s.className = 'cg-spark';
            const a = (Math.PI * 2 * i) / 16 + Math.random() * .4, d = 46 + Math.random() * 36;
            s.style.setProperty('--x', Math.cos(a) * d + 'px');
            s.style.setProperty('--y', Math.sin(a) * d + 'px');
            s.style.setProperty('--c', colors[i % colors.length]);
            btn.appendChild(s);
            setTimeout(() => s.remove(), 800);
        }
    }

    let doneTimer = null;
    async function doCopy() {
        const root = $('cg-root'), btn = $('cg-copy');
        if (!root._count) {
            btn.classList.remove('is-empty'); void btn.offsetWidth; btn.classList.add('is-empty');
            toast('Список пуст — нечего копировать', 'error');
            return;
        }
        const ok = await writeClipboard(root._text);
        if (!ok) { toast('Не удалось скопировать. Откройте вкладку «Текст» и скопируйте вручную', 'error'); return; }
        btn.classList.add('is-done');
        $('cg-copy-t').textContent = 'Скопировано!';
        burst(btn);
        toast(`Скопировано игр: <b>${root._count}</b> 📋 Вставляйте в нейросеть`, 'success');
        clearTimeout(doneTimer);
        doneTimer = setTimeout(() => { btn.classList.remove('is-done'); $('cg-copy-t').textContent = 'Копировать'; }, 2200);
    }

    function doDownload() {
        const root = $('cg-root');
        if (!root._count) { toast('Список пуст', 'error'); return; }
        const ext = S.format === 'json' ? 'json' : 'txt';
        const blob = new Blob([root._text], { type: ext === 'json' ? 'application/json' : 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mirvel-games-${new Date().toISOString().slice(0, 10)}.${ext}`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('Файл сохранён ⬇', 'success');
    }

    /* ---------- Открыть / закрыть ---------- */
    function open() {
        ensure();
        clearTimeout(closeTimer);
        S = loadCfg();
        manual.clear(); plats.clear(); tab = 'list';
        lastFocus = document.activeElement;
        const root = $('cg-root');
        root.classList.add('is-mounted');
        document.body.classList.add('cg-lock');
        rebuild(true);
        requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('is-open'); $('cg-card').focus({ preventScroll: true }); }));
    }

    function close() {
        const root = $('cg-root');
        if (!root) return;
        root.classList.remove('is-open');
        document.body.classList.remove('cg-lock');
        closeTimer = setTimeout(() => root.classList.remove('is-mounted'), 320);
        try { lastFocus?.focus?.({ preventScroll: true }); } catch (_) {}
    }

    window.openCopyGames = open;

    /* ---------- Кнопка на странице «Игры» ---------- */
    function addButton() {
        const sec = $('games');
        if (!sec || $('mh-copy-games-btn')) return;
        const viewBtn = $('game-view-btn');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'mh-copy-games-btn';
        btn.className = viewBtn ? viewBtn.className : 'mh-btn';
        btn.title = 'Скопировать названия игр списком (например, для нейросети)';
        btn.textContent = '📋 Список для нейросети';
        btn.addEventListener('click', open);
        if (viewBtn) viewBtn.insertAdjacentElement('beforebegin', btn);
        else (sec.firstElementChild || sec).appendChild(btn);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
} catch (err) { console.error('[MIRVEL] 35-copy-games.js', err); }

;/* 36-tierlist.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const save = () => { try { persistData(); } catch (_) {} };
    const imgSrc = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };

    const COLORS = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e', '#06b6d4', '#6366f1', '#d946ef'];
    const mkTiers = labels => labels.map((t, i) => ({ id: uid() + i, label: t, color: COLORS[i % COLORS.length] }));
    const lists = () => { if (!Array.isArray(data.tierLists)) data.tierLists = []; return data.tierLists; };
    const L = () => lists().find(l => l.id === data.tierActive) || lists()[0];
    const fg = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) > 150 ? '#111' : '#fff'; };
    const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

    let tab = 'games', q = '', addOpen = false;
    const pick = new Set();

    /* ---------- Предметы ---------- */
    const platCode = p => { const m = (window.mhGamePlat?.PLATFORMS || []).find(x => x[0] === p); return m ? m[1] : String(p || '').slice(0, 5).toUpperCase(); };
    function info(it) {
        if (it.src === 'custom') return { t: it.t, sub: it.sub, img: it.img };
        const o = (data[it.src] || []).find(x => String(x.id) === String(it.ref));
        return o ? { t: o.title, sub: it.src === 'games' ? o.platform : o.artist, img: o.img, plat: it.src === 'games' ? platCode(o.platform) : '' } : null;
    }
    const SIZES = [60, 76, 92, 112, 136];
    const SIZE_NAMES = ['Очень мелко', 'Мелко', 'Стандарт', 'Крупно', 'Очень крупно'];
    let dedupe = data.tierDedupe !== false;
    const newIds = new Set();
    const normT = t => String(t || '').replace(/[™®©℠]/g, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '');
    const keyOf = it => { const i = info(it); if (!i) return ''; return it.src === 'games' ? normT(i.t) : normT((i.sub || '') + '|' + i.t); };
    /* Платформа на карточке: «авто» — только у игр-повторок (одно название на разных платформах), чтобы их можно было различить */
    const PLAT_MODES = ['auto', 'all', 'off'], PLAT_LBL = { auto: 'авто', all: 'все', off: 'выкл' };
    const platMode = l => l?.plat === false ? 'off' : l?.plat === true ? 'all' : (PLAT_MODES.includes(l?.plat) ? l.plat : 'auto');
    const dupKeysOf = l => { const c = new Map(); (l?.items || []).forEach(x => { if (x.src !== 'games') return; const k = keyOf(x); if (k) c.set(k, (c.get(k) || 0) + 1); }); return new Set([...c].filter(([, n]) => n > 1).map(([k]) => k)); };
    let platDup = new Set();
    const showPlat = (l, it) => { const m = platMode(l); return m === 'all' || (m === 'auto' && platDup.has(keyOf(it))); };
    const uniq = arr => { const seen = new Set(); return arr.filter(a => { const k = keyOf(a); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; }); };
    const GROUPS = ['PlayStation', 'Xbox', 'Nintendo', 'Sega', 'Steam', 'Epic Games', 'GOG', 'PC (диск)', 'Другое'];
    const groupOf = p => {
        p = String(p || '');
        if (/^(PlayStation|PS\d|PS\b|PSP)/i.test(p)) return 'PlayStation';
        if (/^Xbox/i.test(p)) return 'Xbox';
        if (/^(Nintendo|SNES|Game Boy)/i.test(p)) return 'Nintendo';
        if (/^Sega/i.test(p)) return 'Sega';
        if (/^Steam/i.test(p)) return 'Steam';
        if (/^Epic/i.test(p)) return 'Epic Games';
        if (/^GOG/i.test(p)) return 'GOG';
        if (/^PC/i.test(p)) return 'PC (диск)';
        return 'Другое';
    };

    // новые карточки встают в начало списка (в «Не размещено» они сверху)
    function addItems(l, arr) {
        const fresh = [];
        arr.forEach(a => {
            const all = [...fresh, ...l.items];
            if (a.src !== 'custom' && all.some(x => x.src === a.src && String(x.ref) === String(a.ref))) return;
            if (a.src === 'custom' && a.key && all.some(x => x.key === a.key)) return;
            fresh.push({ id: uid(), tier: '', ...a });
        });
        l.items = [...fresh, ...l.items];
        fresh.forEach(x => newIds.add(x.id));
        return fresh.length;
    }
    const fromCollection = (src, o) => ({ src, ref: o.id });
    const allMusic = () => [...(data.cds || []).map(o => ['cds', o]), ...(data.vinyls || []).map(o => ['vinyls', o])];

    function createList(name, kind, dd) {
        const l = { id: uid(), name: name || 'Мой тир-лист', shape: kind === 'games' ? 'pt' : 'sq', caps: false, sz: 3, tiers: mkTiers(['S', 'A', 'B', 'C', 'D', 'F']), items: [] };
        const fix = a => (dd ? uniq(a) : a);
        if (kind === 'games') addItems(l, fix((data.games || []).map(o => fromCollection('games', o))));
        if (kind === 'music') addItems(l, fix(allMusic().map(([s, o]) => fromCollection(s, o))));
        newIds.clear();
        lists().push(l); data.tierActive = l.id; save();
        return l;
    }

    /* ---------- Каркас страницы ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #tiers{--tl-s:92px}
    .tl-bar{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;padding:.8rem 1rem;border-radius:1.2rem;margin:1rem 0}
    .tl-bar .sp{flex:1}
    .tl-sel,.tl-in{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:.8rem;padding:.55rem .8rem;font-size:.85rem;outline:none;min-width:0}
    .tl-sel option{background:#17171f}
    .tl-in:focus,.tl-sel:focus{border-color:rgb(var(--theme-rgb,139,92,246))}
    .tl-b{font-size:.78rem;font-weight:800;padding:.55rem .9rem;border-radius:.8rem;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#d1d5db;cursor:pointer;transition:all .18s;white-space:nowrap}
    .tl-b:hover{background:rgba(255,255,255,.12);color:#fff;transform:translateY(-1px)}
    .tl-b.on{background:rgba(var(--theme-rgb,139,92,246),.3);border-color:rgb(var(--theme-rgb,139,92,246));color:#fff}
    .tl-b.main{background:linear-gradient(135deg,rgb(var(--theme-rgb,139,92,246)),#06b6d4);border:0;color:#fff}
    .tl-new{display:none;gap:.5rem;flex-wrap:wrap;align-items:center;width:100%;padding-top:.4rem;animation:tl-in .3s}
    .tl-new.open{display:flex}
    @keyframes tl-in{from{opacity:0;transform:translateY(-6px)}}
    .tl-board{border-radius:1.2rem;overflow:hidden;border:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.25)}
    .tl-row{display:flex;border-bottom:2px solid #0b0b10;min-height:calc(var(--tl-s)*var(--tl-r,1) + 14px)}
    .tl-row:last-child{border-bottom:0}
    .tl-lab{position:relative;flex:none;width:6.2rem;display:flex;align-items:center;justify-content:center;padding:.4rem}
    .tl-lab-in{width:100%;background:transparent;border:0;outline:0;text-align:center;font-weight:900;font-size:1.25rem;color:inherit;word-break:break-word}
    .tl-ctl{position:absolute;inset:auto 0 3px 0;display:flex;justify-content:center;gap:2px;opacity:0;transition:opacity .2s}
    .tl-lab:hover .tl-ctl,.tl-lab:focus-within .tl-ctl{opacity:1}
    @media (hover:none){.tl-ctl{opacity:.85}}
    .tl-ctl button,.tl-ctl label{width:1.3rem;height:1.3rem;font-size:.65rem;border-radius:.4rem;background:rgba(0,0,0,.4);color:#fff;cursor:pointer;display:grid;place-items:center;border:0}
    .tl-ctl input{position:absolute;opacity:0;width:0;height:0}
    .tl-zone{flex:1;display:flex;flex-wrap:wrap;align-content:flex-start;gap:5px;padding:7px;min-width:0;transition:background .2s,box-shadow .2s}
    .tl-zone.is-over{background:rgba(var(--theme-rgb,139,92,246),.16);box-shadow:inset 0 0 0 2px rgba(var(--theme-rgb,139,92,246),.7)}
    .tl-tile{position:relative;flex:none;width:var(--tl-s);height:calc(var(--tl-s)*var(--tl-r,1));border-radius:.55rem;overflow:hidden;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;background:#1a1a24;box-shadow:0 2px 8px rgba(0,0,0,.4);transition:transform .15s,box-shadow .15s}
    .tl-tile:hover{transform:translateY(-3px) scale(1.04);box-shadow:0 8px 20px rgba(0,0,0,.55);z-index:2}
    .tl-tile.is-drag{opacity:.25}
    .tl-tile.tl-pop{animation:tl-pop .4s cubic-bezier(.3,1.6,.5,1)}
    @keyframes tl-pop{from{transform:scale(.6);opacity:0}}
    .tl-tile img,.tl-fb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
    .tl-fb{display:flex;align-items:center;justify-content:center;text-align:center;padding:.3rem;font-size:.68rem;font-weight:800;line-height:1.15;color:#fff;overflow:hidden}
    .tl-cap{position:absolute;left:0;right:0;bottom:0;padding:.9rem .3rem .25rem;font-size:.6rem;font-weight:700;line-height:1.1;text-align:center;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.85));opacity:0;transition:opacity .2s;pointer-events:none;overflow:hidden;max-height:60%}
    .tl-tile:hover .tl-cap,#tiers.tl-caps .tl-cap{opacity:1}
    .tl-x{position:absolute;top:2px;right:2px;width:1.2rem;height:1.2rem;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:.6rem;cursor:pointer;opacity:0;transition:opacity .15s}
    .tl-tile:hover .tl-x{opacity:1}
    .tl-ghost{position:fixed;z-index:90;pointer-events:none;transform:translate(-50%,-50%) scale(1.1) rotate(4deg);box-shadow:0 18px 40px rgba(0,0,0,.6);opacity:.95}
    .tl-ins{flex:none;width:4px;height:calc(var(--tl-s)*var(--tl-r,1));border-radius:2px;background:rgb(var(--theme-rgb,139,92,246));box-shadow:0 0 12px rgb(var(--theme-rgb,139,92,246));animation:tl-in .15s}
    body.tl-dragging,body.tl-dragging *{cursor:grabbing!important}
    .tl-pool{border-radius:1.2rem;margin-top:1.2rem;overflow:hidden}
    .tl-pool .tl-zone{min-height:calc(var(--tl-s)*var(--tl-r,1) + 20px)}
    .tl-ph{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;padding:.8rem 1rem;border-bottom:1px solid rgba(255,255,255,.07)}
    .tl-ph b{font-weight:900}
    .tl-tabs{display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.9rem}
    .tl-cands{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px;max-height:19rem;overflow-y:auto;margin:.8rem 0;padding:2px}
    .tl-cand{position:relative;aspect-ratio:3/4;border-radius:.5rem;overflow:hidden;cursor:pointer;background:#1a1a24;outline:2px solid transparent;transition:all .15s}
    .tl-cand:hover{transform:scale(1.05)}
    .tl-cand.sel{outline-color:rgb(var(--theme-rgb,139,92,246));transform:scale(.94)}
    .tl-cand.sel::after{content:"✓";position:absolute;top:3px;right:3px;width:1.1rem;height:1.1rem;border-radius:50%;background:rgb(var(--theme-rgb,139,92,246));display:grid;place-items:center;font-size:.65rem;font-weight:900}
    .tl-row2{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-top:.6rem}
    .tl-hint{font-size:.75rem;color:#9ca3af;margin-top:.5rem;line-height:1.5}
    .tl-empty{padding:1.2rem;color:#6b7280;font-size:.85rem;width:100%;text-align:center}
    .tl-add{padding:1.1rem 1.2rem;border-radius:1.2rem}
    .tl-addwrap{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .5s cubic-bezier(.25,1,.35,1),opacity .35s}
    .tl-addwrap.open{grid-template-rows:1fr;opacity:1;margin-bottom:1.2rem}
    .tl-addwrap>div{min-height:0;overflow:hidden}
    .tl-seg{display:inline-flex;gap:2px;padding:2px;border-radius:.9rem;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
    .tl-seg .tl-b{border:0;padding:.4rem .75rem;background:transparent}
    .tl-seg .tl-b.on{background:rgba(var(--theme-rgb,139,92,246),.45)}
    .tl-b.danger{background:rgba(239,68,68,.3);border-color:#ef4444;color:#fff}
    .tl-ask{display:inline-flex;gap:.4rem;align-items:center;font-size:.8rem;font-weight:700;animation:tl-in .25s}
    .tl-cand img,.tl-ed-th img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .tl-mine{display:flex;flex-direction:column;gap:.6rem;max-height:26rem;overflow-y:auto;padding:2px}
    .tl-ed{display:flex;flex-wrap:wrap;gap:.7rem;align-items:flex-start;padding:.7rem;border-radius:1rem;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
    .tl-ed.flash{animation:tl-flash 1.8s}
    @keyframes tl-flash{0%,60%{box-shadow:0 0 0 2px rgb(var(--theme-rgb,139,92,246)),0 0 24px rgba(var(--theme-rgb,139,92,246),.5)}}
    .tl-ed-img{position:relative;flex:none;width:68px;height:68px;border-radius:.6rem;overflow:hidden;cursor:pointer;background:#1a1a24}
    .tl-ed-th{position:relative;display:block;width:100%;height:100%}
    .tl-ed-img i{position:absolute;right:2px;bottom:2px;font-style:normal;font-size:.7rem;background:rgba(0,0,0,.65);border-radius:.4rem;padding:1px 4px}
    .tl-ed-f{flex:1;min-width:150px;display:flex;flex-direction:column;gap:.4rem}
    .tl-ed-b{display:flex;gap:.4rem;flex-wrap:wrap}
    .tl-ed-res{flex-basis:100%;display:flex;flex-direction:column;gap:.5rem}
    .tl-ed-res:empty{display:none}
    .tl-picks{display:flex;flex-wrap:wrap;gap:.4rem}
    .tl-pk{width:64px;height:64px;border-radius:.5rem;overflow:hidden;border:2px solid transparent;cursor:pointer;padding:0;background:#1a1a24;transition:all .15s}
    .tl-pk:hover{border-color:rgb(var(--theme-rgb,139,92,246));transform:scale(1.08)}
    .tl-pk.busy{opacity:.4}
    .tl-pk img{width:100%;height:100%;object-fit:cover}
    @media (max-width:640px){.tl-lab{width:4.2rem}.tl-lab-in{font-size:1rem}}
    @media (prefers-reduced-motion:reduce){.tl-tile,.tl-zone,.tl-cap{transition:none!important}.tl-tile.tl-pop,.tl-new,.tl-ed.flash{animation:none!important}.tl-addwrap{transition:none!important}}`;
    document.head.appendChild(css);

    /* ---------- Редизайн (v3): перекрывает базовые стили выше ---------- */
    const css3 = document.createElement('style');
    css3.textContent = `
    #tiers{--tl-ink:rgb(var(--theme-rgb,139,92,246))}
    .tl-hero{display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;flex-wrap:wrap}
    .tl-hero h2{font-family:'Unbounded','Inter',system-ui,sans-serif;font-weight:800;letter-spacing:-.01em;background:linear-gradient(120deg,#fff 30%,var(--tl-ink));-webkit-background-clip:text;background-clip:text;color:transparent}
    .tl-bar{position:relative;gap:.55rem;padding:.7rem .8rem;border-radius:1.4rem;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.09);box-shadow:0 10px 30px rgba(0,0,0,.25)}
    .tl-b{border-radius:999px;padding:.5rem 1rem;font-weight:700;letter-spacing:.01em}
    .tl-b.main{box-shadow:0 6px 18px rgba(var(--theme-rgb,139,92,246),.35)}
    .tl-sel,.tl-in{border-radius:999px;padding:.5rem 1rem}
    .tl-seg{border-radius:999px}
    .tl-seg .tl-b{padding:.35rem .7rem}

    .tl-sum{display:flex;align-items:center;gap:.9rem 1.2rem;flex-wrap:wrap;margin:.2rem 0 1rem;padding:.8rem 1rem;border-radius:1.2rem;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07)}
    .tl-sum-t{font-size:.85rem;color:#9ca3af;white-space:nowrap}
    .tl-sum-t b{font-size:1.35rem;font-weight:900;color:#fff;margin-right:.15rem}
    .tl-prog{flex:1 1 160px;min-width:120px;height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
    .tl-prog i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--tl-ink),#22d3ee);transition:width .6s cubic-bezier(.25,1,.35,1)}
    .tl-chips{display:flex;gap:.35rem;flex-wrap:wrap}
    .tl-chip{display:inline-flex;align-items:center;gap:.35rem;padding:.2rem .6rem .2rem .25rem;border-radius:99px;background:rgba(255,255,255,.05);font-size:.75rem;font-weight:800;color:#d1d5db}
    .tl-chip u{text-decoration:none;display:grid;place-items:center;min-width:1.35rem;height:1.35rem;padding:0 .3rem;border-radius:99px;font-size:.7rem;font-weight:900}

    .tl-board{display:flex;flex-direction:column;gap:.6rem;border:0;background:transparent;border-radius:0;overflow:visible}
    .tl-row{--tc:#6366f1;position:relative;border:1px solid color-mix(in srgb,var(--tc) 28%,transparent);border-radius:1.3rem;overflow:hidden;background:linear-gradient(90deg,color-mix(in srgb,var(--tc) 14%,#0f0f16),color-mix(in srgb,var(--tc) 4%,#0c0c12) 70%);box-shadow:0 8px 24px rgba(0,0,0,.28);transition:border-color .25s,box-shadow .25s}
    .tl-row:last-child{border-bottom:1px solid color-mix(in srgb,var(--tc) 28%,transparent)}
    .tl-row:hover{border-color:color-mix(in srgb,var(--tc) 55%,transparent)}
    .tl-lab{width:6.6rem;background:linear-gradient(160deg,color-mix(in srgb,var(--tc) 100%,#fff 22%),var(--tc) 45%,color-mix(in srgb,var(--tc) 72%,#000));box-shadow:6px 0 28px -6px color-mix(in srgb,var(--tc) 60%,transparent);text-shadow:0 2px 10px rgba(0,0,0,.25)}
    .tl-lab::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 20% 0%,rgba(255,255,255,.28),transparent 55%);pointer-events:none}
    .tl-lab-in{position:relative;z-index:1;font-family:'Unbounded','Inter',system-ui,sans-serif;font-weight:800;font-size:1.7rem}
    .tl-ctl{z-index:2}
    .tl-ctl button,.tl-ctl label{border-radius:99px;background:rgba(0,0,0,.45);backdrop-filter:blur(4px)}
    .tl-zone{gap:7px;padding:9px 10px}
    .tl-row .tl-zone:empty::before{content:"Перетащите карточки сюда";align-self:center;margin:auto;padding:.4rem 1rem;font-size:.75rem;font-weight:700;color:color-mix(in srgb,var(--tc) 55%,#9ca3af);opacity:.55}
    .tl-zone.is-over{background:color-mix(in srgb,var(--tc,#8b5cf6) 22%,transparent);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--tc,#8b5cf6) 80%,transparent)}
    .tl-tile{border-radius:.85rem;box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.08)}
    .tl-tile:hover{box-shadow:0 14px 28px rgba(0,0,0,.6),0 0 0 2px color-mix(in srgb,var(--tc,#fff) 70%,#fff)}
    .tl-cap{padding:1.2rem .35rem .3rem;font-size:.62rem}
    .tl-x{backdrop-filter:blur(4px)}
    .tl-plat{position:absolute;left:4px;top:4px;max-width:calc(100% - 8px);padding:2px 6px;border-radius:99px;font-size:.55rem;font-weight:900;letter-spacing:.04em;line-height:1.2;color:#fff;background:rgba(0,0,0,.62);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.18);pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tl-pool{border-radius:1.4rem;border:1.5px dashed rgba(255,255,255,.16);background:rgba(255,255,255,.02)}
    .tl-pool .tl-ph{background:rgba(255,255,255,.03)}
    .tl-add{border-radius:1.4rem}
    @media (max-width:640px){.tl-lab{width:4.4rem}.tl-lab-in{font-size:1.15rem}.tl-sum{padding:.7rem .8rem}}
    /* название тира: перенос по строкам, шрифт уменьшается с длиной */
    .tl-lab{padding-top:1.5rem}
    textarea.tl-lab-in{resize:none;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;line-height:1.15;display:block;min-height:1.2em;padding:0}
    .tl-lab-in[data-len="2"]{font-size:1.25rem}.tl-lab-in[data-len="3"]{font-size:.95rem}.tl-lab-in[data-len="4"]{font-size:.8rem}
    @media (max-width:640px){.tl-lab-in[data-len="2"]{font-size:.95rem}.tl-lab-in[data-len="3"]{font-size:.8rem}.tl-lab-in[data-len="4"]{font-size:.7rem}}
    /* сворачивание тира */
    .tl-tb{position:absolute;top:3px;left:50%;transform:translateX(-50%);z-index:3;display:flex;gap:3px}
    .tl-eye.is-off{opacity:1;background:rgba(220,38,38,.55)}
    .tl-row.is-nopng .tl-zone,.tl-row.is-nopng .tl-foldinfo{opacity:.45}
    .tl-fold{width:1.6rem;height:1.2rem;display:grid;place-items:center;border:0;border-radius:99px;background:rgba(0,0,0,.35);color:#fff;font-size:.7rem;cursor:pointer;opacity:.8;transition:opacity .15s,background .15s}
    .tl-fold:hover,.tl-fold:focus-visible{opacity:1;background:rgba(0,0,0,.6)}
    .tl-foldinfo{display:none;flex:1;align-items:center;min-width:0;padding:.5rem .9rem;border:0;background:transparent;color:#9ca3af;font-size:.78rem;font-weight:700;text-align:left;cursor:pointer}
    .tl-foldinfo:hover{color:#fff}
    .tl-row.is-folded{min-height:0}
    .tl-row.is-folded .tl-zone{display:none}
    .tl-row.is-folded .tl-foldinfo{display:flex}
    .tl-row.is-folded .tl-lab{padding-top:1.5rem;padding-bottom:.4rem}
    .tl-row.is-folded .tl-ctl{display:none}`;
    document.head.appendChild(css3);

    const main = $('main') || document.querySelector('main');
    const sec = document.createElement('section');
    sec.id = 'tiers';
    sec.className = 'page hidden';
    sec.innerHTML = `
        <div class="tl-hero"><div>
            <h2 class="text-4xl font-bold">Тир-листы 🏅</h2>
            <p class="text-gray-500">Расставляйте игры и музыку по рангам — перетаскивайте карточки в нужный тир</p>
        </div></div>
        <div class="tl-bar glass no-hover">
            <span id="tl-namebox"></span>
            <button class="tl-b main" data-a="new">＋ Новый</button>
            <span id="tl-acts"></span>
            <span class="sp"></span>
            <button class="tl-b main" data-a="toggleadd">＋ Добавить игры / музыку</button>
            <button class="tl-b" data-a="mycards">✏️ Мои карточки</button>
            <button class="tl-b" data-a="shape" id="tl-shape"></button>
            <button class="tl-b" data-a="caps" id="tl-caps">🏷️ Подписи</button>
            <button class="tl-b" data-a="plat" id="tl-plat">🎮 Платформа</button>
            <span id="tl-sizebox" style="display:inline-flex;align-items:center;gap:.4rem;white-space:nowrap"><span class="tl-hint" style="margin:0">Размер</span><span class="tl-seg" id="tl-szg"></span></span>
            <button class="tl-b main" data-a="export">🖼️ Скачать PNG</button>
            <div class="tl-new" id="tl-new">
                <input class="tl-in" id="tl-nname" placeholder="Название, например «Топ игр»" maxlength="60" style="flex:1;min-width:160px">
                <select class="tl-sel" id="tl-nkind"><option value="games">🎮 Все мои игры</option><option value="music">🎵 Вся моя музыка (CD + винил)</option><option value="empty">Пустой (добавлю сам)</option></select>
                <label class="tl-hint" style="margin:0;display:flex;gap:.4rem;align-items:center;cursor:pointer"><input type="checkbox" id="tl-ndd" checked> 🧹 Убрать повторки</label>
                <button class="tl-b main" data-a="create">Создать</button>
            </div>
        </div>
        <div class="tl-addwrap" id="tl-addp"><div id="tl-addin"></div></div>
        <div id="tl-body"></div>`;
    main.appendChild(sec);
    if (!VALID_PAGES.includes('tiers')) VALID_PAGES.push('tiers');
    PAGE_TITLES.tiers = 'Тир-листы';
    const navGames = $('nav-games');
    if (navGames) {
        const nb = document.createElement('button');
        nb.type = 'button'; nb.id = 'nav-tiers'; nb.className = 'nav-btn';
        nb.setAttribute('onclick', "showPage('tiers')");
        nb.innerHTML = '<span class="nav-ico" aria-hidden="true">🏅</span><span>Тир-листы</span>';
        (navGames.nextElementSibling ? navGames.parentElement.insertBefore(nb, navGames.nextElementSibling) : navGames.parentElement.appendChild(nb));
    }
    const origShow = window.showPage;
    window.showPage = function (id, o) { const r = origShow.apply(this, arguments); if (id === 'tiers') render(); return r; };

    /* ---------- Отрисовка ---------- */
    function tileHTML(it, pop) {
        const i = info(it); if (!i) return '';
        const src = imgSrc(i.img), h = hue(i.t);
        return `<div class="tl-tile${pop ? ' tl-pop' : ''}" data-id="${it.id}" title="${E(i.t)}${i.sub ? ' — ' + E(i.sub) : ''}">
            <div class="tl-fb" style="background:linear-gradient(135deg,hsl(${h} 55% 38%),hsl(${(h + 50) % 360} 55% 20%))">${E(i.t)}</div>
            ${src ? `<img src="${E(src)}" alt="" draggable="false" loading="lazy" onerror="this.remove()">` : ''}
            ${i.plat && showPlat(L(), it) ? `<span class="tl-plat">${E(i.plat)}</span>` : ''}<span class="tl-cap">${E(i.t)}</span><button class="tl-x" data-a="rm" title="Убрать из тир-листа">✕</button></div>`;
    }

    let popId = null, renaming = false, delAsk = false, addT = 0, aq = '', hiddenDup = 0;
    const pg = new Set();
    const thumb = x => { const s = imgSrc(x.img), h = hue(x.t); return `<div class="tl-fb" style="background:linear-gradient(135deg,hsl(${h} 55% 38%),hsl(${(h + 50) % 360} 55% 20%))">${E(x.t)}</div>${s ? `<img src="${E(s)}" alt="" onerror="this.remove()">` : ''}`; };

    function renderBar() {
        const l = L(), box = $('tl-namebox'), acts = $('tl-acts');
        if (renaming && l) {
            box.innerHTML = `<input class="tl-in" id="tl-rn" value="${E(l.name)}" maxlength="60" style="min-width:210px;font-weight:800" aria-label="Название тир-листа">`;
            const i = $('tl-rn'); i.focus(); i.select();
            let done = false;
            const fin = ok => { if (done) return; done = true; renaming = false; if (ok && i.value.trim()) { l.name = i.value.trim().slice(0, 60); save(); } renderBar(); };
            i.addEventListener('keydown', e => { if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); });
            i.addEventListener('blur', () => fin(true));
        } else {
            box.innerHTML = `<select class="tl-sel" id="tl-sel" aria-label="Тир-лист">${lists().map(x => `<option value="${x.id}"${l && x.id === l.id ? ' selected' : ''}>${E(x.name)}</option>`).join('') || '<option>— нет тир-листов —</option>'}</select>`;
        }
        acts.innerHTML = !l ? '' : delAsk
            ? `<span class="tl-ask">Удалить «${E(l.name)}»? <button class="tl-b danger" data-a="delyes">Да</button><button class="tl-b" data-a="delno">Нет</button></span>`
            : `<button class="tl-b${renaming ? ' on' : ''}" data-a="rename" title="Переименовать">✎</button><button class="tl-b" data-a="delete" title="Удалить тир-лист">🗑</button>`;
    }

    /* Название тира переносится по строкам (textarea), а размер шрифта подбирается по длине: «Привет / Я шакал» */
    const labLen = lab => { const n = String(lab || '').length; return n <= 3 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4; };
    function fitLabel(el) { if (!el) return; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
    function fitLabels() { sec.querySelectorAll('textarea.tl-lab-in').forEach(fitLabel); }

    function render() {
        renderBar();
        const l = L();
        const body = $('tl-body');
        sec.classList.toggle('tl-nolist', !l);
        if (!l) {
            body.innerHTML = `<div class="glass no-hover" style="padding:2.5rem;border-radius:1.4rem;text-align:center">
                <p style="font-size:3rem">🏅</p><p style="font-weight:900;font-size:1.2rem;margin:.4rem 0">Создайте первый тир-лист</p>
                <p class="tl-hint">Можно сразу загрузить все ваши игры или музыку и расставить по рангам.</p>
                <div class="tl-row2" style="justify-content:center"><button class="tl-b main" data-a="quick-games">🎮 Тир-лист по моим играм</button><button class="tl-b" data-a="quick-music">🎵 По моей музыке</button><button class="tl-b" data-a="toggleadd">✏️ Пустой + свои карточки</button></div>
                <p class="tl-hint" style="margin-top:1rem">Кнопка «Добавить игры / музыку» открывает панель: платформы, «Убрать повторки?», свои картинки, Spotify и вкладка «✏️ Мои карточки» для правки названий и обложек.</p></div>`;
            return;
        }
        data.tierActive = l.id;
        if (!l.sz) l.sz = SIZES.reduce((b, v, i) => Math.abs(v - (l.size || 92)) < Math.abs(SIZES[b] - (l.size || 92)) ? i : b, 0) + 1;
        sec.classList.toggle('tl-caps', !!l.caps);
        platDup = dupKeysOf(l);
        sec.style.setProperty('--tl-s', SIZES[l.sz - 1] + 'px');
        sec.style.setProperty('--tl-r', l.shape === 'pt' ? 1.33 : 1);
        $('tl-shape').textContent = l.shape === 'pt' ? '▯ Портрет' : '▢ Квадрат';
        $('tl-caps').classList.toggle('on', !!l.caps);
        const pm = platMode(l), pb = $('tl-plat');
        pb.classList.toggle('on', pm !== 'off'); pb.textContent = '🎮 Платформа: ' + PLAT_LBL[pm];
        pb.title = 'Авто — плашка только у игр-повторок (одна игра на разных платформах). Все — у каждой игры. Выкл — скрыта.';
        $('tl-szg').innerHTML = SIZE_NAMES.map((n, i) => `<button class="tl-b${l.sz === i + 1 ? ' on' : ''}" data-a="size" data-v="${i + 1}" title="${n}${i === 2 ? ' (по умолчанию)' : ''}">${i + 1}</button>`).join('');
        const pop = id => popId === id || newIds.has(id);
        const pool = l.items.filter(x => !x.tier && (!q || (info(x)?.t || '').toLowerCase().includes(q.toLowerCase())));
        const poolAll = l.items.filter(x => !x.tier).length;
        const total = l.items.length, placed = total - poolAll, pct = total ? Math.round(placed / total * 100) : 0;
        body.innerHTML = `
        ${total ? `<div class="tl-sum"><div class="tl-sum-t"><b>${placed}</b> из ${total} размещено</div>
            <div class="tl-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
            <div class="tl-chips">${l.tiers.map(t => `<span class="tl-chip"><u style="background:${t.color};color:${fg(t.color)}">${E(t.label.slice(0, 3))}</u>${l.items.filter(x => x.tier === t.id).length}</span>`).join('')}</div></div>` : ''}
        <div class="tl-board">${l.tiers.map(t => `
            <div class="tl-row${t.fold ? ' is-folded' : ''}${t.hide ? ' is-nopng' : ''}" data-tid="${t.id}" style="--tc:${t.color}">
                <div class="tl-lab" style="color:${fg(t.color)}">
                    <div class="tl-tb"><button type="button" class="tl-fold" data-a="fold" aria-expanded="${!t.fold}" title="${t.fold ? 'Развернуть' : 'Свернуть'}">${t.fold ? '▸' : '▾'}</button><button type="button" class="tl-fold tl-eye${t.hide ? ' is-off' : ''}" data-a="eye" aria-pressed="${!t.hide}" title="${t.hide ? 'Не попадёт в PNG — нажми, чтобы показать' : 'Попадёт в PNG — нажми, чтобы скрыть'}">${t.hide ? '🙈' : '👁'}</button></div>
                    <textarea class="tl-lab-in" rows="1" maxlength="60" data-len="${labLen(t.label)}" data-tl="${t.id}" aria-label="Название тира" spellcheck="false">${E(t.label)}</textarea>
                    <div class="tl-ctl"><label title="Цвет">🎨<input type="color" value="${t.color}" data-col="${t.id}"></label><button data-a="up" title="Выше">↑</button><button data-a="dn" title="Ниже">↓</button><button data-a="deltier" title="Удалить тир">✕</button></div>
                </div>
                <div class="tl-zone" data-tier="${t.id}">${l.items.filter(x => x.tier === t.id).map(x => tileHTML(x, pop(x.id))).join('')}</div>
                <button type="button" class="tl-foldinfo" data-a="fold">${l.items.filter(x => x.tier === t.id).length} карточек · свёрнуто, нажмите, чтобы развернуть</button>
            </div>`).join('')}
        </div>
        <div style="margin-top:.7rem"><button class="tl-b" data-a="addtier">＋ Добавить тир</button></div>
        <div class="tl-pool glass no-hover">
            <div class="tl-ph"><b>Не размещено · ${poolAll}</b>
                <input class="tl-in" id="tl-q" placeholder="🔍 Поиск" value="${E(q)}" style="width:150px">
                <span style="flex:1"></span>
                <button class="tl-b${addOpen ? ' on' : ''}" data-a="toggleadd">＋ Добавить игры / музыку</button>
                <button class="tl-b" data-a="reset" title="Вернуть все карточки вниз">↺ Сбросить</button></div>
            <div class="tl-zone" data-tier="">${pool.map(x => tileHTML(x, pop(x.id))).join('') || `<div class="tl-empty">${poolAll ? 'Ничего не найдено' : 'Здесь появятся карточки — нажмите «Добавить игры / музыку»'}</div>`}</div>
        </div>`;
        popId = null; newIds.clear();
        fitLabels();
    }

    /* ---------- Панель «Добавить» (выезжает сверху) ---------- */
    function setAdd(on) {
        if (on && !L()) { createList('Мой тир-лист', 'empty', dedupe); render(); }   // нет тир-листа — создаём пустой и сразу открываем панель
        addOpen = on;
        const w = $('tl-addp'); clearTimeout(addT);
        if (on) { renderAdd(); requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('open'))); main.scrollTo({ top: 0, behavior: 'smooth' }); }
        else { w.classList.remove('open'); addT = setTimeout(() => { if (!addOpen) $('tl-addin').innerHTML = ''; }, 520); }
        sec.querySelectorAll('[data-a="toggleadd"]').forEach(b => b.classList.toggle('on', on));
    }

    function renderAdd() {
        const host = $('tl-addin'), l = L();
        if (!host || !l || !addOpen) return;
        const mine = l.items.filter(x => x.src === 'custom').length;
        host.innerHTML = `<div class="tl-add glass no-hover">
            <div class="tl-tabs">${[['games', '🎮 Игры'], ['music', '🎵 Музыка'], ['custom', '🖼️ Своё'], ['mine', `✏️ Мои карточки${mine ? ' · ' + mine : ''}`], ['spotify', '🟢 Spotify']].map(([k, t]) => `<button class="tl-b${tab === k ? ' on' : ''}" data-a="tab" data-v="${k}">${t}</button>`).join('')}
                <button class="tl-b" data-a="toggleadd" style="margin-left:auto" title="Закрыть">✕</button></div>
            <div id="tl-tabbody"></div></div>`;
        renderTab();
    }

    function candidates() {
        const l = L(), have = new Set(l.items.filter(x => x.src !== 'custom').map(x => x.src + ':' + x.ref));
        const seen = new Set(dedupe ? l.items.map(keyOf) : []);
        const k = aq.toLowerCase(); hiddenDup = 0;
        const src = tab === 'games' ? (data.games || []).map(o => ['games', o]) : allMusic();
        return src.filter(([s, o]) => {
            if (have.has(s + ':' + o.id)) return false;
            if (tab === 'games' && pg.size && !pg.has(groupOf(o.platform))) return false;
            if (k && !((o.title || '') + ' ' + (o.artist || '')).toLowerCase().includes(k)) return false;
            if (dedupe) { const key = keyOf({ src: s, ref: o.id }); if (key) { if (seen.has(key)) { hiddenDup++; return false; } seen.add(key); } }
            return true;
        });
    }

    function renderCands() {
        const box = $('tl-candbox'); if (!box) return;
        const c = candidates();
        [...pick].forEach(k => { if (!c.some(([s, o]) => s + ':' + o.id === k)) pick.delete(k); });
        const nt = $('tl-dd-note'); if (nt) nt.textContent = dedupe && hiddenDup ? `скрыто повторок: ${hiddenDup}` : '';
        box.innerHTML = c.length ? `<div class="tl-hint">Нажимайте на карточки, чтобы выбрать. Доступно: ${c.length}</div>
            <div class="tl-cands">${c.map(([s, o]) => `<div class="tl-cand${pick.has(s + ':' + o.id) ? ' sel' : ''}" data-pk="${s}:${o.id}" title="${E(o.title)}">${thumb({ t: o.title, img: o.img })}</div>`).join('')}</div>
            <div class="tl-row2"><button class="tl-b main" data-a="addsel">Добавить выбранные (${pick.size})</button><button class="tl-b" data-a="addall">Добавить все (${c.length})</button></div>`
            : `<div class="tl-empty">${hiddenDup ? 'Остались только повторки — отключите «Убрать повторки»' : 'Нечего добавлять: всё уже в тир-листе или ничего не подходит под фильтр'}</div>`;
    }

    function renderMineList() {
        const box = $('tl-minebox'); if (!box) return;
        const k = aq.toLowerCase();
        const list = L().items.filter(x => x.src === 'custom' && (!k || ((x.t || '') + ' ' + (x.sub || '')).toLowerCase().includes(k)));
        box.innerHTML = list.map(x => `<div class="tl-ed" data-eid="${x.id}">
            <label class="tl-ed-img" title="Заменить картинку файлом"><span class="tl-ed-th">${thumb(x)}</span><i>📁</i><input type="file" accept="image/*" hidden data-edfile="1"></label>
            <div class="tl-ed-f"><input class="tl-in" data-ef="t" value="${E(x.t)}" placeholder="Название" maxlength="120"><input class="tl-in" data-ef="sub" value="${E(x.sub || '')}" placeholder="Исполнитель / подпись" maxlength="120"></div>
            <div class="tl-ed-b"><button class="tl-b" data-a="edfind">🔎 Другая обложка</button><button class="tl-b" data-a="edclr" title="Убрать картинку">🚫</button><button class="tl-b" data-a="edrm" title="Удалить карточку">🗑</button></div>
            <div class="tl-ed-res"></div></div>`).join('') || '<div class="tl-empty">Пока пусто. Добавьте картинки во вкладке «🖼️ Своё» или импортируйте Spotify.</div>';
    }

    function renderTab() {
        const b = $('tl-tabbody'); if (!b) return;
        if (tab === 'games' || tab === 'music') {
            const l = L(), have = new Set(l.items.filter(x => x.src !== 'custom').map(x => x.src + ':' + x.ref)), cnt = new Map();
            if (tab === 'games') (data.games || []).forEach(o => { if (!have.has('games:' + o.id)) { const g = groupOf(o.platform); cnt.set(g, (cnt.get(g) || 0) + 1); } });
            b.innerHTML = `<div class="tl-row2" style="margin-top:0"><span class="tl-hint" style="margin:0">🧹 Убрать повторки?</span>
                <span class="tl-seg"><button class="tl-b${dedupe ? ' on' : ''}" data-a="dd" data-v="1">Да</button><button class="tl-b${dedupe ? '' : ' on'}" data-a="dd" data-v="0">Нет</button></span>
                <span class="tl-hint" id="tl-dd-note" style="margin:0"></span></div>
                ${tab === 'games' ? `<div class="tl-row2"><span class="tl-hint" style="margin:0">Платформа:</span><button class="tl-b${pg.size ? '' : ' on'}" data-a="pg" data-v="">Все</button>${GROUPS.filter(g => cnt.has(g)).map(g => `<button class="tl-b${pg.has(g) ? ' on' : ''}" data-a="pg" data-v="${E(g)}">${E(g)} · ${cnt.get(g)}</button>`).join('')}</div>` : ''}
                <input class="tl-in" id="tl-aq" placeholder="🔍 Поиск" value="${E(aq)}" style="width:100%;margin:.7rem 0 0">
                <div id="tl-candbox"></div>`;
            renderCands();
        } else if (tab === 'mine') {
            b.innerHTML = `<div class="tl-hint">Все карточки, которые вы добавили сами или импортировали из Spotify. Здесь можно поправить название, исполнителя и картинку — например, если iTunes нашёл не ту обложку. Новые — сверху.</div>
                <input class="tl-in" id="tl-aq" placeholder="🔍 Поиск по карточкам" value="${E(aq)}" style="width:100%;margin:.6rem 0">
                <div class="tl-mine" id="tl-minebox"></div>`;
            renderMineList();
        } else if (tab === 'custom') {
            b.innerHTML = `<div class="tl-hint">Свои картинки для тир-листа: загрузите файлы (можно сразу много) или вставьте ссылку на картинку / трек / альбом Spotify. Потом всё можно поправить во вкладке «Мои карточки».</div>
                <div class="tl-row2"><label class="tl-b main" style="cursor:pointer">📁 Загрузить картинки<input type="file" id="tl-files" accept="image/*" multiple hidden></label></div>
                <div class="tl-row2"><input class="tl-in" id="tl-cn" placeholder="Название" style="flex:1;min-width:140px"><input class="tl-in" id="tl-cs" placeholder="Исполнитель / подпись" style="flex:1;min-width:140px"></div>
                <div class="tl-row2"><input class="tl-in" id="tl-cu" placeholder="Ссылка на картинку или Spotify" style="flex:2;min-width:200px"><button class="tl-b main" data-a="addurl">Добавить</button></div>
                <div class="tl-hint">Для ссылки Spotify название и обложка подтянутся сами, если Spotify разрешит запрос из браузера. Иначе вставьте прямую ссылку на картинку или загрузите файл.</div>`;
        } else {
            b.innerHTML = `<div class="tl-hint">В Spotify: Аккаунт → Конфиденциальность → «Скачать данные». Загрузите сюда файлы <b>StreamingHistory*.json</b>, <b>Streaming_History_Audio*.json</b> или <b>YourLibrary.json</b>.</div>
                <div class="tl-row2"><label class="tl-b main" style="cursor:pointer">📁 Выбрать .json<input type="file" id="tl-sp" accept=".json,application/json" multiple hidden></label>
                <select class="tl-sel" id="tl-spm"><option value="artist">Топ исполнителей</option><option value="track">Топ треков</option><option value="album">Топ альбомов</option></select>
                <select class="tl-sel" id="tl-spn"><option>30</option><option selected>50</option><option>100</option><option>200</option></select></div>
                <div class="tl-row2"><button class="tl-b" data-a="covers">🖼️ Подтянуть обложки (iTunes)</button><span class="tl-hint" id="tl-spst"></span></div>
                <div class="tl-hint">В Spotify-выгрузке нет картинок, поэтому карточки сначала без обложек. Кнопка выше ищет обложки в iTunes (лимит около 20 запросов в минуту — если остановится, нажмите ещё раз через минуту). Если нашлась не та обложка — поправьте её во вкладке «Мои карточки». Для «Топ альбомов» нужен расширенный файл Streaming_History_Audio.</div>`;
        }
    }

    /* ---------- Картинки ---------- */
    function compress(src, max = 420) {
        return new Promise((res, rej) => {
            const im = new Image();
            im.onload = () => {
                const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
                c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                res(c.toDataURL('image/jpeg', .82));
            };
            im.onerror = rej; im.src = src;
        });
    }
    const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
    async function toDataUrl(url) {   // пытаемся сохранить картинку у себя; если сайт не разрешает — оставим ссылку
        try { const b = await (await fetch(url)).blob(); return await compress(await readFile(b)); } catch (_) { return url; }
    }

    /* ---------- Spotify ---------- */
    async function importSpotify(files) {
        const mode = $('tl-spm').value, top = +$('tl-spn').value, agg = new Map();
        const add = (name, artist, album, ms, plays) => {
            const nm = mode === 'artist' ? artist : mode === 'album' ? album : name;
            if (!nm) return;
            const key = (nm + '|' + (mode === 'artist' ? '' : artist || '')).toLowerCase();
            const a = agg.get(key) || { t: nm, sub: mode === 'artist' ? '' : artist || '', ms: 0, n: 0 };
            a.ms += ms; a.n += plays; agg.set(key, a);
        };
        for (const f of files) {
            let j; try { j = JSON.parse(await f.text()); } catch (_) { toast(`Не удалось прочитать ${E(f.name)}`, 'error'); continue; }
            if (Array.isArray(j)) j.forEach(r => {
                const ms = Number(r.msPlayed ?? r.ms_played ?? 0);
                add(r.trackName || r.master_metadata_track_name, r.artistName || r.master_metadata_album_artist_name, r.master_metadata_album_album_name, ms, ms >= 30000 ? 1 : 0);
            });
            else {
                (j.tracks || []).forEach(t => add(t.track, t.artist, t.album, 0, 1));
                (j.albums || []).forEach(t => { if (mode === 'album') add('', t.artist, t.album, 0, 1); });
                (j.artists || []).forEach(t => { if (mode === 'artist') add('', t.name, '', 0, 1); });
            }
        }
        const sorted = [...agg.values()].filter(a => a.n > 0 || a.ms > 0).sort((a, b) => b.ms - a.ms || b.n - a.n).slice(0, top);
        if (!sorted.length) { toast(mode === 'album' ? 'Альбомов не найдено — нужен файл Streaming_History_Audio или YourLibrary' : 'В файлах ничего не нашлось', 'error'); return; }
        const n = addItems(L(), sorted.map(a => ({ src: 'custom', t: a.t, sub: a.sub, img: '', kind: mode, key: 'sp:' + mode + ':' + (a.t + '|' + a.sub).toLowerCase() })));
        save(); render();
        toast(`Добавлено: <b>${n}</b>. Теперь можно подтянуть обложки 🖼️`, 'success');
    }

    let covering = false;
    async function fetchCovers() {
        if (covering) return;
        const l = L(), todo = l.items.filter(x => x.src === 'custom' && !x.img && x.kind && !x.noCover);
        const st = $('tl-spst');
        if (!todo.length) { toast('Нет карточек без обложек', 'info'); return; }
        covering = true; let ok = 0;
        for (let i = 0; i < todo.length; i++) {
            const it = todo[i];
            if (st) st.textContent = `Ищу обложки: ${i + 1} / ${todo.length}`;
            try {
                const ent = it.kind === 'track' ? 'song' : 'album';
                const r = await fetch(`https://itunes.apple.com/search?limit=1&media=music&entity=${ent}&term=${encodeURIComponent((it.sub + ' ' + it.t).trim())}`);
                if (!r.ok) throw new Error('limit');
                const art = (await r.json()).results?.[0]?.artworkUrl100;
                if (art) { it.img = await toDataUrl(art.replace('100x100bb', '400x400bb')); ok++; } else it.noCover = true;
            } catch (_) { toast('iTunes остановил запросы (лимит или нет доступа). Нажмите ещё раз через минуту', 'error'); break; }
            if (i % 5 === 4) { save(); render(); }
            await new Promise(r => setTimeout(r, 3100));
        }
        covering = false; save(); render();
        toast(`Обложек найдено: <b>${ok}</b>`, ok ? 'success' : 'info');
    }

    /* ---------- Действия ---------- */
    async function fromLink(u) {   // → { img, title } из ссылки на картинку или на Spotify
        if (/spotify\.com/i.test(u)) {
            const o = await (await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(u))).json();
            return { img: await toDataUrl(o.thumbnail_url), title: o.title };
        }
        if (/^data:image\//i.test(u)) return { img: u };
        if (/^https?:/i.test(u)) return { img: await toDataUrl(u) };
        throw new Error('bad link');
    }
    const itemOf = el => L()?.items.find(x => x.id === el.closest('.tl-ed')?.dataset.eid);
    const setThumb = (row, it) => { const th = row?.querySelector('.tl-ed-th'); if (th) th.innerHTML = thumb(it); };

    async function onClick(e) {
        const t = e.target;
        const pk = t.closest('[data-pk]');
        if (pk) { const k = pk.dataset.pk; pick.has(k) ? pick.delete(k) : pick.add(k); pk.classList.toggle('sel', pick.has(k)); const bt = document.querySelector('[data-a="addsel"]'); if (bt) bt.textContent = `Добавить выбранные (${pick.size})`; return; }
        const a = t.closest('[data-a]'); if (!a) return;
        const act = a.dataset.a, l = L(), trow = a.closest('.tl-row');
        const tier = trow && l?.tiers.find(x => x.id === trow.dataset.tid);
        switch (act) {
            case 'new': { $('tl-ndd').checked = dedupe; $('tl-new').classList.toggle('open'); $('tl-nname').focus(); return; }
            case 'create': { const k = $('tl-nkind').value; createList($('tl-nname').value.trim(), k, $('tl-ndd').checked); $('tl-new').classList.remove('open'); $('tl-nname').value = ''; render(); if (k === 'empty') setAdd(true); else if (addOpen) renderAdd(); return; }
            case 'quick-games': createList('Мой топ игр', 'games', dedupe); return render();
            case 'quick-music': createList('Мой топ музыки', 'music', dedupe); return render();
            case 'rename': renaming = true; delAsk = false; return renderBar();
            case 'delete': delAsk = true; renaming = false; return renderBar();
            case 'delno': delAsk = false; return renderBar();
            case 'delyes': { delAsk = false; if (l) { data.tierLists = lists().filter(x => x !== l); data.tierActive = ''; save(); } render(); if (addOpen) renderAdd(); return; }
            case 'shape': l.shape = l.shape === 'pt' ? 'sq' : 'pt'; break;
            case 'caps': l.caps = !l.caps; break;
            case 'plat': l.plat = PLAT_MODES[(PLAT_MODES.indexOf(platMode(l)) + 1) % PLAT_MODES.length]; break;
            case 'size': l.sz = +a.dataset.v; break;
            case 'export': return exportPng();
            case 'fold': if (tier) tier.fold = !tier.fold; break;
            case 'eye': if (tier) tier.hide = !tier.hide; break;
            case 'addtier': l.tiers.push({ id: uid(), label: 'Новый', color: COLORS[l.tiers.length % COLORS.length] }); break;
            case 'deltier': { if (l.tiers.length <= 1) return toast('Нужен хотя бы один тир', 'error'); l.items.forEach(x => { if (x.tier === tier.id) x.tier = ''; }); l.tiers = l.tiers.filter(x => x !== tier); break; }
            case 'up': case 'dn': { const i = l.tiers.indexOf(tier), j = act === 'up' ? i - 1 : i + 1; if (j < 0 || j >= l.tiers.length) return; [l.tiers[i], l.tiers[j]] = [l.tiers[j], l.tiers[i]]; break; }
            case 'rm': { const id = t.closest('.tl-tile').dataset.id; l.items = l.items.filter(x => x.id !== id); break; }
            case 'reset': l.items.forEach(x => { x.tier = ''; }); break;
            case 'mycards': tab = 'mine'; pick.clear(); aq = ''; if (!addOpen) return setAdd(true); return renderAdd();
            case 'toggleadd': return setAdd(!addOpen);
            case 'tab': tab = a.dataset.v; pick.clear(); aq = ''; return renderAdd();
            case 'dd': dedupe = a.dataset.v === '1'; data.tierDedupe = dedupe; save(); return renderTab();
            case 'pg': { const v = a.dataset.v; if (!v) pg.clear(); else if (pg.has(v)) pg.delete(v); else pg.add(v); return renderTab(); }
            case 'addsel': { const n = addItems(l, [...pick].map(k => { const [s, id] = k.split(':'); return { src: s, ref: id }; })); pick.clear(); toast(`Добавлено: <b>${n}</b> — они сверху в «Не размещено»`, 'success'); break; }
            case 'addall': { const n = addItems(l, candidates().map(([s, o]) => ({ src: s, ref: o.id }))); pick.clear(); toast(`Добавлено: <b>${n}</b> — они сверху в «Не размещено»`, 'success'); break; }
            case 'addurl': {
                const u = $('tl-cu').value.trim(), sub = $('tl-cs').value.trim(); let name = $('tl-cn').value.trim(), img = '';
                if (!u && !name) return toast('Вставьте ссылку или введите название', 'error');
                if (u) { try { const r = await fromLink(u); img = r.img; name = name || r.title || ''; } catch (_) { toast('Не получилось взять картинку по ссылке. Для Spotify вставьте прямую ссылку на картинку или загрузите файл', 'error'); if (!name) return; } }
                addItems(l, [{ src: 'custom', t: name || 'Без названия', sub, img }]);
                ['tl-cu', 'tl-cn', 'tl-cs'].forEach(i => { $(i).value = ''; });
                toast('Добавлено. Править можно во вкладке «Мои карточки»', 'success');
                break;
            }
            case 'covers': return fetchCovers();
            /* --- редактор своих карточек --- */
            case 'edfind': {
                const row = a.closest('.tl-ed'), it = itemOf(a), res = row.querySelector('.tl-ed-res');
                if (res.innerHTML) { res.innerHTML = ''; return; }
                res.innerHTML = `<div class="tl-row2" style="margin:0"><input class="tl-in" data-q="1" value="${E(((it.sub || '') + ' ' + it.t).trim())}" style="flex:1;min-width:150px"><button class="tl-b main" data-a="edsearch">Искать в iTunes</button></div>
                    <div class="tl-row2" style="margin:0"><input class="tl-in" data-u="1" placeholder="…или ссылка на картинку / Spotify" style="flex:1;min-width:150px"><button class="tl-b" data-a="edurl">Применить</button></div>
                    <div class="tl-picks"></div>`;
                return;
            }
            case 'edsearch': {
                const row = a.closest('.tl-ed'), it = itemOf(a), qv = row.querySelector('[data-q]').value.trim(), box = row.querySelector('.tl-picks');
                if (!qv) return;
                box.innerHTML = '<span class="tl-hint">Ищу…</span>';
                try {
                    const r = await fetch(`https://itunes.apple.com/search?limit=8&media=music&entity=${it.kind === 'track' ? 'song' : 'album'}&term=${encodeURIComponent(qv)}`);
                    if (!r.ok) throw new Error('limit');
                    const res = (await r.json()).results.filter(x => x.artworkUrl100);
                    box.innerHTML = res.length ? res.map(x => `<button type="button" class="tl-pk" data-a="edpick" data-src="${E(x.artworkUrl100.replace('100x100bb', '400x400bb'))}" title="${E((x.artistName || '') + ' — ' + (x.collectionName || x.trackName || ''))}"><img src="${E(x.artworkUrl100)}" alt=""></button>`).join('') : '<span class="tl-hint">Ничего не нашлось — измените запрос</span>';
                } catch (_) { box.innerHTML = '<span class="tl-hint">iTunes не ответил (лимит или нет доступа). Загрузите картинку файлом или вставьте ссылку</span>'; }
                return;
            }
            case 'edpick': { const it = itemOf(a), row = a.closest('.tl-ed'); a.classList.add('busy'); it.img = await toDataUrl(a.dataset.src); it.noCover = false; save(); setThumb(row, it); render(); toast('Обложка заменена', 'success'); a.classList.remove('busy'); return; }
            case 'edurl': {
                const it = itemOf(a), row = a.closest('.tl-ed'), u = row.querySelector('[data-u]').value.trim();
                if (!u) return;
                try { const r = await fromLink(u); it.img = r.img; it.noCover = false; if (r.title && !it.t) it.t = r.title; save(); setThumb(row, it); render(); toast('Картинка заменена', 'success'); }
                catch (_) { toast('Не получилось взять картинку по ссылке', 'error'); }
                return;
            }
            case 'edclr': { const it = itemOf(a); it.img = ''; it.noCover = true; save(); setThumb(a.closest('.tl-ed'), it); render(); return; }
            case 'edrm': { l.items = l.items.filter(x => x !== itemOf(a)); save(); render(); return renderAdd(); }
            default: return;
        }
        save(); render();
        if (addOpen && ['rm', 'reset', 'addsel', 'addall', 'addurl'].includes(act)) renderAdd();
    }

    async function onChange(e) {
        const t = e.target, l = L();
        if (t.id === 'tl-sel') { data.tierActive = t.value; save(); return render(); }
        if (t.dataset.tl) { const x = l.tiers.find(z => z.id === t.dataset.tl); if (x) {   // без полной перерисовки: иначе она «съедает» клик по соседней кнопке (стрелке сворачивания)
                x.label = t.value.replace(/\s*\n+\s*/g, ' ').trim() || x.label; save();
                t.value = x.label; t.dataset.len = labLen(x.label); fitLabel(t);
                const u = sec.querySelectorAll('.tl-chip u')[l.tiers.indexOf(x)]; if (u) u.textContent = x.label.slice(0, 3);
            } return; }
        if (t.dataset.col) { const x = l.tiers.find(z => z.id === t.dataset.col); if (x) { x.color = t.value; save(); render(); } return; }
        if (t.dataset.ef) {
            const it = itemOf(t); if (!it) return;
            if (t.dataset.ef === 't' && !t.value.trim()) { t.value = it.t; return; }
            it[t.dataset.ef] = t.value.trim(); save(); render(); return;
        }
        if (t.dataset.edfile) {
            const it = itemOf(t); if (!it || !t.files[0]) return;
            try { it.img = await compress(await readFile(t.files[0])); it.noCover = false; save(); setThumb(t.closest('.tl-ed'), it); render(); toast('Картинка заменена', 'success'); }
            catch (_) { toast('Не удалось прочитать картинку', 'error'); }
            return;
        }
        if (t.id === 'tl-files') {
            const arr = [];
            for (const f of t.files) { try { arr.push({ src: 'custom', t: f.name.replace(/\.[^.]+$/, ''), sub: '', img: await compress(await readFile(f)) }); } catch (_) {} }
            const n = addItems(l, arr); save(); render(); renderAdd(); toast(`Добавлено картинок: <b>${n}</b>. Название и картинку можно поправить во вкладке «Мои карточки»`, 'success');
        }
        if (t.id === 'tl-sp') { await importSpotify([...t.files]); renderAdd(); }
    }

    sec.addEventListener('click', onClick);
    sec.addEventListener('change', onChange);
    sec.addEventListener('input', e => {
        if (e.target.classList && e.target.classList.contains('tl-lab-in')) { e.target.dataset.len = labLen(e.target.value); fitLabel(e.target); return; }
        if (e.target.id === 'tl-q') { q = e.target.value; render(); const i = $('tl-q'); i.focus(); i.setSelectionRange(q.length, q.length); }
        else if (e.target.id === 'tl-aq') { aq = e.target.value; tab === 'mine' ? renderMineList() : renderCands(); }
    });
    sec.addEventListener('keydown', e => {      // Enter в названии тира не вставляет перенос — просто сохраняет
        if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('tl-lab-in')) { e.preventDefault(); e.target.blur(); }
    });
    window.addEventListener('resize', () => { try { fitLabels(); } catch (_) {} });
    sec.addEventListener('dblclick', e => {   // двойной клик по своей карточке — открыть её в редакторе
        const tile = e.target.closest('.tl-tile'); if (!tile) return;
        const it = L().items.find(x => x.id === tile.dataset.id); if (!it || it.src !== 'custom') return;
        tab = 'mine'; aq = '';
        if (addOpen) renderAdd(); else setAdd(true);
        setTimeout(() => { const r = sec.querySelector(`.tl-ed[data-eid="${it.id}"]`); if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); r.classList.add('flash'); r.querySelector('[data-ef="t"]')?.focus(); } }, 140);
    });

    /* ---------- Перетаскивание (мышь и палец) ---------- */
    let drag = null, ins = null;
    sec.addEventListener('pointerdown', e => {
        const tile = e.target.closest('.tl-tile');
        if (!tile || e.target.closest('.tl-x') || (e.pointerType === 'mouse' && e.button !== 0)) return;
        drag = { id: tile.dataset.id, tile, x: e.clientX, y: e.clientY, on: false, zone: null, before: null };
    });
    window.addEventListener('pointermove', e => {
        if (!drag) return;
        if (!drag.on) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
            drag.on = true;
            const g = drag.tile.cloneNode(true); g.classList.add('tl-ghost'); g.style.width = drag.tile.offsetWidth + 'px'; g.style.height = drag.tile.offsetHeight + 'px';
            document.body.appendChild(g); drag.ghost = g; drag.tile.classList.add('is-drag'); document.body.classList.add('tl-dragging');
            ins = document.createElement('div'); ins.className = 'tl-ins';
        }
        e.preventDefault();
        drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
        if (e.clientY < 70) main.scrollBy(0, -14); else if (e.clientY > innerHeight - 70) main.scrollBy(0, 14);
        const z = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tl-zone');
        sec.querySelectorAll('.tl-zone.is-over').forEach(x => { if (x !== z) x.classList.remove('is-over'); });
        drag.zone = z || null; drag.before = null;
        if (!z) { ins.remove(); return; }
        z.classList.add('is-over');
        const tiles = [...z.querySelectorAll('.tl-tile:not(.is-drag)')];
        const nxt = tiles.find(t => { const r = t.getBoundingClientRect(); return e.clientY < r.top || (e.clientY <= r.bottom && e.clientX < r.left + r.width / 2); });
        drag.before = nxt ? nxt.dataset.id : null;
        nxt ? z.insertBefore(ins, nxt) : z.appendChild(ins);
    }, { passive: false });
    const endDrag = () => {
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.on) return;
        d.ghost.remove(); ins?.remove(); document.body.classList.remove('tl-dragging');
        sec.querySelectorAll('.tl-zone.is-over').forEach(x => x.classList.remove('is-over'));
        if (!d.zone) { d.tile.classList.remove('is-drag'); return; }
        const l = L(), i = l.items.findIndex(x => x.id === d.id); if (i < 0) return;
        const [it] = l.items.splice(i, 1); it.tier = d.zone.dataset.tier;
        let j = d.before ? l.items.findIndex(x => x.id === d.before) : -1;
        if (j < 0) { let last = -1; l.items.forEach((x, k) => { if (x.tier === it.tier) last = k; }); j = last + 1; }
        l.items.splice(j, 0, it); popId = it.id; save(); render();
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    /* ---------- Экспорт в PNG ---------- */
    const loadImg = src => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    function wrap(ctx, text, maxW) {
        const out = []; let line = '';
        String(text).split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
        if (line) out.push(line); return out;
    }
    async function exportPng() {
        const l = L(); if (!l) return;
        if (!l.tiers.some(t => !t.hide)) return toast('Все тиры скрыты из PNG (кнопка 👁) — покажи хотя бы один', 'error');
        toast('Рисую картинку…', 'info'); platDup = dupKeysOf(l);
        const S = 120, G = 6, LAB = 150, W = 1600, P = 32, RG = 12, TH = l.shape === 'pt' ? Math.round(S * 1.33) : S, cols = Math.floor((W - P * 2 - LAB - 12) / (S + G));
        const FD = "800 %spx 'Unbounded','Inter',system-ui,sans-serif", FU = "%s %spx 'Inter',system-ui,sans-serif";
        try { await Promise.all(['800 40px Unbounded', '700 20px Inter'].map(f => document.fonts.load(f, 'Аa').catch(() => {}))); } catch (_) {}
        const rgb = (getComputedStyle(document.documentElement).getPropertyValue('--theme-rgb') || getComputedStyle(document.body).getPropertyValue('--theme-rgb') || '139, 92, 246').trim();
        const imgs = new Map();
        await Promise.all([...new Set(l.items.filter(x => x.tier && !l.tiers.some(t => t.id === x.tier && t.hide)).map(x => imgSrc(info(x)?.img)).filter(Boolean))].map(async s => imgs.set(s, await loadImg(s))));
        const rowH = n => Math.max(1, Math.ceil(n / cols)) * (TH + G) + G;
        const rows = l.tiers.filter(t => !t.hide).map(t => ({ t, items: l.items.filter(x => x.tier === t.id) }));
        const HEAD = 128, FOOT = 64;
        const H = HEAD + rows.reduce((s, r) => s + Math.max(rowH(r.items.length), 84) + RG, 0) - RG + FOOT;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d');
        const rr = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); };

        /* фон + мягкое свечение цвета темы */
        x.fillStyle = '#0b0b11'; x.fillRect(0, 0, W, H);
        let g0 = x.createRadialGradient(W * 0.15, 0, 20, W * 0.15, 0, 760); g0.addColorStop(0, `rgba(${rgb}, 0.32)`); g0.addColorStop(1, `rgba(${rgb}, 0)`);
        x.fillStyle = g0; x.fillRect(0, 0, W, H);
        g0 = x.createRadialGradient(W, H, 20, W, H, 700); g0.addColorStop(0, 'rgba(6,182,212,0.16)'); g0.addColorStop(1, 'rgba(6,182,212,0)');
        x.fillStyle = g0; x.fillRect(0, 0, W, H);

        /* шапка: название + сводка */
        const total = l.items.length, placed = l.items.filter(i => i.tier).length;
        x.textBaseline = 'alphabetic'; x.textAlign = 'left';
        let ts = 46; x.font = FD.replace('%s', ts);
        while (ts > 26 && x.measureText(l.name).width > W - P * 2 - 260) { ts -= 2; x.font = FD.replace('%s', ts); }
        x.fillStyle = '#fff'; x.fillText(l.name, P, 70);
        x.font = FU.replace('%s', '600').replace('%s', 22); x.fillStyle = 'rgba(255,255,255,0.5)';
        x.fillText(`${placed} из ${total} размещено · ${l.tiers.length} тиров`, P, 104);
        if (total) {   // полоска прогресса справа
            const bw = 220, bx = W - P - bw, by = 62;
            rr(bx, by, bw, 10, 5); x.fillStyle = 'rgba(255,255,255,0.1)'; x.fill();
            if (placed) { const gp = x.createLinearGradient(bx, 0, bx + bw, 0); gp.addColorStop(0, `rgb(${rgb})`); gp.addColorStop(1, '#22d3ee'); rr(bx, by, Math.max(10, bw * placed / total), 10, 5); x.fillStyle = gp; x.fill(); }
            x.textAlign = 'right'; x.font = FU.replace('%s', '800').replace('%s', 22); x.fillStyle = '#fff';
            x.fillText(`${Math.round(placed / total * 100)}%`, W - P, 48); x.textAlign = 'left';
        }

        let y = HEAD, missed = 0;
        rows.forEach(({ t, items }) => {
            const h = Math.max(rowH(items.length), 84), RW = W - P * 2, R = 24;
            /* полоса тира: тонированный фон + рамка цвета тира */
            x.save(); rr(P, y, RW, h, R); x.clip();
            x.fillStyle = '#12121a'; x.fillRect(P, y, RW, h);
            const tint = x.createLinearGradient(P, 0, P + RW, 0); tint.addColorStop(0, t.color + '30'); tint.addColorStop(0.7, t.color + '0d');
            x.fillStyle = tint; x.fillRect(P, y, RW, h);
            /* ярлык тира */
            const lg = x.createLinearGradient(P, y, P + LAB, y + h); lg.addColorStop(0, t.color); lg.addColorStop(1, t.color);
            x.fillStyle = lg; x.fillRect(P, y, LAB, h);
            const sh = x.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, 'rgba(255,255,255,0.28)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.22)');
            x.fillStyle = sh; x.fillRect(P, y, LAB, h);
            x.restore();
            rr(P + 1, y + 1, RW - 2, h - 2, R); x.lineWidth = 2; x.strokeStyle = t.color + '55'; x.stroke();

            x.fillStyle = fg(t.color); x.textAlign = 'center'; x.textBaseline = 'middle';
            const n = String(t.label).length, fs = n <= 2 ? 58 : n <= 5 ? 38 : 26;
            x.font = FD.replace('%s', fs);
            const ls = wrap(x, t.label, LAB - 20); ls.forEach((s, i) => x.fillText(s, P + LAB / 2, y + h / 2 + (i - (ls.length - 1) / 2) * (fs + 6)));
            x.textAlign = 'left'; x.textBaseline = 'alphabetic';

            items.forEach((it, i) => {
                const inf = info(it) || { t: '' }, px = P + LAB + G + 6 + (i % cols) * (S + G), py = y + G + Math.floor(i / cols) * (TH + G);
                const im = imgs.get(imgSrc(inf.img));
                x.save(); x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 10; x.shadowOffsetY = 3; rr(px, py, S, TH, 12); x.fillStyle = '#1a1a24'; x.fill(); x.restore();
                x.save(); rr(px, py, S, TH, 12); x.clip();
                if (im) { const k = Math.max(S / im.width, TH / im.height), w = im.width * k, hh = im.height * k; x.drawImage(im, px + (S - w) / 2, py + (TH - hh) / 2, w, hh); }
                else {
                    if (imgSrc(inf.img)) missed++;
                    const g = x.createLinearGradient(px, py, px + S, py + TH), hh = hue(inf.t); g.addColorStop(0, `hsl(${hh} 55% 38%)`); g.addColorStop(1, `hsl(${(hh + 50) % 360} 55% 20%)`);
                    x.fillStyle = g; x.fillRect(px, py, S, TH); x.fillStyle = '#fff'; x.font = FU.replace('%s', '700').replace('%s', 13); x.textAlign = 'center';
                    const ls2 = wrap(x, inf.t, S - 12).slice(0, 5); ls2.forEach((s, k) => x.fillText(s, px + S / 2, py + TH / 2 + (k - (ls2.length - 1) / 2) * 15)); x.textAlign = 'left';
                }
                if (l.caps && inf.t) {
                    const g = x.createLinearGradient(0, py + TH - 38, 0, py + TH); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.88)');
                    x.fillStyle = g; x.fillRect(px, py + TH - 38, S, 38); x.fillStyle = '#fff'; x.font = FU.replace('%s', '700').replace('%s', 11); x.textAlign = 'center';
                    x.fillText(wrap(x, inf.t, S - 8)[0], px + S / 2, py + TH - 10, S - 8); x.textAlign = 'left';
                }
                if (inf.plat && showPlat(l, it)) {
                    x.font = FU.replace('%s', '900').replace('%s', 12);
                    const pw = Math.min(S - 12, x.measureText(inf.plat).width + 16);
                    rr(px + 6, py + 6, pw, 20, 10); x.fillStyle = 'rgba(0,0,0,0.65)'; x.fill(); x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,0.22)'; x.stroke();
                    x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(inf.plat, px + 6 + pw / 2, py + 20, pw - 8); x.textAlign = 'left';
                }
                x.restore();
                rr(px + 0.5, py + 0.5, S - 1, TH - 1, 12); x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,0.12)'; x.stroke();
            });
            if (!items.length) { x.fillStyle = 'rgba(255,255,255,0.22)'; x.font = FU.replace('%s', '700').replace('%s', 18); x.textAlign = 'center'; x.fillText('пусто', P + LAB + (RW - LAB) / 2, y + h / 2 + 6); x.textAlign = 'left'; }
            y += h + RG;
        });
        /* подпись: ник из настроек (если не задан — название сайта) */
        const nick = String(data.name || '').trim() || 'MIRVEL HUB';
        x.textAlign = 'center'; x.textBaseline = 'alphabetic';
        try { x.letterSpacing = '4px'; } catch (_) {}
        let nf = 20; x.font = FD.replace('%s', nf);
        while (nf > 12 && x.measureText(nick).width > W - P * 2) { nf -= 1; x.font = FD.replace('%s', nf); }
        x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillText(nick, W / 2 + 2, H - 24);
        try { x.letterSpacing = '0px'; } catch (_) {}
        c.toBlob(b => {
            if (!b) return toast('Не удалось создать картинку', 'error');
            const u = URL.createObjectURL(b), a = document.createElement('a');
            a.href = u; a.download = (l.name || 'tierlist').replace(/[^\p{L}\p{N}_-]+/gu, '_') + '.png';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500);
            toast(missed ? `PNG сохранён. Картинок с чужих сайтов не загрузилось: ${missed} — загрузите их файлом` : 'PNG сохранён 🖼️', missed ? 'info' : 'success');
        }, 'image/png');
    }

    if (location.hash === '#tiers') window.showPage('tiers', { fromHash: true });
})();
} catch (err) { console.error('[MIRVEL] 36-tierlist.js', err); }

;/* 37-game-dlc.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const TYPES = {
        dlc:      { ico: '🧩', label: 'Дополнение' },
        story:    { ico: '📖', label: 'Сюжетное' },
        pass:     { ico: '🎟', label: 'Сезонный пропуск' },
        cosmetic: { ico: '🎨', label: 'Косметика' },
        ost:      { ico: '🎵', label: 'Саундтрек' },
        other:    { ico: '✨', label: 'Другое' }
    };
    /* как получено — те же пометки, что у игр (js/15-price.js) */
    const KINDS = {
        free:    { ico: '🆓', short: 'Бесплатно',   label: 'Бесплатно' },
        gift:    { ico: '🎁', short: 'Подарок',     label: 'Подарок' },
        code:    { ico: '🔑', short: 'Кодом',       label: 'Активировано кодом' },
        family:  { ico: '👨‍👩‍👧', short: 'Семья',       label: 'Семья / аккаунт друга' },
        bundle:  { ico: '📦', short: 'В наборе',    label: 'В наборе' },
        unknown: { ico: '❔', short: 'Не помню',    label: 'Не помню' },
        psplus:  { ico: '➕', short: 'PS Plus',     label: 'PS Plus' }
    };
    /* статус прохождения — как у игр */
    const ST = {
        backlog:   { ico: '🗓️', label: 'В планах' },
        playing:   { ico: '▶',  label: 'В процессе' },
        completed: { ico: '✔',  label: 'Пройдено' },
        dropped:   { ico: '⏸',  label: 'Заброшено' },
        skipped:   { ico: '💤', label: 'Не в планах' }
    };
    const PLAYABLE = ['story', 'dlc'];                 // у каких типов бывает прохождение
    const NEED_OWNED = ['playing', 'completed', 'dropped'];   // без наличия дополнения невозможны
    const PS_RE = /playstation|^ps\d?\b|\bpsp\b|vita/i;
    const kindOf = d => (KINDS[d?.free] ? d.free : '');
    const stOf = d => (ST[d?.status] ? d.status : (d?.done ? 'completed' : ''));
    const playable = d => PLAYABLE.includes(d?.type);
    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const dlcsOf = g => (Array.isArray(g?.dlcs) ? g.dlcs : []);
    const num = v => Math.max(0, Number(v) || 0);
    const money = n => `${Math.round(n * 100) / 100} ₴`;
    const hoursText = h => `${Math.round((Number(h) || 0) * 10) / 10} ч`;
    const fmtDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
    const todayISO = () => new Date().toISOString().slice(0, 10);

    /** сколько потрачено на саму игру (только реальная цена, без подарков/наборов/подписки) */
    function basePrice(g) {
        if (!g || g.bundleId != null || g.psPlus || g.priceFree || g.priceGift || g.priceCode || g.priceFamily || g.priceBundle || g.priceUnknown) return 0;
        return num(g.price);
    }
    const dlcSpent = g => dlcsOf(g).filter(d => d.owned && !d.free).reduce((s, d) => s + num(d.price), 0);
    window.mhDlcCount = g => dlcsOf(g).filter(d => d.owned).length;

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #gd-body{position:relative;isolation:isolate}
    #gd-body .gd-cover{width:200px;height:200px;border-radius:24px;box-shadow:0 22px 50px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.12)}
    @media(max-width:640px){#gd-body .gd-cover{width:100%;height:auto;aspect-ratio:1/1;max-width:260px;margin:0 auto}}
    .gdx-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:10px;margin-top:20px}
    .gdx-tile{padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);backdrop-filter:blur(8px)}
    .gdx-tile b{display:block;font-size:1.25rem;font-weight:900;color:#fff;line-height:1.15;margin-top:2px}
    .gdx-tile small{display:block;font-size:10px;letter-spacing:.1em;text-transform:uppercase;font-weight:800;color:#6b7280}
    .gdx-tile em{display:block;font-style:normal;font-size:10px;color:#9ca3af;margin-top:2px}
    .gdx-list{display:flex;flex-direction:column;gap:8px}
    .gdx-item{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:border-color .2s,background-color .2s}
    .gdx-item.is-owned{border-color:rgba(52,211,153,.35);background:rgba(52,211,153,.06)}
    .gdx-item.is-wish{border-style:dashed}
    .gdx-ico{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:18px;background:rgba(255,255,255,.07);flex-shrink:0}
    .gdx-main{min-width:0;flex:1}
    .gdx-main h4{font-weight:800;font-size:.9rem;color:#fff;overflow-wrap:anywhere}
    .gdx-main p{font-size:11px;color:#9ca3af;margin-top:1px}
    .gdx-acts{display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end}
    .gdx-btn{padding:5px 10px;border-radius:10px;font-size:11px;font-weight:800;cursor:pointer;color:#d1d5db;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);transition:all .2s}
    .gdx-btn:hover{background:rgba(255,255,255,.14)}
    .gdx-btn.is-on{color:#34d399;border-color:rgba(52,211,153,.5);background:rgba(52,211,153,.12)}
    .gdx-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:12px;padding:12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px dashed rgba(255,255,255,.14)}
    .gdx-form .wide{grid-column:1/-1}
    .gdx-form select{background:#0d0d14}
    .gdx-empty{font-size:12px;color:#6b7280;padding:6px 2px}
    @media(max-width:520px){.gdx-item{flex-wrap:wrap}.gdx-acts{width:100%;justify-content:flex-start}}
    #gd-body .gd-cover{width:240px;height:240px}
    .gdx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
    .gdx-card{position:relative;display:flex;flex-direction:column;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);transition:transform .2s,border-color .2s}
    .gdx-card:hover{transform:translateY(-2px)}
    .gdx-card.is-owned{border-color:rgba(52,211,153,.35)}
    .gdx-card.is-wish{border-style:dashed}
    .gdx-pic{position:relative;aspect-ratio:16/9;background:rgba(255,255,255,.05);display:flex;align-items:center;justify-content:center;font-size:34px;overflow:hidden}
    .gdx-pic img{width:100%;height:100%;object-fit:cover}
    .gdx-badges{position:absolute;left:8px;top:8px;display:flex;gap:4px;flex-wrap:wrap;max-width:90%}
    .gdx-tag{font-size:10px;font-weight:900;padding:3px 8px;border-radius:99px;background:rgba(0,0,0,.7);color:#fff;border:1px solid rgba(255,255,255,.15)}
    .gdx-tag.gift{color:#f9a8d4;border-color:rgba(249,168,212,.5)}
    .gdx-tag.free{color:#86efac;border-color:rgba(134,239,172,.5)}
    .gdx-tag.ok{color:#34d399}
    .gdx-cbody{padding:10px 12px 12px;display:flex;flex-direction:column;gap:6px;flex:1}
    .gdx-cbody h4{font-weight:800;font-size:.92rem;color:#fff;overflow-wrap:anywhere}
    .gdx-cbody p{font-size:11px;color:#9ca3af}
    .gdx-from{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
    .gdx-note{font-size:11px;color:#d1d5db;background:rgba(255,255,255,.04);border-radius:10px;padding:6px 8px;white-space:pre-wrap;overflow-wrap:anywhere}
    .gdx-form .pic{display:flex;gap:10px;align-items:center}
    .gdx-form .pic img{width:96px;height:54px;object-fit:cover;border-radius:10px}
    @media(min-width:1100px){.gd-panel{max-width:1040px!important}}
    .gdx-tag.k-free,.gdx-tag.st-completed{color:#86efac;border-color:rgba(134,239,172,.5)}
    .gdx-tag.k-gift{color:#f9a8d4;border-color:rgba(249,168,212,.5)}
    .gdx-tag.k-family{color:#c4b5fd;border-color:rgba(196,181,253,.5)}
    .gdx-tag.k-code,.gdx-tag.k-bundle,.gdx-tag.k-psplus{color:#67e8f9;border-color:rgba(103,232,249,.45)}
    .gdx-tag.k-unknown,.gdx-tag.st-skipped{color:#9ca3af}
    .gdx-tag.st-playing{color:#60a5fa;border-color:rgba(96,165,250,.5)}
    .gdx-tag.st-backlog{color:#fbbf24;border-color:rgba(251,191,36,.5)}
    .gdx-tag.st-dropped{color:#f87171;border-color:rgba(248,113,113,.5)}
    .gdx-card.is-done{border-color:rgba(250,204,21,.5);box-shadow:0 0 0 1px rgba(250,204,21,.15) inset}
    .gdx-card.is-skipped{opacity:.62}
    .gdx-card.is-skipped:hover{opacity:1}
    .gdx-btn.plat{display:inline-flex;align-items:center;gap:6px}
    .gdx-btn.plat svg,.gdx-btn.plat img{width:16px;height:16px;flex-shrink:0}
    .gdx-flt{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
    .gdx-sum{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:11px;color:#9ca3af;margin:-4px 0 12px}
    .gdx-bar{flex:1 1 120px;min-width:90px;max-width:220px;height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
    .gdx-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#34d399,#facc15)}
    `;
    document.head.appendChild(css);

    let editId = null;      // id редактируемого дополнения
    let formOpen = false;

    /* ---------- сводка ---------- */
    function tilesHTML(g) {
        const dl = dlcsOf(g), owned = dl.filter(d => d.owned).length;
        const spent = basePrice(g) + dlcSpent(g);
        const hrs = num(g.hours);
        const total = num(g.trophyTotal), done = num(g.trophyDone);
        const full = g.trophy === 'full';
        const added = g.id && g.id > 1e12 ? new Date(g.id) : null;
        const days = added ? Math.max(0, Math.floor((Date.now() - added.getTime()) / 864e5)) : null;
        const tiles = [
            (() => {
                const sibs = window.mhGameSiblings ? window.mhGameSiblings(g) : [];
                const all = window.mhGameTotalHours ? window.mhGameTotalHours(g) : hrs;
                if (sibs.length && all > hrs) return ['⏱ Часов во всех версиях', hoursText(all), `эта версия: ${hoursText(hrs)} · версий: ${sibs.length + 1}`];
                return ['⏱ Часов в игре', hrs ? hoursText(hrs) : '—', hrs && owned ? `≈ ${money(spent / hrs)} за час` : ''];
            })(),
            ['🧩 Дополнения', dl.length ? `${owned}<span class="text-gray-500 text-sm font-bold"> / ${dl.length}</span>` : '0', dl.length ? 'есть / всего' : 'пока нет'],
            ...(() => {
                const pl = dl.filter(d => d.owned && playable(d));
                if (!pl.length) return [];
                const dn = pl.filter(d => stOf(d) === 'completed').length;
                return [['🏁 Пройдено', `${dn}<span class="text-gray-500 text-sm font-bold"> / ${pl.length}</span>`, 'сюжетных и допов']];
            })(),
            ['💰 Потрачено', spent ? money(spent) : '—', dlcSpent(g) ? `из них на DLC: ${money(dlcSpent(g))}` : 'игра + дополнения'],
            ...(g.trophy ? [['🏆 Ачивки', full ? '100%' : total ? `${Math.min(100, Math.round(done / total * 100))}%` : `${done}`, total ? `${done} из ${total}` : '']] : []),
            ...(days != null ? [['📅 В коллекции', days < 1 ? 'сегодня' : days < 60 ? `${days} дн.` : `${Math.round(days / 30)} мес.`, added.toLocaleDateString('ru-RU')]] : [])
        ];
        return `<div class="gdx-tiles">${tiles.map(([t, v, s]) => `<div class="gdx-tile"><small>${t}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`).join('')}</div>`;
    }

    /* ---------- дополнения ---------- */
    // короткий список «по умолчанию»; кнопка «Все платформы» открывает остальные. Скрытые в настройках не показываются
    const SRC = ['Steam', 'Epic Games', 'GOG', 'PlayStation 4', 'PlayStation 5', 'Xbox One', 'Xbox Series', 'Nintendo Switch', 'PC CD/DVD', 'Другое'];
    const pill = n => window.mhPlatLogo ? window.mhPlatLogo.pill(n) : `<span class="gdx-tag">${esc(n)}</span>`;
    const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
    let formImg = '';        // картинка в форме (dataURL)
    let formFrom = [];       // платформы-источники в форме
    let formKind = '';       // как получено: '' = куплено, иначе ключ из KINDS
    let formApprox = false;  // цена примерная
    let formMore = false;    // показать все платформы
    let flt = 'all';         // фильтр списка: all | owned | wish | ключ статуса

    /** платформы для выбора — синхронно с «Настройки → Игры → Платформы» */
    function platChoices(g) {
        const G = window.mhGamePlat, pr = data.platPrefs || {};
        const hidP = pr.hiddenPlats || [], hidF = pr.hiddenFams || [];
        const all = G ? G.PLATFORMS.map(x => x[0]) : SRC;
        const famOf = n => ((G ? G.PLATFORMS.find(x => x[0] === n) : null) || [])[2] || 'other';
        const hidden = n => hidP.includes(n) || (famOf(n) !== 'other' && hidF.includes(famOf(n)));
        const keep = [g.platform, ...formFrom].filter(Boolean);             // уже выбранные остаются, даже если платформу скрыли
        const set = new Set([...(formMore ? all : SRC).filter(n => !hidden(n)), ...keep]);
        return { list: [...all.filter(n => set.has(n)), ...[...set].filter(n => !all.includes(n))], hidden };
    }
    const priceText = d => { const n = num(d.price); return n ? `${d.approx ? '~' : ''}${money(n)}` : (d.owned && !kindOf(d) ? 'без цены' : ''); };

    function dlcItemHTML(d, g) {
        const t = TYPES[d.type] || TYPES.dlc;
        const from = Array.isArray(d.from) && d.from.length ? d.from : (g && g.platform ? [g.platform] : []);   // пусто → платформа самой версии
        const others = (window.mhDlcOtherVersions && g ? window.mhDlcOtherVersions(g, d) : []);
        const k = kindOf(d), st = stOf(d), S = st ? ST[st] : null;
        const meta = [t.label, k ? '' : priceText(d), d.date ? fmtDate(d.date) : ''].filter(Boolean).map(esc).join(' · ');
        const link = d.url && /^https?:\/\//i.test(d.url) ? d.url : '';
        const who = d.giftFrom && (k === 'gift' || k === 'family') ? `<p>${k === 'gift' ? '🎁 от' : '👨‍👩‍👧 аккаунт'}: ${esc(d.giftFrom)}</p>` : '';
        const showSt = playable(d) || !!st;
        return `<div class="gdx-card ${d.owned ? 'is-owned' : 'is-wish'}${st === 'completed' ? ' is-done' : ''}${st === 'skipped' ? ' is-skipped' : ''}" data-dlc="${esc(d.id)}">
            <div class="gdx-pic">${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy">` : t.ico}
                <div class="gdx-badges">${d.owned ? '<span class="gdx-tag ok">✓ Есть</span>' : '<span class="gdx-tag">🛒 Хочу купить</span>'}${S ? `<span class="gdx-tag st-${st}">${S.ico} ${S.label}</span>` : ''}${k ? `<span class="gdx-tag k-${k}">${KINDS[k].ico} ${KINDS[k].short}</span>` : ''}</div>
            </div>
            <div class="gdx-cbody">
                <h4>${esc(d.title)}${d.rating ? ` <span class="text-yellow-400 text-xs">${stars(d.rating)}</span>` : ''}</h4>
                <p>${meta}</p>
                ${who}
                ${from.length ? `<div class="gdx-from"><span class="text-[10px] text-gray-500">из</span>${from.map(pill).join('')}</div>` : ''}
                ${others.length ? `<div class="gdx-from"><span class="text-[10px] text-gray-500">на других версиях</span>${others.map(o => `${pill(o.platform)}<span class="text-[11px] font-black" style="color:${o.owned ? '#34d399' : '#9ca3af'}">${o.owned ? '✓' : '✗'}</span>`).join('')}</div>` : ''}
                ${d.note ? `<div class="gdx-note">${esc(d.note)}</div>` : ''}
                <div class="gdx-acts mt-auto" style="justify-content:flex-start">
                    <button type="button" class="gdx-btn${d.owned ? ' is-on' : ''}" data-act="dlc-own" aria-pressed="${!!d.owned}" title="Есть ли дополнение в библиотеке">${d.owned ? '✓ Есть' : '🛒 Хочу купить'}</button>
                    ${showSt ? `<button type="button" class="gdx-btn${st === 'completed' ? ' is-on' : ''}" data-act="dlc-status" title="Статус прохождения — нажми, чтобы сменить">${S ? `${S.ico} ${S.label}` : '＋ Статус'}</button>` : ''}
                    ${link ? `<a class="gdx-btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer" title="Ссылка">🔗</a>` : ''}
                    <button type="button" class="gdx-btn" data-act="dlc-edit" aria-label="Изменить">✏️</button>
                    <button type="button" class="gdx-btn" data-act="dlc-del" aria-label="Удалить">✕</button>
                </div></div></div>`;
    }

    function formHTML(g) {
        const d = editId ? dlcsOf(g).find(x => x.id === editId) : null;
        const cur = draft || {};
        const type = cur.type ?? d?.type ?? 'dlc';
        const owned = cur.owned ?? (!d || !!d.owned);
        const stNow = cur.status ?? (d ? stOf(d) : '');
        const canPlay = PLAYABLE.includes(type);
        const stKeys = Object.keys(ST).filter(k => owned || !NEED_OWNED.includes(k));
        const ps = [g.platform, ...formFrom].some(p => PS_RE.test(p || ''));
        const kinds = Object.entries(KINDS).filter(([k]) => k !== 'psplus' || ps || formKind === 'psplus');
        const who = formKind === 'gift' || formKind === 'family';
        const L = window.mhPlatLogo, pc = platChoices(g);
        return `<div class="gdx-form" id="gdx-form">
            <input id="gdx-title" class="gd-input wide" maxlength="80" placeholder="Название дополнения" value="${esc(d?.title || '')}">
            <div class="wide pic">${formImg ? `<img src="${esc(formImg)}" alt="">` : '<span class="text-2xl">🖼️</span>'}
                <button type="button" class="gd-tool" data-act="dlc-img">${formImg ? 'Заменить картинку' : '＋ Картинка / обложка'}</button>
                ${formImg ? '<button type="button" class="gd-tool" data-act="dlc-imgdel">Убрать</button>' : ''}</div>
            <select id="gdx-type" class="gd-input" aria-label="Тип">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${type === k ? ' selected' : ''}>${v.ico} ${v.label}</option>`).join('')}</select>
            <select id="gdx-status" class="gd-input" aria-label="Статус прохождения"${canPlay ? '' : ' style="display:none"'}><option value="">🚦 Статус: не задан</option>${stKeys.map(k => `<option value="${k}"${stNow === k ? ' selected' : ''}>${ST[k].ico} ${ST[k].label}</option>`).join('')}</select>
            <div class="wide"><p class="text-[11px] text-gray-500 mb-1">Как получено:</p>
                <div class="flex flex-wrap gap-2">
                    <button type="button" class="gdx-btn${!formKind ? ' is-on' : ''}" data-act="dlc-kind" data-v="">💳 Куплено</button>
                    ${kinds.map(([k, v]) => `<button type="button" class="gdx-btn${formKind === k ? ' is-on' : ''}" data-act="dlc-kind" data-v="${k}">${v.ico} ${esc(v.label)}</button>`).join('')}
                    ${formKind ? '' : `<button type="button" class="gdx-btn${formApprox ? ' is-on' : ''}" data-act="dlc-approx">≈ Цена примерная</button>`}
                </div></div>
            <input id="gdx-price" class="gd-input" type="number" min="0" step="any" placeholder="${formKind ? esc(KINDS[formKind].label) : 'Цена, ₴'}" value="${d?.price || ''}"${formKind ? ' disabled' : ''}>
            <input id="gdx-giftfrom" class="gd-input" maxlength="60" placeholder="${formKind === 'family' ? 'Чей аккаунт (друг)' : 'От кого подарок'}" value="${esc(d?.giftFrom || '')}"${who ? '' : ' style="display:none"'}>
            <input id="gdx-date" class="gd-input" type="date" value="${esc(d?.date || '')}" aria-label="Дата получения">
            <select id="gdx-rating" class="gd-input"><option value="0">★ Оценка: нет</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${d?.rating === n ? ' selected' : ''}>${stars(n)}</option>`).join('')}</select>
            <input id="gdx-url" class="gd-input wide" placeholder="Ссылка (магазин, гайд…)" value="${esc(d?.url || '')}">
            <div class="wide"><p class="text-[11px] text-gray-500 mb-1">Откуда дополнение (платформы):</p>
                <div class="flex flex-wrap gap-2">${pc.list.map(p => `<button type="button" class="gdx-btn plat${formFrom.includes(p) ? ' is-on' : ''}" data-act="dlc-from" data-v="${esc(p)}"${pc.hidden(p) ? ' title="Скрыта в настройках платформ"' : ''}>${L ? L.svg(p, 16) : ''}${esc(p)}</button>`).join('')}
                    <button type="button" class="gdx-btn" data-act="dlc-more">${formMore ? '↑ Меньше' : '＋ Все платформы'}</button></div>
                <p class="text-[10px] text-gray-600 mt-1">Список синхронизирован с «Настройки → Игры → Платформы».</p></div>
            <textarea id="gdx-note" class="gd-input wide" rows="2" maxlength="400" placeholder="Заметка">${esc(d?.note || '')}</textarea>
            <label class="text-xs text-gray-400 flex items-center gap-2"><input id="gdx-owned" type="checkbox" ${owned ? 'checked' : ''} style="accent-color:var(--theme-btn,#8b5cf6)"> Уже есть в библиотеке</label>
            <div class="wide flex gap-2"><button type="button" class="gd-tool" data-act="dlc-save">${d ? '💾 Сохранить' : '＋ Добавить'}</button><button type="button" class="gd-tool" data-act="dlc-cancel">Отмена</button></div>
        </div>`;
    }

    function sectionHTML(g) {
        const dl = dlcsOf(g);
        const ownedN = dl.filter(d => d.owned).length;
        const play = dl.filter(d => d.owned && playable(d));
        const doneN = play.filter(d => stOf(d) === 'completed').length;
        const spent = dlcSpent(g);
        const counts = { all: dl.length, owned: ownedN, wish: dl.length - ownedN };
        Object.keys(ST).forEach(k => { counts[k] = dl.filter(d => stOf(d) === k).length; });
        if (!(counts[flt] > 0)) flt = 'all';
        const shown = dl.filter(d => flt === 'all' || (flt === 'owned' ? d.owned : flt === 'wish' ? !d.owned : stOf(d) === flt));
        const sorted = [...shown].sort((a, b) => (b.owned - a.owned) || String(a.date || '9').localeCompare(String(b.date || '9')));
        const chips = dl.length >= 3 ? [['all', 'Все'], ['owned', '✓ Есть'], ['wish', '🛒 Хочу купить'], ...Object.entries(ST).map(([k, v]) => [k, `${v.ico} ${v.label}`])]
            .filter(([k]) => counts[k] > 0)
            .map(([k, l]) => `<button type="button" class="gdx-btn${flt === k ? ' is-on' : ''}" data-act="dlc-flt" data-v="${k}">${esc(l)} <span style="opacity:.6">${counts[k]}</span></button>`).join('') : '';
        const sum = [play.length ? `🏁 пройдено <b class="text-white">${doneN}</b> из ${play.length}` : '', spent ? `💰 на DLC: <b class="text-white">${money(spent)}</b>` : ''].filter(Boolean);
        return `<div class="gd-sec mt-5" id="gdx-dlc">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">🧩 Дополнения и DLC${dl.length ? ` · ${ownedN}/${dl.length}` : ''}</p>
                ${formOpen ? '' : '<button type="button" class="gd-tool" data-act="dlc-new">＋ Добавить дополнение</button>'}
            </div>
            ${sum.length ? `<div class="gdx-sum">${sum.map(x => `<span>${x}</span>`).join('')}${play.length ? `<span class="gdx-bar" title="Пройдено ${doneN} из ${play.length}"><i style="width:${Math.round(doneN / play.length * 100)}%"></i></span>` : ''}</div>` : ''}
            ${chips ? `<div class="gdx-flt">${chips}</div>` : ''}
            ${sorted.length ? `<div class="gdx-grid">${sorted.map(d => dlcItemHTML(d, g)).join('')}</div>`
                : '<p class="gdx-empty">Дополнений пока нет. Появилось DLC, сезонный пропуск или саундтрек — добавьте сюда. Подарки, бесплатные, из семьи/аккаунта друга, по коду и из наборов в «потрачено» не считаются.</p>'}
            ${formOpen ? formHTML(g) : ''}
        </div>`;
    }

    function pickImage() {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = () => {
            const f = inp.files && inp.files[0]; if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                const im = new Image();
                im.onload = () => {
                    const k = Math.min(1, 640 / Math.max(im.width, im.height));
                    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                    formImg = c.toDataURL('image/jpeg', 0.82); keepForm(); refresh();
                };
                im.src = r.result;
            };
            r.readAsDataURL(f);
        };
        inp.click();
    }
    // перед перерисовкой формы запоминаем введённое
    let draft = null;
    function keepForm() {
        const f = $('gdx-form'); if (!f) return;
        draft = { title: $('gdx-title').value, type: $('gdx-type').value, status: $('gdx-status').value, price: $('gdx-price').value, giftFrom: $('gdx-giftfrom').value,
            date: $('gdx-date').value, rating: $('gdx-rating').value, url: $('gdx-url').value, note: $('gdx-note').value, owned: $('gdx-owned').checked };
    }
    function restoreForm() {
        if (!draft || !$('gdx-form')) return;
        const m = { title: 'gdx-title', type: 'gdx-type', price: 'gdx-price', giftFrom: 'gdx-giftfrom', date: 'gdx-date', rating: 'gdx-rating', url: 'gdx-url', note: 'gdx-note' };
        Object.entries(m).forEach(([k, id]) => { $(id).value = draft[k]; });
        const sel = $('gdx-status');
        sel.value = [...sel.options].some(o => o.value === draft.status) ? draft.status : '';
        $('gdx-owned').checked = draft.owned;
    }

    /* ---------- вставка в страницу игры ---------- */
    function decorate() {
        const body = $('gd-body');
        if (!body || !body.firstElementChild || body.querySelector('#gdx-dlc')) return;
        const modal = $('game-detail-modal');
        const g = modal && !modal.classList.contains('hidden') ? currentGame() : null;
        if (!g) return;
        // плитки — сразу под шапкой
        const head = body.querySelector(':scope > .flex');
        if (head && !body.querySelector('.gdx-tiles')) head.insertAdjacentHTML('afterend', tilesHTML(g));
        // дополнения — перед прохождением, чтобы были на виду
        const first = body.querySelector(':scope > .gd-sec');
        const sec = document.createElement('div');
        sec.innerHTML = sectionHTML(g);
        if (first) first.before(sec.firstElementChild); else body.appendChild(sec.firstElementChild);
    }

    // какая игра открыта: берём по заголовку + платформе нельзя, поэтому ловим id из кнопок страницы
    function currentGame() {
        const el = document.querySelector('#gd-body [data-act="share"][data-id]');
        return el ? gameById(el.dataset.id) : null;
    }

    function refresh(fresh) {
        const g = currentGame();
        if (!g) return;
        if (formOpen && !fresh) keepForm();   // не терять набранное при любых перерисовках (кроме открытия новой формы)
        const old = $('gdx-dlc');
        const tiles = document.querySelector('#gd-body .gdx-tiles');
        if (tiles) tiles.outerHTML = tilesHTML(g);
        if (old) { const t = document.createElement('div'); t.innerHTML = sectionHTML(g); old.replaceWith(t.firstElementChild); restoreForm(); }
    }

    function persist() {
        try { window.mhAchSyncAll && window.mhAchSyncAll(); } catch (_) {}   // «куплено» у DLC влияет на зачёт групп ачивок (46-game-achievements.js)
        try { checkAchievements(); } catch (_) {}
        const ok = persistData();
        try { updateUI(); } catch (_) {}
        return ok;
    }

    function init() {
        const body = $('gd-body');
        const modal = $('game-detail-modal');
        if (!body || !modal) return;
        new MutationObserver(() => decorate()).observe(body, { childList: true });
        modal.addEventListener('click', e => {
            const a = e.target.closest('[data-act^="dlc-"]');
            if (!a) return;
            const g = currentGame();
            if (!g) return;
            const row = a.closest('[data-dlc]');
            const act = a.dataset.act;
            const d = row ? dlcsOf(g).find(x => x.id === row.dataset.dlc) : null;
            switch (a.dataset.act) {
                case 'dlc-img': pickImage(); break;
                case 'dlc-imgdel': keepForm(); formImg = ''; refresh(); break;
                case 'dlc-from': { keepForm(); const v = a.dataset.v; formFrom = formFrom.includes(v) ? formFrom.filter(x => x !== v) : [...formFrom, v]; refresh(); break; }
                case 'dlc-kind': { keepForm(); const v = a.dataset.v; formKind = v && formKind !== v ? v : ''; if (formKind) formApprox = false; refresh(); break; }
                case 'dlc-approx': keepForm(); formApprox = !formApprox; refresh(); break;
                case 'dlc-more': keepForm(); formMore = !formMore; refresh(); break;
                case 'dlc-flt': flt = a.dataset.v || 'all'; refresh(); break;
                case 'dlc-new': editId = null; formOpen = true; formImg = ''; draft = null; formKind = ''; formApprox = false; formMore = false; formFrom = g.platform ? [g.platform] : []; refresh(true); $('gdx-title')?.focus(); break;
                case 'dlc-cancel': editId = null; formOpen = false; draft = null; refresh(true); break;
                case 'dlc-edit': if (d) { editId = d.id; formOpen = true; draft = null; formImg = d.img || ''; formKind = kindOf(d); formApprox = !!d.approx && !formKind; formMore = false; formFrom = Array.isArray(d.from) ? [...d.from] : []; refresh(true); $('gdx-title')?.focus(); } break;
                case 'dlc-own':
                    if (d) {
                        d.owned = !d.owned;
                        if (d.owned && !d.date) d.date = todayISO();
                        if (!d.owned && NEED_OWNED.includes(stOf(d))) { d.status = ''; d.done = false; }   // без дополнения его не пройти
                        persist(); refresh();
                    }
                    break;
                case 'dlc-status':
                    if (d) {
                        const seq = ['', ...Object.keys(ST).filter(k => d.owned || !NEED_OWNED.includes(k))];
                        const next = seq[(Math.max(0, seq.indexOf(stOf(d))) + 1) % seq.length];
                        d.status = next; d.done = next === 'completed';
                        persist(); refresh();
                    }
                    break;
                case 'dlc-del':
                    if (d) {
                        const idx = g.dlcs.indexOf(d);
                        g.dlcs = g.dlcs.filter(x => x !== d);
                        persist(); refresh();
                        showToast(`Дополнение «${d.title}» удалено`);
                        window.__mhLastDlc = { gid: g.id, d, idx };
                    }
                    break;
                case 'dlc-save': {
                    const title = $('gdx-title').value.trim();
                    if (!title) { showToast('Введите название дополнения', 'error'); $('gdx-title').focus(); break; }
                    const rec = {
                        title,
                        type: $('gdx-type').value,
                        price: num($('gdx-price').value),
                        approx: formApprox,
                        date: $('gdx-date').value || '',
                        owned: $('gdx-owned').checked,
                        img: formImg || '',
                        from: [...formFrom],
                        free: formKind,
                        giftFrom: $('gdx-giftfrom').value.trim(),
                        rating: Math.min(5, num($('gdx-rating').value)),
                        url: $('gdx-url').value.trim(),
                        note: $('gdx-note').value.trim()
                    };
                    if (rec.free) { rec.price = 0; rec.approx = false; }
                    if (rec.free !== 'gift' && rec.free !== 'family') rec.giftFrom = '';
                    // статус прохождения — только у сюжетных/играбельных, и только если дополнение есть
                    rec.status = playable(rec) ? $('gdx-status').value : '';
                    if (!rec.owned && NEED_OWNED.includes(rec.status)) rec.status = '';
                    rec.done = rec.status === 'completed';
                    if (rec.owned && !rec.date) rec.date = todayISO();
                    if (!Array.isArray(g.dlcs)) g.dlcs = [];
                    if (editId) { const ex = g.dlcs.find(x => x.id === editId); if (ex) Object.assign(ex, rec); }
                    else g.dlcs.push({ id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...rec });
                    editId = null; formOpen = false; draft = null; formImg = '';
                    persist(); refresh(true);
                    showToast('Дополнение сохранено 🧩', 'success');
                    break;
                }
            }
        });
        // тип и «есть в библиотеке» меняют набор полей формы (статус прохождения)
        modal.addEventListener('change', e => { if (e.target.id === 'gdx-type' || e.target.id === 'gdx-owned') { keepForm(); refresh(); } });
        // Enter в поле названия = добавить
        modal.addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.target.id === 'gdx-title') { e.preventDefault(); modal.querySelector('[data-act="dlc-save"]')?.click(); }
        });
        // при закрытии страницы сбрасываем форму
        new MutationObserver(() => { if (modal.classList.contains('hidden')) { editId = null; formOpen = false; flt = 'all'; draft = null; } })
            .observe(modal, { attributes: true, attributeFilter: ['class'] });
    }

    if (document.getElementById('gd-body')) init();
    else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 37-game-dlc.js', err); }

;/* 38-game-sync.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const num = v => Math.max(0, Number(v) || 0);
    const hrs = h => `${Math.round(num(h) * 10) / 10} ч`;
    /* normT вызывается на каждую пару игр (siblings → O(n²)); результат зависит только от строки, поэтому кэшируем */
    const NORM_CACHE = new Map();
    const normT = t => {
        const raw = String(t || '');
        let v = NORM_CACHE.get(raw);
        if (v === undefined) {
            v = raw.replace(/[™®©℠]/g, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '');
            if (NORM_CACHE.size > 20000) NORM_CACHE.clear();
            NORM_CACHE.set(raw, v);
        }
        return v;
    };
    const dlcsOf = g => (Array.isArray(g?.dlcs) ? g.dlcs : []);

    const opts = g => ({ hours: true, dlcs: true, trophies: false, prio: false, links: [], ignore: [], ...(g?.sync || {}) });
    function setOpt(g, patch) { g.sync = { ...opts(g), ...patch }; }

    // На время построения «Любимого» собираем названия и обратные ссылки один раз.
    // Индекс не хранится между отрисовками и не используется при записи данных.
    window.mhGameVersionIndex = () => {
        const byId = new Map(), titles = new Map(), linked = new Map();
        function append(map, key, game) {
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(game);
        }
        for (const x of data.games || []) {
            if (!byId.has(x.id)) byId.set(x.id, x);
            const key = normT(x.title);
            if (key) append(titles, key, x);
            for (const id of x.sync?.links || []) append(linked, id, x);
        }
        const index = { byId, titles, linked };
        return id => {
            const g = byId.get(id);
            if (!g) return null;
            const group = [g, ...siblings(g, index).map(s => s.g)];
            return { group, primary: group.find(x => opts(x).prio) || null };
        };
    };

    /** все версии этой же игры (без неё самой) */
    function siblings(g, index) {
        const o = opts(g), key = normT(g.title);
        const out = new Map();
        const candidates = index ? index.titles.get(key) : data.games;
        (candidates || []).forEach(x => {
            if (x.id === g.id || o.ignore.includes(x.id)) return;
            if (opts(x).ignore.includes(g.id)) return;
            if (key && normT(x.title) === key) out.set(x.id, { g: x, auto: true });
        });
        o.links.forEach(id => { const x = index ? index.byId.get(Number(id)) : gameById(id); if (x && x.id !== g.id && !out.has(id)) out.set(id, { g: x, auto: false }); });
        const incoming = index ? index.linked.get(g.id) : data.games;
        (incoming || []).forEach(x => { if (x.id !== g.id && opts(x).links.includes(g.id) && !out.has(x.id) && !o.ignore.includes(x.id)) out.set(x.id, { g: x, auto: false }); });
        return [...out.values()];
    }

    const groupOf = g => [g, ...siblings(g).map(s => s.g)];
    const primaryOf = g => groupOf(g).find(x => opts(x).prio) || null;
    function setPrimary(g, id) { groupOf(g).forEach(x => setOpt(x, { prio: id != null && x.id === id })); }

    /* ---------- слияние ----------
       Общий «каталог» дополнения (название, тип, картинка, ссылка, заметка, оценка) синхронизируется между версиями.
       Личное по версии — «есть/нет», дата, цена, статус прохождения, подарок/бесплатно, платформа — у каждой версии своё:
       DLC может быть куплено в PS5, но не в Steam. */
    const DLC_SHARED = ['title', 'type', 'img', 'url', 'note', 'rating'];
    const DLC_OWN = ['owned', 'date', 'price', 'approx', 'free', 'giftFrom', 'status', 'done', 'from'];
    /** новая запись у другой версии: каталог копируется, «куплено» — нет (по умолчанию «Хочу купить» на этой платформе) */
    function copyDlc(src, to) { const r = { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), owned: false, from: to && to.platform ? [to.platform] : [] }; DLC_SHARED.forEach(k => { if (src[k] !== undefined) r[k] = src[k]; }); return r; }

    /** источник правды — g: добавляет недостающие дополнения (как «не куплено») и обновляет общие поля совпавших по названию */
    function pushDlcs(g, overwrite) {
        if (!opts(g).dlcs) return 0;
        let changed = 0;
        siblings(g).forEach(({ g: s }) => {
            if (!opts(s).dlcs) return;
            if (!Array.isArray(s.dlcs)) s.dlcs = [];
            dlcsOf(g).forEach(d => {
                const ex = s.dlcs.find(x => normT(x.title) === normT(d.title));
                if (!ex) { s.dlcs.push(copyDlc(d, s)); changed++; }
                else if (overwrite) { DLC_SHARED.forEach(k => { if (d[k] !== undefined && d[k] !== '' && ex[k] !== d[k]) { ex[k] = d[k]; changed++; } }); }
                else DLC_SHARED.forEach(k => { if ((ex[k] === undefined || ex[k] === '' || ex[k] === 0) && d[k]) { ex[k] = d[k]; changed++; } });
            });
        });
        return changed;
    }
    /** где ещё есть это дополнение: для подписи на карточке («PS5 ✓ · Steam ✗») */
    window.mhDlcOtherVersions = (g, d) => {
        if (!g || !d || !opts(g).dlcs) return [];
        return siblings(g).filter(s => opts(s.g).dlcs).map(s => {
            const x = dlcsOf(s.g).find(y => normT(y.title) === normT(d.title));
            return x ? { platform: s.g.platform || 'Другое', owned: !!x.owned } : null;
        }).filter(Boolean);
    };
    /** полная синхронизация: сначала собираем недостающее со всех, потом раздаём */
    function syncAll(g) {
        let n = 0;
        const prim = primaryOf(g);
        if (opts(g).dlcs) {
            siblings(g).forEach(({ g: s }) => { if (opts(s).dlcs) n += pushDlcs(s, false); });
            n += pushDlcs(g, false);
            if (prim && opts(prim).dlcs) n += pushDlcs(prim, true);   // приоритетная версия — главная: её данные перезаписывают остальные
        }
        if (opts(g).trophies) {
            const src = (prim && opts(prim).trophies && prim.trophy ? prim : null) || [g, ...siblings(g).map(x => x.g)].filter(x => opts(x).trophies && x.trophy)
                .sort((a, b) => num(b.trophyDone) - num(a.trophyDone))[0];
            if (src) [g, ...siblings(g).map(x => x.g)].forEach(x => {
                if (!opts(x).trophies || x === src || (Array.isArray(x.achList) && x.achList.length)) return;   // у игры со списком ачивок счётчики считаются по списку
                x.trophy = src.trophy; x.trophyDone = src.trophyDone; x.trophyTotal = src.trophyTotal; n++;
            });
        }
        return n;
    }

    function persist() { try { window.mhAchSyncAll && window.mhAchSyncAll(); } catch (_) {} try { checkAchievements(); } catch (_) {} const ok = persistData(); try { updateUI(); } catch (_) {} return ok; }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    .gsy-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
    .gsy-row.is-me{border-color:rgba(139,92,246,.5);background:rgba(139,92,246,.08)}
    .gsy-row .gsy-h{margin-left:auto;text-align:right;font-weight:900;color:#fff;white-space:nowrap}
    .gsy-row .gsy-h small{display:block;font-size:10px;color:#9ca3af;font-weight:700}
    .gsy-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:6px}
    .gsy-bar i{display:block;height:100%;background:var(--theme-btn,#8b5cf6)}
    .gsy-set{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    .gsy-tg{padding:6px 12px;border-radius:12px;font-size:12px;font-weight:800;cursor:pointer;color:#9ca3af;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);transition:all .2s}
    .gsy-tg.is-on{color:#34d399;border-color:rgba(52,211,153,.5);background:rgba(52,211,153,.12)}
    .gsy-x{padding:4px 8px;border-radius:8px;font-size:11px;cursor:pointer;color:#9ca3af;background:rgba(255,255,255,.06)}
    .gsy-x:hover{color:#fca5a5}
    .gsy-x.gsy-p{color:#facc15;background:rgba(250,204,21,.14);border:1px solid rgba(250,204,21,.4)}
    `;
    document.head.appendChild(css);

    let panelOpen = false;

    function sectionHTML(g) {
        const sib = siblings(g), o = opts(g);
        const all = [{ g, me: true }, ...sib.map(s => ({ g: s.g, auto: s.auto }))];
        const total = all.reduce((s, x) => s + num(x.g.hours), 0);
        const prim = primaryOf(g);
        const rows = all.map(x => {
            const h = num(x.g.hours), pct = total ? Math.round(h / total * 100) : 0;
            const dl = dlcsOf(x.g).filter(d => d.owned).length;
            const isP = !!prim && prim.id === x.g.id;
            return `<div class="gsy-row${x.me ? ' is-me' : ''}" data-pid="${x.g.id}" ${x.me ? '' : `data-sid="${x.g.id}"`}>
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">${window.mhPlatLogo ? window.mhPlatLogo.pill(x.g.platform || 'Другое') : esc(x.g.platform || '')}
                        <span class="text-sm font-bold text-white">${x.me ? 'Эта версия' : esc(x.g.title)}</span>
                        ${x.me ? '' : `<span class="text-[10px] text-gray-500">${x.auto ? 'найдена по названию' : 'добавлена вручную'}</span>`}</div>
                    <div class="gsy-bar"><i style="width:${pct}%"></i></div>
                    <p class="text-[11px] text-gray-500 mt-1">🧩 ${dl} доп.${x.g.trophy ? ` · 🏆 ${x.g.trophy === 'full' ? '100%' : `${num(x.g.trophyDone)}/${num(x.g.trophyTotal) || '?'}`}` : ''}</p>
                </div>
                <button type="button" class="gsy-x${isP ? ' gsy-p' : ''}" data-act="gsy-prio" title="${isP ? 'Приоритетная версия (нажмите, чтобы снять)' : 'Сделать приоритетной'}">${isP ? '⭐ Главная' : '☆'}</button>
                <div class="gsy-h">${h ? hrs(h) : '—'}<small>${h && total ? pct + '%' : 'нет часов'}</small></div>
                ${x.me ? '' : `<button type="button" class="gsy-x" data-act="gsy-open" title="Открыть эту версию">↗</button><button type="button" class="gsy-x" data-act="gsy-unlink" title="Отвязать">✕</button>`}
            </div>`;
        }).join('');
        const used = new Set([g.id, ...sib.map(s => s.g.id)]);
        const cand = (data.games || []).filter(x => !used.has(x.id)).sort((a, b) => String(a.title).localeCompare(String(b.title), 'ru'));
        const tg = (k, label) => `<button type="button" class="gsy-tg${o[k] ? ' is-on' : ''}" data-act="gsy-tg" data-k="${k}" aria-pressed="${!!o[k]}">${o[k] ? '✓ ' : ''}${label}</button>`;
        return `<div class="gd-sec mt-5" id="gsy">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">🔗 Версии игры${sib.length ? ` · ${all.length}` : ''}</p>
                <div class="flex gap-2 flex-wrap">${sib.length ? '<button type="button" class="gd-tool" data-act="gsy-sync">🔄 Синхронизировать</button>' : ''}<button type="button" class="gd-tool" data-act="gsy-panel">${panelOpen ? 'Скрыть' : '＋ Привязать версию'}</button></div>
            </div>
            ${sib.length ? `<div class="space-y-2">${rows}</div>
                <p class="text-xs text-gray-400 mt-3">Всего по всем версиям: <b class="text-white">${total ? hrs(total) : '—'}</b></p>`
                : '<p class="text-xs text-gray-500">Других версий этой игры в коллекции не найдено. Добавьте игру на другой платформе с тем же названием — она подтянется сама, или привяжите вручную.</p>'}
            <div class="gsy-set" role="group" aria-label="Что синхронизировать">
                <span class="text-[11px] text-gray-500 self-center">Синхронизировать:</span>
                ${tg('hours', '⏱ Часы (разбивка и итог)')}${tg('dlcs', '🧩 Дополнения')}${tg('trophies', '🏆 Достижения')}
            </div>
            ${sib.length ? '<p class="text-[11px] text-gray-500 mt-2">⭐ <b>Главная версия</b> — её дополнения и данные берутся за основу при синхронизации, и именно она показывается в «Любимом».</p>' : ''}
            ${panelOpen ? `<div class="mt-3 flex gap-2 flex-wrap"><select id="gsy-pick" class="gd-input" style="max-width:100%;background:#0d0d14"><option value="">— выберите игру из коллекции —</option>${cand.map(x => `<option value="${x.id}">${esc(x.title)} · ${esc(x.platform || '')}</option>`).join('')}</select>
                <button type="button" class="gd-tool" data-act="gsy-link">Привязать</button></div>
                <p class="text-[11px] text-gray-500 mt-2">Нужной версии нет в списке? Сначала добавьте игру обычной кнопкой «＋», потом вернитесь сюда — если название совпадает, она привяжется автоматически.</p>` : ''}
        </div>`;
    }

    function decorate() {
        const body = $('gd-body');
        if (!body || !body.firstElementChild || body.querySelector('#gsy')) return;
        const modal = $('game-detail-modal');
        if (!modal || modal.classList.contains('hidden')) return;
        const g = current();
        if (!g) return;
        const t = document.createElement('div');
        t.innerHTML = sectionHTML(g);
        const dlc = body.querySelector('#gdx-dlc');
        const tiles = body.querySelector('.gdx-tiles');
        if (dlc) dlc.before(t.firstElementChild);
        else if (tiles) tiles.after(t.firstElementChild);
        else { const first = body.querySelector(':scope > .gd-sec'); if (first) first.before(t.firstElementChild); else body.appendChild(t.firstElementChild); }
    }
    function current() { const el = document.querySelector('#gd-body [data-act="share"][data-id]'); return el ? gameById(el.dataset.id) : null; }
    function rerender() { const g = current(); if (g && typeof window.openGameDetail === 'function') window.openGameDetail(g.id); else refresh(); }
    function refresh() { const g = current(); const old = $('gsy'); if (!g || !old) return; const t = document.createElement('div'); t.innerHTML = sectionHTML(g); old.replaceWith(t.firstElementChild); }

    function init() {
        const body = $('gd-body'), modal = $('game-detail-modal');
        if (!body || !modal) return;
        new MutationObserver(() => decorate()).observe(body, { childList: true });
        modal.addEventListener('click', e => {
            const a = e.target.closest('[data-act^="gsy-"]');
            if (a) {
                const g = current(); if (!g) return;
                const sid = Number(a.closest('[data-sid]')?.dataset.sid);
                switch (a.dataset.act) {
                    case 'gsy-panel': panelOpen = !panelOpen; refresh(); break;
                    case 'gsy-tg': { const k = a.dataset.k; setOpt(g, { [k]: !opts(g)[k] }); persist(); rerender(); break; }
                    case 'gsy-sync': { const n = syncAll(g); persist(); rerender(); showToast(n ? `Синхронизировано: ${n} изм. 🔄` : 'Всё уже совпадает ✓', 'success'); break; }
                    case 'gsy-link': {
                        const id = Number($('gsy-pick')?.value); if (!id) { showToast('Выберите игру', 'error'); break; }
                        const o = opts(g); setOpt(g, { links: [...new Set([...o.links, id])], ignore: o.ignore.filter(x => x !== id) });
                        const s = gameById(id); if (s) setOpt(s, { ignore: opts(s).ignore.filter(x => x !== g.id) });
                        const n = syncAll(g); persist(); panelOpen = false; rerender(); showToast(`Версия привязана 🔗${n ? ` · синхронизировано: ${n}` : ''}`, 'success'); break;
                    }
                    case 'gsy-unlink': {
                        if (!sid) break;
                        const o = opts(g); setOpt(g, { links: o.links.filter(x => x !== sid), ignore: [...new Set([...o.ignore, sid])] });
                        const s = gameById(sid); if (s) setOpt(s, { links: opts(s).links.filter(x => x !== g.id) });
                        persist(); rerender(); showToast('Версия отвязана'); break;
                    }
                    case 'gsy-prio': {
                        const pid = Number(a.closest('[data-pid]')?.dataset.pid); if (!pid) break;
                        const cur = primaryOf(g);
                        setPrimary(g, cur && cur.id === pid ? null : pid);
                        if (!(cur && cur.id === pid)) syncAll(g);
                        persist(); rerender(); showToast(cur && cur.id === pid ? 'Приоритет снят' : '⭐ Главная версия выбрана', 'success'); break;
                    }
                    case 'gsy-open': if (sid && typeof window.openGameDetail === 'function') window.openGameDetail(sid); break;
                }
                return;
            }
            // удаление дополнения: убираем его и у других версий (если у них включена синхронизация дополнений)
            if (e.target.closest('[data-act="dlc-del"]')) {
                setTimeout(() => {
                    const g = current(), l = window.__mhLastDlc;
                    if (!g || !l || l.gid !== g.id || !opts(g).dlcs || dlcsOf(g).some(x => x.id === l.d.id)) return;
                    let n = 0;
                    siblings(g).forEach(({ g: s }) => {
                        if (!opts(s).dlcs || !Array.isArray(s.dlcs)) return;
                        const before = s.dlcs.length;
                        s.dlcs = s.dlcs.filter(x => normT(x.title) !== normT(l.d.title) || x.owned);   // купленное на другой платформе не трогаем
                        n += before - s.dlcs.length;
                    });
                    window.__mhLastDlc = null;
                    if (n) persist();
                    refresh();
                }, 0);
                return;
            }
            // после любого действия с дополнением (обработчик 37-game-dlc.js уже отработал) — раздаём изменения версиям
            if (e.target.closest('[data-act="dlc-save"],[data-act="dlc-own"],[data-act="dlc-done"]')) {
                setTimeout(() => { const g = current(); if (g && siblings(g).length && pushDlcs(g, true)) persist(); refresh(); }, 0);
            }
        });
        new MutationObserver(() => { if (modal.classList.contains('hidden')) panelOpen = false; }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }

    window.mhGamePrimary = g => primaryOf(g);
    window.mhGameSiblings = g => siblings(g).map(s => s.g);
    window.mhGameTotalHours = g => opts(g).hours ? [g, ...siblings(g).filter(s => opts(s.g).hours).map(s => s.g)].reduce((s, x) => s + num(x.hours), 0) : num(g.hours);

    if ($('gd-body')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 38-game-sync.js', err); }

;/* 39-game-editor.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const PARTS = [['box', '📦', 'Коробка'], ['disc', '💿', 'Диск'], ['manual', '📖', 'Мануал'], ['inserts', '🖼️', 'Вкладыши'], ['slip', '🎴', 'Слипкейс / оби']];
    const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

    /* ================= КАРАНДАШ: дополнительные поля ================= */
    let mTrophy = '', mParts = {};
    // магазин / лаунчер — только для семейства «Телефон» (Google Play, App Store, Epic Games…)
    let mStore = '';
    const STORES = ['Google Play', 'App Store', 'Epic Games', 'Galaxy Store', 'Другое'];
    const isPhonePlat = name => { const r = (window.mhGamePlat?.PLATFORMS || []).find(p => p[0] === name); return !!r && r[2] === 'phone'; };

    function setupEditor() {
        const modal = $('game-modal'), blk = $('gx-block');
        if (!modal || !blk || modal.dataset.gxm === '1') return modal?.dataset.gxm === '1';
        modal.dataset.gxm = '1';

        const more = document.createElement('div');
        more.id = 'gx-more';
        more.className = 'space-y-3';
        more.innerHTML = `
            <label class="gxm-check"><input type="checkbox" id="gx-coop" class="accent-purple-500"> <span>🤝 Кооператив<small class="block text-[11px] text-gray-500">Можно играть вдвоём / командой — игра попадёт в фильтр «Режим»</small></span></label>
            <div id="gx-parts-box">
                <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">Комплектность <span class="normal-case font-semibold text-gray-600">· только для дисков</span></label>
                <div id="gx-parts" class="flex flex-wrap gap-2" role="group" aria-label="Комплектность"></div>
            </div>
            <div>
                <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">🏆 Ачивки / трофеи <span class="normal-case font-semibold text-gray-600">· необязательно</span></label>
                <div id="gx-trophy" class="flex flex-wrap gap-2" role="group" aria-label="Ачивки"></div>
                <div id="gx-tnums" class="grid grid-cols-2 gap-3 mt-2 hidden">
                    <input id="gx-tdone" type="number" min="0" step="1" placeholder="Получено" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm">
                    <input id="gx-ttotal" type="number" min="0" step="1" placeholder="Всего в игре" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm">
                </div>
            </div>
            <div>
                <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">Заметки и личное мнение</label>
                <textarea id="gx-note" rows="3" placeholder="Впечатления, версия издания, особенности диска, что понравилось…" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm"></textarea>
            </div>
            <p class="text-[11px] text-gray-500">Фото диска и дополнения (DLC) добавляются на странице игры.</p>`;
        blk.insertAdjacentElement('afterend', more);

        $('gx-parts').addEventListener('click', e => {
            const b = e.target.closest('[data-p]'); if (!b) return;
            mParts[b.dataset.p] = !mParts[b.dataset.p]; paintParts();
        });
        $('gx-trophy').addEventListener('click', e => {
            const b = e.target.closest('[data-t]'); if (!b) return;
            mTrophy = b.dataset.t; paintTrophy();
        });
        const pk = $('gx-picker');
        if (pk && !$('gx-store')) {
            const sb = document.createElement('div'); sb.id = 'gx-store'; sb.className = 'hidden';
            sb.innerHTML = `<label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5 mt-3">Магазин / лаунчер</label><div id="gx-store-btns" class="flex flex-wrap gap-2" role="group" aria-label="Магазин"></div>`;
            pk.appendChild(sb);
            sb.addEventListener('click', e => {
                const b = e.target.closest('[data-store]'); if (!b) return;
                mStore = mStore === b.dataset.store ? '' : b.dataset.store; paintStore();
            });
        }
        $('game-digital')?.addEventListener('change', syncDigital);
        $('gx-picker')?.addEventListener('click', () => setTimeout(syncDigital, 0));
        $('game-platform')?.addEventListener('change', syncDigital);
        try { layoutModal(modal, more); } catch (err) { console.error('[MIRVEL] layoutModal', err); }
        return true;
    }

    /* ---------- раскладка окна: широкое, две колонки, карточки ---------- */
    function syncDigital() {
        const plat = $('game-platform')?.value || '';
        const stores = window.mhGamePlat?.DIGITAL_STORES;
        const dig = !!$('game-digital')?.checked || (stores ? stores.has(plat) : ['Steam', 'Epic Games', 'GOG'].includes(plat));
        $('gx-parts-box')?.classList.toggle('hidden', dig);
        $('gxm-parts-card')?.classList.toggle('hidden', dig);
        const rc = $('gxm-region'); if (rc) rc.classList.toggle('hidden', dig);   // у цифровых игр регион не нужен
        // состояние (M / NM / VG…) — только для физических копий
        const cond = $('game-condition');
        if (cond) {
            cond.classList.toggle('hidden', dig);
            if (dig) cond.value = '';
            const row = cond.parentElement; if (row) row.style.gridTemplateColumns = dig ? 'repeat(2,minmax(0,1fr))' : '';
        }
        // код диска — тоже только для дисков
        const disc = $('gx-disc');
        if (disc) {
            disc.classList.toggle('hidden', dig);
            const row = disc.parentElement; if (row) row.style.gridTemplateColumns = dig ? '1fr' : '';
        }
        paintParts();
        paintStore();
    }
    function paintStore() {
        const box = $('gx-store'); if (!box) return;
        const on = isPhonePlat($('game-platform')?.value || '');
        box.classList.toggle('hidden', !on);
        if (!on) return;
        $('gx-store-btns').innerHTML = STORES.map(n => `<button type="button" class="gd-part${mStore === n ? ' is-on' : ''}" data-store="${esc(n)}" aria-pressed="${mStore === n}">${n}${mStore === n ? ' ✓' : ''}</button>`).join('');
    }
    function layoutModal(modal, more) {
        const panel = modal.firstElementChild;
        // modal-ready (17-convenience.js) задаёт overflow:hidden !important — из-за этого окно не листалось
        panel.classList.remove('space-y-4', 'p-8', 'modal-ready', 'overflow-y-auto');
        panel.style.removeProperty('overflow');
        panel.classList.add('gxm-panel');
        const header = panel.firstElementChild;
        const card = (title, ...nodes) => {
            const c = document.createElement('section'); c.className = 'gxm-card';
            if (title) c.insertAdjacentHTML('afterbegin', `<h3 class="gxm-t">${title}</h3>`);
            nodes.filter(Boolean).forEach(n => c.appendChild(n));
            return c;
        };
        const wrap = nodes => { const d = document.createElement('div'); d.className = 'gxm-fields'; nodes.filter(Boolean).forEach(n => d.appendChild(n)); return d; };
        const g = id => $(id);
        const rowOf = id => g(id)?.parentElement;

        // регион: отдельная ячейка, показывается только для дисков
        const regionCell = g('game-region')?.parentElement;
        if (regionCell) { regionCell.id = 'gxm-region'; regionCell.querySelector('label').textContent = 'Регион диска'; }
        const digitalLabel = g('game-digital')?.closest('label');
        const coverBtn = [...panel.querySelectorAll('button')].find(b => b.getAttribute('onclick')?.includes('game-img'));   // ищем по onclick: текст кнопки «Выбрать обложку» не совпадал с /Обложка/ и кнопка пропадала
        const coverBtnBox = coverBtn && coverBtn.parentElement?.classList.contains('ico-row') ? coverBtn.parentElement : coverBtn;   // вместе с 🔎, если она уже подмонтирована
        const coverFile = g('game-img'), coverStatus = g('game-img-status');
        const saveBtn = [...panel.querySelectorAll('button')].find(b => b.getAttribute('onclick') === 'saveGameItem()');
        const cancelBtn = [...panel.querySelectorAll('button')].find(b => b.getAttribute('onclick') === "closeModal('game-modal')" && b.textContent.trim() === 'Отмена');
        const ratingBlock = g('game-rating-stars')?.parentElement;
        const picker = g('gx-picker'), blk = g('gx-block');
        const coopLabel = g('gx-coop')?.closest('label');
        const platRow = g('game-platform')?.closest('.grid');

        // скрываем длинные подсказки
        blk?.querySelectorAll(':scope > p').forEach(p => p.classList.add('hidden'));
        more.querySelectorAll(':scope > p').forEach(p => p.classList.add('hidden'));
        if (coverBtn) { coverBtn.className = 'gxm-btn'; }
        digitalLabel?.classList.add('gxm-check');

        const cThumb = document.createElement('div'); cThumb.id = 'gxm-thumb'; cThumb.className = 'gxm-thumb';
        const coverRow = document.createElement('div'); coverRow.className = 'gxm-cover';
        coverRow.append(cThumb); const cr = document.createElement('div'); cr.className = 'gxm-cover-r'; [coverBtnBox, coverStatus].forEach(n => n && cr.appendChild(n)); coverRow.append(cr);

        const left = document.createElement('div'); left.className = 'gxm-col';
        const mid = document.createElement('div'); mid.className = 'gxm-col';
        const right = document.createElement('div'); right.className = 'gxm-col';
        const priceFlags = modal.querySelector('.price-flags');   // «≈ цена примерная», «бесплатно», «подарок»…
        const pBlock = more.querySelector('#gx-parts-box'), tBlock = more.querySelector('#gx-trophy')?.parentElement, nBlock = more.querySelector('#gx-note')?.parentElement;
        // слева: основное, платформа, заметки — справа: прохождение, ачивки, комплектность, обложка (колонки ровнее, заметки не уезжают вниз)
        // слева: основное (с ценой), обложка, платформа — справа: прохождение, ачивки, комплектность, заметки (самое нужное выше, второстепенное ниже)
        left.append(
            card('📝 Основное', wrap([g('game-title'), rowOf('game-developer'), rowOf('game-year'), priceFlags, g('game-edition'), g('game-url')])),
            card('🖼️ Обложка', coverRow, coverFile)
        );
        mid.append(
            card('🎮 Платформа и формат', picker, digitalLabel, regionCell),
            card('🚦 Прохождение', blk, coopLabel, ratingBlock)
        );
        right.append(
            card('🏆 Ачивки', tBlock),
            card('📦 Комплектность', pBlock),
            card('💬 Заметки', nBlock)
        );
        // всё, что другие скрипты успели вставить в колонки (галочки цены, коллекции…), сохраняем — иначе у них пропадают узлы
        const leftovers = [...panel.querySelectorAll('.modal-col > *, .modal-body > *')]
            .filter(n => n !== more && !n.classList.contains('modal-col') && !n.classList.contains('modal-body'));
        const yearRow = rowOf('game-year');
        const extras = [];
        leftovers.forEach(n => {
            if (n.classList.contains('price-flags')) { if (!priceFlags && yearRow) yearRow.after(n); }
            else if (n.id === 'gx-collections') { n.querySelector(':scope > label')?.remove(); right.insertBefore(card('📚 Коллекции', n), right.children[1] || null); }
            else if (n.querySelector('input,select,textarea,button') || n.id) extras.push(n);
        });
        if (extras.length) { const ex = document.createElement('div'); ex.style.display = 'contents'; extras.forEach(n => ex.appendChild(n)); right.append(ex); }
        // убираем подписи, которые теперь дублируют заголовки карточек
        tBlock?.querySelector(':scope > label')?.remove(); pBlock?.querySelector(':scope > label')?.remove(); nBlock?.querySelector(':scope > label')?.remove();
        if (pBlock) pBlock.closest('.gxm-card').id = 'gxm-parts-card';

        const grid = document.createElement('div'); grid.className = 'gxm-wrap'; grid.append(left, mid, right);
        const foot = document.createElement('div'); foot.className = 'gxm-foot';
        [cancelBtn, saveBtn].forEach(b => { if (b) { b.classList.remove('w-full'); b.classList.add('gxm-fbtn'); foot.appendChild(b); } });
        // скрытый input id и скрытая платформа (select) остаются в DOM — на них опирается сохранение
        const keep = new Set([header, $('game-edit-id'), platRow]);
        [...panel.children].forEach(n => { if (!keep.has(n)) n.remove(); });
        if (platRow) platRow.className = 'hidden';
        const scroll = document.createElement('div'); scroll.className = 'gxm-scroll';
        if (platRow) scroll.appendChild(platRow);
        scroll.appendChild(grid);
        panel.append(scroll, foot);
    }

    function paintParts() {
        const dig = $('game-digital')?.checked;
        $('gx-parts').innerHTML = PARTS.map(([k, ico, l]) => `<button type="button" class="gd-part${mParts[k] ? ' is-on' : ''}" data-p="${k}" aria-pressed="${!!mParts[k]}">${ico} ${l}${mParts[k] ? ' ✓' : ''}</button>`).join('');
    }
    function paintTrophy() {
        const opt = (v, l) => `<button type="button" class="gx-status st-${v === 'full' ? 'completed' : v === 'some' ? 'playing' : 'none'}${mTrophy === v ? ' is-on' : ''}" data-t="${v}" aria-pressed="${mTrophy === v}">${l}</button>`;
        $('gx-trophy').innerHTML = opt('', 'Не отслеживаю') + opt('some', '🎯 Собираю') + opt('full', '🏆 Всё получено (100%)');
        $('gx-tnums').classList.toggle('hidden', !mTrophy);
    }

    function wrapModal() {
        const openPrev = window.openGameModal;
        window.openGameModal = (id = null) => {
            openPrev(id);
            setupEditor();
            const g = id ? gameById(id) : null;
            mTrophy = g?.trophy || '';
            mStore = g?.store || '';
            mParts = { ...(g?.parts || {}) };
            if ($('gx-note')) {
                $('gx-tdone').value = g?.trophyDone || '';
                $('gx-ttotal').value = g?.trophyTotal || '';
                $('gx-note').value = g?.note || '';
                $('gx-coop').checked = !!g?.coop;
                paintTrophy(); syncDigital();
                const th = $('gxm-thumb');
                if (th) { const u = String(g?.img || ''); th.innerHTML = /^(data:image\/|https?:\/\/)/i.test(u) ? `<img src="${esc(u)}" alt="">` : '🎮'; }
            }
        };
        const savePrev = window.saveGameItem;
        window.saveGameItem = async (...args) => {
            const editId = Number($('game-edit-id')?.value) || null;
            const before = new Set((data.games || []).map(x => x.id));
            const ex = $('gx-note') ? {
                trophy: mTrophy,
                trophyDone: Math.max(0, parseInt($('gx-tdone').value) || 0),
                trophyTotal: Math.max(0, parseInt($('gx-ttotal').value) || 0),
                note: $('gx-note').value,
                coop: $('gx-coop').checked,
                parts: { ...mParts },
                store: mStore
            } : null;
            await savePrev(...args);
            const item = editId ? gameById(editId) : (data.games || []).find(x => !before.has(x.id));
            if (!ex || !item || !$('game-modal').classList.contains('hidden')) return;   // форма осталась открытой — сохранение не прошло
            item.trophy = ex.trophy;
            item.trophyDone = ex.trophy ? ex.trophyDone : 0;
            item.trophyTotal = ex.trophy ? ex.trophyTotal : 0;
            item.note = ex.note;
            item.coop = !!ex.coop;
            item.parts = item.digital ? (item.parts || {}) : ex.parts;
            item.store = isPhonePlat(item.platform) ? (ex.store || '') : '';
            try { checkAchievements(); } catch (_) {}
            persistData();
            try { updateUI(); } catch (_) {}
            const det = $('game-detail-modal');
            if (det && !det.classList.contains('hidden') && typeof window.openGameDetail === 'function') window.openGameDetail(item.id);
        };
    }

    /* ================= СТРАНИЦА ИГРЫ: только просмотр ================= */
    const css = document.createElement('style');
    css.textContent = `.gv-line{font-size:13px;color:#d1d5db;display:flex;flex-wrap:wrap;gap:6px 16px}.gv-line b{color:#fff}
    .gv-note{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.6;color:#e5e7eb;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 14px}
    .gv-st{pointer-events:none}
    .gxm-wrap{display:grid;grid-template-columns:1fr;gap:16px;margin-top:14px}
    @media(min-width:760px){.gxm-wrap{grid-template-columns:1fr 1fr;align-items:start}}
    @media(min-width:1180px){.gxm-wrap{grid-template-columns:1fr 1fr 1fr}}
    .gxm-card.hidden,#gxm-region.hidden,#game-modal .hidden{display:none!important}
    .gxm-col{display:flex;flex-direction:column;gap:14px;min-width:0}
    .gxm-card{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:18px;background:linear-gradient(160deg,rgba(255,255,255,.055),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.09);box-shadow:0 6px 20px rgba(0,0,0,.18)}
    .gxm-card:empty{display:none}
    .gxm-t{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#9ca3af}
    .gxm-fields{display:flex;flex-direction:column;gap:8px}
    .gxm-fields input:not([type=checkbox]),.gxm-fields select{padding:9px 12px!important;font-size:13px!important;border-radius:11px!important}
    .gxm-fields .grid{gap:8px!important}
    #game-modal .price-flags{padding:2px 0}
    #game-modal .price-flags label{padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:11.5px;gap:7px}
    #game-modal .price-flags input[type=checkbox]{width:28px;height:16px}
    #game-modal .price-flags input[type=checkbox]::after{width:10px;height:10px}
    #game-modal .price-flags input[type=checkbox]:checked::after{transform:translateX(12px)}
    #game-modal #gx-disc,#game-modal #gx-hours{padding:9px 12px!important;font-size:13px!important}
    .gxm-fields .grid{display:grid}
    .gxm-thumb{width:68px;height:68px;border-radius:16px;overflow:hidden;background:rgba(255,255,255,.06);display:flex;align-items:center;justify-content:center;font-size:30px;flex-shrink:0;border:1px solid rgba(255,255,255,.1)}
    .gxm-thumb img{width:100%;height:100%;object-fit:cover}
    .gxm-btn{flex:1;width:100%;min-width:0;padding:10px;border-radius:12px;font-weight:800;font-size:13px;color:#fff;background:rgba(6,182,212,.7);cursor:pointer}
    .gxm-cover{display:flex;align-items:center;gap:12px}
    .gxm-cover-r{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:6px}
    .gxm-cover-r .ico-row{width:100%}
    .gxm-cover-r p{margin:0;text-align:left}
    .gxm-check{display:flex;align-items:center;gap:8px;font-size:13px;color:#d1d5db;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04)}
    .gxm-panel{display:flex!important;flex-direction:column;overflow:hidden!important;padding:0!important;max-width:min(1360px,96vw)!important;max-height:calc(100dvh - 32px)!important}
    .gxm-panel>:first-child{flex:0 0 auto;margin:0!important;padding:20px 26px 6px}
    .gxm-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:4px 26px 18px}
    .gxm-foot{flex:0 0 auto;display:flex;gap:10px;justify-content:flex-end;margin:0!important;padding:12px 26px calc(14px + env(safe-area-inset-bottom,0px));background:rgba(13,13,20,.96);border-top:1px solid rgba(255,255,255,.08)}
    @media(max-width:600px){.gxm-panel>:first-child{padding:16px 16px 4px}.gxm-scroll{padding:4px 14px 14px}.gxm-foot{padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px))}}
    .gxm-fbtn{flex:0 0 auto;width:auto!important;padding:11px 26px!important;border-radius:12px!important;font-weight:800}
    .gxm-foot .gxm-fbtn:last-child{flex:1 1 auto;max-width:340px}
    @media(max-width:600px){.gxm-foot{justify-content:stretch}.gxm-fbtn{flex:1!important;max-width:none!important}}
    /* страница игры: шире и компактнее */
    @media(min-width:900px){#game-detail-modal .gd-panel{max-width:min(1180px,96vw)!important}}

    /* тумблеры вместо системных галочек */
    #game-modal input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:38px;height:22px;margin:0;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);position:relative;cursor:pointer;transition:background .2s,border-color .2s}
    #game-modal input[type=checkbox]::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#e5e7eb;transition:transform .2s,background .2s;box-shadow:0 1px 3px rgba(0,0,0,.4)}
    #game-modal input[type=checkbox]:checked{background:linear-gradient(135deg,#8b5cf6,#22d3ee);border-color:transparent}
    #game-modal input[type=checkbox]:checked::after{transform:translateX(16px);background:#fff}
    #game-modal input[type=checkbox]:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:2px}
    #game-modal input[type=checkbox]:disabled{opacity:.45;cursor:default}
    #game-modal label:has(>input[type=checkbox]){display:flex;align-items:center;gap:10px;cursor:pointer}
    #game-modal .price-flags{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:#d1d5db}
    #game-modal .gxm-check{padding:9px 12px}
    .gv-grid{display:grid;grid-template-columns:1fr;gap:14px;margin-top:20px}
    @media(min-width:860px){.gv-grid{grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch}}
    .gv-grid > .gd-sec{margin-top:0!important;height:100%;display:flex;flex-direction:column;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07)}
    `;
    document.head.appendChild(css);

    function secBy(body, sel) { const el = body.querySelector(sel); return el ? el.closest('.gd-sec') : null; }

    function viewMode() {
        const body = $('gd-body');
        const modal = $('game-detail-modal');
        if (!body || !body.firstElementChild || body.dataset.gvDone === '1' || !modal || modal.classList.contains('hidden')) return;
        const idEl = body.querySelector('[data-act="share"][data-id]');
        const g = idEl ? gameById(idEl.dataset.id) : null;
        if (!g) return;
        body.dataset.gvDone = '1';

        // оценка — только показ
        const rg = body.querySelector('[data-act="rate"]')?.parentElement;
        if (rg) { if (g.rating) rg.outerHTML = `<div class="text-xl text-yellow-400" aria-label="Оценка ${g.rating} из 5">${stars(g.rating)}</div>`; else rg.remove(); }

        // «Прохождение»
        const st = secBy(body, '[data-act="status"]');
        if (st) {
            const btns = st.querySelectorAll('[data-act="status"]');
            let any = false;
            btns.forEach(b => { if (b.classList.contains('is-on')) { any = true; b.removeAttribute('data-act'); b.classList.add('gv-st'); } else b.remove(); });
            if (!any) st.querySelector('[role="group"]').innerHTML = '<span class="text-sm text-gray-500">Статус не выбран</span>';
            st.querySelector('.grid')?.remove();
            const online = st.querySelector('[data-act="online"]')?.closest('.border-t');
            online?.remove();
            const lines = [];
            if (Number(g.hours)) lines.push(`⏱ Наиграно: <b>${Math.round(Number(g.hours) * 10) / 10} ч</b>`);
            if (g.discCode) lines.push(`💿 Код диска: <b>${esc(g.discCode)}</b>`);
            if (lines.length) st.insertAdjacentHTML('beforeend', `<div class="gv-line mt-3">${lines.map(l => `<span>${l}</span>`).join('')}</div>`);
            if (!st.querySelector('[role=group] > *')) st.querySelector('[role=group]').remove();
        }
        // ачивки
        const tr = secBy(body, '[data-act="trophy"]');
        if (tr) {
            if (!g.trophy) tr.remove();
            else {
                tr.querySelectorAll('[data-act="trophy"]').forEach(b => { if (b.classList.contains('is-on')) { b.removeAttribute('data-act'); b.classList.add('gv-st'); } else b.remove(); });
                tr.querySelector('.grid')?.remove();
                const d = Number(g.trophyDone) || 0, t = Number(g.trophyTotal) || 0;
                if (t) tr.querySelector('.gd-sec-title')?.insertAdjacentHTML('afterend', '');
                if (t) tr.insertAdjacentHTML('beforeend', `<p class="text-xs text-gray-400 mt-1">Получено: <b class="text-white">${d}</b> из ${t}</p>`);
            }
        }
        // регион — уже есть чипом в шапке
        secBy(body, '[data-act="region"]')?.remove();
        // комплектность
        const pt = secBy(body, '[data-act="part"]');
        if (pt) {
            const on = [...pt.querySelectorAll('[data-act="part"].is-on')];
            pt.querySelectorAll('[data-act="part"]').forEach(b => { if (b.classList.contains('is-on')) { b.removeAttribute('data-act'); b.classList.add('gv-st'); } else b.remove(); });
            if (!on.length) pt.remove();
        }
        // заметки
        const nt = secBy(body, '#gd-note');
        let ntEl = nt;
        if (nt) {
            if (!String(g.note || '').trim()) { nt.remove(); ntEl = null; }
            else nt.innerHTML = `<p class="gd-sec-title">Заметки и личное мнение</p><div class="gv-note">${esc(g.note)}</div>`;
        }
        // прохождение + ачивки в одну линию, комплектность + заметки — следующая линия
        const items = [st, tr && tr.isConnected ? tr : null, pt && pt.isConnected ? pt : null, ntEl].filter(Boolean);
        if (items.length) {
            const grid = document.createElement('div'); grid.className = 'gv-grid';
            const anchor = body.querySelector('.gdx-tiles') || body.querySelector(':scope > .flex');
            if (anchor) anchor.after(grid); else body.prepend(grid);
            items.forEach(el => { grid.appendChild(el); if (el === ntEl || el === pt) { /* заметки на всю ширину, если одни */ } });
            if (ntEl && items.length % 2 === 1 && items[items.length - 1] === ntEl) ntEl.style.gridColumn = '1 / -1';
        }
    }

    function init() {
        const body = $('gd-body');
        if (body) new MutationObserver(() => { body.dataset.gvDone = ''; viewMode(); }).observe(body, { childList: true });
    }

    wrapModal();
    if ($('gd-body')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 39-game-editor.js', err); }

;/* 40-games-extras.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const listOn = () => !!(data.listMode && data.listMode.games);
    const mode = () => listOn() ? 'list' : (data.gameViewMode === 'covers' ? 'covers' : 'cards');
    const LABEL = { cards: 'Вид: карточки', covers: 'Вид: обложки', list: 'Вид: список' };

    const css = document.createElement('style');
    css.textContent = `
    [data-mh-list="games"]{display:none!important}
    #game-sort-bar{gap:10px;align-items:center}
    #game-sort-bar .gsort-sel{position:absolute!important;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden}   /* настоящий <select> остаётся — на нём держится логика */
    .gsort-chips{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 auto;min-width:0}
    .gsort-chip{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:800;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;white-space:nowrap;transition:color .18s,background .18s,border-color .18s,transform .18s}
    .gsort-chip .gsi{font-size:15px;line-height:1}
    .gsort-chip:hover{color:#fff;background:rgba(255,255,255,.1);transform:translateY(-1px)}
    .gsort-chip.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:linear-gradient(135deg,rgba(139,92,246,.38),rgba(34,211,238,.16));box-shadow:0 4px 16px rgba(139,92,246,.25)}
    #game-sort-bar .gsort-dir{display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:999px;font-size:12.5px;font-weight:800;color:#fff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.18);cursor:pointer;transition:all .2s;white-space:nowrap}
    #game-sort-bar .gsort-dir:hover{background:rgba(139,92,246,.3);border-color:var(--theme-btn,#8b5cf6)}
    @media(max-width:640px){
        #game-sort-bar{flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
        #game-sort-bar::-webkit-scrollbar{display:none}
        #game-sort-bar>*{flex-shrink:0}
        .gsort-chips{flex-wrap:nowrap;flex:0 0 auto}
    }
    `;
    document.head.appendChild(css);

    function paint() {
        const b = $('game-view-btn');
        if (!b) return;
        const m = mode();
        if (b.textContent !== LABEL[m]) b.textContent = LABEL[m];
        b.title = 'Сменить вид: карточки → обложки → список';
    }
    function setList(on) {
        if (listOn() === on) return;
        const lb = document.querySelector('[data-mh-list="games"]');
        if (lb) { lb.click(); return; }
        if (!data.listMode) data.listMode = {};
        data.listMode.games = on; save();
    }
    function next() {
        const m = mode();
        if (m === 'cards') { data.gameViewMode = 'covers'; save(); }
        else if (m === 'covers') { data.gameViewMode = 'grid'; save(); setList(true); }
        else { setList(false); data.gameViewMode = 'grid'; save(); }
        paint();
    }

    /* ---------- сортировка: красивая панель-чипы поверх скрытого <select> ---------- */
    function buildSort() {
        const sel = $('game-sort-sel');
        if (!sel) return;
        let chips = $('gsort-chips');
        if (!chips) {
            chips = document.createElement('div');
            chips.id = 'gsort-chips'; chips.className = 'gsort-chips';
            chips.setAttribute('role', 'radiogroup'); chips.setAttribute('aria-label', 'Сортировать по');
            sel.insertAdjacentElement('afterend', chips);
            chips.addEventListener('click', e => {
                const b = e.target.closest('[data-sv]');
                if (!b || sel.value === b.dataset.sv) return;
                sel.value = b.dataset.sv;
                sel.dispatchEvent(new Event('change', { bubbles: true }));   // дальше работает прежняя логика из 16-games.js
            });
        }
        const sig = [...sel.options].map(o => o.value + o.textContent).join('|');
        if (chips.dataset.sig !== sig) {
            chips.dataset.sig = sig;
            chips.innerHTML = [...sel.options].map(o => {
                const t = o.textContent.trim(), m = t.match(/^(\S+)\s+(.*)$/);
                const ico = m ? m[1] : '', label = m ? m[2] : t;
                return `<button type="button" class="gsort-chip" role="radio" data-sv="${o.value}"><span class="gsi" aria-hidden="true">${ico}</span>${label}</button>`;
            }).join('');
        }
        chips.querySelectorAll('[data-sv]').forEach(b => {
            const on = b.dataset.sv === sel.value;
            b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(on));
        });
    }

    function init() {
        buildSort();
        const b = $('game-view-btn');
        if (!b) return;
        b.onclick = next;
        paint();
        const grid = $('games-grid');
        if (grid) new MutationObserver(() => { paint(); buildSort(); }).observe(grid, { childList: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(() => { paint(); buildSort(); }, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 40-games-extras.js', err); }
