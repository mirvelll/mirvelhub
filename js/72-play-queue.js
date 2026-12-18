/* =========================================================
   MIRVEL HUB — 72-play-queue.js (подключается последним, после 71-game-covers.js)
   «🎯 Очередь прохождения» — тир-лист бэклога в разделе «Игры»: три колонки «Сначала / Потом / Когда-нибудь».
   • в очередь попадают игры со статусами «В планах», «Недопройдено», «В процессе» (скрытые игры — нет);
     а также любые игры, которые пользователь поставил сам — например, пройденные, на перепрохождение;
   • «Недопройдено» по умолчанию стоят в «Сначала», пока пользователь не переместил их сам;
   • «＋ Добавить» открывает список игр (вкладки «Актуальные / Пройденные / Все» + поиск) — игру просто перетаскивают в колонку;
   • перетаскивание: мышью — за всю карточку, на телефоне — за ⠿ (в списке «Добавить» — за обложку);
     у краёв экрана и списков идёт автопрокрутка; с клавиатуры — стрелки (↑↓ порядок, ←→ тир), в списке «Добавить» — клавиши 1 2 3;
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
        { k: 'first',   label: 'Сначала',      ico: '🔥', color: '#f472b6', sub: 'Играть в первую очередь' },
        { k: 'later',   label: 'Потом',        ico: '⏳', color: '#60a5fa', sub: 'Следующие по плану' },
        { k: 'someday', label: 'Когда-нибудь', ico: '💤', color: '#94a3b8', sub: 'Когда дойдут руки' }
    ];
    const TIER_KEYS = TIERS.map(t => t.k);
    const FIRST_LIMIT = 5;           // больше стольких игр в «Сначала» — мягко предупреждаем
    const ELIGIBLE = ['backlog', 'unfinished', 'playing'];
    const FAMS = ['ps', 'xbox', 'nin', 'pc', 'phone'];
    const FAM_LABEL = { pc: 'ПК' };
    const STAT_ICO = { backlog: '🗓️', unfinished: '⏸️', playing: '▶️', completed: '✅', online: '🌐', sandbox: '🏖️', dropped: '🚫', skipped: '💤', app: '🧩' };
    const STAT_LBL = { backlog: 'В планах', unfinished: 'Недопройдено', playing: 'В процессе', completed: 'Пройдено', online: 'Онлайн-игра', sandbox: 'Песочница', dropped: 'Заброшено', skipped: 'Не в планах', app: 'Приложение' };
    const STAT_COLOR = { backlog: '#60a5fa', unfinished: '#f472b6', playing: '#fbbf24', completed: '#34d399', online: '#22d3ee', sandbox: '#a78bfa', dropped: '#9ca3af', skipped: '#9ca3af', app: '#9ca3af' };
    const sIco = g => STAT_ICO[g.status] || '🎮';
    const sLbl = g => STAT_LBL[g.status] || 'Без статуса';
    const sCol = g => STAT_COLOR[g.status] || '#9ca3af';
    // что показывать в списке «Добавить»: актуальные / пройденные (для перепрохождения) / все
    const SCOPES = [{ k: 'actual', label: 'Актуальные' }, { k: 'done', label: '🔁 Пройденные' }, { k: 'all', label: 'Все' }];

    const svg = d => `<svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const ICON = {
        left: svg('<path d="M12.5 4.5L7 10l5.5 5.5"/>'), right: svg('<path d="M7.5 4.5L13 10l-5.5 5.5"/>'),
        up: svg('<path d="M4.5 12.5L10 7l5.5 5.5"/>'), down: svg('<path d="M4.5 7.5L10 13l5.5-5.5"/>'),
        x: svg('<path d="M5 5l10 10M15 5L5 15"/>'),
        play: svg('<path d="M7 4.5l8 5.5-8 5.5z"/>'), done: svg('<path d="M4.5 10.5l3.5 3.5 7.5-8"/>'),
        note: svg('<path d="M13.5 3.5l3 3L7 16H4v-3z"/>')
    };
    const GRIP = '<svg viewBox="0 0 12 18" width="10" height="15" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="9" r="1.5"/><circle cx="9" cy="9" r="1.5"/><circle cx="3" cy="15" r="1.5"/><circle cx="9" cy="15" r="1.5"/></svg>';

    /* ---------- данные ---------- */
    const games = () => (Array.isArray(data.games) ? data.games : []);
    const byId = id => games().find(g => g.id === Number(id));
    const prefs = () => {
        let p = data.queuePrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = data.queuePrefs = {};
        if (typeof p.open !== 'boolean') p.open = true;
        if (typeof p.plat !== 'string') p.plat = '';
        if (p.who !== 'solo' && p.who !== 'coop') p.who = '';
        if (!(Number(p.pace) > 0)) p.pace = 10;                // сколько часов в неделю играю (для оценки «на сколько месяцев бэклог»)
        return p;
    };
    // в очередь попадают игры «В планах / Недопройдено / В процессе», а также любые, которые пользователь поставил сам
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
    const isCoop = g => !!g.coop || g.status === 'online';
    const passWho = g => !prefs().who || (prefs().who === 'coop' ? isCoop(g) : !isCoop(g));
    const passPlat = g => (!prefs().plat || famOf(g) === prefs().plat) && passWho(g);
    const queueOf = tier => games().filter(g => eligible(g) && tierOf(g) === tier).sort(cmp);          // все, без фильтра платформы
    const shownOf = tier => queueOf(tier).filter(passPlat);
    const removable = g => g.status !== 'unfinished';     // «Недопройдено» из очереди не убираются — меняйте статус игры
    const imgOf = g => { const v = String(g.img || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };
    const save = () => { try { persistData(); } catch (_) {} };
    // дубли: та же игра (по названию) уже стоит в очереди на другой платформе — подсказываем, не запрещаем
    const normT = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    let dupMap = {};
    function buildDups() {
        const by = {};
        TIER_KEYS.forEach(k => queueOf(k).forEach(g => { (by[normT(g.title)] = by[normT(g.title)] || []).push(g); }));
        dupMap = {};
        Object.values(by).filter(a => a.length > 1).forEach(a => a.forEach(g => { dupMap[g.id] = a.filter(x => x.id !== g.id).map(x => metaOf(x).code || x.platform || '?'); }));
    }
    // оценка «сколько ещё играть» (часы): вводится в заметке как «~12ч», хранится в g.queueEta
    // если своей оценки нет — берём время прохождения игры (g.ttb) минус уже наигранное
    const etaOf = g => {
        const n = Number(g.queueEta); if (n > 0) return n;
        const t = Number(g.ttb); if (!(t > 0)) return 0;
        return Math.max(1, Math.round((t - (Number(g.hours) || 0)) * 10) / 10);
    };
    const fmtH = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
    const ETA_RE = /(?:^|\s)~\s*(\d+(?:[.,]\d+)?)\s*(?:ч|час\p{L}*|h)?\s*$/iu;
    // срок: в заметке «до 20.01», «до 20.01.2027» или «до 2027-01-20» → g.queueDue (ISO)
    const DUE_RE = /(?:^|\s)до\s+(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?)\s*$/iu;
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    function parseDue(raw) {
        let y, m, d;
        const a = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (a) { y = +a[1]; m = +a[2]; d = +a[3]; }
        else {
            const b = raw.split(/[./]/).map(Number); d = b[0]; m = b[1]; y = b[2];
            const now = new Date();
            if (!y) { y = now.getFullYear(); if (new Date(y, m - 1, d) < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 180)) y++; }
            else if (y < 100) y += 2000;
        }
        const dt = new Date(y, m - 1, d);
        return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? iso(dt) : '';
    }
    const dueOf = g => /^\d{4}-\d{2}-\d{2}$/.test(g.queueDue || '') ? g.queueDue : '';
    const dueDays = g => { const t = new Date(); return Math.round((new Date(dueOf(g) + 'T00:00:00') - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); };
    const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const dueLabel = g => { const [y, m, d] = dueOf(g).split('-').map(Number); return `${d} ${MON[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
    const dueHTML = g => {
        if (!dueOf(g)) return '';
        const n = dueDays(g), cls = n < 0 ? ' is-late' : n <= 3 ? ' is-soon' : '';
        const t = n < 0 ? `просрочено на ${-n} дн.` : n === 0 ? 'сегодня' : `через ${n} дн.`;
        return `<span class="mq-due${cls}" title="Срок: ${E(dueLabel(g))} — ${t}">📅 ${E(dueLabel(g))}</span>`;
    };
    const noteOf = g => String(g.queueNote || '').trim();
    const tierLabel = k => (TIERS.find(t => t.k === k) || {}).label || '';

    /* ---------- голос для скринридеров ---------- */
    let live = null;
    function say(text) {
        if (!live || !live.isConnected) {
            live = document.createElement('div');
            live.className = 'mq-sr';
            live.setAttribute('aria-live', 'polite');
            live.setAttribute('role', 'status');
            document.body.appendChild(live);
        }
        live.textContent = '';
        setTimeout(() => { live.textContent = text; }, 30);
    }

    /* ---------- действия ---------- */
    let box = null, addOpen = false, addFresh = false, addQ = '', addScope = 'actual', focusId = null, landedId = null, drag = null, noClick = false;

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
        landedId = g.id;
        say(`«${g.title}» — ${tierLabel(tier)}, место ${idx + 1} из ${full.length}`);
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
    async function editNote(id) {
        const g = byId(id); if (!g) return;
        if (typeof window.mhPrompt !== 'function') return;
        const v = await window.mhPrompt(`Заметка к «${g.title}» — почему она в очереди?`, { title: '💬 Заметка в очереди', value: noteOf(g) + (etaOf(g) ? ' ~' + fmtH(etaOf(g)) + 'ч' : '') + (dueOf(g) ? ' до ' + dueOf(g) : ''), placeholder: 'ждём друга ~12ч до 20.01  (~ — часов играть, «до» — срок)', maxLength: 120, okText: 'Сохранить' });
        focusId = id;
        if (v === null || v === undefined) { render(); return; }
        let t = String(v).trim();
        let eta = 0, due = '';
        for (let i = 0; i < 2; i++) {                                  // «~12ч» и «до 20.01» — в любом порядке в конце
            let m;
            if (!due && (m = t.match(DUE_RE))) { due = parseDue(m[1]); t = t.slice(0, m.index).trim(); if (due) continue; }
            if (!eta && (m = t.match(ETA_RE))) { eta = parseFloat(m[1].replace(',', '.')) || 0; t = t.slice(0, m.index).trim(); }
        }
        if (eta) g.queueEta = eta; else delete g.queueEta;
        if (due) g.queueDue = due; else delete g.queueDue;
        if (t) g.queueNote = t; else delete g.queueNote;
        save();
        say(t ? `Заметка к «${g.title}» сохранена` : `Заметка к «${g.title}» удалена`);
        render();
    }
    function setSt(id, v) {
        if (typeof window.mhSetGameStatus === 'function') return window.mhSetGameStatus(id, v);
        const g = byId(id); if (!g) return false; g.status = v; save(); return true;
    }
    function start(id) {
        const g = byId(id); if (!g || !setSt(id, 'playing')) return;
        focusId = id; say(`«${g.title}» — начал играть`);
        if (typeof showToast === 'function') showToast(`Приятной игры: <strong>${E(g.title)}</strong> 🎮`);
        render();
    }
    function finish(id) {
        const g = byId(id); if (!g || !setSt(id, 'completed')) return;
        delete g.queueTier; delete g.queueOrder; delete g.queueNote; delete g.queueEta; delete g.queueDue;      // прошёл — из очереди уходит (на перепрохождение можно добавить снова)
        save(); say(`«${g.title}» пройдена и убрана из очереди`);
        if (typeof showToast === 'function') showToast(`Пройдено: <strong>${E(g.title)}</strong> 🎉`, 'success');
        render();
    }
    // «Что играть?» — случайная игра из самой приоритетной непустой колонки (с учётом фильтров)
    function dice() {
        const k = TIER_KEYS.find(t => shownOf(t).some(g => g.status !== 'completed'));
        const pool = k ? shownOf(k).filter(g => g.status !== 'completed') : [];
        if (!pool.length) { if (typeof showToast === 'function') showToast('В очереди пока нечего выбирать', 'info'); return; }
        const g = pool[Math.floor(Math.random() * pool.length)];
        if (!prefs().open) { prefs().open = true; save(); }
        landedId = g.id; focusId = g.id;
        say(`Сегодня играем: «${g.title}»`);
        if (typeof showToast === 'function') showToast(`🎲 Сегодня: <strong>${E(g.title)}</strong>`);
        render();
        const r = box.querySelector(`.mq-row[data-id="${g.id}"]`);
        if (r && r.scrollIntoView) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function remove(id) {
        const g = byId(id);
        if (!g || !removable(g)) return;
        delete g.queueTier; delete g.queueOrder; delete g.queueNote; delete g.queueEta; delete g.queueDue; delete g.queueEta;
        save();
        say(`«${g.title}» убрана из очереди`);
        render();
    }

    /* ---------- отрисовка ---------- */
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

    // обложка; если картинки нет (или она не загрузилась) — цветная плашка с первой буквой
    const hueOf = t => { let h = 0; for (const c of String(t || '')) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
    const initialOf = g => (String(g.title || '?').trim().match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase();
    /* Обложка 32×44 px, а в памяти лежит 480-пиксельный JPEG в base64. Если вставлять картинки сразу у всех строк очереди
       (их бывают сотни, а на экране в колонке видно ~5), браузер зря разбирает и декодирует мегабайты. Поэтому у строки
       сначала пустая плашка, а <img> создаётся, когда она подъезжает к экрану (IntersectionObserver). */
    let covIO = null;
    function hydrateCov(span) {
        const g = byId(span.dataset.qsrc);
        span.removeAttribute('data-qsrc');
        const src = g && imgOf(g);
        if (!src) return;
        const im = document.createElement('img');
        im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = src;
        span.appendChild(im);
    }
    function hydrateCovers(root) {
        const spans = root.querySelectorAll('.mq-cov[data-qsrc]');
        if (!spans.length) return;
        if (!('IntersectionObserver' in window)) { spans.forEach(hydrateCov); return; }
        if (!covIO) covIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { covIO.unobserve(e.target); if (e.target.hasAttribute('data-qsrc')) hydrateCov(e.target); } }), { rootMargin: '120px' });
        spans.forEach(sp => covIO.observe(sp));
    }
    function coverHTML(g) {
        const src = imgOf(g);
        return src
            ? `<span class="mq-cov" data-qsrc="${g.id}"></span>`
            : `<span class="mq-cov is-ph" style="--h:${hueOf(g.title)}">${E(initialOf(g))}</span>`;
    }
    const metaOf = g => (G().platMeta ? G().platMeta(g.platform) : { code: '', color: '#9ca3af' });

    // игры «В процессе» — отдельной полосой над колонками, независимо от того, стоят ли они в тирах
    // «Бэклог = N ч, это ~M мес.»: сумма оценок по всем колонкам (время прохождения игры или своя «~12ч»)
    function backlogHTML(sums, p) {
        const sum = sums.reduce((a, c) => a + c, 0);
        if (!sum) return '';
        const per = Number(p.pace) > 0 ? Number(p.pace) : 10;
        const weeks = sum / per, months = weeks / 4.345;
        const when = months < 1 ? `~${Math.max(1, Math.round(weeks))} нед.` : months < 24 ? `~${fmtH(Math.round(months * 10) / 10)} мес.` : `~${fmtH(Math.round(months / 12 * 10) / 10)} лет`;
        const noEta = shownAll().filter(g => !etaOf(g)).length;
        return `<div class="mq-total" role="note"><span>📦 Бэклог ≈ <b>${fmtH(sum)} ч</b></span><button type="button" data-mq="pace" title="Сколько часов в неделю ты играешь — нажми, чтобы изменить">при <b>${fmtH(per)} ч/нед.</b> это ${when}</button>${noEta ? `<small title="Укажи «Время прохождения» на странице игры или «~12ч» в заметке очереди">без оценки: ${noEta}</small>` : ''}</div>`;
    }
    const shownAll = () => TIER_KEYS.flatMap(k => shownOf(k));
    async function editPace() {
        const p = prefs();
        const v = await window.mhPrompt('Сколько часов в неделю ты обычно играешь?', { title: '⏱ Темп игры', value: String(p.pace), placeholder: '10', maxLength: 5, okText: 'Сохранить' });
        if (v == null) return;
        const n = parseFloat(String(v).replace(',', '.'));
        if (n > 0 && n <= 168) { p.pace = n; save(); render(); }
    }
    function nowHTML() {
        const list = games().filter(g => !g.hidden && g.status === 'playing' && passPlat(g));
        if (!list.length) return '';
        return `<div class="mq-now" role="group" aria-label="Сейчас играю"><span class="mq-now-t">▶ Сейчас играю</span>${list.map(g => `
            <div class="mq-now-i" data-id="${g.id}" role="button" tabindex="0" title="${E(g.title)}">${coverHTML(g)}
                <span class="mq-now-n">${E(g.title)}${Number(g.hours) > 0 ? `<small>⏱ ${Math.round(Number(g.hours) * 10) / 10} ч</small>` : ''}</span>
                <button type="button" data-mq="finish" class="mq-now-ok" aria-label="Прошёл" title="Прошёл">${ICON.done}</button></div>`).join('')}</div>`;
    }
    function rowHTML(g, pos, total, tierIdx) {
        const meta = metaOf(g);
        const resume = window.mhResumeOf ? window.mhResumeOf(g) : '';
        const st = g.status;
        const note = noteOf(g);
        const t = TIERS[tierIdx];
        const rm = removable(g);
        return `<li class="mq-row" data-id="${g.id}" tabindex="0" role="listitem" aria-label="${E(g.title)}. ${t.label}, ${pos + 1} из ${total}. Стрелки: вверх и вниз — порядок, влево и вправо — другой тир${rm ? ', Delete — убрать из очереди' : ''}. N — заметка">
            <span class="mq-lead" aria-hidden="true"><b class="mq-rank">${pos + 1}</b><span class="mq-grip" title="Тяните за ручку">${GRIP}</span></span>
            ${coverHTML(g)}
            <span class="mq-main">
                <span class="mq-title" title="${E(g.title)}">${E(g.title)}</span>
                <span class="mq-meta"><span class="mq-plat" style="--pc:${meta.color}">${E(meta.code)}</span><span class="mq-stt" style="color:${sCol(g)}" title="${sLbl(g)}">${st === 'completed' ? '🔁 Перепрохождение' : sIco(g) + (st === 'unfinished' ? ' ' + sLbl(g) : '')}</span>${g.coop || st === 'online' ? '<span class="mq-coop" title="Можно играть с другом">🤝</span>' : ''}${dueHTML(g)}${etaOf(g) ? `<span class="mq-eta" title="Сколько ещё играть">~${fmtH(etaOf(g))} ч</span>` : ''}${Number(g.hours) > 0 ? `<span class="mq-hrs" title="Уже наиграно">⏱ ${Math.round(Number(g.hours) * 10) / 10} ч</span>` : ''}${dupMap[g.id] ? `<span class="mq-dup" title="Эта игра есть в очереди ещё: ${E(dupMap[g.id].join(', '))}">⚠ ещё ${E(dupMap[g.id].join(', '))}</span>` : ''}</span>
                ${note ? `<span class="mq-note" data-mq="note" role="button" tabindex="-1" title="${E(note)} — нажмите, чтобы изменить">💬 ${E(note)}</span>` : ''}
                ${resume ? `<span class="mq-resume" title="${E(resume)}">⏸ Остановился: ${E(resume)}</span>` : ''}
            </span>
            <span class="mq-btns">
                <button type="button" data-mq="note" aria-label="${note ? 'Изменить заметку' : 'Добавить заметку'}" title="${note ? 'Изменить заметку' : 'Заметка: почему в очереди'}">${ICON.note}</button>
                ${st === 'playing'
                    ? `<button type="button" data-mq="finish" aria-label="Прошёл" title="Прошёл — убрать из очереди">${ICON.done}</button>`
                    : st === 'completed' ? '' : `<button type="button" data-mq="start" aria-label="Начал играть" title="Начал играть">${ICON.play}</button>`}
                <button type="button" data-mq="left" aria-label="В тир «${tierIdx > 0 ? TIERS[tierIdx - 1].label : ''}»" title="В предыдущий тир"${tierIdx === 0 ? ' disabled' : ''}>${ICON.left}</button>
                <button type="button" data-mq="up" class="mq-b-ord" aria-label="Выше" title="Выше"${pos === 0 ? ' disabled' : ''}>${ICON.up}</button>
                <button type="button" data-mq="down" class="mq-b-ord" aria-label="Ниже" title="Ниже"${pos === total - 1 ? ' disabled' : ''}>${ICON.down}</button>
                <button type="button" data-mq="right" aria-label="В тир «${tierIdx < 2 ? TIERS[tierIdx + 1].label : ''}»" title="В следующий тир"${tierIdx === 2 ? ' disabled' : ''}>${ICON.right}</button>
                ${rm ? `<button type="button" data-mq="remove" aria-label="Убрать из очереди" title="Убрать из очереди" class="is-x">${ICON.x}</button>` : ''}
            </span>
        </li>`;
    }

    function candHTML(g) {
        const meta = metaOf(g);
        return `<li class="mq-cand" data-id="${g.id}" tabindex="0" role="listitem" aria-label="${E(g.title)}. ${sLbl(g)}. Перетащите в колонку или нажмите 1, 2, 3 — Сначала, Потом, Когда-нибудь">
            ${coverHTML(g)}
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
        const hint = cand.length ? `Показано <b>${cand.length}</b> · тяните игру в нужную колонку ниже ↓`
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

        // запоминаем прокрутку списков и поле поиска — после перерисовки всё остаётся на своих местах
        const keep = {};
        if (!b._mqScroll) {                                    // один раз: ловим прокрутку списков (scrollTop при перерисовке форсировал раскладку всей страницы)
            b._mqScroll = { cand: 0 };
            b.addEventListener('scroll', ev => {
                const t = ev.target; if (!t || !t.classList) return;
                if (t.classList.contains('mq-list')) b._mqScroll[t.dataset.tier] = t.scrollTop;
                else if (t.classList.contains('mq-candlist')) b._mqScroll.cand = t.scrollTop;
            }, true);
        }
        Object.assign(keep, b._mqScroll); delete keep.cand;
        const candTop = b._mqScroll.cand || 0;
        const act = document.activeElement;
        const searchHad = act && act.id === 'mq-q' && b.contains(act) ? [act.selectionStart, act.selectionEnd] : null;

        buildDups();
        const counts = TIERS.map(t => queueOf(t.k).length);
        const sums = TIERS.map(t => shownOf(t.k).reduce((a, g) => a + etaOf(g), 0));
        const total = counts.reduce((a, c) => a + c, 0);
        const fams = FAMS.filter(f => all.some(g => !g.hidden && famOf(g) === f) || p.plat === f);
        const famName = f => FAM_LABEL[f] || (G().FAMILIES && G().FAMILIES[f] ? G().FAMILIES[f].name : f);
        const hasCoop = all.some(g => !g.hidden && isCoop(g));
        const whoChip = (v, label) => `<button type="button" class="mq-chip${p.who === v ? ' is-on' : ''}" data-mq="who" data-v="${v}" aria-pressed="${p.who === v}">${label}</button>`;
        const chip = (v, label, on) => `<button type="button" class="mq-chip${on ? ' is-on' : ''}" data-mq="plat" data-v="${v}" aria-pressed="${on}">${E(label)}</button>`;

        b.classList.toggle('is-closed', !p.open);
        const pills = total
            ? TIERS.map((t, i) => `<span class="mq-pill${counts[i] ? '' : ' is-zero'}" style="--tc:${t.color}" title="${t.label}">${t.ico} ${counts[i]}</span>`).join('')
            : '<span class="mq-empty">пока пусто — нажмите «Добавить»</span>';
        const fresh = addFresh; addFresh = false;
        b.innerHTML = `
            <div class="mq-head">
                <button type="button" class="mq-toggle" data-mq="toggle" aria-expanded="${p.open}" aria-controls="mq-body" title="Свернуть / развернуть">
                    <span class="mq-chev" aria-hidden="true"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg></span>
                    <span class="mq-ico" aria-hidden="true">🎯</span>
                    <span class="mq-ttl">Очередь прохождения</span>
                    <span class="mq-sum">${pills}</span>
                </button>
                <button type="button" class="mq-add mq-dice" data-mq="dice" title="Случайная игра из самой приоритетной колонки">🎲 Что играть</button>
                <button type="button" class="mq-add${addOpen ? ' is-on' : ''}" data-mq="add" aria-expanded="${addOpen}">${addOpen ? '✕ Закрыть' : '＋ Добавить'}</button>
            </div>
            <div class="mq-collapse"><div class="mq-clip"><div class="mq-body" id="mq-body">
                ${hasCoop || p.who ? `<div class="mq-filters mq-seg" role="group" aria-label="С кем играть">${whoChip('', 'Все')}${whoChip('solo', '🎧 Соло')}${whoChip('coop', '🤝 С другом')}</div>` : ''}
                ${fams.length > 1 || p.plat ? `<div class="mq-filters mq-seg" role="group" aria-label="Платформа">${chip('', 'Все', !p.plat)}${fams.map(f => chip(f, famName(f), p.plat === f)).join('')}</div>` : ''}
                ${addOpen ? `<div class="mq-addpanel${fresh ? ' is-fresh' : ''}">
                    <div class="mq-tools">
                        <label class="mq-search"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17"/></svg>
                            <input type="search" id="mq-q" value="${E(addQ)}" placeholder="Найти игру…" autocomplete="off" spellcheck="false" aria-label="Поиск игры"></label>
                        <div class="mq-scopes mq-seg" role="group" aria-label="Какие игры показывать">${SCOPES.map(sc => `<button type="button" class="mq-chip${addScope === sc.k ? ' is-on' : ''}" data-mq="scope" data-v="${sc.k}" aria-pressed="${addScope === sc.k}">${sc.label}</button>`).join('')}</div>
                    </div>
                    <div class="mq-cands" id="mq-cands">${candInner()}</div></div>` : ''}
                ${backlogHTML(sums, p)}
                ${nowHTML()}
                <div class="mq-cols">
                    ${TIERS.map((t, ti) => {
                        const list = shownOf(t.k);
                        return `<section class="mq-col" data-tier="${t.k}" style="--tc:${t.color}" aria-label="${t.label}">
                            <h4 class="mq-ch"><i class="mq-ci" aria-hidden="true">${t.ico}</i><span class="mq-cn"><span>${t.label}</span><small>${t.sub}</small>${sums[ti] || (t.k === 'first' && counts[ti] > FIRST_LIMIT) ? `<small class="mq-xtra">${sums[ti] ? '⏱ ≈ ' + fmtH(sums[ti]) + ' ч' : ''}${sums[ti] && t.k === 'first' && counts[ti] > FIRST_LIMIT ? ' · ' : ''}${t.k === 'first' && counts[ti] > FIRST_LIMIT ? '<span class="mq-over" title="Когда всё приоритетно — ничего не приоритетно">⚠ многовато</span>' : ''}</small>` : ''}</span><em>${list.length}${list.length !== counts[ti] ? ' / ' + counts[ti] : ''}</em></h4>
                            <ul class="mq-list" role="list" data-tier="${t.k}" data-ico="${t.ico}">${list.map((g, i) => rowHTML(g, i, list.length, ti)).join('')}</ul>
                        </section>`;
                    }).join('')}
                </div>
            </div></div></div>`;

        b.querySelectorAll('.mq-list').forEach(l => { if (keep[l.dataset.tier]) l.scrollTop = keep[l.dataset.tier]; });
        const nl = b.querySelector('.mq-candlist'); if (nl && candTop) nl.scrollTop = candTop;
        hydrateCovers(b);
        if (searchHad) { const q = $('mq-q'); if (q) { q.focus({ preventScroll: true }); try { q.setSelectionRange(searchHad[0], searchHad[1]); } catch (_) {} } }

        if (landedId != null) {                                 // «приземление» только что перенесённой игры
            const r = b.querySelector(`.mq-row[data-id="${landedId}"]`);
            landedId = null;
            if (r) r.classList.add('is-landed');
        }
        if (focusId != null) {
            const r = b.querySelector(`.mq-row[data-id="${focusId}"]`);
            focusId = null;
            if (r) r.focus({ preventScroll: true });
        }
    }

    /* ---------- события ---------- */
    function refreshCands() { const c = $('mq-cands'); if (c) { c.innerHTML = candInner(); hydrateCovers(c); } }

    function bind() {
        box.addEventListener('click', e => {
            if (noClick) return;
            const act = e.target.closest('[data-mq]');
            const row = e.target.closest('.mq-row, .mq-now-i');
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
                    case 'who': prefs().who = act.dataset.v || ''; save(); render(); break;
                    case 'plat': prefs().plat = act.dataset.v || ''; save(); render(); break;
                    case 'left': focusId = id; shiftTier(id, -1); break;
                    case 'right': focusId = id; shiftTier(id, 1); break;
                    case 'up': focusId = id; shift(id, -1); break;
                    case 'down': focusId = id; shift(id, 1); break;
                    case 'note': editNote(id); break;
                    case 'start': start(id); break;
                    case 'finish': finish(id); break;
                    case 'dice': dice(); break;
                    case 'pace': editPace(); break;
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
            refreshCands();
        });

        // обложка не загрузилась — показываем цветную плашку с буквой
        box.addEventListener('error', e => {
            const im = e.target;
            if (!im || im.tagName !== 'IMG') return;
            const cov = im.closest('.mq-cov'), r = im.closest('.mq-row, .mq-cand'), g = r && byId(r.dataset.id);
            if (!cov || !g) return;
            cov.classList.add('is-ph');
            cov.style.setProperty('--h', hueOf(g.title));
            cov.textContent = initialOf(g);
        }, true);

        // с клавиатуры
        box.addEventListener('keydown', e => {
            if (e.target && e.target.id === 'mq-q') {
                if (e.key === 'Escape' && addQ) { e.preventDefault(); addQ = ''; e.target.value = ''; refreshCands(); }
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
            else if (k === 'n' || k === 'N' || k === 'т' || k === 'Т') { e.preventDefault(); editNote(id); }
            else if (k === 'Enter' && typeof window.openGameDetail === 'function') { e.preventDefault(); window.openGameDetail(id); }
            else if (k === 'Delete' || k === 'Backspace') { const g = byId(id); if (g && removable(g)) { e.preventDefault(); remove(id); } }
        });

        // перетаскивание: мышью — за всю карточку, на телефоне — за ручку (в «Добавить» — за обложку)
        box.addEventListener('pointerdown', e => {
            if (drag || e.button > 0) return;
            const row = e.target.closest('.mq-row, .mq-cand');
            if (!row || e.target.closest('button, input')) return;
            const grip = e.target.closest('.mq-lead, .mq-cand .mq-cov');
            if (e.pointerType === 'touch' && !grip) return;
            const r = row.getBoundingClientRect();
            drag = { row, id: Number(row.dataset.id), pid: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, h: r.height, on: false, ghost: null, ph: null, raf: 0, cand: row.classList.contains('mq-cand') };
            try { (grip || row).setPointerCapture(e.pointerId); } catch (_) {}
            document.addEventListener('pointermove', onMove);
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onCancel);
            document.addEventListener('keydown', onKey, true);
        });
    }

    // плавное «расступание» карточек: запоминаем положение, меняем DOM, проигрываем сдвиг
    function flip(change) {
        const els = [...box.querySelectorAll('.mq-row:not(.is-drag)')];
        const before = els.map(el => el.getBoundingClientRect().top);
        change();
        if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        els.forEach((el, i) => {
            const dy = before[i] - el.getBoundingClientRect().top;
            if (Math.abs(dy) > 1 && el.animate) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
        });
    }

    function startDrag() {
        const d = drag, row = d.row;
        d.on = true;
        const col = row.closest('.mq-col');
        d.ghost = row.cloneNode(true);
        d.ghost.classList.add('mq-ghost');
        d.ghost.classList.remove('is-landed');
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
        d.raf = requestAnimationFrame(tick);
    }

    // положение призрака, подсветка колонки и метки вставки
    function place() {
        const d = drag;
        if (!d || !d.on) return;
        d.ghost.style.left = (d.x - d.offX) + 'px';
        d.ghost.style.top = (d.y - d.offY) + 'px';
        const el = document.elementFromPoint(d.x, d.y);
        const col = el && el.closest ? el.closest('.mq-col') : null;
        box.querySelectorAll('.mq-col.is-over').forEach(c => { if (c !== col) c.classList.remove('is-over'); });
        if (!col) { if (d.cand && d.ph.parentElement) flip(() => d.ph.remove()); return; }   // мимо колонок: из «Добавить» — ничего не делаем
        col.classList.add('is-over');
        d.ghost.style.setProperty('--tc', getComputedStyle(col).getPropertyValue('--tc'));
        const list = col.querySelector('.mq-list');
        const rows = [...list.querySelectorAll('.mq-row:not(.is-drag)')];
        const next = rows.find(r => { const b = r.getBoundingClientRect(); return d.y < b.top + b.height / 2; });
        if (next) { if (d.ph.nextElementSibling !== next || d.ph.parentElement !== list) flip(() => list.insertBefore(d.ph, next)); }
        else if (d.ph.parentElement !== list || d.ph.nextElementSibling) flip(() => list.appendChild(d.ph));
    }

    // автопрокрутка у краёв экрана и у краёв списков
    function tick() {
        const d = drag;
        if (!d || !d.on) return;
        let moved = false;
        const edge = 70, vh = window.innerHeight;
        let dy = 0;
        if (d.y < edge) dy = -Math.ceil((edge - d.y) / 5);
        else if (d.y > vh - edge) dy = Math.ceil((d.y - (vh - edge)) / 5);
        if (dy) { const y0 = window.scrollY; window.scrollBy(0, dy); moved = window.scrollY !== y0; }
        const el = document.elementFromPoint(d.x, d.y);
        const sc = el && el.closest ? el.closest('.mq-list, .mq-candlist') : null;
        if (sc && sc.scrollHeight > sc.clientHeight + 1) {
            const r = sc.getBoundingClientRect(), e2 = 38;
            let ly = 0;
            if (d.y < r.top + e2) ly = -Math.ceil((r.top + e2 - d.y) / 3);
            else if (d.y > r.bottom - e2) ly = Math.ceil((d.y - (r.bottom - e2)) / 3);
            if (ly) { const t0 = sc.scrollTop; sc.scrollTop += ly; if (sc.scrollTop !== t0) moved = true; }
        }
        if (moved) place();
        d.raf = requestAnimationFrame(tick);
    }

    function onMove(e) {
        const d = drag;
        if (!d || e.pointerId !== d.pid) return;
        d.x = e.clientX; d.y = e.clientY;
        if (!d.on) {
            if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
            startDrag();
        }
        e.preventDefault();
        place();
    }
    function endDrag() {
        const d = drag;
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onCancel);
        document.removeEventListener('keydown', onKey, true);
        document.body.classList.remove('mq-grabbing');
        if (d) {
            cancelAnimationFrame(d.raf);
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
        focusId = null;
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
