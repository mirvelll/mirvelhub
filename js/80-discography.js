/* =========================================================
   MIRVEL HUB — 80-discography.js (v21.08)
   «💿 Дискография — чего не хватает» в окне исполнителя (клик по артисту в «Статистике по артистам» и т. п.).
   • Исполнитель и его альбомы берутся из MusicBrainz (бесплатно, без ключа, с CORS): поиск артиста → release-group'ы
     типа Album / EP. Запросов мало (1 поиск + 1–3 страницы списка) и только по кнопке — сайт сам ничего не качает.
   • Совпадение с твоей коллекцией — по названию (без «Deluxe», «Remastered», скобок, регистра, диакритики).
     Показано: сколько из скольких есть, где что (CD / винил), что уже в «Желаемом», чего нет —
     у недостающих кнопки «＋ CD» / «＋ Винил» кладут релиз в «Желаемое».
   • Фильтры: Альбомы / EP / Прочее (концертные, сборники, микстейпы…), «Только недостающие».
   • Данные не хранятся в бэкапе: кэш MusicBrainz — localStorage 'mh_disco_v1' (14 дней). В data пишется только
     добавление в «Желаемое» (обычные записи, как из формы).
   Откат: убрать '80-discography.js' из SCRIPTS.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const MB = 'https://musicbrainz.org/ws/2/';
    const CACHE_KEY = 'mh_disco_v1', TTL = 14 * 24 * 3600 * 1000;
    const lc = s => String(s || '').trim().toLowerCase();

    /* ---------- сравнение названий ---------- */
    const strip = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const EDITION = /\b(deluxe|expanded|remastered|remaster|anniversary|edition|version|bonus( tracks?)?|explicit|reissue|collector'?s|special|limited)\b/g;
    function core(t) {
        const base = strip(t).replace(/\(.*?\)|\[.*?\]/g, ' ');
        const norm = x => x.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
        return norm(base.replace(EDITION, ' ')) || norm(base) || norm(strip(t));     // название из одних «служебных» слов не теряем
    }
    const coreArtist = a => strip(a).replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    function same(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        const x = ' ' + a + ' ', y = ' ' + b + ' ';
        const short = a.length <= b.length ? a : b;
        return short.length >= 5 && (x.includes(y) || y.includes(x));
    }

    /* ---------- кэш ---------- */
    function cacheGet(name) {
        try { const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); const c = all[lc(name)]; return c && Date.now() - c.t < TTL ? c : null; } catch (_) { return null; }
    }
    function cacheSet(name, v) {
        try {
            const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            all[lc(name)] = { ...v, t: Date.now() };
            const keys = Object.keys(all); if (keys.length > 40) keys.sort((a, b) => all[a].t - all[b].t).slice(0, keys.length - 40).forEach(k => delete all[k]);
            localStorage.setItem(CACHE_KEY, JSON.stringify(all));
        } catch (_) {}
    }
    function cacheDrop(name) { try { const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); delete all[lc(name)]; localStorage.setItem(CACHE_KEY, JSON.stringify(all)); } catch (_) {} }

    /* ---------- MusicBrainz ---------- */
    async function timed(url, ms = 14000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try {
            const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/json' } });
            if (r.status === 503) throw new Error('MusicBrainz просит подождать (слишком много запросов) — попробуй через минуту');
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return await r.json();
        } finally { clearTimeout(t); }
    }
    const lucene = s => String(s || '').replace(/([+\-&|!(){}\[\]^"~*?:\\/])/g, '\\$1').trim();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function findArtists(name) {
        const j = await timed(MB + 'artist/?fmt=json&limit=6&query=' + encodeURIComponent('artist:"' + lucene(name) + '"'));
        const want = coreArtist(name);
        return (j.artists || []).filter(a => Number(a.score) >= 70).map(a => ({
            id: a.id, name: a.name, score: Number(a.score) || 0, exact: coreArtist(a.name) === want,
            info: [a.disambiguation, a.type, a.country].filter(Boolean).join(' · ')
        })).sort((x, y) => (y.exact - x.exact) || (y.score - x.score));
    }
    async function loadGroups(id) {
        const out = [];
        for (let off = 0; off < 300; off += 100) {
            if (off) await wait(1100);                       // MusicBrainz: не чаще раза в секунду
            const j = await timed(MB + `release-group?fmt=json&limit=100&offset=${off}&type=album%7Cep&artist=${id}`);
            (j['release-groups'] || []).forEach(g => out.push({
                id: g.id, t: g.title || '', y: String(g['first-release-date'] || '').slice(0, 4),
                p: g['primary-type'] || '', s: (g['secondary-types'] || []).filter(Boolean)
            }));
            if (out.length >= (j['release-group-count'] || 0)) break;
        }
        return out.sort((a, b) => (a.y || '9999').localeCompare(b.y || '9999') || a.t.localeCompare(b.t));
    }
    const kindOf = g => g.s.length ? 'other' : (/^ep$/i.test(g.p) ? 'ep' : 'album');
    const KIND_LBL = { album: 'Альбомы', ep: 'EP', other: 'Прочее' };

    /* ---------- состояние окна ---------- */
    let cur = null;      // { name, data:{artist, alts, groups}, kinds:{album,ep,other}, only:false, busy:false, err:'' }
    const box = () => $('artist-disco');

    function owned(name) {
        const n = coreArtist(name);
        const pick = (list, kind) => (list || []).filter(i => coreArtist(i.artist) === n).map(i => ({ kind, id: i.id, c: core(i.title), t: i.title }));
        return pick(data.cds, 'cds').concat(pick(data.vinyls, 'vinyls'));
    }
    const wished = name => { const n = coreArtist(name); return (data.wishlists || []).filter(w => coreArtist(w.artist) === n).map(w => core(w.title)); };

    function analyse() {
        const mine = owned(cur.name), wish = wished(cur.name);
        const used = new Set();
        const rows = cur.data.groups.map(g => {
            const c = core(g.t);
            const have = mine.filter(m => same(m.c, c));
            have.forEach(m => used.add(m));
            return { g, k: kindOf(g), have, wish: !have.length && wish.some(w => same(w, c)) };
        });
        return { rows, lost: mine.filter(m => !used.has(m)) };
    }

    function render() {
        const b = box(); if (!b || !cur) return;
        if (cur.busy) { b.innerHTML = head() + '<p class="dg-msg">⏳ Загружаю дискографию из MusicBrainz…</p>'; return; }
        if (cur.err) { b.innerHTML = head() + `<p class="dg-msg dg-err">${E(cur.err)}</p><button type="button" class="dg-btn" data-dg="load">Повторить</button>`; return; }
        if (!cur.data) { b.innerHTML = head() + '<button type="button" class="dg-btn dg-main" data-dg="load">🔎 Показать, чего не хватает</button><p class="dg-hint">Список альбомов берётся из MusicBrainz и сравнивается с твоей коллекцией.</p>'; return; }
        const { rows, lost } = analyse();
        const shown = rows.filter(r => cur.kinds[r.k]);
        const have = shown.filter(r => r.have.length).length, total = shown.length;
        const pct = total ? Math.round(have / total * 100) : 0;
        const list = shown.filter(r => !cur.only || !r.have.length);
        const counts = k => rows.filter(r => r.k === k).length;
        const a = cur.data.artist, alts = cur.data.alts || [];
        b.innerHTML = head() + `
            <div class="dg-prog"><div class="dg-prog-t"><b>${have} из ${total}</b><span>${pct}%${total && have === total ? ' · полная! 🎉' : ''}</span></div><div class="dg-bar"><i style="width:${pct}%"></i></div></div>
            <div class="dg-chips">${['album', 'ep', 'other'].filter(k => counts(k)).map(k => `<button type="button" class="dg-chip${cur.kinds[k] ? ' is-on' : ''}" data-dg="kind" data-k="${k}" aria-pressed="${!!cur.kinds[k]}">${KIND_LBL[k]} · ${counts(k)}</button>`).join('')}
                <button type="button" class="dg-chip${cur.only ? ' is-on' : ''}" data-dg="only" aria-pressed="${cur.only}">Только недостающие</button></div>
            <p class="dg-src">MusicBrainz: <b>${E(a.name)}</b>${a.info ? ' · ' + E(a.info) : ''}${alts.length > 1 ? ` · <button type="button" class="dg-link" data-dg="alt">не тот артист?</button>` : ''} · <button type="button" class="dg-link" data-dg="refresh">обновить</button></p>
            <div class="dg-list">${list.map(rowHTML).join('') || `<p class="dg-hint">${total ? 'Всё из выбранного уже есть 👌' : 'Для выбранных типов ничего не найдено.'}</p>`}</div>
            ${lost.length ? `<p class="dg-lost" title="Эти релизы не нашлись в списке MusicBrainz по названию — скорее всего, это синглы, переиздания или другое написание">Не сопоставились: ${lost.map(m => E(m.t)).join(', ')}</p>` : ''}`;
    }
    const head = () => '<p class="text-gray-500 text-[10px] uppercase tracking-wider font-bold">💿 Дискография</p>';
    function rowHTML(r) {
        const g = r.g;
        const ph = `<span class="dg-ph">${r.have.length ? '💿' : '＋'}</span>`;
        const cov = `<span class="dg-cov">${ph}<img src="https://coverartarchive.org/release-group/${E(g.id)}/front-250" alt="" loading="lazy" onerror="this.remove()"></span>`;
        const badges = r.have.map(m => `<button type="button" class="dg-own" data-dg="open" data-k="${m.kind}" data-id="${E(m.id)}" title="Открыть: ${E(m.t)}">${m.kind === 'cds' ? '💿 CD' : '💽 Винил'}</button>`).join('');
        const act = r.have.length ? badges
            : (r.wish ? '<span class="dg-wish" title="Уже лежит в «Желаемом»">♡ в желаемом</span>'
                : `<button type="button" class="dg-add" data-dg="wish" data-gid="${E(g.id)}" data-cat="cd" title="Добавить в «Желаемое» как CD">＋ CD</button><button type="button" class="dg-add" data-dg="wish" data-gid="${E(g.id)}" data-cat="vinyl" title="Добавить в «Желаемое» как винил">＋ 💽</button>`);
        const sub = [g.y, g.p && g.p !== 'Album' ? g.p : '', ...g.s].filter(Boolean).join(' · ');
        return `<div class="dg-row${r.have.length ? ' is-have' : ''}">${cov}<span class="dg-t"><b title="${E(g.t)}">${E(g.t)}</b><small>${E(sub)}</small></span><span class="dg-act">${act}</span></div>`;
    }

    /* ---------- загрузка ---------- */
    async function load(force) {
        if (!cur || cur.busy) return;
        const name = cur.name;
        if (!force) { const c = cacheGet(name); if (c) { cur.data = c; cur.err = ''; render(); return; } }
        cur.busy = true; cur.err = ''; render();
        try {
            const alts = await findArtists(name);
            if (!alts.length) throw new Error('В MusicBrainz не нашёлся исполнитель «' + name + '». Проверь написание имени.');
            await wait(1100);
            const groups = await loadGroups(alts[0].id);
            if (!cur || cur.name !== name) return;
            cur.data = { artist: alts[0], alts, groups, pick: 0 };
            cacheSet(name, cur.data);
        } catch (e) {
            if (cur && cur.name === name) cur.err = (e && e.name === 'AbortError') ? 'MusicBrainz долго не отвечает — попробуй ещё раз.' : (e && e.message) || 'Не получилось загрузить';
        } finally { if (cur && cur.name === name) { cur.busy = false; render(); } }
    }
    async function nextArtist() {
        const d = cur && cur.data; if (!d || cur.busy) return;
        d.pick = ((d.pick || 0) + 1) % d.alts.length;
        const a = d.alts[d.pick];
        cur.busy = true; render();
        try { d.groups = await loadGroups(a.id); d.artist = a; cacheSet(cur.name, d); }
        catch (e) { cur.err = (e && e.message) || 'Не получилось загрузить'; }
        finally { cur.busy = false; render(); }
    }
    function addWish(gid, cat) {
        const g = cur && cur.data && cur.data.groups.find(x => x.id === gid); if (!g) return;
        let id = Date.now(); const ids = new Set((data.wishlists || []).map(w => w.id)); while (ids.has(id)) id++;
        if (!Array.isArray(data.wishlists)) data.wishlists = [];
        data.wishlists.push({
            id, category: cat, title: g.t, artist: cur.name, price: 0, whereBought: '', year: g.y || '', label: '', condition: '',
            formatDetails: cat === 'vinyl' ? 'Винил' : '', discs: '', editionName: '', size: '', style: '', brand: '', priority: '', url: '',
            isGift: false, isCustom: false, rating: '', readStatus: '', playCount: 0, lastPlayed: '', tags: [], img: '', imgPos: 'center', note: ''
        });
        try { save(); } catch (_) { try { persistData(); } catch (__) {} }
        toast(`«${g.t}» — в «Желаемом» (${cat === 'vinyl' ? 'винил' : 'CD'}) ✓`, 'success');
        render();
    }

    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('#artist-disco [data-dg]');
        if (!t || !cur) return;
        switch (t.dataset.dg) {
            case 'load': load(false); break;
            case 'refresh': cacheDrop(cur.name); cur.data = null; load(true); break;
            case 'kind': cur.kinds[t.dataset.k] = !cur.kinds[t.dataset.k]; render(); break;
            case 'only': cur.only = !cur.only; render(); break;
            case 'alt': nextArtist(); break;
            case 'wish': addWish(t.dataset.gid, t.dataset.cat); break;
            case 'open': if (typeof window.openMusicDetail === 'function') window.openMusicDetail(t.dataset.k, t.dataset.id); break;
        }
    });

    /* ---------- подключение к окну исполнителя ---------- */
    function mount(name) {
        const list = $('artist-releases-list'); if (!list) return;
        let b = box();
        if (!b) {
            b = document.createElement('div'); b.id = 'artist-disco'; b.className = 'dg space-y-3';
            (list.parentElement || list).insertAdjacentElement('afterend', b);
        }
        cur = { name, data: null, kinds: { album: true, ep: true, other: false }, only: false, busy: false, err: '' };
        const c = cacheGet(name); if (c) cur.data = c;
        render();
    }
    const base = window.showArtistStats;
    if (typeof base === 'function') {
        window.showArtistStats = function (name) {
            const r = base.apply(this, arguments);
            try { mount(String(name || '')); } catch (e) { console.warn('[MIRVEL] дискография:', e && e.message); }
            return r;
        };
    }

    const css = document.createElement('style');
    css.textContent = `
    .dg{margin-top:4px}
    .dg-msg,.dg-hint{font-size:12px;color:#9ca3af;margin:6px 0 0}.dg-err{color:#fca5a5}
    .dg-btn{margin-top:8px;padding:10px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#e5e7eb;font-size:13px;font-weight:700;cursor:pointer;transition:background .2s,transform .2s}
    .dg-btn:hover{background:rgba(255,255,255,.14)}.dg-btn:active{transform:scale(.98)}
    .dg-main{background:linear-gradient(90deg,rgba(168,85,247,.35),rgba(34,211,238,.3));border-color:rgba(255,255,255,.22);width:100%}
    .dg-prog{margin-top:8px}.dg-prog-t{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:#cbd5e1}.dg-prog-t b{font-size:22px;font-weight:900;color:#fff}
    .dg-bar{height:7px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:6px}
    .dg-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a855f7,#22d3ee);transition:width .5s cubic-bezier(.2,.8,.2,1)}
    .dg-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .dg-chip{padding:5px 11px;border-radius:99px;font-size:11px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .dg-chip.is-on{color:#fff;background:rgba(168,85,247,.3);border-color:rgba(168,85,247,.6)}
    .dg-src{font-size:11px;color:#6b7280;margin:8px 0 0}.dg-src b{color:#9ca3af}
    .dg-link{background:none;border:0;padding:0;color:#67e8f9;font-size:11px;cursor:pointer;text-decoration:underline}
    .dg-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
    .dg-row{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.035);border:1px dashed rgba(255,255,255,.12)}
    .dg-row.is-have{background:rgba(52,211,153,.07);border:1px solid rgba(52,211,153,.25)}
    .dg-cov{position:relative;width:40px;height:40px;flex:0 0 auto;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:16px;color:#6b7280}
    .dg-cov img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .dg-row:not(.is-have) .dg-cov img{filter:grayscale(1) opacity(.55)}
    .dg-t{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
    .dg-t b{font-size:13px;font-weight:700;color:#e5e7eb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dg-row:not(.is-have) .dg-t b{color:#9ca3af}
    .dg-t small{font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dg-act{display:flex;gap:5px;flex:0 0 auto}
    .dg-own,.dg-add,.dg-wish{font-size:11px;font-weight:700;padding:4px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.14);white-space:nowrap}
    .dg-own{background:rgba(52,211,153,.18);color:#6ee7b7;border-color:rgba(52,211,153,.4);cursor:pointer}
    .dg-add{background:rgba(255,255,255,.06);color:#cbd5e1;cursor:pointer;transition:background .2s}.dg-add:hover{background:rgba(168,85,247,.35);color:#fff}
    .dg-wish{color:#f9a8d4;background:rgba(244,114,182,.12);border-color:rgba(244,114,182,.3)}
    .dg-lost{font-size:11px;color:#6b7280;margin:10px 0 0}
    `;
    document.head.appendChild(css);
})();
