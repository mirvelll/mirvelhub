/* =========================================================
   MIRVEL HUB — 71-game-covers.js (подключается последним)
   «🖼️ Обложки»: автоподбор обложек для игр БЕЗ обложки. Уже стоящую обложку НЕ перезаписывает никогда.
   Источники по порядку:
     1. Steam — есть steamAppId → library_600x900.jpg (нет такой → header.jpg);
        нет id, но платформа Steam/ПК → поиск по названию в Steam store (через публичные CORS-прокси);
     2. Википедия (pageimages, CORS открыт) — «Название video game»; страница обязана быть про игру;
     3. RAWG (необязательно, бесплатный ключ в настройках) — запасной вариант: кадр/арт, а не коробка.
   Совпадение «уверенное», только если название достаточно близкое; остальное показывается на проверку.
   Коробочные обложки PS/Xbox/Switch находятся не всегда — для таких игр есть «Искать вручную».
   Картинки не-Steam скачиваются и пережимаются как обычные обложки (compressImage + IMG_PRESETS.cover) — работают офлайн;
   Steam-обложки остаются ссылкой, как у игр из синхронизации.
   Настройки (Настройки → «Игры» → «🖼️ Обложки игр»): data.coverPrefs = { auto:false, apply:false, rawg:'' }.
   Откат: убрать '71-game-covers.js' из списка в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const prefs = () => {
        const d = data;
        let p = d.coverPrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = d.coverPrefs = {};
        if (typeof p.auto !== 'boolean') p.auto = false;
        if (typeof p.apply !== 'boolean') p.apply = false;
        if (typeof p.rawg !== 'string') p.rawg = '';
        if (typeof p.sgdb !== 'string') p.sgdb = '';
        return p;
    };
    let saveT = 0;
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { save(); } catch (_) {} }, 700); };
    const saveNow = () => { clearTimeout(saveT); try { save(); } catch (_) {} };

    /* ---------- какие игры без обложки ---------- */
    const allGames = () => { try { return typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []); } catch (_) { return data.games || []; } };
    const noCover = g => g && !String(g.img || '').trim();
    const todo = () => allGames().filter(noCover);

    /* ---------- сеть ---------- */
    const PROXIES = [
        u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
        u => 'https://corsproxy.io/?' + encodeURIComponent(u),
        u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)
    ];
    /* прокси именно для КАРТИНОК (с CORS и сжатием на лету) — работают, когда сам сайт картинки не разрешает скачивание из браузера */
    const IMG_PROXIES = [
        u => 'https://wsrv.nl/?w=700&output=jpg&url=' + encodeURIComponent(u),
        u => 'https://images.weserv.nl/?w=700&output=jpg&url=' + encodeURIComponent(u)
    ];
    async function timed(url, ms = 9000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    async function viaProxy(url, kind = 'text') {
        let last;
        for (const p of PROXIES) {
            try { const r = await timed(p(url)); return kind === 'blob' ? await r.blob() : await r.text(); } catch (e) { last = e; }
        }
        throw last || new Error('proxy');
    }
    const imgOk = (src, ms = 7000) => new Promise(res => {
        const im = new Image(); let done = false;
        const fin = v => { if (!done) { done = true; res(v); } };
        im.onload = () => fin(im.naturalWidth > 10); im.onerror = () => fin(false);
        setTimeout(() => fin(false), ms); im.src = src;
    });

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
    const SURE = 0.9;

    /* ---------- источники: каждый возвращает массив кандидатов ---------- */
    const HOSTS = ['https://shared.fastly.steamstatic.com', 'https://cdn.akamai.steamstatic.com', 'https://cdn.cloudflare.steamstatic.com'];
    /** все возможные адреса обложки Steam по порядку предпочтения: вертикальная → шапка → маленькая капсула */
    function steamList(id, tiny) {
        const bases = [];
        if (tiny) { const d = String(tiny).replace(/\/[^\/?]+(\?.*)?$/, ''); if (/^https?:/.test(d)) bases.push(d); }
        HOSTS.forEach(h => bases.push(`${h}/steam/apps/${id}`, `${h}/store_item_assets/steam/apps/${id}`));
        const out = [];
        ['library_600x900_2x.jpg', 'library_600x900.jpg', 'header.jpg'].forEach(f => bases.forEach(b => out.push(`${b}/${f}`)));
        if (tiny) out.push(tiny);
        return Array.from(new Set(out));
    }
    function steamCand(id, name, score, tiny) { const l = steamList(id, tiny); return { source: 'Steam', name, appid: Number(id), src: l[0], alts: l.slice(1), score, keep: true }; }
    /** первая реально загружающаяся картинка Steam; запасной путь — appdetails (там актуальный адрес шапки) */
    async function resolveKeep(c) {
        for (const u of [c.src].concat(c.alts || [])) { if (await imgOk(u, 4000)) return u; }
        try {
            const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/appdetails?appids=${c.appid}&filters=basic`));
            const d = j && j[c.appid] && j[c.appid].data;
            if (d && d.header_image && await imgOk(d.header_image, 6000)) return d.header_image;
        } catch (_) {}
        return '';
    }
    const isPC = g => /steam|\bpc\b|windows|epic|gog/i.test(String(g.platform || ''));

    async function srcSteam(g, q) {
        if (g.steamAppId && !q) return [steamCand(g.steamAppId, g.title, 1)];
        if (!q && !isPC(g)) return [];
        const term = q || g.title;
        const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(term)}&cc=us&l=english`));
        return ((j && j.items) || []).slice(0, 6).map(it => steamCand(it.id, it.name, sim(term, it.name), it.tiny_image));
    }
    async function srcWiki(g, q) {
        const term = q || g.title;
        const u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=6&prop=pageimages%7Cdescription&piprop=thumbnail&pithumbsize=600&gsrsearch=' + encodeURIComponent(term + ' video game');
        const j = await (await timed(u)).json();
        const pages = Object.values((j && j.query && j.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
        return pages.filter(p => p.thumbnail && p.thumbnail.source && /game/i.test(p.description || '')).map(p => {
            const nm = String(p.title || '').replace(/\s*\((?:[^)]*\s)?video game\)\s*$/i, '');
            return { source: 'Wikipedia', name: nm, src: p.thumbnail.source, score: sim(term, nm) };
        });
    }
    async function srcRawg(g, q) {
        const key = prefs().rawg.trim(); if (!key) return [];
        const term = q || g.title;
        const j = await (await timed(`https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&page_size=5&search=${encodeURIComponent(term)}`)).json();
        return ((j && j.results) || []).filter(r => r.background_image).map(r => ({ source: 'RAWG', name: r.name, src: r.background_image, score: sim(term, r.name) * 0.95 }));
    }
    /* SteamGridDB (необязательно, бесплатный ключ в настройках): обложки-«гриды» для игр не из Steam.
       Запрос идёт напрямую с ключом (через прокси ключ не отдаём). Если сайт SteamGridDB не разрешает запросы из браузера — молча пропускаем. */
    async function srcSgdb(g, q) {
        const key = prefs().sgdb.trim(); if (!key) return [];
        const term = q || g.title;
        const H = { Authorization: 'Bearer ' + key };
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 10000);
        try {
            const j = await (await fetch('https://www.steamgriddb.com/api/v2/search/autocomplete/' + encodeURIComponent(term), { headers: H, signal: ac.signal })).json();
            const found = ((j && j.data) || []).slice(0, 3).map(x => ({ id: x.id, name: x.name, score: sim(term, x.name) })).filter(x => x.score >= 0.5);
            const out = [];
            for (const f of found) {
                const r = await (await fetch(`https://www.steamgriddb.com/api/v2/grids/game/${f.id}?dimensions=600x900,342x482,660x930,512x512,1024x1024&types=static&nsfw=false&humor=false`, { headers: H, signal: ac.signal })).json();
                ((r && r.data) || []).slice(0, 4).forEach(x => out.push({ source: 'SteamGridDB', name: f.name, src: x.url, alts: x.thumb ? [x.thumb] : [], score: f.score * 0.97 }));
            }
            return out;
        } catch (_) { return []; } finally { clearTimeout(tm); }
    }
    const SOURCES = [srcSteam, srcWiki, srcRawg, srcSgdb];

    /** Широкая картинка Steam для баннера (78-social-look.js): library_hero, иначе шапка. Без appid — поиск по названию */
    window.mhSteamBanner = async (appid, title) => {
        let id = Number(appid) || 0, name = title;
        if (!id) {
            const best = (await srcSteam({ title, platform: 'Steam' }, title)).sort((a, b) => b.score - a.score)[0];
            if (!best || best.score < 0.5) return null;
            id = best.appid; name = best.name;
        }
        const paths = HOSTS.flatMap(h => [`${h}/steam/apps/${id}`, `${h}/store_item_assets/steam/apps/${id}`]);
        for (const u of paths.map(p => p + '/library_hero.jpg')) if (await imgOk(u, 4000)) return { url: u, name };
        const url = await resolveKeep({ appid: id, src: paths[0] + '/header.jpg', alts: paths.slice(1).map(p => p + '/header.jpg') });
        return url ? { url, name } : null;
    };

    /** Автопоиск: первая «уверенная» находка по порядку источников, иначе лучшая неуверенная (≥0.5) */
    async function findAuto(g, stop) {
        let best = null;
        for (const s of SOURCES) {
            if (stop()) return null;
            let c = [];
            try { c = await s(g, ''); } catch (_) { c = []; }
            c = c.filter(x => x.score >= 0.5).sort((a, b) => b.score - a.score);
            if (!c.length) continue;
            if (c[0].score >= SURE) return Object.assign({ sure: true }, c[0]);
            if (!best || c[0].score > best.score) best = Object.assign({ sure: false }, c[0]);
        }
        return best;
    }
    /** Ручной поиск: все кандидаты из всех источников */
    async function findManual(g, q) {
        const out = [];
        for (const s of SOURCES) { try { out.push(...await s(g, q)); } catch (_) {} }
        return out.filter(c => c.source === 'Steam' || c.source === 'iTunes' || c.score >= 0.4).sort((a, b) => b.score - a.score).slice(0, 12);
    }

    /* ---------- применение (ничего уже стоящее не перезаписывается) ---------- */
    async function toDataUrl(src) {
        const tries = [() => timed(src, 12000).then(r => r.blob())]
            .concat(IMG_PROXIES.map(p => () => timed(p(src), 15000).then(r => r.blob())))
            .concat([() => viaProxy(src, 'blob')]);
        for (const t of tries) {
            try {
                const blob = await t();
                if (blob && blob.size > 500 && /^image\//.test(blob.type || 'image/')) return await compressImage(blob, 'cover');
            } catch (_) { /* следующий способ */ }
        }
        // скачать для офлайна не вышло — оставляем ссылкой (как у Steam), если картинка вообще открывается
        if (/^https:/.test(src) && await imgOk(src, 6000)) return src;
        throw new Error('download');
    }
    async function apply(g, c) {
        if (!g || !noCover(g)) return false;                              // уже стоит обложка — выходим
        let url = '';
        if (c.keep) {                                                      // Steam: остаётся ссылкой
            url = await resolveKeep(c);
            if (!url) return false;
        } else {
            try { url = await toDataUrl(c.src); } catch (_) { return false; }
        }
        if (!noCover(g)) return false;                                     // пока качали — обложку могли поставить руками
        g.img = url;
        saveSoon();
        return true;
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #gcv-modal{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gcv-modal.hidden{display:none}
    #gcv-modal .gcv-box{width:100%;max-width:720px;max-height:92vh;display:flex;flex-direction:column;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb}
    #gcv-modal h3{font-size:1.25rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px}
    #gcv-modal h3 button{color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer}
    #gcv-modal .gcv-s{font-size:12px;color:#6b7280;margin:0 0 12px}
    #gcv-modal .gcv-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin:6px 0}
    #gcv-modal .gcv-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .25s}
    #gcv-modal .gcv-st{font-size:12px;color:#9ca3af;min-height:18px}
    #gcv-modal .gcv-btns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
    .gcv-b{padding:9px 14px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.08);color:#e5e7eb;border:1px solid rgba(255,255,255,.1)}
    .gcv-b:hover{background:rgba(255,255,255,.16)}
    .gcv-b.go{background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;border:0}
    .gcv-b.ok{background:rgba(52,211,153,.2);color:#6ee7b7;border-color:rgba(52,211,153,.4)}
    .gcv-b[disabled]{opacity:.45;pointer-events:none}
    #gcv-list{overflow:auto;display:flex;flex-direction:column;gap:8px;min-height:0;flex:1 1 auto}
    #gcv-list > *{flex:0 0 auto}
    .gcv-row{display:flex;gap:12px;align-items:flex-start;padding:10px;border-radius:16px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.07)}
    .gcv-row.done{opacity:.55}
    .gcv-th{flex:0 0 auto;width:64px;height:86px;border-radius:10px;background:rgba(255,255,255,.06);overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:22px}
    .gcv-th img{width:100%;height:100%;object-fit:cover}
    .gcv-in{flex:1;min-width:0}
    .gcv-in b{display:block;font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gcv-in small{display:block;font-size:11px;color:#9ca3af;margin:2px 0 8px}
    .gcv-in small em{font-style:normal;color:#fbbf24}
    .gcv-act{display:flex;flex-wrap:wrap;gap:6px}
    .gcv-man{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;width:100%}
    .gcv-man input{flex:1;min-width:140px;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
    .gcv-pick{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;width:100%}
    .gcv-pk{width:72px;cursor:pointer;text-align:center;font-size:10px;color:#9ca3af}
    .gcv-pk .gcv-th{width:72px;height:96px;border:2px solid transparent}
    .gcv-pk:hover .gcv-th{border-color:#22d3ee}
    .gcv-pk span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px}
    #gcv-btn{background:rgba(34,211,238,.14);color:#a5f3fc;border:1px solid rgba(34,211,238,.4)}
    #gcv-pick{position:fixed;inset:0;z-index:320;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gcv-pick.hidden{display:none}
    #gcv-pick .gcv-st{font-size:12px;color:#9ca3af}
    #gcv-pick .gcv-man{display:flex;gap:6px}
    #gcv-pick .gcv-man input{flex:1;min-width:0;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px 11px;font-size:13px}
    #gcv-pick .gcv-pick{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
    #gcv-pick .gcv-pk{width:84px;cursor:pointer;text-align:center;font-size:10px;color:#9ca3af}
    #gcv-pick .gcv-pk .gcv-th{width:84px;height:112px;border:2px solid transparent}
    #gcv-pick .gcv-pk:hover .gcv-th{border-color:#22d3ee}
    #gcv-pick .gcv-pk span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px}
    #gcov-card input[type=text]{width:100%}
    #gcov-card .gcv-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid rgba(255,255,255,.08);cursor:pointer}
    #gcov-card .gcv-sw > span{font-size:14px;font-weight:700;color:#fff}
    #gcov-card .gcv-sw small{display:block;font-size:11px;font-weight:500;color:#6b7280;margin-top:2px}
    #gcov-card .gcv-sw input{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:46px;height:26px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:background .2s}
    #gcov-card .gcv-sw input::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}
    #gcov-card .gcv-sw input:checked{background:var(--theme-btn,#8b5cf6)}
    #gcov-card .gcv-sw input:checked::after{transform:translateX(20px)}
    `;
    document.head.appendChild(css);

    /* ---------- окно ---------- */
    let stopFlag = false, busy = false, rows = [], misses = 0, appliedN = 0, endNote = '';
    function modal() {
        let m = $('gcv-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'gcv-modal'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gcv-box">
            <h3><span>🖼️ Подтянуть обложки</span><button type="button" data-gcv="close" aria-label="Закрыть">✕</button></h3>
            <p class="gcv-s">Ищу обложки только для игр без обложки — уже стоящие не трогаю. Коробки PS / Xbox / Switch находятся не всегда — для них есть «Искать вручную».</p>
            <div class="gcv-bar"><i id="gcv-bar"></i></div>
            <div class="gcv-st" id="gcv-st"></div>
            <div class="gcv-btns" id="gcv-btns"></div>
            <div id="gcv-list"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) closeM(); });
        m.addEventListener('click', onClick);
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gcv-man input')) { const row = e.target.closest('.gcv-row'); manual(row.dataset.i, row); } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) closeM(); });
        return m;
    }
    const setSt = (t, pct) => { const s = $('gcv-st'); if (s) s.innerHTML = t; if (pct != null) { const b = $('gcv-bar'); if (b) b.style.width = pct + '%'; } };
    function btns() {
        const b = $('gcv-btns'); if (!b) return;
        const sure = rows.filter(r => r.cand && r.cand.sure && !r.done).length;
        b.innerHTML = busy
            ? `<button type="button" class="gcv-b" data-gcv="stop">⏹ Стоп</button>`
            : `<button type="button" class="gcv-b go" data-gcv="start"${todo().length ? '' : ' disabled'}>▶ Начать (<span>${todo().length}</span>)</button>`
              + (sure ? `<button type="button" class="gcv-b ok" data-gcv="all">✔ Применить уверенные (<span>${sure}</span>)</button>` : '');
    }
    function thumb(c) { return c && c.src ? `<img src="${E(c.src)}" alt="" referrerpolicy="no-referrer" data-alts="${E((c.alts || []).join('|'))}" onerror="var a=(this.dataset.alts||'').split('|').filter(Boolean),i=+(this.dataset.i||0);if(i<a.length){this.dataset.i=i+1;this.src=a[i]}else{this.parentNode.textContent='🎮'}">` : '🎮'; }
    function rowHtml(r) {
        const c = r.cand, g = r.g;
        const info = r.done ? `<small>${r.done === 'ok' ? '✅ Обложка поставлена' : '⏭ Пропущено'}</small>`
            : c ? `<small>Нашёл: ${E(c.name)} · ${E(c.source)}${c.sure ? '' : ' · <em>не уверен — проверь</em>'}</small>`
            : `<small>Не нашёл автоматически</small>`;
        const act = r.done ? '' : `<div class="gcv-act">${c ? '<button type="button" class="gcv-b ok" data-gcv="yes">Применить</button>' : ''}<button type="button" class="gcv-b" data-gcv="no">Пропустить</button><button type="button" class="gcv-b" data-gcv="man">🔎 Искать вручную</button></div>`;
        return `<div class="gcv-th">${thumb(c)}</div><div class="gcv-in"><b>${E(g.title)}</b><small style="margin-bottom:2px">${E(g.platform || '')}</small>${info}${act}<div class="gcv-slot"></div></div>`;
    }
    function addRow(r) {
        const list = $('gcv-list'); if (!list) return;
        const el = document.createElement('div'); el.className = 'gcv-row' + (r.done ? ' done' : ''); el.dataset.i = rows.indexOf(r);
        el.innerHTML = rowHtml(r); list.appendChild(el); r.el = el;
    }
    function redraw(r) { r.el.className = 'gcv-row' + (r.done ? ' done' : ''); r.el.innerHTML = rowHtml(r); btns(); }

    async function accept(r, c) {
        const row = r.el; if (row) row.style.opacity = '.6';
        const ok = await apply(r.g, c);
        if (row) row.style.opacity = '';
        if (ok) { r.done = 'ok'; r.cand = c; appliedN++; } else toast('Не удалось скачать эту картинку — выбери другую', 'error');
        redraw(r); counter();
        return ok;
    }
    function counter() { setSt((endNote ? `<b>${endNote}</b> · ` : '') + `Найдено и поставлено: <b>${appliedN}</b> · без результата: <b>${misses}</b> · осталось без обложки: <b>${todo().length}</b>`); }

    async function onClick(e) {
        const t = e.target.closest('[data-gcv],[data-pick]'); if (!t) return;
        const row = t.closest('.gcv-row'), r = row ? rows[+row.dataset.i] : null;
        if (t.dataset.pick != null) { const c = r.picks[+t.dataset.pick]; await accept(r, c); return; }
        switch (t.dataset.gcv) {
            case 'close': return closeM();
            case 'start': return run(todo());
            case 'stop': stopFlag = true; return;
            case 'all': for (const x of rows.filter(q => q.cand && q.cand.sure && !q.done)) await accept(x, x.cand); return;
            case 'yes': return void await accept(r, r.cand);
            case 'no': r.done = 'skip'; return redraw(r);
            case 'man': {
                const slot = row.querySelector('.gcv-slot');
                if (slot.querySelector('.gcv-man')) return;
                slot.innerHTML = `<div class="gcv-man"><input type="text" value="${E(r.g.title)}" placeholder="Название для поиска"><button type="button" class="gcv-b go" data-gcv="find">Найти</button></div><div class="gcv-pick"></div>`;
                slot.querySelector('input').focus(); return;
            }
            case 'find': return manual(row.dataset.i, row);
        }
    }
    async function manual(i, row) {
        const r = rows[+i], q = row.querySelector('.gcv-man input').value.trim(); if (!q) return;
        const box = row.querySelector('.gcv-pick'); box.innerHTML = '<span class="gcv-st">Ищу…</span>';
        const res = await findManual(r.g, q); r.picks = res;
        box.innerHTML = res.length ? res.map((c, k) => `<div class="gcv-pk" data-pick="${k}" title="${E(c.name)} · ${E(c.source)}"><div class="gcv-th">${thumb(c)}</div><span>${E(c.name)}</span><span>${E(c.source)}</span></div>`).join('') : '<span class="gcv-st">Ничего не нашлось. Попробуй английское название.</span>';
    }

    async function run(list) {
        if (busy || !list.length) return;
        busy = true; stopFlag = false; rows = []; misses = 0; appliedN = 0; endNote = '';
        const L = $('gcv-list'); if (L) L.innerHTML = '';
        btns();
        const autoApply = prefs().apply;
        let n = 0;
        for (const g of list) {
            if (stopFlag) break;
            setSt(`Ищу: <b>${E(g.title)}</b> · <span>${n + 1}</span> / <span>${list.length}</span>`, Math.round(n / list.length * 100));
            const c = await findAuto(g, () => stopFlag);
            n++;
            if (stopFlag && !c) break;
            const r = { g, cand: c };
            rows.push(r);
            if (!c) { misses++; addRow(r); continue; }
            if (c.sure && autoApply) { const ok = await apply(g, c); if (ok) { r.done = 'ok'; appliedN++; } }
            addRow(r);
            if (n % 5 === 0) await sleep(250);
        }
        busy = false;
        saveNow();
        endNote = stopFlag ? 'Остановлено' : 'Готово';
        if (!stopFlag) $('gcv-bar').style.width = '100%';
        btns(); counter();
    }

    function openM() {
        const m = modal(); m.classList.remove('hidden');
        if (!busy) {
            rows = []; misses = 0; appliedN = 0; endNote = ''; $('gcv-list').innerHTML = '';
            const n = todo().length;
            setSt(n ? `Игр без обложки: <b>${n}</b>. Нажми «Начать».` : 'У всех игр уже есть обложки 🎉', 0);
            $('gcv-bar').style.width = '0';
            btns();
        }
    }
    function closeM() { const m = $('gcv-modal'); if (m) m.classList.add('hidden'); saveNow(); try { renderAll(); } catch (_) {} }

    /* ---------- тихий поиск для только что добавленных игр (тумблер «автоматически после добавления») ---------- */
    const known = new Set(); let autoT = 0, autoBusy = false;
    function snapshot() { allGames().forEach(g => known.add(g.id)); }
    function watchNew() {
        const p = prefs(); if (!p.auto) { snapshot(); return; }
        const fresh = allGames().filter(g => !known.has(g.id) && noCover(g));
        snapshot();
        if (!fresh.length) return;
        clearTimeout(autoT);
        autoT = setTimeout(async () => {
            if (autoBusy || busy) return; autoBusy = true;
            let ok = 0, review = 0;
            for (const g of fresh) {
                if (!noCover(g)) continue;
                const c = await findAuto(g, () => false);
                if (!c) continue;
                if (c.sure && prefs().apply) { if (await apply(g, c)) ok++; } else review++;
            }
            autoBusy = false;
            if (ok) { saveNow(); try { renderAll(); } catch (_) {} toast(`Обложки найдены: ${ok} 🖼️`, 'success'); }
            if (review) toast(`Есть обложки на проверку (${review}) — «🖼️ Обложки» в разделе «Игры»`, 'info');
        }, 2500);
    }

    /* ---------- «🔎 Найти обложку» прямо в окне редактирования (карандаш): игры, CD, винил ---------- */
    async function srcItunes(q) {
        const j = await (await timed(`https://itunes.apple.com/search?limit=10&media=music&entity=album&term=${encodeURIComponent(q)}`)).json();
        return ((j && j.results) || []).filter(r => r.artworkUrl100).map(r => ({
            source: 'iTunes', name: `${r.artistName} — ${r.collectionName}`,
            src: r.artworkUrl100.replace(/\d+x\d+bb/, '600x600bb'), score: 1
        }));
    }
    let pickCtx = null;
    function pickerEl() {
        let m = $('gcv-pick'); if (m) return m;
        m = document.createElement('div'); m.id = 'gcv-pick'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gcv-pbox" style="width:100%;max-width:640px;max-height:90vh;overflow:auto;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb">
            <h3 style="font-size:1.2rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px"><span>🔎 Найти обложку</span><button type="button" data-gp="close" style="color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer" aria-label="Закрыть">✕</button></h3>
            <p class="gcv-s" style="font-size:12px;color:#6b7280;margin:0 0 10px">Выбери картинку — она подставится в форму, а поставится после «Сохранить».</p>
            <div class="gcv-man" style="margin:0"><input type="text" id="gcv-pq" placeholder="Название для поиска"><button type="button" class="gcv-b go" data-gp="find">Найти</button></div>
            <div class="gcv-st" id="gcv-pst" style="margin-top:8px"></div>
            <div class="gcv-pick" id="gcv-pgrid"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) m.classList.add('hidden'); });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gcv-pq') pickSearch(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) m.classList.add('hidden'); });
        m.addEventListener('click', async e => {
            const t = e.target.closest('[data-gp],[data-pk]'); if (!t) return;
            if (t.dataset.gp === 'close') return void m.classList.add('hidden');
            if (t.dataset.gp === 'find') return void pickSearch();
            if (t.dataset.pk != null) {
                const c = pickCtx.res[+t.dataset.pk]; t.style.opacity = '.5';
                $('gcv-pst').textContent = 'Скачиваю…';
                const ok = await pickCtx.onPick(c);
                t.style.opacity = '';
                if (ok) m.classList.add('hidden'); else $('gcv-pst').textContent = 'Не удалось скачать эту картинку — выбери другую';
            }
        });
        return m;
    }
    async function pickSearch() {
        const q = $('gcv-pq').value.trim(); if (!q) return;
        $('gcv-pst').textContent = 'Ищу…'; $('gcv-pgrid').innerHTML = '';
        let res = []; try { res = await pickCtx.search(q); } catch (_) {}
        pickCtx.res = res;
        $('gcv-pst').textContent = res.length ? `Найдено: ${res.length}. Нажми на подходящую обложку.` : 'Ничего не нашлось. Попробуй другое название (лучше английское).';
        $('gcv-pgrid').innerHTML = res.map((c, k) => `<div class="gcv-pk" data-pk="${k}" title="${E(c.name)} · ${E(c.source)}"><div class="gcv-th">${thumb(c)}</div><span>${E(c.name)}</span><span>${E(c.source)}</span></div>`).join('');
    }
    function openPicker(ctx) {
        pickCtx = ctx; const m = pickerEl();
        m.classList.remove('hidden'); $('gcv-pq').value = ctx.query; pickSearch();
    }
    async function pickToUrl(c) {
        if (c.keep) return await resolveKeep(c);
        try { return await toDataUrl(c.src); } catch (_) { return ''; }
    }
    function status(id, text) { const s = $(id); if (s) { s.innerText = text; s.classList.remove('hidden'); } }
    function gameFind() {
        openPicker({
            query: ($('game-title') && $('game-title').value.trim()) || '',
            search: q => findManual({ title: q, platform: ($('game-platform') && $('game-platform').value) || '' }, q),
            onPick: async c => {
                const u = await pickToUrl(c); if (!u) return false;
                window.tempGameImg = u; status('game-img-status', 'Обложка найдена ✨ — нажми «Сохранить»');
                const th = $('gxm-thumb'); if (th) th.innerHTML = `<img src="${E(u)}" alt="">`;
                return true;
            }
        });
    }
    function itemFind() {
        const a = ($('item-artist') && $('item-artist').value.trim()) || '', t = ($('item-title') && $('item-title').value.trim()) || '';
        openPicker({
            query: (a + ' ' + t).trim(),
            search: q => srcItunes(q),
            onPick: async c => {
                const u = await pickToUrl(c); if (!u) return false;
                window.tempImg = u; status('item-img-status', 'Обложка найдена ✨ — нажми «Сохранить»');
                return true;
            }
        });
    }
    const MUSIC = new Set(['cds', 'vinyls', 'wishlists']);
    function mountFindBtns(kind) {
        const mk = (id, label, fn, near) => {
            if (!near || $(id)) return;
            const b = document.createElement('button');
            b.id = id; b.type = 'button'; b.textContent = '🔎'; b.className = 'ibtn ib-cy'; b.title = label; b.setAttribute('aria-label', label);
            b.onclick = fn;
            let row = near.parentElement && near.parentElement.classList.contains('ico-row') ? near.parentElement : null;
            if (!row) { row = document.createElement('div'); row.className = 'ico-row'; near.insertAdjacentElement('beforebegin', row); row.appendChild(near); }
            row.appendChild(b);
        };
        mk('gcv-find-game', 'Найти обложку', gameFind, document.querySelector('#game-modal button[onclick*="game-img"]'));
        const nearItem = document.querySelector('#item-modal button[onclick*="item-img"]') || document.querySelector('button[onclick*="\'item-img\'"]');
        mk('gcv-find-item', 'Найти обложку', itemFind, nearItem);
        const bi = $('gcv-find-item'); if (bi) bi.style.display = (kind && !MUSIC.has(kind)) ? 'none' : '';
    }

    /* ---------- кнопка в «Играх» и карточка настроек ---------- */
    function addBtn() {
        if ($('gcv-btn')) return;
        const anchor = $('steam-sync-btn') || $('game-view-btn'); if (!anchor) return;
        const b = document.createElement('button');
        b.id = 'gcv-btn'; b.type = 'button'; b.className = anchor.className; b.title = 'Подтянуть обложки для игр без обложки';
        b.textContent = '🖼️ Обложки'; b.onclick = openM;
        anchor.insertAdjacentElement('beforebegin', b);
    }
    function addSettings() {
        if ($('gcov-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'gcov-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        const p = prefs();
        card.innerHTML = `<h3 class="font-bold text-xl">🖼️ Обложки игр</h3>
            <p class="text-sm text-gray-400">Кнопка «🖼️ Обложки» в разделе «Игры» ищет обложки для игр без обложки. Уже стоящие обложки она не трогает.</p>
            <label class="gcv-sw"><span>Искать обложки игр автоматически после добавления<small>Тихо, в фоне. Спорные находки остаются на проверку</small></span><input type="checkbox" id="gcv-auto"${p.auto ? ' checked' : ''}></label>
            <label class="gcv-sw"><span>Применять уверенные совпадения без вопросов<small>Только когда название найденной игры почти совпадает с твоим</small></span><input type="checkbox" id="gcv-apply"${p.apply ? ' checked' : ''}></label>
            <div><div class="text-xs text-gray-500 font-bold mb-1">RAWG API ключ (необязательно)</div><input type="text" id="gcv-rawg" class="bg-black/40 border border-white/10 rounded-xl p-3 text-sm" placeholder="Бесплатный ключ с rawg.io/apidocs" value="${E(p.rawg)}" autocomplete="off"></div>
            <div><div class="text-xs text-gray-500 font-bold mb-1">SteamGridDB API ключ (необязательно)</div><input type="text" id="gcv-sgdb" class="bg-black/40 border border-white/10 rounded-xl p-3 text-sm" placeholder="Ключ из steamgriddb.com → Preferences → API" value="${E(p.sgdb)}" autocomplete="off"><p class="text-[11px] text-gray-500 mt-1">Даёт вертикальные обложки для игр не из Steam. Если браузер заблокирует запрос — источник просто пропускается.</p></div>`;
        host.appendChild(card);
        const sv = () => { try { persistData(); } catch (_) {} };
        $('gcv-auto').addEventListener('change', e => { prefs().auto = e.target.checked; snapshot(); sv(); });
        $('gcv-apply').addEventListener('change', e => { prefs().apply = e.target.checked; sv(); });
        $('gcv-rawg').addEventListener('change', e => { prefs().rawg = e.target.value.trim(); sv(); });
        $('gcv-sgdb').addEventListener('change', e => { prefs().sgdb = e.target.value.trim(); sv(); });
        return true;
    }

    function init() {
        prefs(); snapshot(); addBtn();
        ['openGameModal', 'openModal'].forEach(fn => {
            const base = window[fn]; if (typeof base !== 'function') return;
            window[fn] = function () { const r = base.apply(this, arguments); try { mountFindBtns(fn === 'openModal' ? arguments[0] : 'games'); } catch (_) {} return r; };
        });
        if (typeof renderAll === 'function') {
            const base = renderAll;
            renderAll = function () { const r = base.apply(this, arguments); try { addBtn(); watchNew(); } catch (_) {} return r; };
        }
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
    window.MirvelCovers = { open: openM, missing: () => todo().length, offer: () => { if (todo().length) openM(); } };
})();
