/* =========================================================
   MIRVEL HUB — 72-play-queue.js (подключается последним, после 71-game-covers.js)
   «🎯 Очередь прохождения» — тир-лист бэклога в разделе «Игры»: три колонки «Сначала / Потом / Когда-нибудь».
   • в очередь попадают игры со статусами «В планах», «Недопройдено», «В процессе» (скрытые игры — нет);
   • «Недопройдено» по умолчанию стоят в «Сначала», пока пользователь не переместил их сам;
   • остальные игры попадают в очередь только когда пользователь добавит их кнопкой «＋ Добавить»;
   • перетаскивание: мышью — за всю карточку, на телефоне — за значок ⠿; с клавиатуры — стрелки (↑↓ порядок, ←→ тир);
   • хранение в самих играх: item.queueTier ('first' | 'later' | 'someday') и item.queueOrder (число);
     настройки блока (свёрнут ли, фильтр платформы) — data.queuePrefs. Всё это попадает в бэкап и экспорт вместе с data;
   • отдельных копий данных нет, никакие существующие id / классы не меняются.
   Откат: убрать '72-play-queue.js' из списка в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const G = () => window.mhGamePlat || {};

    const TIERS = [
        { k: 'first',   label: 'Сначала',      ico: '🔥', color: '#f472b6' },
        { k: 'later',   label: 'Потом',        ico: '⏳', color: '#60a5fa' },
        { k: 'someday', label: 'Когда-нибудь', ico: '💤', color: '#94a3b8' }
    ];
    const TIER_KEYS = TIERS.map(t => t.k);
    const ELIGIBLE = ['backlog', 'unfinished', 'playing'];
    const FAMS = ['ps', 'xbox', 'nin', 'pc', 'phone'];
    const FAM_LABEL = { pc: 'ПК' };
    const STAT_ICO = { backlog: '🗓', unfinished: '⏸', playing: '▶', completed: '✔', online: '🌐', sandbox: '🏖', dropped: '⏸', skipped: '💤', app: '🧩' };
    const STAT_LBL = { backlog: 'В планах', unfinished: 'Недопройдено', playing: 'В процессе', completed: 'Пройдено', online: 'Онлайн-игра', sandbox: 'Песочница', dropped: 'Заброшено', skipped: 'Не в планах', app: 'Приложение' };
    const STAT_COLOR = { backlog: '#60a5fa', unfinished: '#f472b6', playing: '#fbbf24', completed: '#34d399', online: '#22d3ee', sandbox: '#a78bfa', dropped: '#9ca3af', skipped: '#9ca3af', app: '#9ca3af' };
    const sIco = g => STAT_ICO[g.status] || '🎮';
    const sLbl = g => STAT_LBL[g.status] || 'Без статуса';
    const sCol = g => STAT_COLOR[g.status] || '#9ca3af';
    // что показывать в списке «Добавить»: актуальные / пройденные (для перепрохождения) / все
    const SCOPES = [{ k: 'actual', label: 'Актуальные' }, { k: 'done', label: '🔁 Пройденные' }, { k: 'all', label: 'Все' }];

    /* ---------- данные ---------- */
    const games = () => (Array.isArray(data.games) ? data.games : []);
    const byId = id => games().find(g => g.id === Number(id));
    const prefs = () => {
        let p = data.queuePrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = data.queuePrefs = {};
        if (typeof p.open !== 'boolean') p.open = true;
        if (typeof p.plat !== 'string') p.plat = '';
        return p;
    };
    // в очередь попадают игры «В планах / Недопройдено / В процессе», а также любые, которые пользователь поставил сам (например, пройденные — на перепрохождение)
    const eligible = g => !!g && !g.hidden && (ELIGIBLE.includes(g.status) || TIER_KEYS.includes(g.queueTier));
    // тир игры: выбранный вручную, а у «Недопройдено» без выбора — «Сначала»; '' = игры нет в очереди
    const tierOf = g => TIER_KEYS.includes(g.queueTier) ? g.queueTier : (g.status === 'unfinished' ? 'first' : '');
    const ordOf = g => Number.isFinite(g.queueOrder) ? g.queueOrder : -Infinity;
    const cmp = (a, b) => {
        const x = ordOf(a), y = ordOf(b);
        if (x !== y) return x < y ? -1 : 1;
        return String(a.title || '').localeCompare(String(b.title || ''), 'ru');
    };
    const famOf = g => (G().familyOf ? G().familyOf(g.platform) : 'other');
    const passPlat = g => !prefs().plat || famOf(g) === prefs().plat;
    const queueOf = tier => games().filter(g => eligible(g) && tierOf(g) === tier).sort(cmp);          // все, без фильтра платформы
    const shownOf = tier => queueOf(tier).filter(passPlat);
    const removable = g => g.status !== 'unfinished';     // «Недопройдено» из очереди не убираются — меняйте статус игры
    const imgOf = g => { const v = String(g.img || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };
    const save = () => { try { persistData(); } catch (_) {} };

    /* ---------- действия ---------- */
    // перенос в тир `tier` перед игрой beforeId (null — в конец); порядок всего тира пересчитывается
    function move(id, tier, beforeId = null) {
        const g = byId(id);
        if (!g || !TIER_KEYS.includes(tier)) return;
        const full = queueOf(tier).filter(x => x.id !== g.id);
        let idx = beforeId != null ? full.findIndex(x => x.id === Number(beforeId)) : -1;
        if (idx < 0) idx = full.length;
        full.splice(idx, 0, g);
        g.queueTier = tier;
        full.forEach((x, i) => { x.queueOrder = i + 1; });
        save();
        render();
    }
    function shift(id, dir) {            // ↑ ↓ внутри тира (по видимому списку)
        const g = byId(id); if (!g) return;
        const tier = tierOf(g), vis = shownOf(tier), i = vis.findIndex(x => x.id === g.id), n = vis[i + dir];
        if (i < 0 || !n) return;
        if (dir < 0) return move(id, tier, n.id);
        const full = queueOf(tier).filter(x => x.id !== g.id);
        const at = full.findIndex(x => x.id === n.id);
        move(id, tier, full[at + 1] ? full[at + 1].id : null);
    }
    function shiftTier(id, dir) {        // ← → в соседний тир (в конец)
        const g = byId(id); if (!g) return;
        const t = TIER_KEYS[TIER_KEYS.indexOf(tierOf(g)) + dir];
        if (t) move(id, t, null);
    }
    function remove(id) {
        const g = byId(id);
        if (!g || !removable(g)) return;
        delete g.queueTier; delete g.queueOrder;
        save(); render();
    }

    /* ---------- отрисовка ---------- */
    let box = null, addOpen = false, addFresh = false, addQ = '', addScope = 'actual', focusId = null, drag = null, noClick = false;

    // блок стоит сразу под полосой бэклога (и «Прогрессом по платформам», если он есть)
    function ensureBox() {
        const anchor = $('mh-plat') || $('game-strip') || $('game-platform-filters') || $('games-grid');
        if (!anchor) return null;
        if (!box || !box.isConnected) {
            box = document.createElement('div');
            box.id = 'mh-queue';
            box.className = 'glass no-hover rounded-2xl mq';
            bind();
        }
        const fallback = !($('mh-plat') || $('game-strip'));
        if (fallback) { if (box.nextElementSibling !== anchor) anchor.insertAdjacentElement('beforebegin', box); }
        else if (box.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', box);
        return box;
    }

    function rowHTML(g, pos, total, tierIdx) {
        const meta = G().platMeta ? G().platMeta(g.platform) : { code: '', color: '#9ca3af' };
        const src = imgOf(g);
        const resume = window.mhResumeOf ? window.mhResumeOf(g) : '';
        const st = g.status;
        const t = TIERS[tierIdx];
        const rm = removable(g);
        return `<li class="mq-row" data-id="${g.id}" tabindex="0" role="listitem" aria-label="${E(g.title)}. ${t.label}, ${pos + 1} из ${total}. Стрелки: вверх и вниз — порядок, влево и вправо — другой тир${rm ? ', Delete — убрать из очереди' : ''}">
            <span class="mq-lead" aria-hidden="true"><b class="mq-rank">${pos + 1}</b><span class="mq-grip" title="Тяните за ⠿">⠿</span></span>
            <span class="mq-cov">${src ? `<img src="${E(src)}" alt="" loading="lazy" draggable="false">` : '🎮'}</span>
            <span class="mq-main">
                <span class="mq-title" title="${E(g.title)}">${E(g.title)}</span>
                <span class="mq-meta"><span class="mq-plat" style="--pc:${meta.color}">${E(meta.code)}</span><span class="mq-stt" style="color:${sCol(g)}" title="${sLbl(g)}">${st === 'completed' ? '🔁 Перепрохождение' : sIco(g) + (st === 'unfinished' ? ' ' + sLbl(g) : '')}</span></span>
                ${resume ? `<span class="mq-resume" title="${E(resume)}">⏸ Остановился: ${E(resume)}</span>` : ''}
            </span>
            <span class="mq-btns">
                <button type="button" data-mq="left" aria-label="В тир «${tierIdx > 0 ? TIERS[tierIdx - 1].label : ''}»" title="В предыдущий тир"${tierIdx === 0 ? ' disabled' : ''}>◀</button>
                <button type="button" data-mq="up" aria-label="Выше" title="Выше"${pos === 0 ? ' disabled' : ''}>▲</button>
                <button type="button" data-mq="down" aria-label="Ниже" title="Ниже"${pos === total - 1 ? ' disabled' : ''}>▼</button>
                <button type="button" data-mq="right" aria-label="В тир «${tierIdx < 2 ? TIERS[tierIdx + 1].label : ''}»" title="В следующий тир"${tierIdx === 2 ? ' disabled' : ''}>▶</button>
                ${rm ? '<button type="button" data-mq="remove" aria-label="Убрать из очереди" title="Убрать из очереди" class="is-x">✕</button>' : ''}
            </span>
        </li>`;
    }

    function candHTML(g) {
        const meta = G().platMeta ? G().platMeta(g.platform) : { code: '', color: '#9ca3af' };
        const src = imgOf(g);
        return `<li class="mq-cand" data-id="${g.id}" tabindex="0" role="listitem" aria-label="${E(g.title)}. ${sLbl(g)}. Перетащите в колонку или нажмите 1, 2, 3 — Сначала, Потом, Когда-нибудь">
            <span class="mq-cov">${src ? `<img src="${E(src)}" alt="" loading="lazy" draggable="false">` : '🎮'}</span>
            <span class="mq-main"><span class="mq-title" title="${E(g.title)}">${E(g.title)}</span>
                <span class="mq-meta"><span class="mq-plat" style="--pc:${meta.color}">${E(meta.code)}</span><span class="mq-stt" style="color:${sCol(g)}">${sIco(g)} ${sLbl(g)}</span></span></span>
        </li>`;
    }

    // кандидаты для списка «Добавить»: фильтр по вкладке, платформе и поиску
    function candidates() {
        const q = addQ.trim().toLowerCase();
        return games().filter(g => !g.hidden && !tierOf(g) && passPlat(g)
            && (addScope === 'all' || (addScope === 'done' ? g.status === 'completed' : ELIGIBLE.includes(g.status)))
            && (!q || String(g.title || '').toLowerCase().includes(q)))
            .sort((a, c) => String(a.title || '').localeCompare(String(c.title || ''), 'ru'));
    }
    function candInner() {
        const cand = candidates();
        const hint = cand.length ? 'Тяните игру в нужную колонку ниже ↓'
            : (addQ.trim() ? 'Ничего не нашлось 🤷' : addScope === 'done' ? 'Нет пройденных игр, которых ещё нет в очереди.' : addScope === 'all' ? 'Все игры уже в очереди 👌' : 'Все подходящие игры уже в очереди 👌 — загляните во вкладку «Пройденные» или «Все».');
        return `<p class="mq-hint">${hint}</p>${cand.length ? `<ul class="mq-candlist" role="list">${cand.map(candHTML).join('')}</ul>` : ''}`;
    }

    function render() {
        if (drag && drag.on) return;                           // не перерисовываем под рукой во время перетаскивания
        const games_ = $('games');
        if (!games_ || games_.classList.contains('hidden')) return;
        const b = ensureBox();
        if (!b) return;
        const p = prefs();
        const all = games();
        if (!all.length) { b.classList.add('hidden'); return; }
        b.classList.remove('hidden');

        const counts = TIERS.map(t => queueOf(t.k).length);
        const total = counts.reduce((a, c) => a + c, 0);
        const fams = FAMS.filter(f => all.some(g => !g.hidden && famOf(g) === f) || p.plat === f);
        const famName = f => FAM_LABEL[f] || (G().FAMILIES && G().FAMILIES[f] ? G().FAMILIES[f].name : f);
        const chip = (v, label, on) => `<button type="button" class="mq-chip${on ? ' is-on' : ''}" data-mq="plat" data-v="${v}" aria-pressed="${on}">${E(label)}</button>`;

        b.classList.toggle('is-closed', !p.open);
        const pills = total
            ? TIERS.map((t, i) => `<span class="mq-pill" style="--tc:${t.color}" title="${t.label}">${t.ico} ${counts[i]}</span>`).join('')
            : '<span class="mq-empty">пока пусто</span>';
        const fresh = addFresh; addFresh = false;
        b.innerHTML = `
            <div class="mq-head">
                <button type="button" class="mq-toggle" data-mq="toggle" aria-expanded="${p.open}" aria-controls="mq-body" title="Свернуть / развернуть">
                    <span class="mq-chev" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg></span>
                    <span class="mq-ico" aria-hidden="true">🎯</span>
                    <span class="mq-ttl">Очередь прохождения</span>
                    <span class="mq-sum">${pills}</span>
                </button>
                <button type="button" class="mq-add${addOpen ? ' is-on' : ''}" data-mq="add" aria-expanded="${addOpen}">${addOpen ? '✕ Закрыть' : '＋ Добавить'}</button>
            </div>
            <div class="mq-collapse"><div class="mq-clip"><div class="mq-body" id="mq-body">
                ${fams.length > 1 || p.plat ? `<div class="mq-filters" role="group" aria-label="Платформа">${chip('', 'Все', !p.plat)}${fams.map(f => chip(f, famName(f), p.plat === f)).join('')}</div>` : ''}
                ${addOpen ? `<div class="mq-addpanel${fresh ? ' is-fresh' : ''}">
                    <div class="mq-tools">
                        <label class="mq-search"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17"/></svg>
                            <input type="search" id="mq-q" value="${E(addQ)}" placeholder="Найти игру…" autocomplete="off" spellcheck="false" aria-label="Поиск игры"></label>
                        <div class="mq-scopes" role="group" aria-label="Какие игры показывать">${SCOPES.map(sc => `<button type="button" class="mq-chip${addScope === sc.k ? ' is-on' : ''}" data-mq="scope" data-v="${sc.k}" aria-pressed="${addScope === sc.k}">${sc.label}</button>`).join('')}</div>
                    </div>
                    <div class="mq-cands" id="mq-cands">${candInner()}</div></div>` : ''}
                <div class="mq-cols">
                    ${TIERS.map((t, ti) => {
                        const list = shownOf(t.k);
                        return `<section class="mq-col" data-tier="${t.k}" style="--tc:${t.color}" aria-label="${t.label}">
                            <h4 class="mq-ch"><i class="mq-ci" aria-hidden="true">${t.ico}</i><span>${t.label}</span><em>${list.length}${list.length !== counts[ti] ? ' / ' + counts[ti] : ''}</em></h4>
                            <ul class="mq-list" role="list" data-tier="${t.k}" data-ico="${t.ico}">${list.map((g, i) => rowHTML(g, i, list.length, ti)).join('')}</ul>
                        </section>`;
                    }).join('')}
                </div>
            </div></div></div>`;

        if (focusId != null) {
            const r = b.querySelector(`.mq-row[data-id="${focusId}"]`);
            focusId = null;
            if (r) r.focus({ preventScroll: true });
        }
    }

    /* ---------- события ---------- */
    function bind() {
        box.addEventListener('click', e => {
            if (noClick) return;
            const act = e.target.closest('[data-mq]');
            const row = e.target.closest('.mq-row');
            if (act) {
                const id = row ? Number(row.dataset.id) : null;
                switch (act.dataset.mq) {
                    case 'toggle': {            // без перерисовки — иначе анимация сворачивания не сыграет
                        const p = prefs(); p.open = !p.open; save();
                        box.classList.toggle('is-closed', !p.open);
                        act.setAttribute('aria-expanded', p.open);
                        break;
                    }
                    case 'add': addOpen = !addOpen; addFresh = addOpen; if (addOpen && !prefs().open) { prefs().open = true; save(); } render(); break;
                    case 'scope': addScope = act.dataset.v || 'actual'; render(); break;
                    case 'plat': prefs().plat = act.dataset.v || ''; save(); render(); break;
                    case 'left': focusId = id; shiftTier(id, -1); break;
                    case 'right': focusId = id; shiftTier(id, 1); break;
                    case 'up': focusId = id; shift(id, -1); break;
                    case 'down': focusId = id; shift(id, 1); break;
                    case 'remove': remove(id); break;
                }
                return;
            }
            const hit = row || e.target.closest('.mq-cand');
            if (hit && typeof window.openGameDetail === 'function') window.openGameDetail(Number(hit.dataset.id));
        });

        // поиск: обновляем только список, чтобы поле не теряло фокус
        box.addEventListener('input', e => {
            if (!e.target || e.target.id !== 'mq-q') return;
            addQ = e.target.value;
            const c = $('mq-cands');
            if (c) c.innerHTML = candInner();
        });

        // с клавиатуры
        box.addEventListener('keydown', e => {
            if (e.target && e.target.id === 'mq-q') {
                if (e.key === 'Escape' && addQ) { e.preventDefault(); addQ = ''; e.target.value = ''; const c = $('mq-cands'); if (c) c.innerHTML = candInner(); }
                return;
            }
            const cd = e.target.closest && e.target.closest('.mq-cand');
            if (cd && e.target === cd) {
                const t = TIER_KEYS[Number(e.key) - 1];
                if (t) { e.preventDefault(); move(Number(cd.dataset.id), t, null); }
                else if (e.key === 'Enter' && typeof window.openGameDetail === 'function') { e.preventDefault(); window.openGameDetail(Number(cd.dataset.id)); }
                return;
            }
            const row = e.target.closest && e.target.closest('.mq-row');
            if (!row || e.target !== row) return;
            const id = Number(row.dataset.id);
            const k = e.key;
            if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); focusId = id; shift(id, k === 'ArrowUp' ? -1 : 1); }
            else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); focusId = id; shiftTier(id, k === 'ArrowLeft' ? -1 : 1); }
            else if (k === 'Enter' && typeof window.openGameDetail === 'function') { e.preventDefault(); window.openGameDetail(id); }
            else if (k === 'Delete' || k === 'Backspace') { const g = byId(id); if (g && removable(g)) { e.preventDefault(); remove(id); } }
        });

        // перетаскивание: мышью — за всю карточку, на телефоне — за ⠿
        box.addEventListener('pointerdown', e => {
            if (drag || e.button > 0) return;
            const row = e.target.closest('.mq-row, .mq-cand');
            if (!row || e.target.closest('button, input')) return;
            const grip = e.target.closest('.mq-grip, .mq-cand .mq-cov');   // на телефоне игру из списка тянем за обложку
            if (e.pointerType === 'touch' && !grip) return;
            const r = row.getBoundingClientRect();
            drag = { row, id: Number(row.dataset.id), pid: e.pointerId, sx: e.clientX, sy: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, h: r.height, on: false, ghost: null, ph: null, col: null };
            try { (grip || row).setPointerCapture(e.pointerId); } catch (_) {}
            document.addEventListener('pointermove', onMove);
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onCancel);
            document.addEventListener('keydown', onKey, true);
        });
    }

    function startDrag(e) {
        const d = drag, row = d.row;
        d.on = true;
        const col = row.closest('.mq-col');
        d.cand = row.classList.contains('mq-cand');
        d.ghost = row.cloneNode(true);
        d.ghost.classList.add('mq-ghost');
        d.ghost.removeAttribute('tabindex');
        d.ghost.style.cssText = `width:${d.w}px;--tc:${col ? getComputedStyle(col).getPropertyValue('--tc') : '#c4b5fd'}`;
        document.body.appendChild(d.ghost);
        d.ph = document.createElement('li');
        d.ph.className = 'mq-ph';
        d.ph.style.height = d.h + 'px';
        if (!d.cand) row.after(d.ph);                  // игра из списка «Добавить» остаётся на месте, метка появится в колонке
        row.classList.add(d.cand ? 'is-lift' : 'is-drag');
        box.classList.add('is-dragging');
        document.body.classList.add('mq-grabbing');
    }
    function onMove(e) {
        const d = drag;
        if (!d || e.pointerId !== d.pid) return;
        if (!d.on) {
            if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
            startDrag(e);
        }
        e.preventDefault();
        d.ghost.style.left = (e.clientX - d.offX) + 'px';
        d.ghost.style.top = (e.clientY - d.offY) + 'px';
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const col = el && el.closest ? el.closest('.mq-col') : null;
        box.querySelectorAll('.mq-col.is-over').forEach(c => { if (c !== col) c.classList.remove('is-over'); });
        if (!col) { if (d.cand) d.ph.remove(); return; }   // мимо колонок: из списка «Добавить» — ничего не делаем
        col.classList.add('is-over');
        d.ghost.style.setProperty('--tc', getComputedStyle(col).getPropertyValue('--tc'));
        const list = col.querySelector('.mq-list');
        const rows = [...list.querySelectorAll('.mq-row:not(.is-drag)')];
        const next = rows.find(r => { const b = r.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
        if (next) { if (d.ph.nextElementSibling !== next || d.ph.parentElement !== list) list.insertBefore(d.ph, next); }
        else if (d.ph.parentElement !== list || d.ph.nextElementSibling) list.appendChild(d.ph);
    }
    function endDrag() {
        const d = drag;
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onCancel);
        document.removeEventListener('keydown', onKey, true);
        document.body.classList.remove('mq-grabbing');
        if (d) {
            d.ghost && d.ghost.remove();
            d.row && d.row.classList.remove('is-drag', 'is-lift');
            box && box.classList.remove('is-dragging');
            box && box.querySelectorAll('.mq-col.is-over').forEach(c => c.classList.remove('is-over'));
        }
        drag = null;
    }
    function onUp(e) {
        const d = drag;
        if (!d || e.pointerId !== d.pid) return;
        if (!d.on) { endDrag(); return; }
        const list = d.ph.parentElement;
        const tier = list && list.dataset && list.dataset.tier;
        let n = d.ph.nextElementSibling;
        while (n && !(n.classList.contains('mq-row') && !n.classList.contains('is-drag'))) n = n.nextElementSibling;
        const beforeId = n ? Number(n.dataset.id) : null;
        const id = d.id;
        d.ph.remove();
        endDrag();
        noClick = true; setTimeout(() => { noClick = false; }, 0);   // клик, который браузер шлёт после отпускания, не должен открывать игру
        focusId = id;
        if (tier) move(id, tier, beforeId); else render();
    }
    function onCancel() {
        const d = drag;
        if (d && d.ph) d.ph.remove();
        const was = d && d.on;
        endDrag();
        if (was) { noClick = true; setTimeout(() => { noClick = false; }, 0); render(); }
    }
    function onKey(e) { if (e.key === 'Escape' && drag) { e.preventDefault(); e.stopPropagation(); onCancel(); } }

    /* ---------- подключение к отрисовке раздела «Игры» ---------- */
    const base = renderGames;
    renderGames = function () {
        base.apply(this, arguments);
        try { render(); } catch (e) { console.warn('[MIRVEL] очередь прохождения:', e && e.message); }
    };
    window.mhRenderPlayQueue = render;
    try { if (typeof data !== 'undefined' && $('games') && !$('games').classList.contains('hidden')) render(); } catch (_) {}
})();
