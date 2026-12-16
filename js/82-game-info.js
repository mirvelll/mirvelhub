/* =========================================================
   MIRVEL HUB — 82-game-info.js (v21.11)
   «🔎 Найти данные игры»: кнопка в форме игры (рядом с «Разработчик / Издатель / Год»), как 🔎 для обложек.
   Ищет игру в сети и подставляет в форму разработчика, издателя и год выхода. Сохраняется после обычного «Сохранить».
   Источники (результаты собираются вместе, лучшие по совпадению названия — сверху):
     1. Steam (магазин) — через публичные CORS-прокси: поиск по названию → appdetails (developers, publishers, release_date);
        если у игры уже есть steamAppId — берётся он;
     2. Wikidata (CORS открыт, без ключа) — для консольных и не-Steam игр: разработчик (P178), издатель (P123), дата выхода (P577);
     3. RAWG (необязательно, тот же ключ, что для обложек: Настройки → Игры → «Обложки игр»).
   Подставляются только найденные значения; пустое найденное поле существующее не стирает.
   Данные в бэкап не добавляются — только обычные поля игры (developer, publisher, year).
   v21.11: массовый поиск — кнопка «🔎 Данные игр» в разделе «Игры» рядом с «🖼️ Обложки». Сначала выбираешь, что искать
     (разработчик / издатель / год; по умолчанию только разработчик — так проще проверить), потом «Начать». Ищет только для игр,
     у которых выбранное поле пустое, и пустые поля заполняет — уже заполненное не трогает. Уверенные совпадения можно применить
     одной кнопкой (или включить «Сразу ставить уверенные»), остальные — на проверку: «Применить» / «Пропустить» / «Другие варианты».
     Выбор хранится в data.infoPrefs = { dev, pub, year, auto }.
   Откат: убрать '82-game-info.js' из SCRIPTS.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };

    /* ---------- сеть ---------- */
    const PROXIES = [
        u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
        u => 'https://corsproxy.io/?' + encodeURIComponent(u),
        u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)
    ];
    async function timed(url, ms = 9000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    async function viaProxy(url) {
        let last;
        for (const p of PROXIES) { try { return await (await timed(p(url))).text(); } catch (e) { last = e; } }
        throw last || new Error('proxy');
    }

    /* ---------- сравнение названий ---------- */
    const STOP = /\b(goty|game of the year|definitive|complete|ultimate|deluxe|gold|standard|remastered|remaster|edition|collection|hd|the|a|an|of|and|для|издание)\b/g;
    const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[™®©:’'"\-–—_.,!?&/\\]+/g, ' ').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
    function sim(a, b) {
        const x = norm(a), y = norm(b);
        if (!x || !y) return 0;
        if (x === y) return 1;
        const ta = new Set(x.split(' ')), tb = new Set(y.split(' '));
        let c = 0; ta.forEach(t => { if (tb.has(t)) c++; });
        return (2 * c) / (ta.size + tb.size);
    }
    const yearOf = s => { const m = String(s || '').match(/(19[6-9]\d|20\d\d)/); return m ? Number(m[1]) : 0; };
    const uniq = a => [...new Set(a.map(x => String(x || '').trim()).filter(Boolean))];

    /* ---------- источники: каждый возвращает [{ source, name, dev, pub, year, score }] ---------- */
    async function srcSteam(title, g, fast) {
        // g — игра из списка (массовый режим), false — игнорировать steamAppId, не передано — берём игру из открытой формы
        let gid = 0;
        if (g === false) gid = 0;
        else if (g) gid = Number(g.steamAppId) || 0;
        else { const eid = Number(($('game-edit-id') || {}).value) || 0, eg = eid ? (data.games || []).find(x => x.id === eid) : null; gid = Number(eg && eg.steamAppId) || 0; }
        let items = [];
        if (gid) items.push({ id: gid, name: title, exact: true });
        if (!(fast && gid)) {                                  // известный appid в массовом режиме — поиск по названию не нужен
            try {
                const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=us&l=english`));
                ((j && j.items) || []).slice(0, fast ? 3 : 4).forEach(it => { if (!items.some(x => x.id === it.id)) items.push({ id: it.id, name: it.name }); });
            } catch (_) { if (!items.length) throw _; }
        }
        if (fast) items = items.filter(it => it.exact || sim(title, it.name) >= 0.5).slice(0, 2);   // меньше запросов через прокси
        const out = await Promise.all(items.map(async it => {
            try {
                const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/appdetails?appids=${it.id}&cc=us&l=english&filters=basic,release_date`));
                const d = j && j[it.id] && j[it.id].data; if (!d) return null;
                return { source: 'Steam', name: d.name || it.name, dev: uniq(d.developers || []).join(', '), pub: uniq(d.publishers || []).join(', '),
                    year: yearOf(d.release_date && d.release_date.date), score: it.exact ? 1 : sim(title, d.name || it.name) };
            } catch (_) { return null; }
        }));
        return out.filter(Boolean);
    }
    async function srcWikidata(title) {
        const api = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
        const s = await (await timed(api + `action=wbsearchentities&language=en&type=item&limit=8&search=${encodeURIComponent(title)}`)).json();
        const hits = ((s && s.search) || []).filter(x => /video game/i.test(x.description || '')).slice(0, 5);
        if (!hits.length) return [];
        const ents = (await (await timed(api + `action=wbgetentities&props=claims&ids=${hits.map(h => h.id).join('|')}`)).json()).entities || {};
        const ids = (e, p) => ((e.claims && e.claims[p]) || []).map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id).filter(Boolean);
        const need = new Set();
        hits.forEach(h => { const e = ents[h.id]; if (e) { ids(e, 'P178').concat(ids(e, 'P123')).forEach(i => need.add(i)); } });
        let labels = {};
        if (need.size) { try { labels = (await (await timed(api + `action=wbgetentities&props=labels&languages=en&ids=${[...need].join('|')}`)).json()).entities || {}; } catch (_) {} }
        const lab = i => (labels[i] && labels[i].labels && labels[i].labels.en && labels[i].labels.en.value) || '';
        return hits.map(h => {
            const e = ents[h.id]; if (!e) return null;
            const years = ((e.claims && e.claims.P577) || []).map(c => yearOf(c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.time)).filter(Boolean);
            return { source: 'Wikidata', name: h.label, dev: uniq(ids(e, 'P178').map(lab)).join(', '), pub: uniq(ids(e, 'P123').map(lab)).join(', '),
                year: years.length ? Math.min.apply(null, years) : 0, score: sim(title, h.label) * 0.97 };
        }).filter(Boolean);
    }
    async function srcRawg(title) {
        const key = String((data.coverPrefs && data.coverPrefs.rawg) || '').trim(); if (!key) return [];
        const j = await (await timed(`https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&page_size=4&search=${encodeURIComponent(title)}`)).json();
        const res = ((j && j.results) || []).slice(0, 4);
        const out = await Promise.all(res.map(async r => {
            try {
                const d = await (await timed(`https://api.rawg.io/api/games/${r.id}?key=${encodeURIComponent(key)}`)).json();
                return { source: 'RAWG', name: d.name || r.name, dev: uniq((d.developers || []).map(x => x.name)).join(', '), pub: uniq((d.publishers || []).map(x => x.name)).join(', '),
                    year: yearOf(d.released || r.released), score: sim(title, d.name || r.name) * 0.95 };
            } catch (_) { return null; }
        }));
        return out.filter(Boolean);
    }
    async function search(title, g) {
        const jobs = [srcSteam(title, g === undefined ? undefined : (g && sim(title, g.title) >= 0.8 ? g : false)), srcWikidata(title), srcRawg(title)];
        const res = await Promise.allSettled(jobs);
        const all = [];
        res.forEach(r => { if (r.status === 'fulfilled') all.push(...r.value); });
        const seen = new Set();
        return all.filter(c => (c.dev || c.pub || c.year) && c.score >= 0.34)
            .sort((a, b) => b.score - a.score)
            .filter(c => { const k = norm(c.name) + '|' + c.dev + '|' + c.year; if (seen.has(k)) return false; seen.add(k); return true; })
            .slice(0, 8);
    }

    /* ---------- окно выбора ---------- */
    let ctx = null;
    function pick() {
        let m = $('gi-pick'); if (m) return m;
        m = document.createElement('div'); m.id = 'gi-pick'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gi-box">
            <h3><span>🔎 Найти данные игры</span><button type="button" data-gi="close" aria-label="Закрыть">✕</button></h3>
            <p class="gi-hint">Выбери подходящий вариант — разработчик, издатель и год подставятся в форму. Сохранятся после «Сохранить».</p>
            <div class="gi-man"><input type="text" id="gi-q" placeholder="Название для поиска"><button type="button" class="gi-go" data-gi="find">Найти</button></div>
            <div class="gi-st" id="gi-st"></div>
            <div class="gi-list" id="gi-list"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) m.classList.add('hidden'); });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gi-q') run(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) m.classList.add('hidden'); });
        m.addEventListener('click', e => {
            const t = e.target.closest('[data-gi]'); if (!t) return;
            if (t.dataset.gi === 'close') return void m.classList.add('hidden');
            if (t.dataset.gi === 'find') return void run();
            const c = ctx && ctx.res && ctx.res[+t.dataset.gi]; if (!c) return;
            apply(c); m.classList.add('hidden');
        });
        return m;
    }
    function setVal(id, v) { const el = $(id); if (!el || v == null || v === '') return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    function apply(c) {
        const n = [setVal('game-developer', c.dev), setVal('game-publisher', c.pub), setVal('game-year', c.year || '')].filter(Boolean).length;
        toast(n ? `🔎 ${c.name}: подставлено полей — ${n}. Нажми «Сохранить»` : 'В этом варианте нет данных', n ? 'success' : 'error');
    }
    async function run() {
        const q = $('gi-q').value.trim(), st = $('gi-st'), list = $('gi-list'); if (!q) return;
        st.textContent = 'Ищу…'; list.innerHTML = '';
        let res = []; try { res = await search(q); } catch (_) {}
        ctx.res = res;
        st.textContent = res.length ? `Найдено: ${res.length}. Нажми на подходящую игру.` : 'Ничего не нашлось. Попробуй другое название (лучше английское) или впиши вручную.';
        list.innerHTML = res.map((c, k) => `<button type="button" class="gi-row" data-gi="${k}">
            <span class="gi-top"><b>${E(c.name)}</b><em>${E(c.source)}</em></span>
            <span class="gi-sub">${c.dev ? '🛠 ' + E(c.dev) : '🛠 —'} · ${c.pub ? '🏢 ' + E(c.pub) : '🏢 —'} · ${c.year ? '📅 ' + c.year : '📅 —'}</span></button>`).join('');
    }
    function open() {
        const title = (($('game-title') || {}).value || '').trim();
        ctx = { res: [] }; const m = pick();
        m.classList.remove('hidden'); $('gi-q').value = title;
        if (title) run(); else { $('gi-st').textContent = 'Введи название игры и нажми «Найти».'; $('gi-list').innerHTML = ''; $('gi-q').focus(); }
    }

    /* ================= v21.11: массовый поиск «🔎 Данные игр» ================= */
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const SURE = 0.82;
    const F = {
        dev:  { ico: '🛠', t: 'Разработчик', has: c => !!c.dev,  show: c => c.dev,  empty: g => !String(g.developer || '').trim(), set: (g, c) => { g.developer = c.dev; } },
        pub:  { ico: '🏢', t: 'Издатель',    has: c => !!c.pub,  show: c => c.pub,  empty: g => !String(g.publisher || '').trim(), set: (g, c) => { g.publisher = c.pub; } },
        year: { ico: '📅', t: 'Год выхода',  has: c => !!c.year, show: c => c.year, empty: g => !Number(g.year),                  set: (g, c) => { g.year = c.year; } }
    };
    const KEYS = ['dev', 'pub', 'year'];
    function prefs() {
        let p = data.infoPrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = data.infoPrefs = {};
        if (typeof p.dev !== 'boolean') p.dev = true;      // по умолчанию — только разработчик
        if (typeof p.pub !== 'boolean') p.pub = false;
        if (typeof p.year !== 'boolean') p.year = false;
        if (typeof p.auto !== 'boolean') p.auto = false;
        return p;
    }
    let saveT = 0;
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { persistData(); } catch (_) {} }, 700); };
    const saveNow = () => { clearTimeout(saveT); try { persistData(); } catch (_) {} };
    const allGames = () => { try { return typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []); } catch (_) { return data.games || []; } };
    const needKeys = () => KEYS.filter(k => prefs()[k]);
    const missing = k => allGames().filter(g => g && String(g.title || '').trim() && F[k].empty(g)).length;
    const todo = () => { const n = needKeys(); return allGames().filter(g => g && String(g.title || '').trim() && n.some(k => F[k].empty(g))); };

    /* быстрый поиск для одной игры: источники по очереди, останавливаемся на первом уверенном совпадении */
    async function quick(g, need, stop) {
        const wants = c => need.some(k => F[k].has(c));
        let best = null;
        const take = list => (list || []).forEach(c => { if (wants(c) && c.score >= 0.5 && (!best || c.score > best.score)) best = c; });
        const sure = () => best && best.score >= SURE;
        try { take(await srcSteam(g.title, g, true)); } catch (_) {}
        if (!sure() && !stop()) { try { take(await srcWikidata(g.title)); } catch (_) {} }
        if (!sure() && !stop()) { try { take(await srcRawg(g.title)); } catch (_) {} }
        return best ? Object.assign({}, best, { sure: best.score >= SURE }) : null;
    }
    function applyCand(g, c, need) {
        let n = 0;
        need.forEach(k => { if (F[k].empty(g) && F[k].has(c)) { F[k].set(g, c); n++; } });
        return n;
    }

    let busy = false, stopFlag = false, rows = [], misses = 0, appliedN = 0, endNote = '';
    function bmodal() {
        let m = $('gib-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'gib-modal'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gib-box">
            <h3><span>🔎 Найти данные игр</span><button type="button" data-gib="close" aria-label="Закрыть">✕</button></h3>
            <p class="gib-s">Ищу в Steam, Wikidata и RAWG (если указан ключ). Заполненные поля не трогаю — только пустые.</p>
            <div class="gib-t">Что искать</div>
            <div class="gib-chips" id="gib-chips"></div>
            <label class="gib-auto"><input type="checkbox" id="gib-auto"><span>Сразу ставить уверенные совпадения<small>Остальное покажу на проверку</small></span></label>
            <div class="gib-bar"><i id="gib-bar"></i></div>
            <div class="gib-st" id="gib-st"></div>
            <div class="gib-btns" id="gib-btns"></div>
            <div id="gib-list"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) closeB(); });
        m.addEventListener('click', onClick);
        m.addEventListener('change', e => {
            const f = e.target.dataset && e.target.dataset.gibF;
            if (f) { prefs()[f] = e.target.checked; saveSoon(); paintChips(); if (!busy) idle(); }
            else if (e.target.id === 'gib-auto') { prefs().auto = e.target.checked; saveSoon(); }
        });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gib-man input')) { const row = e.target.closest('.gib-row'); manual(row.dataset.i, row); } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) closeB(); });
        return m;
    }
    function paintChips() {
        const box = $('gib-chips'); if (!box) return;
        box.innerHTML = KEYS.map(k => `<label class="gib-chip${prefs()[k] ? ' on' : ''}${busy ? ' dis' : ''}"><input type="checkbox" data-gib-f="${k}"${prefs()[k] ? ' checked' : ''}${busy ? ' disabled' : ''}><span>${F[k].ico} ${F[k].t}</span><small title="Игр, где поле пустое">${missing(k)}</small></label>`).join('');
    }
    const setSt = (t, pct) => { const s = $('gib-st'); if (s) s.innerHTML = t; if (pct != null) { const b = $('gib-bar'); if (b) b.style.width = pct + '%'; } };
    function btns() {
        const b = $('gib-btns'); if (!b) return;
        const n = todo().length, sure = rows.filter(r => r.cand && r.cand.sure && !r.done).length;
        b.innerHTML = busy
            ? '<button type="button" class="gib-b" data-gib="stop">⏹ Стоп</button>'
            : `<button type="button" class="gib-b go" data-gib="start"${n ? '' : ' disabled'}>▶ Начать (<span>${n}</span>)</button>`
              + (sure ? `<button type="button" class="gib-b ok" data-gib="all">✔ Применить уверенные (<span>${sure}</span>)</button>` : '');
    }
    function idle() {
        const k = needKeys(), n = todo().length;
        setSt(!k.length ? 'Отметь выше, что искать.' : n ? `Игр, у которых есть что найти: <b>${n}</b>. Нажми «Начать».` : 'Всё выбранное уже заполнено 🎉', 0);
        btns();
    }
    function counter() {
        setSt((endNote ? `<b>${endNote}</b> · ` : '') + `Поставлено: <b>${appliedN}</b> · не нашёл: <b>${misses}</b> · осталось без данных: <b>${todo().length}</b>`);
    }
    function rowHtml(r) {
        const g = r.g, c = r.cand;
        const info = r.done ? `<small>${r.done === 'ok' ? '✅ Поставлено' : '⏭ Пропущено'}</small>`
            : c ? `<small>Нашёл: ${E(c.name)} · ${E(c.source)}${c.sure ? '' : ' · <em>не уверен — проверь</em>'}</small>`
            : '<small>Не нашёл автоматически</small>';
        const vals = c ? `<div class="gib-vals">${r.need.map(k => `<span class="${F[k].has(c) ? 'ok' : 'no'}">${F[k].ico} ${F[k].has(c) ? E(F[k].show(c)) : '—'}</span>`).join('')}</div>` : '';
        const act = r.done ? '' : `<div class="gib-act">${c ? '<button type="button" class="gib-b ok" data-gib="yes">Применить</button>' : ''}<button type="button" class="gib-b" data-gib="no">Пропустить</button><button type="button" class="gib-b" data-gib="man">🔎 Другие варианты</button></div>`;
        return `<div class="gib-in"><b>${E(g.title)}</b><small class="gib-pl">${E(g.platform || '')}</small>${info}${vals}${act}<div class="gib-slot"></div></div>`;
    }
    function addRow(r) {
        const list = $('gib-list'); if (!list) return;
        const el = document.createElement('div'); el.className = 'gib-row' + (r.done ? ' done' : ''); el.dataset.i = rows.indexOf(r);
        el.innerHTML = rowHtml(r); list.appendChild(el); r.el = el;
    }
    function redraw(r) { r.el.className = 'gib-row' + (r.done ? ' done' : ''); r.el.innerHTML = rowHtml(r); btns(); paintChips(); }
    function accept(r, c) {
        const n = applyCand(r.g, c, r.need);
        if (n) { r.done = 'ok'; r.cand = c; appliedN++; saveSoon(); } else toast('В этом варианте нет нужных данных — выбери другой', 'error');
        redraw(r); counter();
        return n > 0;
    }
    function onClick(e) {
        const t = e.target.closest('[data-gib],[data-gib-pick]'); if (!t) return;
        const row = t.closest('.gib-row'), r = row ? rows[+row.dataset.i] : null;
        if (t.dataset.gibPick != null) { const c = r && r.picks && r.picks[+t.dataset.gibPick]; if (c) accept(r, c); return; }
        switch (t.dataset.gib) {
            case 'close': return closeB();
            case 'start': return void run();
            case 'stop': stopFlag = true; return;
            case 'all': rows.filter(q => q.cand && q.cand.sure && !q.done).forEach(x => accept(x, x.cand)); return;
            case 'yes': return void accept(r, r.cand);
            case 'no': r.done = 'skip'; return redraw(r);
            case 'man': {
                const slot = row.querySelector('.gib-slot');
                if (slot.querySelector('.gib-man')) return;
                slot.innerHTML = `<div class="gib-man"><input type="text" value="${E(r.g.title)}" placeholder="Название для поиска"><button type="button" class="gib-b go" data-gib="find">Найти</button></div><div class="gib-picks"></div>`;
                slot.querySelector('input').focus(); return;
            }
            case 'find': return void manual(row.dataset.i, row);
        }
    }
    async function manual(i, row) {
        const r = rows[+i], inp = row.querySelector('.gib-man input'), q = inp.value.trim(); if (!q) return;
        const box = row.querySelector('.gib-picks'); box.innerHTML = '<span class="gib-st">Ищу…</span>';
        let res = []; try { res = await search(q, r.g); } catch (_) {}
        r.picks = res.filter(c => r.need.some(k => F[k].has(c)));
        box.innerHTML = r.picks.length ? r.picks.map((c, k) => `<button type="button" class="gib-pk" data-gib-pick="${k}"><span class="gib-top"><b>${E(c.name)}</b><em>${E(c.source)}</em></span><span class="gib-sub">${r.need.map(x => F[x].ico + ' ' + (F[x].has(c) ? E(F[x].show(c)) : '—')).join(' · ')}</span></button>`).join('')
            : '<span class="gib-st">Ничего не нашлось. Попробуй другое название (лучше английское).</span>';
    }
    async function run() {
        if (busy) return;
        const need = needKeys(), list = todo(); if (!need.length || !list.length) return;
        busy = true; stopFlag = false; rows = []; misses = 0; appliedN = 0; endNote = '';
        const L = $('gib-list'); if (L) L.innerHTML = '';
        paintChips(); btns();
        const auto = !!($('gib-auto') && $('gib-auto').checked);
        let n = 0;
        for (const g of list) {
            if (stopFlag) break;
            setSt(`Ищу: <b>${E(g.title)}</b> · <span>${n + 1}</span> / <span>${list.length}</span>`, Math.round(n / list.length * 100));
            const r = { g, need: need.filter(k => F[k].empty(g)), cand: null };
            let c = null; try { c = await quick(g, r.need, () => stopFlag); } catch (_) {}
            n++;
            if (stopFlag && !c) break;
            r.cand = c; rows.push(r);
            if (!c) misses++;
            else if (c.sure && auto && applyCand(g, c, r.need)) { r.done = 'ok'; appliedN++; saveSoon(); }
            addRow(r);
            await sleep(n % 5 === 0 ? 400 : 150);
        }
        busy = false; saveNow();
        endNote = stopFlag ? 'Остановлено' : 'Готово';
        if (!stopFlag) { const b = $('gib-bar'); if (b) b.style.width = '100%'; }
        paintChips(); btns(); counter();
    }
    function openB() {
        const m = bmodal(); m.classList.remove('hidden');
        if (!busy) {
            rows = []; misses = 0; appliedN = 0; endNote = '';
            $('gib-list').innerHTML = ''; $('gib-auto').checked = prefs().auto;
            paintChips(); idle();
        }
    }
    function closeB() { const m = $('gib-modal'); if (m) m.classList.add('hidden'); saveNow(); try { renderAll(); } catch (_) {} }

    function addBtn() {
        const cov = $('gcv-btn'), anchor = cov || $('steam-sync-btn') || $('game-view-btn'); if (!anchor) return;
        let b = $('gib-btn');
        if (!b) {
            b = document.createElement('button');
            b.id = 'gib-btn'; b.type = 'button'; b.className = anchor.className; b.textContent = '🔎 Данные игр';
            b.title = 'Найти разработчика, издателя и год для игр, где они не заполнены'; b.onclick = openB;
        }
        if (cov) { if (cov.nextElementSibling !== b) cov.insertAdjacentElement('afterend', b); }
        else if (b.nextElementSibling !== anchor) anchor.insertAdjacentElement('beforebegin', b);
    }
    function initBulk() {
        addBtn();
        if (typeof renderAll === 'function') {
            const base = renderAll;
            renderAll = function () { const r = base.apply(this, arguments); try { addBtn(); } catch (_) {} return r; };
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(initBulk, 50), { once: true });
    window.MirvelGameInfo = { open: openB, missing: () => todo().length };

    /* ---------- кнопка в форме ---------- */
    function mount() {
        if ($('gi-find')) return true;
        const dev = $('game-developer'); if (!dev || !dev.parentElement) return false;
        const b = document.createElement('button');
        b.id = 'gi-find'; b.type = 'button'; b.className = 'gi-btn';
        b.textContent = '🔎 Найти разработчика, издателя и год'; b.title = 'Ищет игру в Steam / Wikidata / RAWG и подставляет данные в форму';
        b.onclick = open;
        dev.parentElement.appendChild(b);   // внутрь строки «Разработчик / Издатель»: 39-game-editor.js переносит строку целиком, и кнопка едет вместе с ней
        return true;
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => { if (!mount()) { let n = 0; const t = setInterval(() => { if (mount() || ++n > 20) clearInterval(t); }, 500); } }, 0), { once: true });

    const css = document.createElement('style');
    css.textContent = `
    .gi-btn{grid-column:1/-1;justify-self:start;padding:7px 12px;border-radius:11px;border:1px solid rgba(34,211,238,.35);background:rgba(34,211,238,.1);color:#a5f3fc;font-size:12px;font-weight:800;cursor:pointer;transition:background .2s}
    .gi-btn:hover{background:rgba(34,211,238,.2)}
    #gi-pick{position:fixed;inset:0;z-index:330;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gi-pick.hidden{display:none}
    #gi-pick .gi-box{width:100%;max-width:560px;max-height:90vh;overflow:auto;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb}
    #gi-pick h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 4px;font-size:1.2rem;font-weight:900;color:#fff}
    #gi-pick h3 button{color:#9ca3af;font-size:18px;background:none;border:0;cursor:pointer}
    #gi-pick .gi-hint{font-size:12px;color:#6b7280;margin:0 0 10px}
    #gi-pick .gi-man{display:flex;gap:6px}
    #gi-pick .gi-man input{flex:1;min-width:0;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
    #gi-pick .gi-go{padding:9px 14px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;border:0}
    #gi-pick .gi-st{font-size:12px;color:#9ca3af;margin:8px 0;min-height:18px}
    #gi-pick .gi-list{display:flex;flex-direction:column;gap:6px}
    #gi-pick .gi-row{display:block;text-align:left;width:100%;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb;transition:background .15s,border-color .15s}
    #gi-pick .gi-row:hover{background:rgba(34,211,238,.1);border-color:rgba(34,211,238,.45)}
    #gi-pick .gi-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    #gi-pick .gi-top b{font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #gi-pick .gi-top em{font-style:normal;font-size:10px;font-weight:800;color:#67e8f9;flex:0 0 auto;text-transform:uppercase;letter-spacing:.05em}
    #gi-pick .gi-sub{display:block;margin-top:3px;font-size:12px;color:#9ca3af}
    /* массовый поиск */
    #gib-btn{background:rgba(167,139,250,.14);color:#ddd6fe;border:1px solid rgba(167,139,250,.4)}
    #gib-modal{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gib-modal.hidden{display:none}
    #gib-modal .gib-box{width:100%;max-width:720px;max-height:92vh;display:flex;flex-direction:column;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb}
    #gib-modal h3{font-size:1.25rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px}
    #gib-modal h3 button{color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer;background:none;border:0}
    #gib-modal .gib-s{font-size:12px;color:#6b7280;margin:0 0 12px}
    #gib-modal .gib-t{font-size:10px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#a78bfa;margin-bottom:6px}
    #gib-modal .gib-chips{display:flex;flex-wrap:wrap;gap:8px}
    #gib-modal .gib-chip{position:relative;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#cbd5e1;font-size:13px;font-weight:700;cursor:pointer;user-select:none;transition:background .15s,border-color .15s,color .15s}
    #gib-modal .gib-chip:hover:not(.dis){background:rgba(255,255,255,.1);color:#fff}
    #gib-modal .gib-chip.on{background:rgba(34,211,238,.16);border-color:rgba(34,211,238,.55);color:#fff}
    #gib-modal .gib-chip.on::before{content:'✓';font-size:11px;font-weight:900;color:#67e8f9}
    #gib-modal .gib-chip.dis{opacity:.55;cursor:default}
    #gib-modal .gib-chip input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
    #gib-modal .gib-chip small{font-size:10px;font-weight:800;color:#9ca3af;padding:1px 7px;border-radius:99px;background:rgba(0,0,0,.35)}
    #gib-modal .gib-chip:has(input:focus-visible){outline:2px solid #22d3ee;outline-offset:2px}
    #gib-modal .gib-auto{display:flex;align-items:center;gap:12px;margin:12px 0 4px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer}
    #gib-modal .gib-auto span{font-size:13px;font-weight:700;color:#fff}
    #gib-modal .gib-auto small{display:block;font-size:11px;font-weight:500;color:#6b7280;margin-top:1px}
    #gib-modal .gib-auto input{appearance:none;-webkit-appearance:none;flex:0 0 auto;order:2;margin-left:auto;width:42px;height:24px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:background .2s}
    #gib-modal .gib-auto input::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
    #gib-modal .gib-auto input:checked{background:var(--theme-btn,#8b5cf6)}
    #gib-modal .gib-auto input:checked::after{transform:translateX(18px)}
    #gib-modal .gib-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin:12px 0 6px}
    #gib-modal .gib-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .25s}
    #gib-modal .gib-st{font-size:12px;color:#9ca3af;min-height:18px}
    #gib-modal .gib-btns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
    .gib-b{padding:9px 14px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.08);color:#e5e7eb;border:1px solid rgba(255,255,255,.1)}
    .gib-b:hover{background:rgba(255,255,255,.16)}
    .gib-b.go{background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;border:0}
    .gib-b.ok{background:rgba(52,211,153,.2);color:#6ee7b7;border-color:rgba(52,211,153,.4)}
    .gib-b[disabled]{opacity:.45;pointer-events:none}
    #gib-list{overflow:auto;display:flex;flex-direction:column;gap:8px;min-height:0;flex:1 1 auto}
    #gib-list > *{flex:0 0 auto}
    .gib-row{padding:11px 13px;border-radius:16px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.07)}
    .gib-row.done{opacity:.55}
    .gib-in b{display:block;font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-in small{display:block;font-size:11px;color:#9ca3af;margin:2px 0}
    .gib-in small em{font-style:normal;color:#fbbf24}
    .gib-in .gib-pl{margin-bottom:4px}
    .gib-vals{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 8px}
    .gib-vals span{max-width:100%;padding:3px 9px;border-radius:9px;font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-vals .ok{background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.3);color:#a5f3fc}
    .gib-vals .no{background:rgba(255,255,255,.04);border:1px dashed rgba(255,255,255,.14);color:#6b7280}
    .gib-act{display:flex;flex-wrap:wrap;gap:6px}
    .gib-man{display:flex;gap:6px;margin-top:8px}
    .gib-man input{flex:1;min-width:0;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
    .gib-picks{display:flex;flex-direction:column;gap:6px;margin-top:8px}
    .gib-pk{display:block;text-align:left;width:100%;padding:9px 11px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb;transition:background .15s,border-color .15s}
    .gib-pk:hover{background:rgba(34,211,238,.1);border-color:rgba(34,211,238,.45)}
    .gib-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    .gib-top b{font-size:13px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-top em{font-style:normal;font-size:10px;font-weight:800;color:#67e8f9;flex:0 0 auto;text-transform:uppercase;letter-spacing:.05em}
    .gib-sub{display:block;margin-top:2px;font-size:12px;color:#9ca3af}
    .gib-picks .gib-st{font-size:12px;color:#9ca3af}
    `;
    document.head.appendChild(css);
})();
