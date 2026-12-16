/* =========================================================
   MIRVEL HUB — 82-game-info.js (v21.09)
   «🔎 Найти данные игры»: кнопка в форме игры (рядом с «Разработчик / Издатель / Год»), как 🔎 для обложек.
   Ищет игру в сети и подставляет в форму разработчика, издателя и год выхода. Сохраняется после обычного «Сохранить».
   Источники (результаты собираются вместе, лучшие по совпадению названия — сверху):
     1. Steam (магазин) — через публичные CORS-прокси: поиск по названию → appdetails (developers, publishers, release_date);
        если у игры уже есть steamAppId — берётся он;
     2. Wikidata (CORS открыт, без ключа) — для консольных и не-Steam игр: разработчик (P178), издатель (P123), дата выхода (P577);
     3. RAWG (необязательно, тот же ключ, что для обложек: Настройки → Игры → «Обложки игр»).
   Подставляются только найденные значения; пустое найденное поле существующее не стирает.
   Данные в бэкап не добавляются — только обычные поля игры (developer, publisher, year).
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
    async function srcSteam(title) {
        const eid = Number(($('game-edit-id') || {}).value) || 0, eg = eid ? (data.games || []).find(g => g.id === eid) : null;
        const gid = Number(eg && eg.steamAppId) || 0;
        let items = [];
        if (gid) items.push({ id: gid, name: title, exact: true });
        try {
            const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=us&l=english`));
            ((j && j.items) || []).slice(0, 4).forEach(it => { if (!items.some(x => x.id === it.id)) items.push({ id: it.id, name: it.name }); });
        } catch (_) { if (!items.length) throw _; }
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
    async function search(title) {
        const jobs = [srcSteam(title), srcWikidata(title), srcRawg(title)];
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
    `;
    document.head.appendChild(css);
})();
