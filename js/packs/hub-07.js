
;/* 55-wish-cats.js */
try {
(() => {
    'use strict';
    // разовая раскладка старой «Музыки» в желаемом по CD / Винил (правило — см. wishCat в 01-state.js); потом категорию можно менять вручную
    (function migrate() {
        if (!Array.isArray(data.wishlists)) return;
        let n = 0;
        data.wishlists.forEach(i => { if (!i.category || i.category === 'music') { i.category = wishCat(i); n++; } });
        if (n) { try { persistData(); } catch (_) {} try { updateUI(); } catch (_) {} }
    })();
    try { if (typeof currentFilter !== 'undefined' && currentFilter === 'music') window.setFilter(null); } catch (_) {}
    const box = document.getElementById('category-budget-breakdown');
    if (!box) return;
    const css = document.createElement('style');
    css.textContent = `#category-budget-breakdown [data-cat]{cursor:pointer}
    #category-budget-breakdown [data-cat]:hover{border-color:rgba(255,255,255,.28)!important;transform:translateY(-1px)}
    #category-budget-breakdown [data-cat].is-sel{border-color:rgba(168,85,247,.7)!important;background:rgba(168,85,247,.08)}`;
    document.head.appendChild(css);
    const apply = () => box.querySelectorAll('[data-cat]').forEach(el => {
        const c = el.dataset.cat;
        el.title = 'Показать только эту категорию';
        el.classList.toggle('is-sel', typeof currentFilter !== 'undefined' && currentFilter === c);
    });
    new MutationObserver(apply).observe(box, { childList: true });
    box.addEventListener('click', e => {
        const el = e.target.closest('[data-cat]'); if (!el) return;
        const c = el.dataset.cat;
        const on = typeof currentFilter !== 'undefined' && currentFilter === c;
        window.setFilter(on ? null : c);
        document.getElementById('filter-bar')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    apply();
    /* ---------- «Набор покупки»: отмечаешь хотелки 🛒 → снизу видно, что в наборе (напр. «2 винила»), сумму и на сколько месяцев бюджета ---------- */
    const grid = document.getElementById('wishlist-grid');
    if (!grid) return;
    const LSK = 'mh_wish_plan';
    let plan = new Set();
    try { plan = new Set((JSON.parse(localStorage.getItem(LSK)) || []).map(Number)); } catch (_) {}
    let only = false;
    const save = () => { try { localStorage.setItem(LSK, JSON.stringify([...plan])); } catch (_) {} };
    const items = () => (typeof data !== 'undefined' && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const isVinyl = i => wishCat(i) === 'vinyl';
    const isCd = i => wishCat(i) === 'cd';
    const pl = (n, a, b, c) => { const m = n % 10, k = n % 100; return (m === 1 && k !== 11) ? a : (m >= 2 && m <= 4 && (k < 12 || k > 14)) ? b : c; };
    const money = n => Math.round(n).toLocaleString('ru-RU') + ' ₴';

    const css2 = document.createElement('style');
    css2.textContent = `
    .wp-btn{position:absolute;left:.5rem;top:.5rem;z-index:30;width:2rem;height:2rem;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:.95rem;cursor:pointer;
        background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.25);opacity:.55;transition:all .15s}
    [data-mid]:hover>.wp-btn,.wp-btn:focus-visible{opacity:1}
    .wp-btn:hover{background:rgba(var(--theme-rgb),.5)}
    .wp-in>.wp-btn{opacity:1;background:#06b6d4;border-color:#06b6d4}
    .wp-in{outline:2px solid rgba(34,211,238,.7);outline-offset:3px;border-radius:1.5rem}
    #wishlist-grid>[data-mid]{position:relative}
    [data-bulk-active] .wp-btn{display:none}
    #wishlist-grid.wp-only>[data-mid]:not(.wp-in){display:none}
    .wp-bar{position:fixed;left:50%;bottom:calc(1rem + env(safe-area-inset-bottom,0px));z-index:60;display:flex;flex-direction:column;align-items:center;width:max-content;max-width:calc(100vw - 1.5rem);
        transform:translate(-50%,28px);opacity:0;visibility:hidden;pointer-events:none;transition:transform .3s cubic-bezier(.2,.8,.2,1),opacity .25s ease,visibility 0s linear .3s}
    .wp-bar.is-vis{transform:translate(-50%,0);opacity:1;visibility:visible;pointer-events:auto;transition-delay:0s}
    .wp-pill{display:inline-flex;align-items:center;gap:.55rem;min-height:2.6rem;padding:.4rem .95rem;border-radius:999px;background:rgba(14,14,24,.96);border:1px solid rgba(34,211,238,.5);
        box-shadow:0 10px 30px rgba(0,0,0,.5);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#fff;font-size:.85rem;font-weight:800;cursor:pointer;transition:border-color .2s,background-color .2s,transform .15s}
    .wp-pill:hover{border-color:rgba(34,211,238,.9);background:rgba(20,24,36,.98)}
    .wp-pill:active{transform:scale(.97)}
    .wp-pill:focus-visible,.wp-bar button:focus-visible{outline:2px solid #22d3ee;outline-offset:2px}
    .wp-pill .wp-dot{color:#4b5563}
    .wp-pill .wp-sum{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88rem;font-weight:900;color:#fff}
    .wp-pill .wp-car{font-size:.75rem;color:#67e8f9;transition:transform .25s ease}
    .wp-bar.is-open .wp-car{transform:rotate(180deg)}
    .wp-bump{animation:wp-bump .35s ease}
    @keyframes wp-bump{0%{transform:scale(1)}40%{transform:scale(1.18);color:#67e8f9}100%{transform:scale(1)}}
    .wp-drawer{order:-1;display:grid;grid-template-rows:0fr;opacity:0;width:min(32rem,calc(100vw - 1.5rem));transition:grid-template-rows .25s ease,opacity .2s ease}
    .wp-bar.is-open .wp-drawer{grid-template-rows:1fr;opacity:1}
    .wp-drawer > div{min-height:0;overflow:hidden}
    .wp-card{margin-bottom:.5rem;padding:.8rem .9rem;border-radius:1.1rem;background:rgba(14,14,24,.97);border:1px solid rgba(34,211,238,.4);box-shadow:0 14px 40px rgba(0,0,0,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
        display:flex;flex-direction:column;gap:.6rem;max-height:min(60vh,26rem);overflow-y:auto}
    .wp-head{display:flex;align-items:baseline;justify-content:space-between;gap:.6rem;flex-wrap:wrap}
    .wp-parts{font-size:.8rem;font-weight:800;color:#e5e7eb}
    .wp-card .wp-sum2{font-size:1.05rem;font-weight:900;color:#fff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
    .wp-card small{font-size:.7rem;color:#9ca3af}
    .wp-acts{display:flex;flex-wrap:wrap;gap:.4rem}
    .wp-bar .wp-acts button{font-size:.75rem;padding:.5rem .8rem;min-height:2.25rem;border-radius:.7rem;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.07);color:#e5e7eb;font-weight:700;cursor:pointer}
    .wp-bar .wp-acts button:hover{background:rgba(255,255,255,.15)}
    .wp-bar .wp-acts button.is-on{background:rgba(6,182,212,.25);border-color:rgba(34,211,238,.6);color:#fff}
    .wp-bar .wp-acts button[data-wp="copy"]{background:rgba(var(--theme-rgb),.28);border-color:rgba(var(--theme-rgb),.55);color:#fff}
    #wishlists.has-wp{padding-bottom:4.5rem}
    @media (prefers-reduced-motion:reduce){.wp-bar,.wp-drawer,.wp-pill .wp-car{transition:none}.wp-bump{animation:none}}
    #wishlist-grid .release-card{transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
    #wishlist-grid>[data-mid]:hover .release-card{transform:translateY(-3px);box-shadow:0 14px 34px rgba(0,0,0,.45),0 0 0 1px rgba(var(--theme-rgb),.35)}
    #category-budget-breakdown [data-cat]{border-radius:1.1rem;background-image:linear-gradient(160deg,rgba(255,255,255,.04),transparent 60%)}
    .wp-sub{margin-top:.25rem;font-size:9px;font-weight:700;color:#9ca3af;line-height:1.35}
    @media (max-width:767px){.wp-bar{bottom:calc(5rem + env(safe-area-inset-bottom,0px))}}`;
    document.head.appendChild(css2);

    let expanded = false;       // панель по умолчанию свёрнута в маленькую «таблетку»
    const bar = document.createElement('div');
    bar.className = 'wp-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Набор покупки');
    bar.innerHTML = `<div class="wp-drawer" id="wp-drawer" inert><div><div class="wp-card">
            <div class="wp-head"><span class="wp-parts" id="wp-parts"></span><span class="wp-sum2" id="wp-sum2"></span></div>
            <small id="wp-months"></small>
            <div class="wp-acts">
                <button type="button" data-wp="only" id="wp-only">👁 Только набор</button>
                <button type="button" data-wp="setcd" title="Поставить категорию «CD» всем музыкальным в наборе">→ 💿 CD</button>
                <button type="button" data-wp="setvinyl" title="Поставить категорию «Винил» всем музыкальным в наборе">→ 💽 Винил</button>
                <button type="button" data-wp="copy" title="Скопировать список набора текстом">📋 Скопировать</button>
                <button type="button" data-wp="clear">Очистить</button>
            </div>
        </div></div></div>
        <button type="button" class="wp-pill" id="wp-pill" aria-expanded="false" aria-controls="wp-drawer" title="Набор покупки — нажми, чтобы раскрыть">
            <span>🛒</span><b id="wp-n">0</b><span class="wp-dot">·</span><span class="wp-sum" id="wp-sum">0 ₴</span><span class="wp-car" aria-hidden="true">▴</span>
        </button>`;
    document.body.appendChild(bar);
    const $w = id => bar.querySelector('#' + id);
    const page = grid.closest('section');
    let shownN = 0, shownSum = 0;
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function tween(el, from, to, fmt) {
        cancelAnimationFrame(el._raf); clearTimeout(el._fin);
        el.textContent = fmt(to);   // сразу ставим итог: если анимация не доиграет (фоновая вкладка), сумма всё равно верная
        if (reduce() || from === to || document.hidden) return;
        const t0 = performance.now(), D = 320;
        const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) el._raf = requestAnimationFrame(step); else el.textContent = fmt(to); };
        el._raf = requestAnimationFrame(step);
        el._fin = setTimeout(() => { cancelAnimationFrame(el._raf); el.textContent = fmt(to); }, D + 120);
    }
    function bump(el) { el.classList.remove('wp-bump'); void el.offsetWidth; el.classList.add('wp-bump'); }
    function setOpen(on) {
        expanded = !!on;
        bar.classList.toggle('is-open', expanded);
        $w('wp-pill').setAttribute('aria-expanded', String(expanded));
        const dr = $w('wp-drawer'); if (expanded) dr.removeAttribute('inert'); else dr.setAttribute('inert', '');
    }

    function summary() {
        const sel = items().filter(i => plan.has(Number(i.id)));
        const v = sel.filter(isVinyl).length, c = sel.filter(isCd).length, rest = {};
        sel.filter(i => !isVinyl(i) && !isCd(i)).forEach(i => { const k = i.category || 'other'; rest[k] = (rest[k] || 0) + 1; });
        const parts = [];
        if (v) parts.push(`💽 ${v} ${pl(v, 'винил', 'винила', 'винилов')}`);
        if (c) parts.push(`💿 ${c} CD`);
        Object.keys(rest).forEach(k => { const wc = (typeof WISH_CATS !== 'undefined' && WISH_CATS.find(x => x.id === k)) || { ico: '🎁', name: 'Другое' }; parts.push(`${wc.ico} ${wc.name.toLowerCase()} ×${rest[k]}`); });
        return { sel, parts, total: sel.reduce((s, i) => s + (Number(i.price) || 0), 0) };
    }

    function decorate() {
        const ids = new Set(items().map(i => Number(i.id)));
        [...plan].forEach(id => { if (!ids.has(id)) plan.delete(id); });
        [...grid.children].forEach(el => {
            if (!el.matches || !el.matches('[data-mid]')) return;
            const id = Number(el.dataset.mid), on = plan.has(id);
            el.classList.toggle('wp-in', on);
            let b = el.querySelector(':scope > .wp-btn');
            if (!b) {
                b = document.createElement('button'); b.type = 'button'; b.className = 'wp-btn'; b.textContent = '🛒';
                el.appendChild(b);
            }
            b.title = on ? 'Убрать из набора' : 'Добавить в набор покупки';
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        grid.classList.toggle('wp-only', only && plan.size > 0);
        paintBar();
    }

    function paintBar() {
        const visible = plan.size > 0 && grid.offsetParent !== null;
        bar.classList.toggle('is-vis', visible);
        if (page) page.classList.toggle('has-wp', visible);
        if (!visible) { if (expanded) setOpen(false); if (!plan.size) { shownN = 0; shownSum = 0; } return; }
        const { parts, total } = summary();
        const budget = (typeof data !== 'undefined' && data.hobbyBudget) || 2500;
        // не заезжаем на панель массового режима
        bar.style.marginBottom = document.getElementById('bulk-bar')?.classList.contains('hidden') === false ? '3.8rem' : '';
        const n = plan.size;
        if (n !== shownN) { $w('wp-n').textContent = n; bump($w('wp-n')); }
        if (total !== shownSum) { tween($w('wp-sum'), shownSum, total, money); tween($w('wp-sum2'), shownSum, total, money); bump($w('wp-sum')); }
        else { $w('wp-sum').textContent = money(total); $w('wp-sum2').textContent = money(total); }
        shownN = n; shownSum = total;
        $w('wp-parts').textContent = parts.join(' · ') || '—';
        $w('wp-months').textContent = `≈ ${(total / budget).toFixed(1)} мес. бюджета`;
        const ob = $w('wp-only'); ob.classList.toggle('is-on', only); ob.textContent = only ? '👁 Показать все' : '👁 Только набор';
    }

    grid.addEventListener('click', e => {
        const b = e.target.closest('.wp-btn'); if (!b) return;
        e.stopPropagation(); e.preventDefault();
        const el = b.closest('[data-mid]'), id = Number(el.dataset.mid);
        plan.has(id) ? plan.delete(id) : plan.add(id);
        save(); decorate();
    }, true);
    bar.addEventListener('click', e => {
        if (e.target.closest('#wp-pill')) { setOpen(!expanded); return; }
        const b = e.target.closest('[data-wp]'); if (!b) return;
        if (b.dataset.wp === 'copy') {
            const { sel, parts, total } = summary();
            const txt = sel.map(i => `• ${i.artist ? i.artist + ' — ' : ''}${i.title} — ${money(Number(i.price) || 0)}`).join('\n') + `\n\n${parts.join(' · ')}\nИтого: ${money(total)}`;
            (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { try { showToast('Набор скопирован 📋', 'success'); } catch (_) {} }, () => { try { showToast('Не удалось скопировать', 'error'); } catch (_) {} });
            return;
        }
        if (b.dataset.wp === 'setcd' || b.dataset.wp === 'setvinyl') {
            const to = b.dataset.wp === 'setcd' ? 'cd' : 'vinyl';
            const mus = items().filter(i => plan.has(Number(i.id)) && (isCd(i) || isVinyl(i)));
            if (!mus.length) { try { showToast('В наборе нет CD / винила', 'info'); } catch (_) {} return; }
            mus.forEach(i => { i.category = to; });
            try { window.save(); } catch (_) {}
            try { showToast(`Категория «${to === 'cd' ? 'CD' : 'Винил'}»: ${mus.length} шт.`, 'success'); } catch (_) {}
            return;
        }
        if (b.dataset.wp === 'clear') { plan.clear(); only = false; save(); setOpen(false); }
        else only = !only;
        decorate();
    });

    new MutationObserver(decorate).observe(grid, { childList: true });
    addEventListener('hashchange', () => setTimeout(paintBar, 60));
    document.addEventListener('click', e => {
        if (expanded && !bar.contains(e.target) && !(e.target.closest && e.target.closest('.wp-btn'))) setOpen(false);
        setTimeout(paintBar, 80);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && expanded) { setOpen(false); $w('wp-pill').focus(); } });
    decorate();

})();
} catch (err) { console.error('[MIRVEL] 55-wish-cats.js', err); }

;/* 56-wish-groups.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wl = () => (typeof data !== 'undefined' && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const money = n => Math.round(n).toLocaleString('ru-RU') + ' ₴';
    const pl = (n, a, b, c) => { const m = n % 10, k = n % 100; return (m === 1 && k !== 11) ? a : (m >= 2 && m <= 4 && (k < 12 || k > 14)) ? b : c; };

    const K_MODE = 'mh_wish_group_mode', K_COLL = 'mh_wish_group_collapsed';
    const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

    const GAMES = { id: 'games', ico: '🎮', name: 'Игры', hex: '#8b5cf6' };
    const ARTISTS = { id: 'artists', ico: '🧑‍🎤', name: 'Исполнители', hex: '#f472b6' };   // хотелки с галочкой «В группу исполнителей» (поле wishInArtists), внутри — исполнитель → подгруппа (wishSub или категория)
    const artistOf = it => String((it && it.artist) || '').trim();
    const subOf = it => String((it && it.wishSub) || '').trim() || (typeof WISH_CATS !== 'undefined' && (WISH_CATS.find(c => c.id === wishCat(it)) || {}).name) || 'Другое';
    const groupMeta = id => id === 'games' ? GAMES : id === 'artists' ? ARTISTS : (typeof WISH_CATS !== 'undefined' && WISH_CATS.find(c => c.id === id)) || { id, ico: '🎁', name: 'Другое', hex: '#94a3b8' };
    const groupOf = it => it && it.category === 'games' ? 'games' : (it && it.wishInArtists && artistOf(it)) ? 'artists' : wishCat(it);
    // порядок групп: как в WISH_CATS, «Игры» — перед «Другое»
    const ORDER = (() => {
        const ids = WISH_CATS.map(c => c.id), k = ids.indexOf('other');
        ids.splice(k < 0 ? ids.length : k, 0, 'games');
        ids.unshift('artists');
        return ids;
    })();

    let mode = lsGet(K_MODE) === 'flat' ? 'flat' : 'groups';          // по умолчанию — по группам
    let collapsed = new Set();
    try { collapsed = new Set(JSON.parse(lsGet(K_COLL) || '[]')); } catch (_) {}
    const saveColl = () => lsSet(K_COLL, JSON.stringify([...collapsed]));
    const K_ACOLL = 'mh_wish_artist_collapsed';
    let aCollapsed = new Set();
    try { aCollapsed = new Set(JSON.parse(lsGet(K_ACOLL) || '[]')); } catch (_) {}
    const saveACollapsed = () => lsSet(K_ACOLL, JSON.stringify([...aCollapsed]));

    function init() {
        const grid = $('wishlist-grid');
        if (!grid) return;

        /* ---------- 1. Группы ---------- */
        let busy = false;
        const obs = new MutationObserver(() => { if (!busy) arrange(); });
        const obs2 = new MutationObserver(records => {
            if (!busy && mode === 'groups' && records.some(r => r.target === grid ||
                (r.target.parentElement === grid && r.target.hasAttribute('data-mid')))) schedSync();
        });
        let raf = 0;
        const schedSync = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); };

        const cardEls = () => [...grid.children].filter(el => el.matches && el.matches('[data-mid]'));
        const headEls = () => [...grid.children].filter(el => el.classList && el.classList.contains('wl-ghead'));
        const indexItems = () => new Map(wl().map(it => [String(it.id), it]));
        const cardsOf = g => cardEls().filter(c => c.dataset.wlg === g);
        const subEls = () => [...grid.children].filter(el => el.classList && (el.classList.contains('wl-ahead') || el.classList.contains('wl-shead')));
        function mkAHead(a, ak) {
            const h = document.createElement('button');
            h.type = 'button'; h.className = 'wl-ahead'; h.dataset.a = ak; h.dataset.wlg = 'artists';
            h.innerHTML = '<span class="wl-aico">🎤</span><span class="wl-aname"></span><span class="wl-acount"></span><span class="wl-asum"></span><span class="wl-gchev" aria-hidden="true">▾</span>';
            h.querySelector('.wl-aname').textContent = a;
            return h;
        }
        function mkSHead(ak, s) {
            const h = document.createElement('div');
            h.className = 'wl-shead'; h.dataset.a = ak; h.dataset.s = s; h.dataset.wlg = 'artists';
            h.innerHTML = '<span class="wl-sname"></span><span class="wl-scount"></span>';
            h.querySelector('.wl-sname').textContent = s;
            return h;
        }
        // сворачивание отдельного исполнителя (когда вся группа развёрнута)
        function applyArtistCollapse() {
            if (collapsed.has('artists')) return;
            cardEls().forEach(c => {
                const a = c.dataset.wla; if (a === undefined) return;
                if (aCollapsed.has(a)) c.setAttribute('data-wlc', ''); else c.removeAttribute('data-wlc');
            });
            subEls().forEach(h => {
                if (!h.classList.contains('wl-shead')) { h.removeAttribute('data-wlc'); return; }
                if (aCollapsed.has(h.dataset.a)) h.setAttribute('data-wlc', ''); else h.removeAttribute('data-wlc');
            });
        }
        const isShown = c => c.style.display !== 'none' && !(grid.classList.contains('wp-only') && !c.classList.contains('wp-in'));

        function arrange() {
            busy = true;
            try {
                headEls().forEach(h => h.remove());
                subEls().forEach(h => h.remove());
                const cards = cardEls();
                grid.classList.toggle('wl-grouped', mode === 'groups');
                if (mode !== 'groups') {
                    cards.forEach(c => { c.removeAttribute('data-wlg'); c.removeAttribute('data-wlc'); c.removeAttribute('data-wla'); c.removeAttribute('data-wls'); c.classList.remove('wl-out'); });
                    paintBar(); return;
                }
                const index = indexItems();
                const itemOf = el => index.get(el.dataset.mid);
                const buckets = new Map();
                cards.forEach(c => {
                    const it = itemOf(c); const g = it ? groupOf(it) : 'other';
                    c.dataset.wlg = g;
                    if (!buckets.has(g)) buckets.set(g, []);
                    buckets.get(g).push(c);
                });
                const frag = document.createDocumentFragment();
                ORDER.concat([...buckets.keys()].filter(k => !ORDER.includes(k))).forEach(g => {
                    const list = buckets.get(g); if (!list || !list.length) return;
                    const h = document.createElement('button');
                    h.type = 'button'; h.className = 'wl-ghead'; h.dataset.g = g;
                    h.innerHTML = `<span class="wl-gico"></span><span class="wl-gname"></span><span class="wl-gcount"></span><span class="wl-gsum"></span><span class="wl-gchev" aria-hidden="true">▾</span>`;
                    frag.appendChild(h);
                    if (g === 'artists') {
                        const pos = new Map(list.map((c, k) => [c, k]));
                        const cmp = (x, y) => String(x).toLowerCase().localeCompare(String(y).toLowerCase(), 'ru');
                        list.sort((a, b) => { const A = itemOf(a) || {}, B = itemOf(b) || {}; return cmp(artistOf(A), artistOf(B)) || cmp(subOf(A), subOf(B)) || pos.get(a) - pos.get(b); });
                    }
                    let lastA = null, lastS = null;
                    list.forEach(c => {
                        if (g === 'artists') {
                            const it = itemOf(c) || {}, a = artistOf(it), ak = a.toLowerCase(), s = subOf(it);
                            if (ak !== lastA) { const ah = mkAHead(a, ak); if (collapsed.has(g)) ah.setAttribute('data-wlc', ''); frag.appendChild(ah); lastA = ak; lastS = null; }
                            if (s !== lastS) { const sh = mkSHead(ak, s); if (collapsed.has(g)) sh.setAttribute('data-wlc', ''); frag.appendChild(sh); lastS = s; }
                            c.dataset.wla = ak; c.dataset.wls = s;
                        } else { c.removeAttribute('data-wla'); c.removeAttribute('data-wls'); }
                        if (collapsed.has(g)) c.setAttribute('data-wlc', ''); else c.removeAttribute('data-wlc');
                        c.classList.remove('wl-out');
                        frag.appendChild(c);
                    });
                });
                grid.appendChild(frag);
                sync(index);
            } finally {
                obs.takeRecords(); obs2.takeRecords();
                busy = false;
            }
            paintBar();
        }

        // заголовки: число и сумма по тому, что сейчас видно (учитывает фильтр «Игры», «Только набор»)
        function sync(index) {
            if (mode !== 'groups') return;
            busy = true;
            try {
                // Счётчики всех заголовков за один проход, даже если у каждого альбома свой артист.
                const byId = index || indexItems();
                const groups = new Map(), artists = new Map();
                function add(map, key, price) {
                    if (!map.has(key)) map.set(key, { length: 0, sum: 0 });
                    const entry = map.get(key);
                    entry.length++; entry.sum += price;
                    return entry;
                }
                const empty = { length: 0, sum: 0 };
                for (const c of cardEls()) {
                    if (!isShown(c)) continue;
                    const price = Number(byId.get(c.dataset.mid)?.price) || 0;
                    add(groups, c.dataset.wlg, price);
                    if (c.dataset.wla !== undefined) {
                        const artist = add(artists, c.dataset.wla, price);
                        if (!artist.sub) artist.sub = new Map();
                        add(artist.sub, c.dataset.wls, price);
                    }
                }
                headEls().forEach(h => {
                    const g = h.dataset.g, m = groupMeta(g), cs = groups.get(g) || empty;
                    const sum = cs.sum;
                    const open = !collapsed.has(g);
                    h.style.setProperty('--gc', m.hex);
                    h.querySelector('.wl-gico').textContent = m.ico;
                    h.querySelector('.wl-gname').textContent = m.name;
                    h.querySelector('.wl-gcount').textContent = `${cs.length} ${pl(cs.length, 'хотелка', 'хотелки', 'хотелок')}`;
                    h.querySelector('.wl-gsum').textContent = sum > 0 ? money(sum) : '';
                    h.setAttribute('aria-expanded', String(open));
                    h.setAttribute('aria-label', `${m.name}: ${cs.length}${sum > 0 ? ', ' + money(sum) : ''}. ${open ? 'Свернуть группу' : 'Развернуть группу'}`);
                    h.classList.toggle('is-collapsed', !open);
                    h.hidden = cs.length === 0;
                });
                subEls().forEach(h => {
                    const a = h.dataset.a, isA = h.classList.contains('wl-ahead');
                    const artist = artists.get(a);
                    const cs = (isA ? artist : artist?.sub?.get(h.dataset.s)) || empty;
                    h.hidden = cs.length === 0;
                    if (isA) {
                        const sum = cs.sum;
                        h.querySelector('.wl-acount').textContent = `${cs.length} ${pl(cs.length, 'хотелка', 'хотелки', 'хотелок')}`;
                        h.querySelector('.wl-asum').textContent = sum > 0 ? money(sum) : '';
                        const open = !aCollapsed.has(a);
                        h.classList.toggle('is-collapsed', !open); h.setAttribute('aria-expanded', String(open));
                    } else h.querySelector('.wl-scount').textContent = String(cs.length);
                });
                applyArtistCollapse();
            } finally { obs.takeRecords(); obs2.takeRecords(); busy = false; }
            paintBar();
        }

        function setCollapsed(g, on, animate = true) {
            if (on) collapsed.add(g); else collapsed.delete(g);
            saveColl();
            const cs = cardsOf(g).concat(g === 'artists' ? subEls() : []);
            busy = true;
            try {
                if (!animate || reduce()) {
                    cs.forEach(c => { c.classList.remove('wl-out'); if (on) c.setAttribute('data-wlc', ''); else c.removeAttribute('data-wlc'); });
                } else if (on) {
                    cs.forEach(c => c.classList.add('wl-out'));
                    setTimeout(() => {
                        if (!collapsed.has(g)) return;
                        busy = true;
                        cs.forEach(c => c.setAttribute('data-wlc', ''));
                        obs.takeRecords(); obs2.takeRecords(); busy = false;
                    }, 230);
                } else {
                    cs.forEach(c => { c.classList.add('wl-out'); c.removeAttribute('data-wlc'); });
                    void grid.offsetWidth;
                    requestAnimationFrame(() => { busy = true; cs.forEach(c => c.classList.remove('wl-out')); obs.takeRecords(); obs2.takeRecords(); busy = false; });
                }
            } finally { obs.takeRecords(); obs2.takeRecords(); busy = false; }
            sync();
        }

        grid.addEventListener('click', e => {
            const ah = e.target.closest('.wl-ahead');
            if (ah) { e.preventDefault(); const a = ah.dataset.a; if (aCollapsed.has(a)) aCollapsed.delete(a); else aCollapsed.add(a); saveACollapsed(); sync(); }
        });
        grid.addEventListener('click', e => {
            const h = e.target.closest('.wl-ghead'); if (!h) return;
            e.preventDefault();
            setCollapsed(h.dataset.g, !collapsed.has(h.dataset.g));
        });

        /* ---------- панель вида ---------- */
        function bar() {
            let b = $('wl-gbar');
            if (b) return b;
            b = document.createElement('div');
            b.id = 'wl-gbar'; b.className = 'wl-gbar';
            b.innerHTML = `<span class="wl-gbar-t">Вид:</span>
                <div class="wl-seg" role="group" aria-label="Вид списка">
                    <button type="button" data-gm="groups">🗂️ По группам</button>
                    <button type="button" data-gm="flat">▦ Общим списком</button>
                </div>
                <span class="wl-gall"><button type="button" data-gall="collapse">⏷ Свернуть все</button><button type="button" data-gall="expand">⏶ Развернуть все</button></span>`;
            const anchor = $('wg-panel') || grid;
            anchor.insertAdjacentElement('beforebegin', b);
            b.addEventListener('click', e => {
                const m = e.target.closest('[data-gm]'), a = e.target.closest('[data-gall]');
                if (m) {
                    if (m.dataset.gm === mode) return;
                    mode = m.dataset.gm; lsSet(K_MODE, mode);
                    paintBar(); arrange();
                } else if (a) {
                    const present = [...new Set(cardEls().map(c => c.dataset.wlg).filter(Boolean))];
                    present.forEach(g => setCollapsed(g, a.dataset.gall === 'collapse'));
                }
            });
            return b;
        }
        function paintBar() {
            const b = bar();
            b.querySelectorAll('[data-gm]').forEach(x => { const on = x.dataset.gm === mode; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
            const all = b.querySelector('.wl-gall'); if (all) all.hidden = mode !== 'groups';
        }

        obs.observe(grid, { childList: true });
        obs2.observe(grid, { attributes: true, attributeFilter: ['class', 'style'], subtree: true });
        bar(); paintBar(); arrange();

        /* ---------- 2. Меню приоритета ---------- */
        let menu = null;
        function closeMenu() {
            if (!menu) return;
            const m = menu; menu = null;
            m.classList.remove('is-in');
            setTimeout(() => m.remove(), reduce() ? 0 : 140);
        }
        function openMenu(btn) {
            closeMenu();
            const it = wl().find(x => String(x.id) === String(btn.dataset.wlPrio)); if (!it) return;
            const m = document.createElement('div');
            m.className = 'wl-pmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Приоритет покупки');
            m.innerHTML = WISH_PRIOS.map(p => `<button type="button" role="menuitemradio" aria-checked="${it.priority === p.v}" class="${it.priority === p.v ? 'is-on' : ''}" data-v="${E(p.v)}" style="--pc:${p.hex}"><span class="ico">${p.ico}</span>${E(p.short)}</button>`).join('')
                + `<button type="button" role="menuitemradio" aria-checked="${!it.priority}" class="is-none${it.priority ? '' : ' is-on'}" data-v="">✕ Без приоритета</button>`;
            document.body.appendChild(m);
            const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
            let left = Math.min(Math.max(8, r.left), window.innerWidth - mw - 8);
            let top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
            m.style.left = left + 'px'; m.style.top = top + 'px';
            menu = m; m.dataset.id = it.id; menuY = window.scrollY || 0;
            requestAnimationFrame(() => m.classList.add('is-in'));
            const cur = m.querySelector('.is-on') || m.querySelector('button'); cur && cur.focus({ preventScroll: true });
        }
        grid.addEventListener('click', e => {
            const b = e.target.closest('.wl-prio'); if (!b) return;
            e.stopPropagation(); e.preventDefault();
            if (menu && menu.dataset.id === String(b.dataset.wlPrio)) closeMenu(); else openMenu(b);
        }, true);
        document.addEventListener('click', e => {
            if (!menu) return;
            const o = e.target.closest && e.target.closest('.wl-pmenu');
            if (o) {
                const b = e.target.closest('button[data-v]'); if (!b) return;
                const it = wl().find(x => String(x.id) === menu.dataset.id);
                closeMenu();
                if (it) { it.priority = b.dataset.v; try { save(); } catch (_) {} }
            } else if (!(e.target.closest && e.target.closest('.wl-prio'))) closeMenu();
        });
        document.addEventListener('keydown', e => {
            if (!menu) return;
            if (e.key === 'Escape') { const id = menu.dataset.id; closeMenu(); const b = grid.querySelector(`.wl-prio[data-wl-prio="${id}"]`); b && b.focus(); }
            else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const bs = [...menu.querySelectorAll('button')], k = bs.indexOf(document.activeElement);
                bs[(k + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
            }
        });
        // закрываем меню только при заметной прокрутке (небольшой сдвиг страницы при нажатии его не закрывает)
        let menuY = 0;
        window.addEventListener('scroll', () => { if (menu && Math.abs((window.scrollY || 0) - menuY) > 40) closeMenu(); }, { passive: true });
        window.addEventListener('resize', closeMenu);

        /* ---------- 3. Доп. поля хотелки: заметка, «хочу к…», место ---------- */
        ensureFields();
        const origOpen = window.openModal;
        if (typeof origOpen === 'function') window.openModal = function (type, id) {
            const r = origOpen.apply(this, arguments);
            try {
                const it = (type === 'wishlists' && id) ? wl().find(x => x.id === parseInt(id)) : null;
                $('wx-note').value = (it && it.wishNote) || '';
                $('wx-date').value = (it && it.wantBy) || '';
                $('wx-place').value = (it && it.eventPlace) || '';
                syncFields();
            } catch (e) { console.warn('[wish-groups]', e); }
            return r;
        };
        const origToggle = window.toggleCategoryFields;
        if (typeof origToggle === 'function') window.toggleCategoryFields = function () {
            const r = origToggle.apply(this, arguments);
            try { syncFields(); } catch (_) {}
            return r;
        };
        const origSave = window.saveItem;
        if (typeof origSave === 'function') window.saveItem = async function () {
            let f = null, idStr = '', before = null;
            try {
                if ($('edit-type').value === 'wishlists' && $('item-category').value !== 'games') {
                    const d = $('wx-date').value || '';
                    f = {
                        wishNote: $('wx-note').value.trim().slice(0, 140),
                        wantBy: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '',
                        eventPlace: $('item-category').value === 'event' ? $('wx-place').value.trim().slice(0, 80) : ''
                    };
                    idStr = $('edit-id').value;
                    before = new Set(wl().map(x => x.id));
                }
            } catch (_) {}
            const r = await origSave.apply(this, arguments);
            if (f) {
                const item = idStr ? wl().find(x => x.id === parseInt(idStr)) : wl().find(x => !before.has(x.id));
                if (item) {
                    ['wishNote', 'wantBy', 'eventPlace'].forEach(k => { if (f[k]) item[k] = f[k]; else delete item[k]; });
                    try { persistData(); updateUI(); } catch (_) {}
                }
            }
            return r;
        };
    }

    function ensureFields() {
        if ($('wx-fields')) return;
        const url = $('item-url'); if (!url) return;
        const box = document.createElement('div');
        box.id = 'wx-fields'; box.className = 'hidden space-y-3';
        box.innerHTML = `
            <input id="wx-note" maxlength="140" placeholder="Заметка: где продаётся, какая версия…" aria-label="Заметка к хотелке" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-purple-500/50 text-sm">
            <div class="grid grid-cols-1 gap-1">
                <label id="wx-date-l" for="wx-date" class="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">Хочу к… (необязательно)</label>
                <input id="wx-date" type="date" class="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-white focus:outline-none focus:border-purple-500/50 text-sm" style="color-scheme:dark">
            </div>
            <input id="wx-place" maxlength="80" placeholder="Место события (город, клуб)" aria-label="Место события" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-purple-500/50 text-sm hidden">`;
        url.insertAdjacentElement('afterend', box);
    }
    function syncFields() {
        const box = $('wx-fields'); if (!box) return;
        const isWish = $('edit-type') && $('edit-type').value === 'wishlists';
        const cat = $('item-category') ? $('item-category').value : '';
        box.classList.toggle('hidden', !isWish || cat === 'games');
        const ev = cat === 'event';
        const l = $('wx-date-l'); if (l) l.textContent = ev ? 'Дата события' : 'Хочу к… (день рождения, праздник — необязательно)';
        const p = $('wx-place'); if (p) p.classList.toggle('hidden', !ev);
    }

    if ($('wishlist-grid')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 56-wish-groups.js', err); }

;/* 57-wish-budget.js */
try {
(() => {
    'use strict';
    const box = document.getElementById('category-budget-breakdown');
    if (!box) return;
    const K_COLL = 'mh_bb_collapsed', K_BIG = 'mh_bb_big';
    const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    let collapsed = lsGet(K_COLL) === '1';
    let big = ['2', '4', '99'].includes(lsGet(K_BIG)) ? Number(lsGet(K_BIG)) : 4;

    const css = document.createElement('style');
    css.textContent = `
    #category-budget-breakdown.bb-flex{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch}
    #category-budget-breakdown.bb-flex > p{flex:1 1 100%}
    #category-budget-breakdown .bb-big{order:0;flex:1 1 calc(100% / var(--bb-n, 4) - 10px);min-width:136px}
    #category-budget-breakdown .bb-big > div:first-child > div{flex-wrap:wrap;gap:0 8px}
    @media (max-width:520px){#category-budget-breakdown .bb-big{flex-basis:calc(50% - 10px)}#category-budget-breakdown .bb-big{padding:10px !important}}
    #category-budget-breakdown .bb-small{order:2;flex:0 1 auto;flex-direction:row !important;align-items:center;gap:10px;padding:7px 12px !important;border-radius:999px !important;min-height:0}
    #category-budget-breakdown .bb-small > div:first-child{display:flex;align-items:center;gap:10px}
    #category-budget-breakdown .bb-small > div:first-child > div{margin:0 !important;gap:8px}
    #category-budget-breakdown .bb-small > div:first-child > p{margin:0}
    #category-budget-breakdown .bb-small > .mt-3{display:none}
    #category-budget-breakdown .bb-small.bb-zero{opacity:.55}
    .bb-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:.75rem}
    .bb-head > p{margin:0 !important}
    .bb-toggle{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding:4px 6px;margin:-4px -6px;border-radius:10px;background:none;border:0;color:inherit;cursor:pointer;text-align:left;transition:background-color .2s}
    .bb-toggle:hover{background:rgba(255,255,255,.05)}
    .bb-toggle:focus-visible,.bb-seg button:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:2px}
    .bb-chev{font-size:13px;line-height:1;color:#9ca3af;transition:transform .25s ease}
    .bb-toggle[aria-expanded="false"] .bb-chev{transform:rotate(-90deg)}
    .bb-seg{margin-left:auto;display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:999px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.08)}
    .bb-seg > span{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;padding:0 6px 0 8px}
    .bb-seg button{min-height:26px;min-width:28px;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;cursor:pointer;border:1px solid transparent;transition:background-color .2s,color .2s}
    .bb-seg button:hover{color:#fff;background:rgba(255,255,255,.08)}
    .bb-seg button.is-on{color:#fff;background:rgba(var(--theme-rgb),.35);border-color:rgba(var(--theme-rgb),.7)}
    .bb-seg[hidden]{display:none}
    .bb-fold{display:grid;grid-template-rows:1fr;transition:grid-template-rows .25s ease,opacity .25s ease}
    .bb-fold > div{min-height:0;overflow:hidden}
    .bb-fold.is-closed{grid-template-rows:0fr;opacity:0}
    @media (max-width:520px){.bb-seg{margin-left:0}}
    @media (prefers-reduced-motion:reduce){.bb-fold,.bb-chev{transition:none}}`;
    document.head.appendChild(css);

    /* ---------- заголовок-кнопка и «складка» ---------- */
    const wrap = box.parentElement;                       // <div class="mt-4 pt-4 border-t …">
    const title = wrap && wrap.querySelector(':scope > p');
    const head = document.createElement('div');
    head.className = 'bb-head';
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'bb-toggle';
    toggle.setAttribute('aria-controls', 'bb-fold');
    const chev = document.createElement('span'); chev.className = 'bb-chev'; chev.setAttribute('aria-hidden', 'true'); chev.textContent = '▾';
    if (title) { toggle.appendChild(title); } else { const t = document.createElement('span'); t.textContent = '⏳ Накопление по категориям'; toggle.appendChild(t); }
    toggle.appendChild(chev);
    const seg = document.createElement('div');
    seg.className = 'bb-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Сколько крупных плиток');
    seg.innerHTML = '<span>Крупных:</span><button type="button" data-n="2">2</button><button type="button" data-n="4">4</button><button type="button" data-n="99">Все</button>';
    head.appendChild(toggle); head.appendChild(seg);
    const fold = document.createElement('div');
    fold.className = 'bb-fold'; fold.id = 'bb-fold';
    const foldIn = document.createElement('div');
    wrap.insertBefore(head, box); wrap.insertBefore(fold, box);
    fold.appendChild(foldIn); foldIn.appendChild(box);

    function paintHead() {
        toggle.setAttribute('aria-expanded', String(!collapsed));
        toggle.title = collapsed ? 'Развернуть' : 'Свернуть';
        fold.classList.toggle('is-closed', collapsed);
        if (collapsed) foldIn.setAttribute('inert', ''); else foldIn.removeAttribute('inert');
        seg.hidden = collapsed;
        seg.querySelectorAll('button').forEach(b => { const on = Number(b.dataset.n) === big; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    }
    toggle.addEventListener('click', () => { collapsed = !collapsed; lsSet(K_COLL, collapsed ? '1' : '0'); paintHead(); });
    seg.addEventListener('click', e => {
        const b = e.target.closest('button[data-n]'); if (!b) return;
        big = Number(b.dataset.n); lsSet(K_BIG, String(big)); paintHead(); arrange();
    });

    /* ---------- раскладка плиток ---------- */
    const sumOf = el => { const p = el.querySelector('p.font-mono, p'); const n = p ? parseInt(String(p.textContent).replace(/[^\d]/g, ''), 10) : 0; return Number.isFinite(n) ? n : 0; };
    let busy = false, raf = 0;
    function arrange() {
        busy = true;
        try {
            const tiles = [...box.children].filter(el => el.dataset && el.dataset.cat);
            box.classList.toggle('bb-flex', tiles.length > 0);
            if (!tiles.length) return;
            const ranked = tiles.map((el, i) => ({ el, i, s: sumOf(el) })).sort((a, b) => b.s - a.s || a.i - b.i);
            const bigN = Math.max(1, Math.min(big, ranked.filter(x => x.s > 0).length || 1));
            box.style.setProperty('--bb-n', String(Math.min(bigN, 5)));
            ranked.forEach((x, k) => {
                const isBig = k < bigN && (x.s > 0 || k === 0);
                x.el.classList.toggle('bb-big', isBig);
                x.el.classList.toggle('bb-small', !isBig);
                x.el.classList.toggle('bb-zero', !isBig && x.s === 0);
                x.el.style.order = isBig ? String(k) : String(100 + (x.s > 0 ? 0 : 50) + k);
            });
        } finally { if (typeof mo !== 'undefined') mo.takeRecords(); busy = false; }
    }
    const mo = new MutationObserver(() => { if (!busy && !raf) raf = requestAnimationFrame(() => { raf = 0; arrange(); }); });
    mo.observe(box, { childList: true });
    paintHead();
    arrange();
})();
} catch (err) { console.error('[MIRVEL] 57-wish-budget.js', err); }

;/* 58-wish-extra.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const wl = () => (typeof data !== 'undefined' && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const lc = s => String(s || '').trim().toLowerCase();
    const toast = (m, t) => { try { showToast(m, t || 'info'); } catch (_) {} };
    const INPUT = 'w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-purple-500/50 text-sm';
    const LABEL = 'text-[10px] text-gray-400 font-bold block uppercase tracking-wider';

    /* ---------- 1–2. Поля в форме ---------- */
    function ensureFields() {
        if ($('wx2-artist')) return;
        const anchor = $('wx-fields') || $('item-url');
        if (!anchor) return;
        const a = document.createElement('div');
        a.id = 'wx2-artist'; a.className = 'hidden space-y-2';
        a.innerHTML = `
            <label class="flex items-center gap-2 text-sm text-gray-200 cursor-pointer select-none">
                <input type="checkbox" id="wx2-inartists" class="w-4 h-4 accent-pink-500">
                <span>🧑‍🎤 В группу «Исполнители»</span>
            </label>
            <div id="wx2-subrow" class="hidden space-y-1">
                <input id="wx2-sub" maxlength="60" list="wx2-sublist" placeholder="Подгруппа внутри исполнителя (например: MBTDF). Пусто — по категории" aria-label="Подгруппа исполнителя" class="${INPUT}">
                <datalist id="wx2-sublist"></datalist>
                <p class="text-[10px] text-gray-500">Исполнитель берётся из поля «Исполнитель» выше.</p>
            </div>`;
        const b = document.createElement('div');
        b.id = 'wx2-burn'; b.className = 'hidden space-y-3';
        b.innerHTML = `
            <div class="${LABEL}">📀 Запись на свой CD</div>
            <input id="wx2-folder" maxlength="300" placeholder="Папка на ПК (например: D:\\Music\\Kanye West\\MBDTF)" aria-label="Папка на ПК" class="${INPUT}">
            <textarea id="wx2-tracks" rows="4" maxlength="6000" placeholder="Треклист — по строке на трек:&#10;1. Dark Fantasy 4:40&#10;2. Gorgeous 5:57" aria-label="Треклист" class="${INPUT}" style="resize:vertical"></textarea>
            <input id="wx2-source" maxlength="120" placeholder="Источник (магазин, торрент, Bandcamp, друг…)" aria-label="Источник" class="${INPUT}">
            <div class="grid grid-cols-2 gap-3">
                <select id="wx2-fmt" aria-label="Формат файлов" class="w-full bg-[#0d0d14] p-3 rounded-xl border border-white/10 text-gray-300 focus:outline-none focus:border-purple-500/50 text-sm">
                    <option value="">Формат файлов</option><option>FLAC</option><option>MP3 320</option><option>MP3</option><option>WAV</option><option>Другое</option>
                </select>
                <select id="wx2-status" aria-label="Статус" class="w-full bg-[#0d0d14] p-3 rounded-xl border border-white/10 text-gray-300 focus:outline-none focus:border-purple-500/50 text-sm">
                    <option value="">Статус</option><option value="search">🔎 Ищу</option><option value="have">📂 Файлы есть</option><option value="done">✅ Записано</option>
                </select>
            </div>`;
        anchor.insertAdjacentElement('afterend', a);
        a.insertAdjacentElement('afterend', b);
        $('wx2-inartists').addEventListener('change', syncFields);
    }
    function syncFields() {
        const a = $('wx2-artist'), b = $('wx2-burn'); if (!a || !b) return;
        const isWish = $('edit-type') && $('edit-type').value === 'wishlists';
        const cat = $('item-category') ? $('item-category').value : '';
        a.classList.toggle('hidden', !isWish || cat === 'games' || cat === 'book');
        b.classList.toggle('hidden', !isWish || cat !== 'burn');
        const on = $('wx2-inartists') && $('wx2-inartists').checked;
        $('wx2-subrow') && $('wx2-subrow').classList.toggle('hidden', !on);
        if (on) {
            const subs = [...new Set(wl().map(x => String(x.wishSub || '').trim()).filter(Boolean))];
            const dl = $('wx2-sublist'); if (dl) dl.innerHTML = subs.map(s => `<option value="${E(s)}">`).join('');
        }
    }
    function fill(it) {
        $('wx2-inartists').checked = !!(it && it.wishInArtists);
        $('wx2-sub').value = (it && it.wishSub) || '';
        $('wx2-folder').value = (it && it.wishFolder) || '';
        $('wx2-tracks').value = (it && it.wishTracks) || '';
        $('wx2-source').value = (it && it.wishSource) || '';
        $('wx2-fmt').value = (it && it.wishFmt) || '';
        $('wx2-status').value = (it && it.wishBurn) || '';
    }

    function init() {
        ensureFields();
        if (!$('wx2-artist')) return;
        const origOpen = window.openModal;
        if (typeof origOpen === 'function') window.openModal = function (type, id) {
            const r = origOpen.apply(this, arguments);
            try {
                const it = (type === 'wishlists' && id) ? wl().find(x => x.id === parseInt(id)) : null;
                fill(it); syncFields();
            } catch (e) { console.warn('[wish-extra]', e); }
            return r;
        };
        const origToggle = window.toggleCategoryFields;
        if (typeof origToggle === 'function') window.toggleCategoryFields = function () {
            const r = origToggle.apply(this, arguments);
            try { syncFields(); } catch (_) {}
            return r;
        };
        const origSave = window.saveItem;
        if (typeof origSave === 'function') window.saveItem = async function () {
            let f = null, idStr = '', before = null;
            try {
                if ($('edit-type').value === 'wishlists' && $('item-category').value !== 'games') {
                    const cat = $('item-category').value;
                    const artist = $('item-artist').value.trim();
                    let inA = $('wx2-inartists').checked;
                    if (inA && !artist) { toast('Чтобы положить в «Исполнители», впиши исполнителя', 'info'); inA = false; }
                    f = { wishInArtists: inA, wishSub: inA ? $('wx2-sub').value.trim().slice(0, 60) : '' };
                    if (cat === 'burn') {
                        f.wishFolder = $('wx2-folder').value.trim().slice(0, 300);
                        f.wishTracks = $('wx2-tracks').value.replace(/\r/g, '').trim().slice(0, 6000);
                        f.wishSource = $('wx2-source').value.trim().slice(0, 120);
                        f.wishFmt = $('wx2-fmt').value;
                        f.wishBurn = $('wx2-status').value;
                    }
                    idStr = $('edit-id').value;
                    before = new Set(wl().map(x => x.id));
                }
            } catch (_) {}
            const r = await origSave.apply(this, arguments);
            if (f) {
                const item = idStr ? wl().find(x => x.id === parseInt(idStr)) : wl().find(x => !before.has(x.id));
                if (item) {
                    Object.keys(f).forEach(k => { if (f[k]) item[k] = f[k]; else delete item[k]; });
                    try { persistData(); updateUI(); } catch (_) {}
                }
            }
            return r;
        };
    }

    /* ---------- Карточка: копирование пути, треклист ---------- */
    function copyText(txt, okMsg) {
        const done = () => toast(okMsg, 'success');
        const fallback = () => {
            try {
                const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
                document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
                ok ? done() : toast('Не удалось скопировать', 'error');
            } catch (_) { toast('Не удалось скопировать', 'error'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
    }
    let pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function openTracks(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        closePop();
        pop = document.createElement('div');
        pop.className = 'wx2-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
        const lines = String(it.wishTracks || '').split('\n').map(s => s.trim()).filter(Boolean);
        pop.innerHTML = `<div class="wx2-pop-in glass">
            <h3>${E(it.artist ? it.artist + ' — ' : '')}${E(it.title)}</h3>
            <ol>${lines.map(s => `<li>${E(s.replace(/^\s*\d+\s*[.)\-]\s*/, ''))}</li>`).join('')}</ol>
            ${it.wishFolder ? `<p class="wx2-path">📁 ${E(it.wishFolder)}</p>` : ''}
            <div class="wx2-pop-acts"><button type="button" data-a="copy">📋 Скопировать треклист</button><button type="button" data-a="close">Закрыть</button></div>
        </div>`;
        pop.addEventListener('click', e => {
            if (e.target === pop) return closePop();
            const b = e.target.closest('button[data-a]'); if (!b) return;
            if (b.dataset.a === 'close') closePop();
            else copyText(lines.map((s, k) => `${k + 1}. ${s.replace(/^\s*\d+\s*[.)\-]\s*/, '')}`).join('\n'), 'Треклист скопирован 📋');
        });
        document.body.appendChild(pop);
        const cb = pop.querySelector('[data-a="close"]'); cb && cb.focus();
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) closePop(); });
    const grid = $('wishlist-grid');
    if (grid) grid.addEventListener('click', e => {
        const c = e.target.closest('[data-wl-copy]');
        if (c) { e.stopPropagation(); e.preventDefault(); copyText(c.dataset.wlCopy, 'Путь скопирован 📁'); return; }
        const t = e.target.closest('[data-wl-tracks]');
        if (t) { e.stopPropagation(); e.preventDefault(); openTracks(t.dataset.wlTracks); }
    }, true);

    /* ---------- 3. Окно исполнителя: «Что у него в желаемом» ---------- */
    const baseArtist = window.showArtistStats;
    if (typeof baseArtist === 'function') window.showArtistStats = function (name) {
        const r = baseArtist.apply(this, arguments);
        try { paintArtistWish(String(name || '')); } catch (e) { console.warn('[wish-extra] artist block:', e); }
        return r;
    };
    function paintArtistWish(name) {
        const list = $('artist-releases-list'); if (!list) return;
        const host = list.closest('.space-y-3') || list.parentElement;
        let box = $('artist-wish-box');
        if (!box) { box = document.createElement('div'); box.id = 'artist-wish-box'; box.className = 'space-y-3'; host.insertAdjacentElement('afterend', box); }
        const n = lc(name);
        const items = wl().filter(i => i.category !== 'games' && lc(i.artist) === n);
        const catOf = i => (typeof WISH_CATS !== 'undefined' && WISH_CATS.find(c => c.id === wishCat(i))) || { ico: '🎁', name: 'Другое' };
        const prioOf = i => (typeof WISH_PRIOS !== 'undefined' && WISH_PRIOS.find(p => p.v === i.priority)) || null;
        const sum = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
        box.innerHTML = `<p class="text-gray-500 text-[10px] uppercase tracking-wider font-bold">🎁 Что у него в желаемом${items.length ? ` · ${items.length}${sum > 0 ? ' · ' + Math.round(sum).toLocaleString('ru-RU') + ' ₴' : ''}` : ''}</p>`
            + (items.length ? `<div class="space-y-2 pr-1">${items.sort((a, b) => (typeof wishPrioRank === 'function' ? wishPrioRank(a) - wishPrioRank(b) : 0)).map(i => {
                const c = catOf(i), p = prioOf(i);
                return `<button type="button" data-aw="${E(i.id)}" class="aw-row">
                    <span class="aw-t">${c.ico} ${E(i.title)}${i.wishSub ? ` <i>· ${E(i.wishSub)}</i>` : ''}</span>
                    ${p ? `<span class="aw-p" style="--pc:${p.hex}">${p.ico}</span>` : ''}
                    <span class="aw-s">${(Number(i.price) || 0) > 0 ? Math.round(Number(i.price)).toLocaleString('ru-RU') + ' ₴' : E(c.name)}</span></button>`;
            }).join('')}</div>` : `<p class="text-gray-500 text-xs italic">Пока ничего</p>`)
            + `<button type="button" data-aw-add class="aw-add">＋ Добавить в желаемое</button>`;
        box.onclick = e => {
            if (e.target.closest('[data-aw-add]')) {
                try { closeModal('artist-stats-modal'); } catch (_) {}
                if (typeof showPage === 'function') showPage('wishlists');
                window.openModal('wishlists');
                $('item-artist').value = name;
                try { window.toggleCategoryFields(); } catch (_) {}
                return;
            }
            if (e.target.closest('[data-aw]')) {
                try { closeModal('artist-stats-modal'); } catch (_) {}
                if (typeof showPage === 'function') showPage('wishlists');
            }
        };
    }

    if ($('modal')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 58-wish-extra.js', err); }

;/* 59-link-import.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const PROXIES = [
        u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
        u => 'https://corsproxy.io/?' + encodeURIComponent(u)
    ];
    let pendingDesc = '';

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

    function num(v) {
        let s = String(v ?? '').replace(/[^\d.,]/g, '');
        if (!s) return 0;
        const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
        if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
        else if (c > -1) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
        return parseFloat(s) || 0;
    }
    const CUR = { '₴': 'UAH', 'грн': 'UAH', 'UAH': 'UAH', '$': 'USD', 'US$': 'USD', '€': 'EUR', '£': 'GBP', 'zł': 'PLN' };
    const normCur = c => { c = String(c || '').trim(); return CUR[c] || (/^[A-Za-z]{3}$/.test(c) ? c.toUpperCase() : ''); };
    const abs = (u, base) => { try { return new URL(u, base).href; } catch (_) { return ''; } };
    const first = v => Array.isArray(v) ? first(v[0]) : (v && typeof v === 'object' ? (v.url || v['@id'] || '') : v || '');

    /* ---- разбор HTML страницы ---- */
    function parseHtml(html, url) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const m = n => (doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute('content') || '').trim();
        const out = {
            title: m('og:title') || m('twitter:title') || doc.title || '',
            description: m('og:description') || m('description') || m('twitter:description') || '',
            image: m('og:image') || m('og:image:url') || m('twitter:image') || '',
            site: m('og:site_name') || '',
            price: num(m('product:price:amount') || m('og:price:amount')),
            currency: normCur(m('product:price:currency') || m('og:price:currency')),
            brand: m('product:brand') || '', year: (m('music:release_date') || '').slice(0, 4)
        };
        const visit = o => {
            if (!o || typeof o !== 'object') return;
            if (Array.isArray(o)) { o.forEach(visit); return; }
            if (o['@graph']) visit(o['@graph']);
            const ty = [].concat(o['@type'] || []).join(' ');
            if (/Product|MusicAlbum|VideoGame|Book|MusicRecording|SoftwareApplication/i.test(ty)) {
                out.title = out.title || o.name || '';
                out.ld = out.ld || {};
                if (o.name) out.ld.name = o.name;
                if (o.description && !out.description) out.description = String(o.description);
                const im = first(o.image); if (im && !out.image) out.image = im;
                const b = o.brand && (o.brand.name || o.brand); if (b && typeof b === 'string') out.brand = out.brand || b;
                const a = o.byArtist && (o.byArtist.name || o.byArtist); if (a && typeof a === 'string') out.artist = a;
                if (o.datePublished && !out.year) out.year = String(o.datePublished).slice(0, 4);
                const of = [].concat(o.offers || [])[0];
                if (of && !out.price) {
                    const pr = of.price ?? of.lowPrice ?? (of.priceSpecification && of.priceSpecification.price);
                    out.price = num(pr); out.currency = out.currency || normCur(of.priceCurrency);
                }
            }
        };
        doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { visit(JSON.parse(s.textContent)); } catch (_) {} });
        out.image = out.image ? abs(out.image, url) : '';
        // убираем название магазина из хвоста заголовка
        const site = out.site || '';
        if (site) out.title = out.title.replace(new RegExp('\\s*[|\\-–—:]\\s*' + site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'i'), '');
        out.title = out.title.replace(/\s+/g, ' ').trim();
        return out;
    }

    async function steamInfo(url) {
        const id = (url.match(/store\.steampowered\.com\/app\/(\d+)/) || [])[1];
        if (!id) return null;
        try {
            const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=ua&l=russian`));
            const d = j[id] && j[id].success && j[id].data; if (!d) return null;
            const po = d.price_overview;
            return {
                title: d.name, description: d.short_description || '', image: d.header_image || '', site: 'Steam',
                developer: (d.developers || [])[0] || '', publisher: (d.publishers || [])[0] || '',
                year: ((d.release_date && d.release_date.date) || '').match(/\d{4}/)?.[0] || '',
                price: po ? po.final / 100 : 0, currency: po ? normCur(po.currency) : 'UAH', game: true
            };
        } catch (_) { return null; }
    }
    async function microlink(url) {
        try {
            const j = await (await timed('https://api.microlink.io/?url=' + encodeURIComponent(url))).json();
            const d = j && j.data; if (!d) return null;
            return { title: d.title || '', description: d.description || '', image: (d.image && d.image.url) || '', site: d.publisher || '' };
        } catch (_) { return null; }
    }
    async function lookup(url) {
        let info = await steamInfo(url);
        if (!info) { try { info = parseHtml(await viaProxy(url), url); } catch (_) { info = null; } }
        if (!info || !info.title) info = (await microlink(url)) || info;
        return info && info.title ? info : null;
    }

    async function toUah(price, cur) {
        if (!price) return { v: 0, note: '' };
        if (!cur || cur === 'UAH') return { v: Math.round(price), note: '' };
        try {
            const j = await (await timed('https://open.er-api.com/v6/latest/' + cur, 6000)).json();
            const r = j && j.rates && j.rates.UAH;
            if (r) return { v: Math.round(price * r), note: `${price} ${cur} ≈ ${Math.round(price * r)} ₴` };
        } catch (_) {}
        return { v: 0, note: `цена ${price} ${cur} (курс не получен — впишите вручную)` };
    }
    async function loadImage(src) {
        if (!src) return '';
        try { return await compressImage(await viaProxy(src, 'blob'), 'cover'); } catch (_) { return src; }   // не вышло сжать — храним ссылку
    }
    const siteName = u => { try { const h = new URL(u).hostname.replace(/^www\./, '').split('.')[0]; return h.charAt(0).toUpperCase() + h.slice(1); } catch (_) { return ''; } };
    const put = (id, v, force) => { const e = $(id); if (e && v !== '' && v != null && (force || !String(e.value || '').trim())) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };

    /* ---- заполнение форм ---- */
    async function run(kind) {
        const inp = $('li-url-' + kind), st = $('li-st-' + kind), btn = $('li-go-' + kind);
        let url = inp.value.trim();
        if (!url) { st.textContent = 'Вставьте ссылку на товар'; return; }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        if (!safeUrl(url)) { st.textContent = 'Не похоже на ссылку'; return; }
        btn.disabled = true; st.className = 'li-st'; st.textContent = '⏳ Читаю страницу…';
        const info = await lookup(url);
        if (!info) {
            btn.disabled = false; st.className = 'li-st li-bad';
            st.textContent = 'Магазин не отдал данные. Ссылку сохранил — остальное заполните вручную.';
            put(kind === 'g' ? 'game-url' : 'item-url', url); return;
        }
        const conv = await toUah(info.price, info.currency);
        const got = ['название'];
        if (kind === 'g') {
            put('game-title', info.title.replace(/^Save \d+% on /i, '').replace(/ on Steam$/i, ''));
            put('game-developer', info.developer || info.brand);
            put('game-publisher', info.publisher);
            put('game-year', info.year);
            if (conv.v) { put('game-price', conv.v); got.push('цена'); }
            put('game-url', url);
            if (/steampowered|gog\.com|epicgames/i.test(url)) { $('game-platform').value = 'PC CD/DVD'; $('game-digital').checked = true; }
        } else {
            let title = info.title, artist = info.artist || '';
            const cat = $('item-category').value;
            if (!artist && /^(cd|vinyl|music|burn)$/.test(cat)) {
                const by = title.match(/^(.+?),? by (.+)$/i), dash = title.match(/^(.+?)\s[–—-]\s(.+)$/);
                if (by) { title = by[1]; artist = by[2]; } else if (dash) { artist = dash[1]; title = dash[2]; }
            }
            put('item-title', title); put('item-artist', artist);
            if (conv.v) { put('item-price', conv.v); got.push('цена'); }
            put('item-where-bought', info.site || siteName(url));
            put('item-url', url);
            put('item-year', info.year);
            put('item-brand', info.brand);
        }
        if (info.description) { pendingDesc = info.description.slice(0, 1200); got.push('описание → в заметку'); }
        if (info.image) {
            st.textContent = '⏳ Загружаю картинку…';
            const img = await loadImage(info.image);
            if (img) {
                if (kind === 'g') { window.tempGameImg = img; const s = $('game-img-status'); if (s) { s.innerText = 'Обложка подтянута по ссылке ✨'; s.classList.remove('hidden'); } }
                else { window.tempImg = img; const s = $('item-img-status'); if (s) { s.innerText = 'Картинка подтянута по ссылке ✨'; s.classList.remove('hidden'); } }
                got.push('картинка');
            }
        }
        btn.disabled = false; st.className = 'li-st li-ok';
        st.textContent = '✅ Подтянул: ' + got.join(', ') + (conv.note ? ' · ' + conv.note : '') + '. Проверьте поля и сохраните.';
    }

    /* ---- интерфейс ---- */
    function box(kind) {
        const d = document.createElement('div'); d.className = 'li-box'; d.dataset.liBox = kind;
        d.innerHTML = `<button type="button" id="li-tg-${kind}" class="ibtn ib-cy li-tg" title="Вставить ссылку на товар — подтянем название, фото, цену" aria-label="Вставить ссылку на товар">🔗</button><div class="li-row hidden"><input id="li-url-${kind}" type="url" placeholder="Вставьте ссылку на товар" autocomplete="off"><button type="button" id="li-go-${kind}" class="ibtn ib-cy" title="Подтянуть название, фото и цену по ссылке" aria-label="Подтянуть по ссылке">📥</button></div><p id="li-st-${kind}" class="li-st"></p>`;
        const inp = d.querySelector('input'), row = d.querySelector('.li-row'), tg = d.querySelector('.li-tg');
        tg.onclick = () => { const open = row.classList.toggle('hidden') === false; tg.style.display = open ? 'none' : ''; if (open) inp.focus(); };
        d.querySelector('#li-go-' + kind).onclick = () => run(kind);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(kind); } });
        inp.addEventListener('paste', () => setTimeout(() => { if (/^https?:\/\//i.test(inp.value.trim())) run(kind); }, 50));
        return d;
    }
    function reset(kind) { const i = $('li-url-' + kind), s = $('li-st-' + kind); if (i) { i.value = ''; const r = i.closest('.li-row'), t = $('li-tg-' + kind); if (r) r.classList.add('hidden'); if (t) t.style.display = ''; } if (s) { s.textContent = ''; s.className = 'li-st'; } pendingDesc = ''; }

    function mount() {
        const css = document.createElement('style');
        css.textContent = '.li-box{margin:0 0 4px}.li-box:has(.li-row:not(.hidden)){padding:10px;border:1px dashed rgba(34,211,238,.35);border-radius:14px;background:rgba(34,211,238,.05)}.li-row.hidden{display:none}.li-row{display:flex;gap:8px}.li-row input{flex:1;min-width:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:10px 12px;color:#fff;font-size:13px}.li-row input:focus{outline:none;border-color:rgba(34,211,238,.6)}.li-row{align-items:stretch}.li-st{font-size:11px;color:#9ca3af;margin-top:6px;min-height:0}.li-st:empty{display:none}.li-ok{color:#6ee7b7}.li-bad{color:#fca5a5}';
        document.head.appendChild(css);
        const h = $('modal') && $('modal').querySelector('h2'); if (h) h.after(box('i'));
        const gid = $('game-edit-id'); if (gid) gid.after(box('g'));

        const om = window.openModal; if (typeof om === 'function') window.openModal = function () { reset('i'); return om.apply(this, arguments); };
        const og = window.openGameModal; if (typeof og === 'function') window.openGameModal = function () { reset('g'); return og.apply(this, arguments); };

        /* описание кладём в заметку нового предмета / игры */
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            const type = $('edit-type').value, isNew = !$('edit-id').value, desc = pendingDesc;
            const before = isNew && desc && Array.isArray(data[type]) ? new Set(data[type].map(x => x.id)) : null;
            const r = await si.apply(this, arguments);
            if (before) {
                const it = data[type].find(x => !before.has(x.id));
                if (it && !it.note) { it.note = desc; try { persistData(); updateUI(); } catch (_) {} pendingDesc = ''; }
            }
            return r;
        };
        const sg = window.saveGameItem;
        if (typeof sg === 'function') window.saveGameItem = async function () {
            const isNew = !$('game-edit-id').value, desc = pendingDesc;
            const before = isNew && desc ? new Set((data.games || []).map(x => x.id)) : null;
            const r = await sg.apply(this, arguments);
            if (before) {
                const it = (data.games || []).find(x => !before.has(x.id));
                if (it && !it.note) { it.note = desc; try { persistData(); updateUI(); } catch (_) {} pendingDesc = ''; }
            }
            return r;
        };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
} catch (err) { console.error('[MIRVEL] 59-link-import.js', err); }

;/* 60-home-layout.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const home = () => $('home');
    const BLOCKS = [
        { k: 'banner',  t: '👋 Приветствие',           get: () => $('greeting-banner') },
        { k: 'sprofile', t: '🪪 Профиль',             get: () => $('home-sprofile') },
        { k: 'daily',   t: '🎮 Игра и пластинка дня',  get: () => document.querySelector('#home > .daily-row') },
        { k: 'stats',   t: '📊 Карточки статистики',   get: () => $('stat-music-col-val')?.closest('.grid') },
        { k: 'fav',     t: '⭐ Любимое',               get: () => $('mh-fav-row') },
        { k: 'goal',    t: '🎯 Цели',                  get: () => $('home-goal') },
        { k: 'ygoals',  t: '🗓️ Цели на год',           get: () => $('home-ygoals') },
        { k: 'activity', t: '🕒 Лента активности',     get: () => $('home-activity') },
        { k: 'ach',     t: '🏆 Достижения',            get: () => $('home-ach') },
        { k: 'release', t: '🎁 Ближайший релиз',        get: () => $('home-release') },
        { k: 'spot',    t: '✨ Избранное',             get: () => $('spot-section') },
        { k: 'month',   t: '📅 Артист и альбом месяца', get: () => $('fav-artist-img-wrapper')?.closest('.grid') },
        { k: 'artists', t: '🎤 Статистика по артистам', get: () => $('artist-stats-grid')?.closest('.glass') },
        { k: 'quote',   t: '💬 Цитата дня',            get: () => $('quote-card-container')?.closest('.glass') },
        { k: 'sites',   t: '🌐 Сайты',                 get: () => $('music-sites-grid')?.closest('.glass') }
    ];
    let editing = false, drag = null, lastSig = '', defaultKeys = null;
    const wide = () => window.matchMedia('(min-width:768px)').matches;
    const reduce = () => window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const EASE = 'cubic-bezier(.2,.8,.2,1)';

    function layout() { const L = data.homeLayout; return L && typeof L === 'object' && !Array.isArray(L) ? L : null; }
    function mut() {
        if (!layout()) data.homeLayout = { order: [], size: {} };
        const L = data.homeLayout;
        if (!Array.isArray(L.order)) L.order = [];
        if (!L.size || typeof L.size !== 'object') L.size = {};
        return L;
    }
    const els = () => { const h = home(); return BLOCKS.map(b => ({ ...b, el: b.get() })).filter(b => b.el && b.el.parentElement === h); };
    const shown = b => b.el.getClientRects().length > 0;

    /* порядок: сохранённый + новые блоки на своих местах по умолчанию */
    function fullOrder(list) {
        if (!defaultKeys) defaultKeys = BLOCKS.map(b => b.k);      // порядок блоков на главной «из коробки»
        const L = layout();
        const out = (L && Array.isArray(L.order) ? L.order : []).filter(k => BLOCKS.some(b => b.k === k));
        const seen = new Set(out);
        defaultKeys.forEach((k, i) => {
            if (seen.has(k)) return;
            const prev = defaultKeys.slice(0, i).reverse().find(x => seen.has(x));
            out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, k); seen.add(k);
        });
        BLOCKS.forEach(b => { if (!seen.has(b.k)) { out.push(b.k); seen.add(b.k); } });
        return out;
    }

    const CSS = `
    /* ряд кнопок над баннером: больше не лежит поверх аватара и крестика панели настроек */
    #home>.mh-home-tools{display:flex;align-items:center;justify-content:flex-end;gap:10px;height:auto;margin:0 0 1rem}
    #home>.mh-home-tools .mh-gear{position:relative;top:auto;right:auto;width:40px;height:40px}
    #home>.mh-home-tools + .hs-panel .hs-close{right:.8rem!important}
    .mh-lay-btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border-radius:999px;font-size:12px;font-weight:800;color:#e5e7eb;cursor:pointer;
        background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);transition:background-color .2s,border-color .2s,color .2s}
    .mh-lay-btn:hover{background:rgba(255,255,255,.12)}
    .mh-lay-btn.is-on{color:#fff;border-color:rgba(var(--theme-rgb),.85);background:rgba(var(--theme-rgb),.3);box-shadow:0 0 18px rgba(var(--theme-rgb),.3)}
    @media (min-width:768px){
      #home.mh-lay:not(.hidden){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:1.5rem;row-gap:0;align-items:stretch}
      #home.mh-lay>*{min-width:0}
      #home.mh-lay>:not([data-mh-lay]){order:-5;grid-column:1/-1}
      #home.mh-lay>[data-mh-lay]{grid-column:1/-1;margin:0 0 2.5rem!important}
      #home.mh-lay>[data-mh-lay][data-lay="half"]{grid-column:auto}
      #home.mh-lay>.mh-lay-bar{order:-4;grid-column:1/-1;margin:0 0 1.2rem}
      .mh-lay-bar{position:sticky;top:8px;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:rgba(15,15,25,.92);border:1px solid rgba(var(--theme-rgb),.45);backdrop-filter:blur(10px);font-size:12px;color:#d1d5db}
      .mh-lay-bar b{color:#fff}.mh-lay-bar .grow{flex:1;min-width:200px}
      .mh-lay-bar button,.lay-tb button{border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:#fff;border-radius:10px;padding:6px 12px;font-weight:700;font-size:12px;cursor:pointer}
      .mh-lay-bar button:hover,.lay-tb button:hover{background:rgba(255,255,255,.18)}
      .mh-lay-bar .ok{background:linear-gradient(90deg,#7c3aed,#06b6d4);border:0}

      /* режим перемещения — как в «Статистике» */
      #home.mh-lay-edit{position:relative}
      #home.mh-lay-edit>[data-mh-lay]:not([data-mh-hidden]){position:relative;outline:2px dashed rgba(var(--theme-rgb),.6);outline-offset:6px;border-radius:1.5rem;cursor:grab;user-select:none;-webkit-user-select:none;animation:lay-wig 1s ease-in-out infinite}
      #home.mh-lay-edit>[data-mh-lay].lay-alt{animation-delay:-.5s;animation-direction:reverse}
      #home.mh-lay-edit>[data-mh-lay]:focus-visible{outline:2px solid #22d3ee}
      #home.mh-lay-edit>[data-mh-lay]>*:not(.lay-tb){pointer-events:none}
      #home.mh-lay-edit>[data-mh-lay]{overflow:visible!important}
      @keyframes lay-wig{0%,100%{transform:rotate(-.3deg)}50%{transform:rotate(.3deg)}}
      #home.mh-lay-edit>[data-mh-lay].lay-drag:not([data-mh-hidden]){z-index:70;cursor:grabbing;animation:none!important;transition:none!important;transform-origin:0 0;outline:2px solid rgba(var(--theme-rgb),.9);
        box-shadow:0 34px 70px rgba(0,0,0,.6),0 0 40px rgba(var(--theme-rgb),.35);will-change:transform}
      #home.mh-lay-edit>[data-mh-lay].lay-drop{z-index:70}
      #home.mh-lay>.lay-slot{position:absolute!important;grid-column:auto!important;order:0!important;left:0;top:0;pointer-events:none;border-radius:1.5rem;border:2px dashed rgba(var(--theme-rgb),.75);background:rgba(var(--theme-rgb),.1);opacity:0;z-index:0;margin:0}
      #home.mh-lay>.lay-slot.is-ready{opacity:1;transition:left .38s ${EASE},top .38s ${EASE},width .38s ${EASE},height .38s ${EASE},opacity .2s}
      #home.mh-lay>.lay-slot.is-out{opacity:0;transition:opacity .25s}
      .lay-hint{position:fixed;z-index:50;pointer-events:none;border-radius:16px;background:rgba(34,211,238,.28);border:2px solid #22d3ee;display:none}
      .lay-tb{display:none;position:absolute;top:-20px;right:14px;z-index:50;gap:6px;align-items:center;cursor:default}
      #home.mh-lay-edit .lay-tb{display:flex}
      .lay-tb .lay-name{background:rgba(0,0,0,.65);border-radius:10px;padding:6px 10px;font-size:12px;font-weight:800;color:#fff;pointer-events:none}
      .lay-tb .lay-grip{cursor:grab;touch-action:none}
      .lay-tb button{pointer-events:auto}
    }
    @media (prefers-reduced-motion:reduce){#home.mh-lay-edit>[data-mh-lay]:not([data-mh-hidden]){animation:none}#home.mh-lay>.lay-slot.is-ready{transition:none}}
    @media (max-width:767px){.mh-lay-bar,.lay-tb,.mh-lay-btn{display:none!important}}`;

    /* ---- применить раскладку ---- */
    function apply() {
        const h = home(); if (!h) return;
        const L = layout();
        h.classList.toggle('mh-lay', !!L || editing);
        h.classList.toggle('mh-lay-edit', editing);
        const list = els();
        const order = fullOrder(list);
        const byK = Object.fromEntries(list.map(b => [b.k, b]));
        const ranked = order.map(k => byK[k]).filter(Boolean);
        ranked.forEach((b, i) => {
            b.el.dataset.mhLay = b.k; b.el.style.order = String(i);
            b.el.classList.toggle('lay-alt', i % 2 === 1);
            if (editing) b.el.setAttribute('tabindex', '0'); else b.el.removeAttribute('tabindex');
        });
        if (!h.getClientRects().length) return;                 // страница скрыта — размеры посчитаем позже
        const vis = ranked.filter(shown), size = (L && L.size) || {};
        const want = b => size[b.k] === 'half';
        for (let i = 0; i < vis.length;) {
            if (want(vis[i]) && i + 1 < vis.length && want(vis[i + 1])) { vis[i].el.dataset.lay = vis[i + 1].el.dataset.lay = 'half'; i += 2; }
            else { vis[i].el.dataset.lay = 'full'; i++; }
        }
        ranked.filter(b => !shown(b)).forEach(b => { delete b.el.dataset.lay; });
        lastSig = sig(list);
        if (editing) toolbars(list);
    }
    const sig = list => (home() && home().getClientRects().length ? '1' : '0') + list.map(b => b.k + (shown(b) ? 1 : 0)).join(',') + JSON.stringify(layout() || '');

    /* ---- панель блока в режиме правки ---- */
    function toolbars(list) {
        const L = layout(), size = (L && L.size) || {};
        list.forEach(b => {
            let tb = b.el.querySelector(':scope > .lay-tb');
            if (!tb) {
                tb = document.createElement('div'); tb.className = 'lay-tb';
                tb.innerHTML = '<span class="lay-name"></span><button type="button" class="lay-sz"></button><button type="button" class="lay-grip" aria-label="Перетащить">⠿</button>';
                tb.querySelector('.lay-sz').addEventListener('click', e => { e.stopPropagation(); toggleSize(b.k); });
                tb.addEventListener('pointerdown', e => { if (!e.target.closest('.lay-grip')) e.stopPropagation(); });
                b.el.appendChild(tb);
            }
            tb.querySelector('.lay-name').textContent = b.t;
            const half = size[b.k] === 'half', lone = half && b.el.dataset.lay === 'full';
            const sz = tb.querySelector('.lay-sz');
            sz.textContent = half ? (lone ? '◧ Половина (одна в ряду)' : '◧ Половина') : '▬ Во всю ширину';
            sz.title = 'Переключить ширину. Две «половинки» подряд встают рядом, одинокая растягивается сама.';
        });
    }
    function toggleSize(k) {
        const rects = snap(); const L = mut();
        if (L.size[k] === 'half') delete L.size[k]; else L.size[k] = 'half';
        L.order = fullOrder(els());
        apply(); flip(rects); persistData();
    }

    /* ---- плавное «расступание» остальных блоков (FLIP) ---- */
    function snap(skip) {
        const m = new Map();
        els().filter(shown).forEach(b => { if (b.el !== skip) m.set(b.el, b.el.getBoundingClientRect()); });
        return m;
    }
    function flip(before) {
        before.forEach((_, el) => el.getAnimations().forEach(a => { if (!('animationName' in a)) a.cancel(); }));   // старые «перелёты» сбрасываем, CSS-покачивание не трогаем
        if (reduce()) return;
        before.forEach((f, el) => {
            const l = el.getBoundingClientRect();
            const dx = f.left - l.left, dy = f.top - l.top, sx = l.width ? f.width / l.width : 1, sy = l.height ? f.height / l.height : 1;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
            el.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: EASE });
        });
    }

    /* ---- перетаскивание ---- */
    // блок идёт за курсором, на его месте в раскладке — пунктирная заготовка
    function place() {
        const d = drag, c = d.el;
        c.style.transform = 'none';
        const r = c.getBoundingClientRect(), hr = home().getBoundingClientRect();
        c.style.transform = `translate(${d.x - d.offX - r.left}px,${d.y - d.offY - r.top}px) scale(1.02) rotate(-.6deg)`;
        if (d.slot) {
            const key = [r.left - hr.left, r.top - hr.top, r.width, r.height].map(Math.round).join();
            if (key !== d.slotKey) {
                d.slotKey = key;
                Object.assign(d.slot.style, { left: (r.left - hr.left) + 'px', top: (r.top - hr.top) + 'px', width: r.width + 'px', height: r.height + 'px' });
            }
        }
    }
    function hintAt(r, side) {
        const d = drag;
        if (!d.hint) { d.hint = document.createElement('div'); d.hint.className = 'lay-hint'; document.body.appendChild(d.hint); }
        if (!r) { d.hint.style.display = 'none'; return; }
        const w = r.width * 0.4;
        d.hint.style.cssText = `display:block;top:${r.top}px;height:${r.height}px;width:${w}px;left:${side === 'left' ? r.left : r.right - w}px`;
    }
    function check() {
        const d = drag, now = performance.now();
        d.merge = null;
        const hr = home().getBoundingClientRect();
        const list = els().filter(shown);
        const t = list.find(b => {
            if (b.el === d.el) return false;
            const r = b.el.getBoundingClientRect();
            return d.x > r.left && d.x < r.right && d.y > r.top && d.y < r.bottom;
        });
        if (!t) { hintAt(null); return; }
        const r = t.el.getBoundingClientRect();
        const isFull = r.width > hr.width * 0.7, fx = (d.x - r.left) / r.width;
        if (isFull && (fx < 0.2 || fx > 0.8)) {                                  // край широкого блока → поставить рядом
            d.merge = { t, side: fx < 0.5 ? 'left' : 'right' };
            hintAt(r, d.merge.side); return;
        }
        hintAt(null);
        const px = r.width * 0.18, py = r.height * 0.18;
        if (!(d.x > r.left + px && d.x < r.right - px && d.y > r.top + py && d.y < r.bottom - py)) return;
        if (now - d.last < 160) return;
        const cur = fullOrder(els()), rest = cur.filter(k => k !== d.b.k);
        const j = rest.indexOf(t.k) + (cur.indexOf(d.b.k) < cur.indexOf(t.k) ? 1 : 0);
        const next = rest.slice(0, j).concat(d.b.k, rest.slice(j));
        if (next.join() === cur.join()) return;
        d.last = now; d.moved = true;
        const rects = snap(d.el); mut().order = next; apply(); flip(rects);
    }
    function tick() {
        const d = drag; if (!d || !d.on) return;
        const sc = $('main'), scrolls = sc && sc.scrollHeight > sc.clientHeight + 2;
        const sr = scrolls ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        const edge = 70; let v = 0;
        if (d.y < sr.top + edge) v = -(1 - Math.max(0, d.y - sr.top) / edge) * 18;
        else if (d.y > sr.bottom - edge) v = (1 - Math.max(0, sr.bottom - d.y) / edge) * 18;
        if (v) { if (scrolls) sc.scrollTop += v; else window.scrollBy(0, v); }
        place(); check();
        d.raf = requestAnimationFrame(tick);
    }
    function begin() {
        const d = drag; d.on = true;
        d.el.classList.add('lay-drag'); document.body.style.cursor = 'grabbing';
        d.slot = document.createElement('div'); d.slot.className = 'lay-slot'; home().appendChild(d.slot);
        place();
        requestAnimationFrame(() => d.slot && d.slot.classList.add('is-ready'));
        d.raf = requestAnimationFrame(tick);
    }
    function onMove(e) {
        const d = drag; if (!d || e.pointerId !== d.pid) return;
        d.x = e.clientX; d.y = e.clientY;
        if (!d.on && Math.hypot(d.x - d.sx, d.y - d.sy) > 5) begin();
    }
    function onUp(e) {
        const d = drag; if (!d || e.pointerId !== d.pid) return;
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
        cancelAnimationFrame(d.raf); drag = null;
        document.body.style.cursor = '';
        if (d.hint) d.hint.remove();
        if (d.slot) { const s = d.slot; s.classList.add('is-out'); setTimeout(() => s.remove(), 260); }
        if (!d.on) return;
        const card = d.el, first = card.getBoundingClientRect();
        const others = d.merge ? snap(card) : null;
        card.classList.remove('lay-drag'); card.style.transform = '';
        if (d.merge) {                                                           // бросили у края широкого блока — встанут рядом
            const L = mut(), rest = fullOrder(els()).filter(k => k !== d.b.k);
            const i = rest.indexOf(d.merge.t.k) + (d.merge.side === 'right' ? 1 : 0);
            rest.splice(i, 0, d.b.k); L.order = rest; L.size[d.b.k] = L.size[d.merge.t.k] = 'half';
            apply(); flip(others);
        }
        if (!reduce()) {                                                         // блок «садится» на своё место
            const last = card.getBoundingClientRect();
            const dx = first.left - last.left, dy = first.top - last.top, sx = last.width ? first.width / last.width : 1, sy = last.height ? first.height / last.height : 1;
            card.classList.add('lay-drop');
            const a = card.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: EASE });
            a.onfinish = a.oncancel = () => card.classList.remove('lay-drop');
        }
        if (d.moved || d.merge) { mut().order = fullOrder(els()); persistData(); }
    }
    function down(e) {
        if (!editing || drag || e.button > 0 || !wide()) return;
        const el = e.target.closest('#home > [data-mh-lay]'); if (!el) return;
        if (e.target.closest('.lay-tb') && !e.target.closest('.lay-grip')) return;
        if (e.pointerType === 'touch' && !e.target.closest('.lay-grip')) return;   // на планшете тянем за ⠿, чтобы страница листалась
        const b = els().find(x => x.el === el); if (!b) return;
        const r = el.getBoundingClientRect();
        drag = { b, el, pid: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top,
                 on: false, raf: 0, last: 0, slot: null, slotKey: '', hint: null, merge: null, moved: false };
        window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
        if (e.pointerType !== 'touch') e.preventDefault();
    }
    // с клавиатуры: стрелки двигают выбранный блок
    function onKey(e) {
        if (!editing || drag || !e.target.dataset || !e.target.dataset.mhLay || e.target.parentElement !== home()) return;
        const dir = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!dir) return;
        e.preventDefault();
        const k = e.target.dataset.mhLay, list = els().filter(shown), t = list[list.findIndex(b => b.k === k) + dir]; if (!t) return;
        const rects = snap(), cur = fullOrder(els()), rest = cur.filter(x => x !== k);
        const j = rest.indexOf(t.k) + (dir > 0 ? 1 : 0);
        mut().order = rest.slice(0, j).concat(k, rest.slice(j));
        apply(); flip(rects); persistData(); e.target.focus();
    }

    /* ---- режим правки ---- */
    function syncBtn() {
        const b = document.querySelector('.mh-lay-btn'); if (!b) return;
        b.classList.toggle('is-on', editing); b.setAttribute('aria-pressed', String(editing));
        b.innerHTML = editing ? '✓ Готово' : '<span aria-hidden="true">↕</span> Перемещать блоки';
    }
    function setEdit(on) {
        if (!wide()) { toast('Раскладка главной доступна на широком экране (ПК/планшет)'); return; }
        editing = on; const h = home();
        h.querySelectorAll('.lay-tb').forEach(n => on || n.remove());
        h.querySelector(':scope > .mh-lay-bar')?.remove();
        if (on) {
            const bar = document.createElement('div'); bar.className = 'mh-lay-bar';
            bar.innerHTML = '<span class="grow"><b>↕ Раскладка главной.</b> Тяните блок мышью (или стрелками на клавиатуре) — остальные расступятся. Бросьте у левого/правого края широкого блока — встанут рядом. Кнопка ширины — «Половина / Во всю ширину».</span><button type="button" data-a="reset">↺ Сбросить</button><button type="button" class="ok" data-a="done">Готово</button>';
            bar.addEventListener('click', e => {
                const a = e.target.closest('button')?.dataset.a;
                if (a === 'done') setEdit(false);
                if (a === 'reset') { if (confirm('Сбросить раскладку главной к стандартной?')) reset(); }
            });
            const tools = h.querySelector(':scope > .mh-home-tools');
            (tools || h).insertAdjacentElement(tools ? 'afterend' : 'afterbegin', bar);
            scrollTo({ top: 0, behavior: 'smooth' });
            const m = $('main'); if (m && m.scrollTo) m.scrollTo({ top: 0, behavior: 'smooth' });
        }
        apply(); syncBtn();
        toast(on ? 'Тяни блоки мышью (на планшете за значок ⠿). Стрелки на клавиатуре тоже работают' : 'Порядок сохранён ✨', on ? 'info' : 'success');
    }
    function reset() {
        delete data.homeLayout;
        els().forEach(b => { b.el.style.order = ''; delete b.el.dataset.lay; delete b.el.dataset.mhLay; b.el.querySelector(':scope > .lay-tb')?.remove(); });
        apply(); persistData();
        toast('Раскладка сброшена');
        if (editing) { const l = els(); toolbars(l); }
    }

    function mount() {
        const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        let tries = 0;
        const iv = setInterval(() => {
            const tools = home() && home().querySelector(':scope > .mh-home-tools');
            if (tools && !tools.querySelector('.mh-lay-btn')) {
                const b = document.createElement('button'); b.type = 'button'; b.className = 'mh-lay-btn'; b.title = 'Раскладка главной: перетаскивание и размеры блоков';
                b.addEventListener('click', () => setEdit(!editing)); tools.insertBefore(b, tools.firstChild); syncBtn();
            }
            if ((tools && tools.querySelector('.mh-lay-btn')) || ++tries > 40) { clearInterval(iv); apply(); }
        }, 500);
        home().addEventListener('pointerdown', down);
        home().addEventListener('keydown', onKey);
        window.addEventListener('keydown', e => { if (e.key === 'Escape' && editing && !drag) setEdit(false); });
        window.addEventListener('resize', () => { if (editing && !wide()) setEdit(false); });
        /* блоки появляются и исчезают сами (ряд «Любимое», цели…) — раз в 0,8 с проверяем, не изменился ли набор видимых */
        setInterval(() => { if (drag || document.hidden || (!layout() && !editing)) return; const l = els(); if (sig(l) !== lastSig) apply(); }, 800);
        const sp = window.showPage;
        if (typeof sp === 'function') window.showPage = function () { const r = sp.apply(this, arguments); setTimeout(() => { if (layout() || editing) apply(); }, 60); return r; };
        apply();
    }
    document.addEventListener('mirvel-ready', () => setTimeout(mount, 300), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 60-home-layout.js', err); }

;/* 61-nudges.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const DAY = 864e5;
    const MIN_GAP = 25 * 60e3, FIRST_WAIT = 2 * 60e3, MAX_PER_DAY = 3, SHOW_MS = 14000;
    let cur = null, timer = 0, lastInput = Date.now(), booted = Date.now();

    function N() {
        let n = data.nudge;
        if (!n || typeof n !== 'object' || Array.isArray(n)) n = data.nudge = {};
        ['opens', 'hrs', 'snooze', 'never', 'day'].forEach(k => { if (!n[k] || typeof n[k] !== 'object' || Array.isArray(n[k])) n[k] = {}; });
        return n;
    }
    let saveT = 0;
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { persistData(); } catch (_) {} }, 2500); };
    const esc2 = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    /* ---- учёт: что открывали ---- */
    function noteOpen(key) {
        const n = N(), a = n.opens[key] || (n.opens[key] = []);
        a.push(Date.now()); if (a.length > 6) a.splice(0, a.length - 6);
        saveSoon();
    }
    document.addEventListener('click', e => {
        const t = e.target; if (!t || !t.closest) return;
        const g = t.closest('[data-gid]');
        if (g && !t.closest('[data-act]')) { noteOpen('g:' + g.dataset.gid); return; }
        const s = t.closest('.mh-st-card[data-mid]');
        if (s && !t.closest('[data-more],.mh-fav,[data-custom-price]')) noteOpen('s:' + s.dataset.mid);
    }, true);
    ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true }));

    const recent = (key, days) => (N().opens[key] || []).filter(t => Date.now() - t < days * DAY).length;

    /* ---- слежение за часами: когда они менялись в последний раз ---- */
    function trackHours() {
        const n = N(); let ch = false;
        (data.games || []).forEach(g => {
            const k = 'g:' + g.id, h = Number(g.hours) || 0, r = n.hrs[k];
            if (!r || r.h !== h) { n.hrs[k] = { h, ts: Date.now() }; ch = true; }
        });
        if (ch) saveSoon();
    }

    /* ---- кандидаты ---- */
    function candidates() {
        const n = N(), now = Date.now(), out = [];
        const free = k => !n.never[k] && !(n.snooze[k] > now);
        (data.games || []).forEach(g => {
            const k = 'g:' + g.id; if (g.hidden || !free(k)) return;
            const h = Number(g.hours) || 0, op14 = recent(k, 14);
            if (!(h >= 20 || op14 >= 1)) return;                      // непротронутое не трогаем
            const age = now - ((n.hrs[k] && n.hrs[k].ts) || now);
            const title = esc2(g.title || 'игра');
            if ((h >= 20 || (h > 0 && op14 >= 2)) && age >= 14 * DAY)
                out.push({ key: k, w: 3, icon: '⏱', text: `О, а может, уже стоит обновить количество часов в «${title}»? Сейчас там ${h} ч.`, act: 'Обновить', go: () => openGame(g.id, true) });
            else if (!Number(g.rating) && h >= 10 && recent(k, 30) >= 1)
                out.push({ key: k, w: 2, icon: '⭐', text: `Как тебе «${title}»? Оценки пока нет.`, act: 'Оценить', go: () => openGame(g.id, false) });
        });
        (data.stuff || []).forEach(s => {
            const k = 's:' + s.id; if (!free(k)) return;
            if (recent(k, 30) >= 2 && !Number(s.rating))
                out.push({ key: k, w: 1, icon: '📦', text: `Часто открываешь «${esc2(s.title || 'вещь')}». Поставишь оценку или заметку?`, act: 'Открыть', go: () => { try { showPage('stuff'); window.openStuffDetail && window.openStuffDetail(s.id); } catch (_) {} } });
        });
        return out;
    }
    function pick(list) {
        const bag = []; list.forEach(c => { for (let i = 0; i < c.w; i++) bag.push(c); });
        return bag.length ? bag[Math.floor(Math.random() * bag.length)] : null;
    }
    function openGame(id, focusHours) {
        try { showPage('games'); } catch (_) {}
        if (focusHours) {                       // часы правятся в окне редактирования игры
            try { window.openGameModal(id); } catch (_) {}
            setTimeout(() => { const el = $('gx-hours') || $('gd-hours'); if (el) { el.focus(); el.select && el.select(); } }, 250);
        } else { try { window.openGameDetail && window.openGameDetail(id); } catch (_) {} }
    }

    /* ---- показ ---- */
    function busy() {
        return [...document.querySelectorAll('.fixed.inset-0, [id$="-modal"], [id$="-detail"]')].some(e => !e.classList.contains('hidden') && e.getClientRects().length && getComputedStyle(e).position === 'fixed');
    }
    function hide(snoozeDays) {
        const el = $('mh-nudge'); clearTimeout(timer);
        if (cur && snoozeDays) { N().snooze[cur.key] = Date.now() + snoozeDays * DAY; saveSoon(); }
        cur = null;
        if (el) { el.classList.remove('is-in'); el.classList.add('is-out'); setTimeout(() => el.remove(), 300); }
    }
    function show(c, manual) {
        const n = N(); hide(0);
        cur = c;
        const el = document.createElement('aside'); el.id = 'mh-nudge'; el.setAttribute('role', 'status');
        el.innerHTML = `<div class="nd-body"><span class="nd-ic">${c.icon}</span><p>${c.text}</p><button type="button" class="nd-x" data-a="later" aria-label="Закрыть">✕</button></div>
            <div class="nd-btns"><button type="button" class="nd-go" data-a="go">${c.act}</button><button type="button" data-a="later">Позже</button><button type="button" data-a="never">Не напоминать про это</button></div>
            <button type="button" class="nd-off" data-a="off">Выключить все подсказки</button><span class="nd-bar"></span>`;
        el.addEventListener('click', e => {
            const a = e.target.closest('button')?.dataset.a; if (!a) return;
            if (a === 'go') { const g = c.go; hide(7); g(); }
            else if (a === 'later') hide(3);
            else if (a === 'never') { N().never[c.key] = true; hide(0); saveSoon(); try { showToast('Больше не напомню про это'); } catch (_) {} }
            else if (a === 'off') { N().off = true; hide(0); saveSoon(); try { showToast('Подсказки выключены. Включить: Настройки хаба → 💡 Подсказки'); } catch (_) {} }
        });
        el.addEventListener('mouseenter', () => { clearTimeout(timer); el.classList.add('is-paused'); });
        el.addEventListener('mouseleave', () => { el.classList.remove('is-paused'); clearTimeout(timer); timer = setTimeout(() => hide(7), 6000); });
        document.body.appendChild(el);
        requestAnimationFrame(() => el.classList.add('is-in'));
        timer = setTimeout(() => hide(7), SHOW_MS);
        if (!manual) {
            const d = new Date().toISOString().slice(0, 10);
            if (n.day.d !== d) n.day = { d, n: 0 };
            n.day.n++; n.last = Date.now(); saveSoon();
        }
    }
    function pass() {
        try {
            if (!data || document.hidden) return;
            trackHours();
            const n = N(), now = Date.now();
            if (n.off || cur) return;
            if (now - booted < FIRST_WAIT || now - lastInput > 60e3) return;          // не сразу после входа и только пока вы за сайтом
            if (n.last && now - n.last < MIN_GAP) return;
            const d = new Date().toISOString().slice(0, 10);
            if (n.day.d === d && n.day.n >= MAX_PER_DAY) return;
            if (busy()) return;
            const c = pick(candidates()); if (c) show(c, false);
        } catch (e) { console.warn('[nudge]', e); }
    }
    window.mhNudgeNow = () => { const c = pick(candidates()); if (c) show(c, true); else try { showToast('Подходящих подсказок сейчас нет: нет игр от 20 ч или недавно открытых'); } catch (_) {} };

    /* ---- настройки ---- */
    function settingsCard() {
        const grid = $('profile') && $('profile').querySelector('.grid'); if (!grid || $('mh-nudge-card')) return;
        const box = document.createElement('div'); box.id = 'mh-nudge-card'; box.className = 'glass p-8 rounded-3xl space-y-4';
        box.innerHTML = `<h3 class="font-bold text-xl">💡 Подсказки</h3>
            <p style="font-size:12px;color:#9ca3af">Редкие мелкие напоминания в углу: обновить часы в игре, поставить оценку. Только про то, с чем вы реально взаимодействуете.</p>
            <label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="nd-on"> Показывать подсказки</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="nd-now" class="nd-set">Показать подсказку сейчас</button><button type="button" id="nd-reset" class="nd-set">Вернуть всё, что отключил(а)</button></div>`;
        grid.appendChild(box);
        const cb = box.querySelector('#nd-on');
        cb.checked = !N().off;
        cb.onchange = () => { N().off = !cb.checked; persistData(); };
        box.querySelector('#nd-now').onclick = () => window.mhNudgeNow();
        box.querySelector('#nd-reset').onclick = () => { const n = N(); n.never = {}; n.snooze = {}; n.off = false; cb.checked = true; persistData(); try { showToast('Подсказки снова включены'); } catch (_) {} };
    }

    function mount() {
        const st = document.createElement('style');
        st.textContent = `#mh-nudge{position:fixed;z-index:45;left:280px;bottom:22px;width:min(350px,calc(100vw - 32px));padding:14px 16px 16px 18px;border-radius:20px;background:linear-gradient(160deg,rgba(30,26,52,.97),rgba(14,14,24,.97));border:1px solid rgba(255,255,255,.13);box-shadow:0 18px 48px rgba(0,0,0,.55),0 0 0 1px rgba(var(--theme-rgb,139,92,246),.15);font-size:13px;color:#d1d5db;overflow:hidden;opacity:0;transform:translate(-34px,18px) scale(.9);transform-origin:left bottom;pointer-events:none;transition:opacity .28s,transform .45s cubic-bezier(.34,1.56,.64,1)}
        #mh-nudge::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(#22d3ee,#a855f7)}
        #mh-nudge::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.09) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none}
        #mh-nudge.is-in{opacity:1;transform:none;pointer-events:auto}
        #mh-nudge.is-in::after{animation:nd-shine 1.1s .45s ease-out 1 both}
        #mh-nudge.is-out{opacity:0;transform:translate(-26px,10px) scale(.94);transition:opacity .22s,transform .26s ease-in}
        @keyframes nd-shine{to{transform:translateX(120%)}}
        #mh-nudge .nd-body{display:flex;gap:12px;align-items:flex-start}
        #mh-nudge .nd-ic{flex:0 0 auto;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;background:linear-gradient(145deg,rgba(var(--theme-rgb,139,92,246),.4),rgba(6,182,212,.28));border:1px solid rgba(255,255,255,.16);transform:scale(.3) rotate(-25deg)}
        #mh-nudge.is-in .nd-ic{animation:nd-pop .65s .15s cubic-bezier(.34,1.8,.64,1) forwards}
        @keyframes nd-pop{60%{transform:scale(1.18) rotate(8deg)}to{transform:none}}
        #mh-nudge p{flex:1;line-height:1.5;margin:2px 0 0;color:#e5e7eb;font-weight:600}
        #mh-nudge .nd-x{background:none;border:0;color:#6b7280;cursor:pointer;font-size:13px;padding:2px 4px;border-radius:8px;transition:color .2s,background .2s,transform .25s}#mh-nudge .nd-x:hover{color:#fff;background:rgba(255,255,255,.1);transform:rotate(90deg)}
        #mh-nudge .nd-btns{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0 50px}
        #mh-nudge .nd-btns button,.nd-set{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#e5e7eb;border-radius:11px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;transition:transform .22s cubic-bezier(.34,1.56,.64,1),background .2s,border-color .2s}
        .nd-set{padding:8px 12px;font-size:12px}#mh-nudge .nd-btns button:hover,.nd-set:hover{background:rgba(255,255,255,.16);transform:translateY(-2px)}
        #mh-nudge .nd-btns button:active{transform:scale(.95)}
        #mh-nudge .nd-btns .nd-go{background:linear-gradient(90deg,#7c3aed,#06b6d4);border:0;color:#fff;box-shadow:0 6px 16px rgba(124,58,237,.4)}
        #mh-nudge .nd-off{display:block;margin:10px 0 0 50px;background:none;border:0;color:#6b7280;font-size:11px;cursor:pointer;text-decoration:underline}#mh-nudge .nd-off:hover{color:#9ca3af}
        #mh-nudge .nd-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;transform-origin:left;background:linear-gradient(90deg,#06b6d4,#a855f7);opacity:.7;animation:nd-bar ${SHOW_MS}ms linear forwards}
        #mh-nudge.is-paused .nd-bar{animation-play-state:paused}@keyframes nd-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
        @media(max-width:767px){#mh-nudge{left:12px;bottom:84px;transform:translateY(30px) scale(.94)}}@media(prefers-reduced-motion:reduce){#mh-nudge,#mh-nudge .nd-ic{transition:none;animation:none!important;transform:none}#mh-nudge .nd-bar{animation:none}}`;
        document.head.appendChild(st);
        settingsCard();
        const si = setInterval(() => { settingsCard(); if ($('mh-nudge-card')) clearInterval(si); }, 2000);
        setInterval(pass, 60e3);
        setTimeout(trackHours, 4000);
    }
    document.addEventListener('mirvel-ready', () => setTimeout(mount, 800), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 61-nudges.js', err); }

;/* 62-musicbrainz.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); } };
    const MB = 'https://musicbrainz.org/ws/2/';
    const MUSIC_CATS = /^(cd|vinyl|music|burn)$/;
    let pending = null;      // { tracks[], phys{} } — применяется после сохранения
    let seq = 0;
    let scanned = '';        // последний отсканированный / введённый штрихкод
    const tid = () => 'tmb' + Date.now().toString(36) + (seq++).toString(36);

    async function timed(url, ms = 12000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    const lucene = s => String(s || '').replace(/([+\-&|!(){}\[\]^"~*?:\\\/])/g, '\\$1').trim();
    const fmtLen = ms => { if (!ms) return ''; const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const credit = ac => (ac || []).map(a => (a.name || (a.artist && a.artist.name) || '') + (a.joinphrase || '')).join('').trim();
    function countryName(code) {
        if (!code) return '';
        if (code === 'XW') return 'Весь мир';
        if (code === 'XE') return 'Европа';
        try { return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) || code; } catch (_) { return code; }
    }

    /* ---- поиск изданий ---- */
    async function search(artist, title, barcode) {
        const parts = [];
        if (barcode) parts.push('barcode:' + String(barcode).replace(/\D/g, ''));
        if (!barcode && title) parts.push('release:"' + lucene(title) + '"');
        if (!barcode && artist) parts.push('artist:"' + lucene(artist) + '"');
        const j = await (await timed(MB + 'release/?fmt=json&limit=10&query=' + encodeURIComponent(parts.join(' AND ')))).json();
        return (j.releases || []).map(r => {
            const li = (r['label-info'] || [])[0] || {};
            const media = r.media || [];
            return {
                id: r.id, rg: r['release-group'] && r['release-group'].id,
                title: r.title, artist: credit(r['artist-credit']),
                year: (r.date || '').slice(0, 4), country: r.country || '',
                label: (li.label && li.label.name) || '', cat: li['catalog-number'] || '',
                barcode: r.barcode || '',
                fmt: [...new Set(media.map(m => m.format).filter(Boolean))].join('+'),
                count: media.reduce((s, m) => s + (m['track-count'] || 0), 0)
            };
        });
    }

    /* ---- детали издания: треки ---- */
    async function details(id) {
        const j = await (await timed(MB + 'release/' + id + '?fmt=json&inc=recordings+labels+artist-credits')).json();
        const media = j.media || [];
        const vinylSides = media.some(m => /vinyl|12"|10"|7"/i.test(m.format || ''));
        const tracks = [];
        media.forEach((m, mi) => {
            const list = m.tracks || [];
            if (media.length > 1) tracks.push({ id: tid(), sep: true, t: m.title ? `Диск ${mi + 1} · ${m.title}`.slice(0, 80) : `Диск ${mi + 1}` });
            let side = '';
            list.forEach(t => {
                const sm = /^([A-Za-z])\d{0,2}$/.exec(String(t.number || ''));
                if (vinylSides && sm && sm[1].toUpperCase() !== side) { side = sm[1].toUpperCase(); tracks.push({ id: tid(), sep: true, t: `Сторона ${side}` }); }
                tracks.push({ id: tid(), t: String(t.title || '').slice(0, 120), d: fmtLen(t.length), r: 0, f: false });
            });
        });
        return tracks;
    }

    async function cover(rel) {
        const urls = ['https://coverartarchive.org/release/' + rel.id + '/front-500'];
        if (rel.rg) urls.push('https://coverartarchive.org/release-group/' + rel.rg + '/front-500');
        for (const u of urls) {
            try {
                const r = await timed(u, 12000); const b = await r.blob();
                if (b && b.size > 500) { try { return await compressImage(b, 'cover'); } catch (_) { return null; } }
            } catch (_) {}
        }
        return null;
    }

    const put = (id, v) => { const e = $(id); if (e && v !== '' && v != null && !String(e.value || '').trim()) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; } return false; };

    async function pick(rel) {
        const st = $('mb-st'); st.className = 'mb-st'; st.textContent = '⏳ Загружаю трек-лист…';
        $('mb-list').innerHTML = '';
        const got = [];
        if (put('item-artist', rel.artist)) got.push('исполнитель');
        if (put('item-title', rel.title)) got.push('название');
        if (put('item-year', rel.year)) got.push('год');
        if (put('item-label', rel.label)) got.push('лейбл');
        let tracks = [];
        try { tracks = await details(rel.id); } catch (_) { st.textContent = 'Треки не загрузились — остальное заполнено.'; }
        const phys = {};
        if (rel.cat) phys.cat = rel.cat;
        if (rel.barcode || scanned) phys.bar = rel.barcode || scanned;
        if (rel.country) phys.country = countryName(rel.country);
        pending = { tracks, phys };
        const nT = tracks.filter(t => !t.sep).length;
        if (nT) got.push('треков: ' + nT);
        if (Object.keys(phys).length) got.push('данные издания');
        if (!$('edit-id').value) {
            st.textContent = '⏳ Ищу обложку…';
            const img = await cover(rel);
            if (img && !window.tempImg) {
                window.tempImg = img; got.push('обложка');
                const s = $('item-img-status'); if (s) { s.innerText = 'Обложка подтянута из MusicBrainz ✨'; s.classList.remove('hidden'); }
            }
        }
        st.className = 'mb-st mb-ok';
        st.textContent = '✅ Подтянул: ' + got.join(', ') + '. Трек-лист и данные издания сохранятся вместе с релизом.';
    }

    function showList(res) {
        const list = $('mb-list'); list.innerHTML = '';
        res.forEach(r => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'mb-row';
            const meta = [r.year, r.country, r.fmt, r.label && (r.label + (r.cat ? ' ' + r.cat : '')), r.count && (r.count + ' тр.')].filter(Boolean).join(' · ');
            b.innerHTML = `<b>${E(r.artist)} — ${E(r.title)}</b><span>${E(meta)}</span>`;
            b.onclick = () => pick(r);
            list.appendChild(b);
        });
    }

    /* ---- штрихкод: ввод вручную или камера ---- */
    async function runBarcode(code) {
        code = String(code || '').replace(/\D/g, '');
        const st = $('mb-st'), btn = $('mb-go');
        if (code.length < 8) { st.className = 'mb-st mb-bad'; st.textContent = 'Штрихкод — это 8–14 цифр под полосками'; return; }
        scanned = code; $('mb-bar').value = code; $('mb-list').innerHTML = '';
        btn.disabled = true; st.className = 'mb-st'; st.textContent = '⏳ Ищу штрихкод ' + code + '…';
        let res = [];
        try { res = await search('', '', code); }
        catch (_) { btn.disabled = false; st.className = 'mb-st mb-bad'; st.textContent = 'MusicBrainz не ответил. Попробуй чуть позже.'; return; }
        btn.disabled = false;
        if (!res.length) {
            pending = { tracks: [], phys: { bar: code } };
            st.className = 'mb-st mb-bad';
            st.textContent = 'Такого штрихкода в MusicBrainz нет. Номер сохраню в «Об издании», остальное впиши сам или найди по названию.';
            return;
        }
        if (res.length === 1) { await pick(res[0]); return; }
        st.textContent = 'Нашлось несколько изданий с этим штрихкодом — выбери:'; showList(res);
    }

    let stream = null, scanTimer = null, scanBusy = false;
    function stopScan() {
        if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
        const o = $('mb-scan'); if (o) o.remove();
    }
    function loadZxing() {
        if (window.ZXingBrowser) return Promise.resolve(true);
        return new Promise(res => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
            s.onload = () => res(!!window.ZXingBrowser); s.onerror = () => res(false);
            document.head.appendChild(s);
        });
    }
    async function openScanner() {
        const st = $('mb-st');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.className = 'mb-st mb-bad'; st.textContent = 'Камера недоступна (нужен https или localhost). Введи цифры штрихкода вручную.'; return; }
        stopScan();
        const o = document.createElement('div'); o.id = 'mb-scan'; o.className = 'mb-scan';
        o.innerHTML = '<video playsinline muted></video><div class="mb-frame"></div><div class="mb-hint">Наведи на штрихкод на обороте диска</div><button type="button" class="mb-close">✕ Закрыть</button>';
        document.body.appendChild(o);
        o.querySelector('.mb-close').onclick = stopScan;
        const video = o.querySelector('video');
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
        catch (_) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Нет доступа к камере. Разреши её в браузере или введи цифры вручную.'; return; }
        video.srcObject = stream; try { await video.play(); } catch (_) {}
        const done = code => { stopScan(); runBarcode(code); };
        if ('BarcodeDetector' in window) {
            let det; try { det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } catch (_) { det = new BarcodeDetector(); }
            scanTimer = setInterval(async () => {
                if (scanBusy) return; scanBusy = true;
                try { const r = await det.detect(video); if (r && r[0] && r[0].rawValue) done(r[0].rawValue); } catch (_) {}
                scanBusy = false;
            }, 300);
        } else {
            o.querySelector('.mb-hint').textContent = 'Загружаю сканер…';
            if (!(await loadZxing())) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Сканер не загрузился. Введи цифры штрихкода вручную.'; return; }
            o.querySelector('.mb-hint').textContent = 'Наведи на штрихкод на обороте диска';
            try {
                const reader = new ZXingBrowser.BrowserMultiFormatReader();
                const ctl = await reader.decodeFromStream(stream, video, (r) => { if (r && r.getText) done(r.getText()); });
                const prev = stopScan; stopScan = function () { try { ctl.stop(); } catch (_) {} stopScan = prev; prev(); };
            } catch (_) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Не удалось запустить сканер. Введи цифры вручную.'; }
        }
    }

    async function run() {
        const artist = ($('item-artist').value || '').trim(), title = ($('item-title').value || '').trim();
        const st = $('mb-st'), list = $('mb-list'), btn = $('mb-go');
        list.innerHTML = '';
        if (!artist && !title) { st.className = 'mb-st'; st.textContent = 'Впиши исполнителя и/или название альбома'; return; }
        btn.disabled = true; st.className = 'mb-st'; st.textContent = '⏳ Ищу в MusicBrainz…';
        let res = [];
        try { res = await search(artist, title); }
        catch (_) { btn.disabled = false; st.className = 'mb-st mb-bad'; st.textContent = 'MusicBrainz не ответил (нет интернета или лимит запросов). Попробуй чуть позже.'; return; }
        btn.disabled = false;
        if (!res.length) { st.className = 'mb-st mb-bad'; st.textContent = 'Ничего не нашлось. Проверь написание (лучше латиницей, как на обложке).'; return; }
        st.textContent = 'Выбери издание (чем ближе к твоему — тем точнее данные):';
        showList(res);
    }

    function sync() {
        const box = $('mb-box'), c = $('item-category');
        if (box && c) box.style.display = MUSIC_CATS.test(c.value) ? '' : 'none';
    }
    function reset() { pending = null; scanned = ''; stopScan(); const bi = $('mb-bar'); if (bi) bi.value = ''; const l = $('mb-list'), s = $('mb-st'); if (l) l.innerHTML = ''; if (s) { s.textContent = ''; s.className = 'mb-st'; } setTimeout(sync, 0); }

    function mount() {
        const title = $('item-title'); if (!title || $('mb-box')) return;
        const css = document.createElement('style');
        css.textContent = '.mb-box{padding:10px;border:1px dashed rgba(168,85,247,.4);border-radius:14px;background:rgba(168,85,247,.06)}'
            + '.mb-btn{width:100%;padding:9px 12px;border-radius:10px;background:rgba(168,85,247,.2);border:1px solid rgba(168,85,247,.5);color:#e9d5ff;font-weight:700;font-size:13px;cursor:pointer}'
            + '.mb-btn:hover{background:rgba(168,85,247,.32)}.mb-btn:disabled{opacity:.5;cursor:wait}'
            + '.mb-bar{display:flex;gap:6px;align-items:stretch}.mb-bar input{flex:1;min-width:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:8px 10px;color:#fff;font-size:13px}.mb-sm{width:auto;padding:8px 12px}'
            + '.mb-scan{position:fixed;inset:0;z-index:100000;background:#000;display:flex;align-items:center;justify-content:center}.mb-scan video{width:100%;height:100%;object-fit:cover}'
            + '.mb-frame{position:absolute;width:78%;max-width:420px;aspect-ratio:2/1;border:3px solid #a855f7;border-radius:16px;box-shadow:0 0 0 9999px rgba(0,0,0,.45)}'
            + '.mb-hint{position:absolute;bottom:90px;left:0;right:0;text-align:center;color:#fff;font-size:14px}.mb-close{position:absolute;top:16px;right:16px;padding:10px 16px;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;border:1px solid rgba(255,255,255,.3);font-weight:700}'
            + '.mb-st{font-size:11px;color:#9ca3af;margin-top:6px}.mb-st:empty{display:none}.mb-ok{color:#86efac}.mb-bad{color:#fca5a5}'
            + '.mb-list{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:240px;overflow-y:auto}'
            + '.mb-row{text-align:left;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;font-size:12px;cursor:pointer;display:flex;flex-direction:column;gap:2px}'
            + '.mb-row:hover{border-color:rgba(168,85,247,.6);background:rgba(168,85,247,.12)}.mb-row span{color:#9ca3af;font-size:11px}';
        document.head.appendChild(css);
        const d = document.createElement('div'); d.id = 'mb-box'; d.className = 'mb-box';
        d.innerHTML = '<div class="mb-bar"><button type="button" id="mb-go" class="ibtn ib-pu" title="Найти в MusicBrainz — подтянуть год, лейбл, треки, обложку" aria-label="Найти в MusicBrainz">🎼</button><input id="mb-bar" inputmode="numeric" placeholder="Штрихкод (цифры)" autocomplete="off"><button type="button" id="mb-scanbtn" class="ibtn ib-pu" title="Сканировать штрихкод камерой" aria-label="Сканировать штрихкод">📷</button><button type="button" id="mb-barbtn" class="ibtn ib-pu" title="Найти по штрихкоду" aria-label="Найти по штрихкоду">🔍</button></div><div id="mb-st" class="mb-st"></div><div id="mb-list" class="mb-list"></div>';
        title.after(d);
        $('mb-go').onclick = run;
        $('mb-scanbtn').onclick = openScanner;
        $('mb-barbtn').onclick = () => runBarcode($('mb-bar').value);
        $('mb-bar').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runBarcode($('mb-bar').value); } });
        const cat = $('item-category'); if (cat) cat.addEventListener('change', sync);
        sync();

        const om = window.openModal;
        if (typeof om === 'function') window.openModal = function () { reset(); return om.apply(this, arguments); };

        /* после сохранения кладём треки и данные издания в релиз */
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            const p = pending, type = $('edit-type').value, editId = $('edit-id').value;
            const keys = ['cds', 'vinyls', type];
            const snap = {}; keys.forEach(k => { if (Array.isArray(data[k])) snap[k] = new Set(data[k].map(x => x.id)); });
            const r = await si.apply(this, arguments);
            if (p) {
                let it = null;
                if (editId) { for (const k of keys) { it = (data[k] || []).find(x => String(x.id) === String(editId)); if (it) break; } }
                else { for (const k of Object.keys(snap)) { it = (data[k] || []).find(x => !snap[k].has(x.id)); if (it) break; } }
                if (it) {
                    if (p.tracks.length && (!Array.isArray(it.tracks) || !it.tracks.length)) it.tracks = p.tracks;
                    if (Object.keys(p.phys).length) { it.phys = it.phys && typeof it.phys === 'object' ? it.phys : {}; Object.keys(p.phys).forEach(k => { if (!it.phys[k]) it.phys[k] = p.phys[k]; }); }
                    try { persistData(); updateUI(); } catch (_) {}
                    pending = null;
                }
            }
            return r;
        };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
} catch (err) { console.error('[MIRVEL] 62-musicbrainz.js', err); }

;/* 63-wish-price.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); } };
    const today = () => new Date().toLocaleDateString('sv');
    const wl = () => (typeof data !== 'undefined' && data && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const fmt = n => Math.round(Number(n) || 0).toLocaleString('ru-RU') + ' ₴';
    const hist = it => (Array.isArray(it.priceHist) ? it.priceHist : []).filter(h => h && Number(h.p) >= 0);
    const target = it => { const t = Number(it.priceTarget); return t > 0 ? t : 0; };
    const dateFromId = id => { const t = Number(id); return t > 1e12 && t < 4e12 ? new Date(t).toLocaleDateString('sv') : today(); };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const commit = () => { try { persistData(); } catch (_) {} try { updateUI(); } catch (_) {} };

    /* ---- расчёт состояния хотелки ---- */
    function state(it) {
        const h = hist(it), price = Number(it.price) || 0, t = target(it);
        const prev = h.length >= 2 ? h[h.length - 2].p : null;
        const delta = prev != null ? price - prev : 0;
        return { price, t, delta, hasHist: h.length >= 2, below: t > 0 && price > 0 && price <= t, left: t > 0 ? price - t : 0 };
    }

    /* ---- запись цены в историю ---- */
    function addPrice(it, p, d) {
        p = Math.max(0, Number(p) || 0); d = d || today();
        if (!Array.isArray(it.priceHist)) it.priceHist = [];
        if (!it.priceHist.length && Number(it.price) > 0 && Number(it.price) !== p) it.priceHist.push({ d: dateFromId(it.id), p: Number(it.price) });
        const last = it.priceHist[it.priceHist.length - 1];
        if (last && last.d === d) last.p = p; else if (!last || last.p !== p) it.priceHist.push({ d, p });
        it.priceHist.sort((a, b) => String(a.d).localeCompare(String(b.d)));
        it.price = p;
    }

    /* ---- чип на карточке ---- */
    function chipHTML(it) {
        const s = state(it);
        const parts = [];
        if (s.hasHist && s.delta) parts.push(s.delta < 0 ? `<span class="wpr-dn">▼ ${E(fmt(-s.delta))}</span>` : `<span class="wpr-up">▲ ${E(fmt(s.delta))}</span>`);
        if (s.t) parts.push(s.below ? '<span class="wpr-ok">🎯 Ниже цели!</span>' : `<span class="wpr-t">🎯 до цели ${E(fmt(s.left))}</span>`);
        if (!parts.length) parts.push('<span class="wpr-ghost">📈 Следить за ценой</span>');
        return parts.join('');
    }
    function decorate() {
        const grid = $('wishlist-grid'); if (!grid) return;
        const byId = new Map(wl().map(x => [String(x.id), x]));
        grid.querySelectorAll('.wl-prio[data-wl-prio]').forEach(pb => {
            const it = byId.get(pb.dataset.wlPrio); if (!it) return;
            const card = pb.closest('[data-mid]') || pb.closest('.glass') || pb.parentElement;
            const buy = [...card.querySelectorAll('button')].find(x => /^\s*📥/.test(x.textContent));
            let chip = card.querySelector('.wpr-chip[data-wpr="' + it.id + '"]');
            const html = chipHTML(it);
            if (!chip) {
                chip = document.createElement('button'); chip.type = 'button'; chip.className = 'wpr-chip'; chip.dataset.wpr = it.id;
                chip.title = 'История цены и целевая цена';
                chip.addEventListener('click', e => { e.stopPropagation(); openDialog(it.id); });
                if (buy) buy.before(chip); else pb.after(chip);
            }
            if (chip.dataset.sig !== html) { chip.innerHTML = html; chip.dataset.sig = html; }
            chip.classList.toggle('is-ok', state(it).below);
        });
        banner();
    }
    function banner() {
        const grid = $('wishlist-grid'); if (!grid) return;
        let b = $('wpr-banner');
        if (!b) { b = document.createElement('div'); b.id = 'wpr-banner'; b.className = 'wpr-banner'; grid.before(b); }
        let below = 0, drop = 0;
        wl().forEach(it => { const s = state(it); if (s.below) below++; if (s.hasHist && s.delta < 0) drop++; });
        const html = (below || drop) ? [below && `🎯 Ниже цели: <b>${below}</b>`, drop && `📉 Подешевело: <b>${drop}</b>`].filter(Boolean).join(' &nbsp;·&nbsp; ') : '';
        if (b.dataset.sig !== html) { b.innerHTML = html; b.dataset.sig = html; }
        b.style.display = html ? '' : 'none';
    }

    /* ---- окно: история, новая цена, цель ---- */
    function spark(h) {
        if (h.length < 2) return '';
        const W = 300, H = 60, P = 6, ps = h.map(x => x.p), mn = Math.min(...ps), mx = Math.max(...ps), r = (mx - mn) || 1;
        const pts = h.map((x, i) => [P + i * (W - 2 * P) / (h.length - 1), H - P - (x.p - mn) / r * (H - 2 * P)]);
        return `<svg viewBox="0 0 ${W} ${H}" class="wpr-spark" role="img" aria-label="График цены"><polyline fill="none" stroke="#a855f7" stroke-width="2" points="${pts.map(p => p.join(',')).join(' ')}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#06b6d4"/>`).join('')}</svg>`;
    }
    function closeDialog() { const o = $('wpr-dlg'); if (o) o.remove(); document.removeEventListener('keydown', onKey); }
    const onKey = e => { if (e.key === 'Escape') closeDialog(); };
    function openDialog(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        closeDialog();
        const o = document.createElement('div'); o.id = 'wpr-dlg'; o.className = 'wpr-ov';
        const h = hist(it);
        const rows = h.length ? h.map((x, i) => {
            const d = i ? x.p - h[i - 1].p : 0;
            return `<div class="wpr-hr"><span>${E(x.d)}</span><b>${E(fmt(x.p))}</b><span class="${d < 0 ? 'wpr-dn' : d > 0 ? 'wpr-up' : ''}">${d ? (d < 0 ? '▼ ' : '▲ ') + E(fmt(Math.abs(d))) : ''}</span><button type="button" data-del="${i}" title="Удалить запись">✕</button></div>`;
        }).reverse().join('') : '<p class="wpr-empty">Истории пока нет. Впиши текущую цену — и дальше будет видно, дешевеет хотелка или дорожает.</p>';
        o.innerHTML = `<div class="wpr-box" role="dialog" aria-modal="true" aria-label="Цена: ${E(it.title)}">
            <div class="wpr-top"><div><div class="wpr-ttl">${E(it.title)}</div><div class="wpr-sub">Сейчас: <b>${E(fmt(it.price))}</b></div></div><button type="button" class="wpr-x" data-close>✕</button></div>
            ${spark(h)}
            <div class="wpr-form">
                <label>Новая цена (₴)<input id="wpr-p" type="number" min="0" inputmode="decimal" placeholder="${E(Math.round(Number(it.price) || 0))}"></label>
                <label>Дата<input id="wpr-d" type="date" value="${today()}"></label>
                <button type="button" id="wpr-add" class="wpr-btn">＋ Записать</button>
            </div>
            <div class="wpr-form"><label>🎯 Целевая цена (₴) — ниже неё хотелка подсветится<input id="wpr-t" type="number" min="0" inputmode="decimal" value="${target(it) || ''}" placeholder="например, 800"></label><button type="button" id="wpr-st" class="wpr-btn">Сохранить цель</button></div>
            <div class="wpr-hist">${rows}</div></div>`;
        document.body.appendChild(o);
        document.addEventListener('keydown', onKey);
        o.addEventListener('click', e => {
            if (e.target === o || e.target.closest('[data-close]')) { closeDialog(); return; }
            const del = e.target.closest('[data-del]');
            if (del) {
                const i = Number(del.dataset.del); it.priceHist.splice(i, 1);
                if (it.priceHist.length) it.price = it.priceHist[it.priceHist.length - 1].p;
                commit(); openDialog(id);
            }
        });
        const add = () => {
            const v = $('wpr-p').value; if (v === '' || !(Number(v) >= 0)) { $('wpr-p').focus(); return; }
            addPrice(it, v, $('wpr-d').value || today()); commit(); toast('Цена записана 📈', 'success'); openDialog(id);
        };
        $('wpr-add').onclick = add;
        $('wpr-p').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        $('wpr-st').onclick = () => {
            const v = Number($('wpr-t').value);
            if (v > 0) it.priceTarget = v; else delete it.priceTarget;
            commit(); toast(v > 0 ? 'Цель сохранена 🎯' : 'Цель убрана', 'success'); openDialog(id);
        };
        setTimeout(() => { const p = $('wpr-p'); p && p.focus(); }, 30);
    }

    /* ---- поле «целевая цена» в редакторе + запись истории при смене цены ---- */
    function mountModal() {
        const price = $('item-price'); if (!price || $('wpr-target-row')) return;
        const row = document.createElement('div'); row.id = 'wpr-target-row'; row.style.display = 'none';
        row.innerHTML = '<input id="wpr-target" type="number" min="0" inputmode="decimal" placeholder="🎯 Целевая цена (₴) — подсветим, когда станет не выше" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-cyan-500/50 text-sm">';
        price.parentElement.after(row);
        const om = window.openModal;
        if (typeof om === 'function') window.openModal = function (type, id) {
            const r = om.apply(this, arguments);
            const isW = $('edit-type').value === 'wishlists';
            row.style.display = isW ? '' : 'none';
            const it = isW && id != null ? wl().find(x => String(x.id) === String(id)) : null;
            $('wpr-target').value = it && target(it) ? target(it) : '';
            return r;
        };
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            if ($('edit-type').value !== 'wishlists') return si.apply(this, arguments);
            const editId = $('edit-id').value, tv = $('wpr-target').value;
            const old = editId ? wl().find(x => String(x.id) === String(editId)) : null;
            const oldPrice = old ? Number(old.price) || 0 : 0;
            const known = new Set(wl().map(x => x.id));
            const r = await si.apply(this, arguments);
            const it = editId ? wl().find(x => String(x.id) === String(editId)) : wl().find(x => !known.has(x.id));
            if (it) {
                const np = Number(it.price) || 0;
                if (!editId) { if (np > 0) it.priceHist = [{ d: today(), p: np }]; }
                else if (np !== oldPrice) { const keep = it.price; it.price = oldPrice; addPrice(it, np, today()); it.price = keep; }
                if (Number(tv) > 0) it.priceTarget = Number(tv); else delete it.priceTarget;
                commit();
            }
            return r;
        };
    }

    function mount() {
        const css = document.createElement('style');
        css.textContent = '.wpr-chip{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:center;width:100%;margin:2px 0 6px;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:700;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#d1d5db;cursor:pointer}'
            + '.wpr-chip:hover{border-color:rgba(168,85,247,.6)}.wpr-chip.is-ok{background:rgba(34,197,94,.16);border-color:rgba(34,197,94,.55)}'
            + '.wpr-dn,.wpr-ok{color:#4ade80}.wpr-up{color:#f87171}.wpr-t{color:#fbbf24}.wpr-ghost{color:#9ca3af;font-weight:600}'
            + '.wpr-banner{margin:0 0 14px;padding:10px 14px;border-radius:14px;font-size:13px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.35);color:#d1fae5}'
            + '.wpr-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
            + '.wpr-box{width:100%;max-width:440px;max-height:90vh;overflow:auto;padding:20px;border-radius:22px;background:#12121c;border:1px solid rgba(255,255,255,.12);color:#fff}'
            + '.wpr-top{display:flex;justify-content:space-between;gap:10px}.wpr-ttl{font-weight:800;font-size:17px}.wpr-sub{color:#9ca3af;font-size:13px;margin-top:2px}'
            + '.wpr-x{width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);color:#fff}'
            + '.wpr-spark{width:100%;height:60px;margin:12px 0 4px;background:rgba(255,255,255,.03);border-radius:12px}'
            + '.wpr-form{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:12px}.wpr-form label{flex:1 1 130px;min-width:0;font-size:11px;color:#9ca3af;display:flex;flex-direction:column;gap:4px}'
            + '.wpr-form input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px 10px;color:#fff;font-size:14px;min-width:0}'
            + '.wpr-btn{flex:1 1 100%;padding:10px 12px;border-radius:10px;background:rgba(168,85,247,.25);border:1px solid rgba(168,85,247,.55);color:#f3e8ff;font-weight:700;font-size:12px;white-space:nowrap}'
            + '.wpr-hist{margin-top:14px;display:flex;flex-direction:column;gap:4px}.wpr-hr{display:grid;grid-template-columns:96px 1fr auto 28px;gap:8px;align-items:center;font-size:13px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.04)}'
            + '.wpr-hr span:first-child{color:#9ca3af}.wpr-hr button{color:#f87171;font-size:12px}.wpr-empty{color:#9ca3af;font-size:12px;line-height:1.5}';
        document.head.appendChild(css);
        mountModal();
        const grid = $('wishlist-grid'); if (!grid) return;
        let raf = 0;
        new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(decorate); }).observe(grid, { childList: true, subtree: true });
        decorate();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
} catch (err) { console.error('[MIRVEL] 63-wish-price.js', err); }

;/* 64-showcase.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const KEY = 'mh_showcase_opts';
    const SECTIONS = [
        { k: 'cds', n: 'CD', e: '💿' }, { k: 'vinyls', n: 'Винил', e: '💽' },
        { k: 'games', n: 'Игры', e: '🎮' }, { k: 'wishlists', n: 'Желаемое', e: '🎁' }
    ];
    const DEF = { secs: { cds: true, vinyls: true, games: true, wishlists: false }, title: '', sub: '', prices: false, notes: false, tracks: true, covers: true, size: 260 };
    let o = (() => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}'), {}); } catch (_) { return Object.assign({}, DEF); } })();
    o.secs = Object.assign({}, DEF.secs, o.secs || {});
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} };

    /* ---------- обложка → маленький JPEG ---------- */
    function thumb(src, size) {
        return new Promise(res => {
            if (!src) return res('');
            const im = new Image();
            if (!/^data:/i.test(src)) im.crossOrigin = 'anonymous';
            im.onload = () => {
                try {
                    const k = Math.min(1, size / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
                    const c = document.createElement('canvas'); c.width = w; c.height = h;
                    const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
                    res(c.toDataURL('image/jpeg', 0.72));
                } catch (_) { res(''); }
            };
            im.onerror = () => res('');
            im.src = src;
        });
    }

    /* ---------- что попадёт в файл ---------- */
    const hasText = v => v !== undefined && v !== null && String(v).trim() !== '';
    function fields(key, it) {
        const f = [], add = (k, v) => { if (hasText(v)) f.push([k, String(v)]); };
        if (key === 'games') { add('Платформа', it.platform); add('Разработчик', it.developer); add('Издатель', it.publisher); add('Издание', it.edition); add('Регион', it.region); if (it.digital) add('Формат', 'Цифровая'); }
        else if (key === 'wishlists') { add('Хочу', 'в списке желаемого'); }
        else { add('Лейбл', it.label); add('Версия', it.editionName); add('Дисков', it.discs); add('Формат', it.formatDetails); add('Состояние', it.condition); const p = it.phys || {}; add('Страна', p.country); add('Каталожный №', p.cat); add('Штрихкод', p.bar); }
        if (o.prices && Number(it.price) > 0) add('Цена', Math.round(Number(it.price)).toLocaleString('ru-RU') + ' ₴');
        return f;
    }
    async function collect(progress) {
        const out = [];
        const jobs = [];
        SECTIONS.filter(s => o.secs[s.k]).forEach(s => {
            const list = (data[s.k] || []).filter(it => it && !it.hidden);
            list.forEach(it => jobs.push([s, it]));
            out.push({ k: s.k, n: s.n, e: s.e, items: [] });
        });
        let done = 0;
        for (const [s, it] of jobs) {
            const sec = out.find(x => x.k === s.k);
            const rec = { t: it.title || '', a: it.artist || it.developer || '', y: it.year || '', r: Number(it.rating) || 0, f: fields(s.k, it) };
            if (key_isGame(s.k) && it.platform) rec.p = it.platform;
            if (o.covers) { const im = await thumb(it.img, o.size); if (im) rec.i = im; }
            if (o.notes && hasText(it.note)) rec.n = String(it.note).slice(0, 1500);
            if (o.tracks && Array.isArray(it.tracks) && it.tracks.length) rec.tr = it.tracks.slice(0, 120).map(t => t.sep ? { s: 1, t: t.t } : { t: t.t, d: t.d || '', r: Number(t.r) || 0, f: t.f ? 1 : 0 });
            if (o.prices && Number(it.price) > 0) rec.pr = Number(it.price);
            sec.items.push(rec);
            if (++done % 8 === 0) { progress && progress(done, jobs.length); await new Promise(r => setTimeout(r)); }
        }
        return out.filter(s => s.items.length);
    }
    const key_isGame = k => k === 'games';

    /* ---------- страница-витрина (этот код выполняется уже внутри showcase.html) ---------- */
    function viewer() {
        const D = JSON.parse(document.getElementById('d').textContent);
        const $ = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
        const root = document.getElementById('app');
        const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
        document.title = D.title;
        const head = $('header', 'hd');
        head.append($('h1', '', D.title));
        if (D.sub) head.append($('p', 'sub', D.sub));
        const stats = $('div', 'stats');
        D.secs.forEach(s => stats.append($('span', 'chip', s.e + ' ' + s.items.length + ' · ' + s.n)));
        const all = D.secs.reduce((a, s) => a.concat(s.items), []);
        const rated = all.filter(x => x.r > 0);
        if (rated.length) stats.append($('span', 'chip', '★ средняя ' + (rated.reduce((a, x) => a + x.r, 0) / rated.length).toFixed(1)));
        if (D.total) stats.append($('span', 'chip', '💰 ' + Math.round(D.total).toLocaleString('ru-RU') + ' ₴'));
        head.append(stats);
        const bar = $('div', 'bar'), tabs = $('div', 'tabs'), q = $('input', 'q'), sort = $('select', 'sort');
        q.type = 'search'; q.placeholder = 'Поиск…';
        [['t', 'По названию'], ['a', 'По исполнителю'], ['y', 'Сначала новые'], ['r', 'По оценке']].forEach(p => { const op = $('option', '', p[1]); op.value = p[0]; sort.append(op); });
        bar.append(tabs, q, sort);
        const grid = $('main', 'grid'); const foot = $('footer', 'ft', 'Витрина создана в MIRVEL HUB · ' + D.date);
        root.append(head, bar, grid, foot);
        let cur = 0;
        const buildTabs = () => { tabs.textContent = ''; D.secs.forEach((s, i) => { const b = $('button', 'tab' + (i === cur ? ' on' : ''), s.e + ' ' + s.n); b.onclick = () => { cur = i; buildTabs(); draw(); }; tabs.append(b); }); };
        const norm = s => String(s || '').toLowerCase();
        function draw() {
            const s = D.secs[cur]; if (!s) return;
            const k = sort.value, term = norm(q.value);
            let list = s.items.filter(x => !term || norm(x.t + ' ' + x.a + ' ' + x.y + ' ' + (x.tr || []).map(t => t.t).join(' ')).includes(term));
            list = list.slice().sort((a, b) => k === 'y' ? (Number(b.y) || 0) - (Number(a.y) || 0) : k === 'r' ? b.r - a.r : String(a[k] || '').localeCompare(String(b[k] || ''), 'ru'));
            grid.textContent = '';
            if (!list.length) grid.append($('p', 'empty', 'Ничего не найдено'));
            list.forEach(x => {
                const c = $('button', 'card');
                const cv = $('div', 'cv'); if (x.i) { const im = $('img'); im.src = x.i; im.alt = ''; im.loading = 'lazy'; cv.append(im); } else cv.append($('span', '', (x.t || '?').trim().charAt(0).toUpperCase()));
                c.append(cv, $('div', 'ct', x.t), $('div', 'ca', [x.a, x.y].filter(Boolean).join(' · ')));
                if (x.r) c.append($('div', 'cr', stars(x.r)));
                c.onclick = () => open(x);
                grid.append(c);
            });
        }
        function open(x) {
            const ov = $('div', 'ov'), bx = $('div', 'bx');
            const close = () => { ov.remove(); document.removeEventListener('keydown', esc); };
            const esc = e => { if (e.key === 'Escape') close(); };
            document.addEventListener('keydown', esc);
            ov.onclick = e => { if (e.target === ov) close(); };
            const x2 = $('button', 'x', '✕'); x2.onclick = close;
            const top = $('div', 'dtop');
            if (x.i) { const im = $('img'); im.src = x.i; im.alt = ''; top.append(im); }
            const tx = $('div', 'dtx'); tx.append($('h2', '', x.t)); if (x.a) tx.append($('div', 'ca', x.a + (x.y ? ' · ' + x.y : ''))); if (x.r) tx.append($('div', 'cr', stars(x.r)));
            (x.f || []).forEach(p => { const r = $('div', 'row'); r.append($('span', '', p[0]), $('b', '', p[1])); tx.append(r); });
            top.append(tx); bx.append(x2, top);
            if (x.n) { bx.append($('h3', '', 'Заметка'), $('p', 'note', x.n)); }
            if (x.tr && x.tr.length) {
                bx.append($('h3', '', 'Треклист'));
                const ol = $('div', 'tl'); let n = 0;
                x.tr.forEach(t => { if (t.s) { ol.append($('div', 'ts', t.t)); return; } const r = $('div', 'tr'); r.append($('span', 'tn', ++n), $('span', 'tt', (t.f ? '♥ ' : '') + t.t), $('span', 'tr2', t.r ? stars(t.r) : ''), $('span', 'td', t.d)); ol.append(r); });
                bx.append(ol);
            }
            ov.append(bx); document.body.append(ov);
        }
        q.oninput = draw; sort.onchange = draw;
        buildTabs(); draw();
    }

    const CSS = ':root{color-scheme:dark;--a:#a855f7;--b:#06b6d4}*{box-sizing:border-box}body{margin:0;background:#0a0a14;color:#f3f4f6;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}'
        + '#app{max-width:1200px;margin:0 auto;padding:28px 16px 40px}.hd h1{margin:0;font-size:clamp(26px,5vw,44px);font-weight:900;background:linear-gradient(90deg,var(--a),var(--b));-webkit-background-clip:text;background-clip:text;color:transparent}'
        + '.sub{margin:6px 0 0;color:#9ca3af;font-size:15px}.stats{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.chip{padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-size:12px;font-weight:700}'
        + '.bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;position:sticky;top:0;z-index:5;background:rgba(10,10,20,.92);backdrop-filter:blur(8px);padding:10px 0;margin-bottom:10px}.tabs{display:flex;gap:6px;flex-wrap:wrap}'
        + '.tab{padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#d1d5db;font-weight:700;cursor:pointer;font-size:13px}.tab.on{background:rgba(168,85,247,.3);border-color:var(--a);color:#fff}'
        + '.q,.sort{padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:13px}.q{flex:1;min-width:140px}.sort option{background:#12121c}'
        + '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}.card{text-align:left;padding:0 0 10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:inherit;cursor:pointer;overflow:hidden;transition:transform .15s,border-color .15s}'
        + '.card:hover,.card:focus-visible{transform:translateY(-3px);border-color:var(--a);outline:none}.cv{aspect-ratio:1;background:linear-gradient(135deg,#1a1230,#0d0d14);display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:900;color:#4b5563}.cv img{width:100%;height:100%;object-fit:cover;display:block}'
        + '.ct{padding:8px 10px 0;font-weight:800;font-size:13px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.ca{padding:2px 10px 0;color:#9ca3af;font-size:12px}.cr{padding:2px 10px 0;color:#fbbf24;font-size:12px;letter-spacing:1px}'
        + '.empty{grid-column:1/-1;color:#9ca3af;text-align:center;padding:40px 0}.ft{margin-top:36px;text-align:center;color:#6b7280;font-size:12px}'
        + '.ov{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.7);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px}.bx{position:relative;width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:20px;border-radius:20px;background:#12121c;border:1px solid rgba(255,255,255,.12)}'
        + '.x{position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);border:0;color:#fff;cursor:pointer}.dtop{display:flex;gap:16px;flex-wrap:wrap}.dtop img{width:160px;height:160px;object-fit:cover;border-radius:14px}.dtx{flex:1;min-width:180px;padding-right:30px}.dtx h2{margin:0 0 4px;font-size:20px}'
        + '.row{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px}.row span{color:#9ca3af}h3{margin:18px 0 8px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#9ca3af}.note{white-space:pre-wrap;color:#d1d5db}'
        + '.tl{display:flex;flex-direction:column;gap:2px}.ts{margin-top:8px;font-weight:800;color:var(--b);font-size:12px}.tr{display:grid;grid-template-columns:26px 1fr auto 44px;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,.03);font-size:13px}.tn,.td{color:#6b7280}.tr2{color:#fbbf24;font-size:11px}.td{text-align:right}'
        + '@media(max-width:520px){.grid{grid-template-columns:repeat(2,1fr)}.tr{grid-template-columns:22px 1fr 44px}.tr2{display:none}}';

    function esc2(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function buildHtml(secs) {
        const total = o.prices ? secs.reduce((a, s) => a + s.items.reduce((b, x) => b + (x.pr || 0), 0), 0) : 0;
        const title = o.title.trim() || ((data.name ? data.name + ' — ' : '') + 'коллекция');
        const payload = { title, sub: o.sub.trim(), secs, total, date: new Date().toLocaleDateString('ru-RU') };
        const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(new RegExp('\\u2028', 'g'), '\\u2028').replace(new RegExp('\\u2029', 'g'), '\\u2029');
        return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">'
            + '<title>' + esc2(title) + '</title><style>' + CSS + '</style></head><body><div id="app"></div>'
            + '<script id="d" type="application/json">' + json + '<\/script><script>(' + viewer.toString() + ')();<\/script></body></html>';
    }

    /* ---------- окно настроек ---------- */
    function closeDlg() { const d = $('sc-dlg'); if (d) d.remove(); }
    function openDlg(pre) {
        closeDlg();
        if (pre && o.secs.hasOwnProperty(pre)) { /* открыли с конкретной страницы — раздел точно включён */ o.secs[pre] = true; }
        const counts = {}; SECTIONS.forEach(s => counts[s.k] = (data[s.k] || []).filter(x => x && !x.hidden).length);
        const d = document.createElement('div'); d.id = 'sc-dlg'; d.className = 'sc-ov';
        d.innerHTML = `<div class="sc-box" role="dialog" aria-modal="true" aria-label="Витрина">
            <div class="sc-top"><b>🌐 Публичная витрина</b><button type="button" class="sc-x" data-x>✕</button></div>
            <p class="sc-p">Соберу один файл <b>showcase.html</b> — страницу только для просмотра. Залей на хостинг или отправь другу. Ничего лишнего: решаешь ты.</p>
            <div class="sc-g">${SECTIONS.map(s => `<label class="sc-c"><input type="checkbox" data-sec="${s.k}" ${o.secs[s.k] ? 'checked' : ''}> ${s.e} ${s.n} <i>${counts[s.k]}</i></label>`).join('')}</div>
            <input id="sc-title" class="sc-i" placeholder="Заголовок (например, «Коллекция Mirvel»)" value="${esc2(o.title)}">
            <input id="sc-sub" class="sc-i" placeholder="Подпись (необязательно)" value="${esc2(o.sub)}">
            <div class="sc-g">
              <label class="sc-c"><input type="checkbox" id="sc-tracks" ${o.tracks ? 'checked' : ''}> Треклисты</label>
              <label class="sc-c"><input type="checkbox" id="sc-prices" ${o.prices ? 'checked' : ''}> Цены и сумма трат</label>
              <label class="sc-c"><input type="checkbox" id="sc-notes" ${o.notes ? 'checked' : ''}> Мои заметки</label>
              <label class="sc-c"><input type="checkbox" id="sc-covers" ${o.covers ? 'checked' : ''}> Обложки</label>
            </div>
            <label class="sc-l">Размер обложек <select id="sc-size" class="sc-i"><option value="180">маленькие (файл легче)</option><option value="260">средние</option><option value="400">крупные</option></select></label>
            <p class="sc-warn">🔒 Цены, заметки и скрытые игры по умолчанию не публикуются. Файл станет доступен всем, у кого есть ссылка.</p>
            <div id="sc-st" class="sc-st"></div>
            <div class="sc-r"><button type="button" class="sc-b" id="sc-prev">👁 Предпросмотр</button><button type="button" class="sc-b sc-main" id="sc-dl">⬇ Скачать showcase.html</button></div></div>`;
        document.body.appendChild(d);
        $('sc-size').value = String(o.size);
        d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) closeDlg(); });
        const read = () => {
            d.querySelectorAll('[data-sec]').forEach(c => o.secs[c.dataset.sec] = c.checked);
            o.title = $('sc-title').value; o.sub = $('sc-sub').value; o.tracks = $('sc-tracks').checked; o.prices = $('sc-prices').checked;
            o.notes = $('sc-notes').checked; o.covers = $('sc-covers').checked; o.size = Number($('sc-size').value) || 260; save();
        };
        const go = async mode => {
            read();
            if (!SECTIONS.some(s => o.secs[s.k] && counts[s.k])) { $('sc-st').textContent = 'Выбери хотя бы один непустой раздел'; return; }
            const btns = d.querySelectorAll('.sc-b'); btns.forEach(b => b.disabled = true);
            $('sc-st').textContent = '⏳ Собираю…';
            try {
                const secs = await collect((n, t) => { $('sc-st').textContent = `⏳ Готовлю обложки: ${n} из ${t}…`; });
                const html = buildHtml(secs);
                const mb = (html.length / 1048576).toFixed(1);
                if (mode === 'dl') { downloadFile('showcase.html', html, 'text/html'); $('sc-st').textContent = `✅ Готово: showcase.html, ${mb} МБ. Залей его на хостинг как обычный файл.`; }
                else { const u = URL.createObjectURL(new Blob([html], { type: 'text/html' })); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); $('sc-st').textContent = `Предпросмотр открыт (${mb} МБ).`; }
            } catch (e) { $('sc-st').textContent = 'Не получилось собрать: ' + (e && e.message || e); }
            btns.forEach(b => b.disabled = false);
        };
        $('sc-dl').onclick = () => go('dl'); $('sc-prev').onclick = () => go('prev');
    }
    window.openShowcase = openDlg;

    /* ---------- кнопки ---------- */
    function addButtons() {
        ['cds', 'vinyls', 'games'].forEach(key => {
            const bar = document.querySelector(`#${key} > div:first-child > div:last-child`);
            if (!bar || bar.querySelector('[data-showcase]')) return;
            const b = document.createElement('button'); b.type = 'button'; b.dataset.showcase = key;
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.title = 'Страница-витрина для просмотра: один файл showcase.html'; b.textContent = '🌐 Витрина';
            b.addEventListener('click', () => openDlg(key));
            const share = bar.querySelector('[data-share-col]');
            if (share) share.after(b); else bar.insertBefore(b, bar.firstChild);
        });
    }
    const css = document.createElement('style');
    css.textContent = '.sc-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
        + '.sc-box{width:100%;max-width:460px;max-height:92vh;overflow:auto;padding:20px;border-radius:22px;background:#12121c;border:1px solid rgba(255,255,255,.12);color:#fff;display:flex;flex-direction:column;gap:10px}'
        + '.sc-top{display:flex;justify-content:space-between;align-items:center;font-size:17px}.sc-x{width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);color:#fff}.sc-p{margin:0;color:#9ca3af;font-size:12px;line-height:1.5}'
        + '.sc-g{display:grid;grid-template-columns:1fr 1fr;gap:6px}.sc-c{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:13px;cursor:pointer}.sc-c i{margin-left:auto;font-style:normal;color:#9ca3af;font-size:11px}'
        + '.sc-i{width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px 12px;color:#fff;font-size:13px}.sc-i option{background:#12121c}.sc-l{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#9ca3af}'
        + '.sc-warn{margin:0;padding:8px 10px;border-radius:10px;background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.3);color:#fde68a;font-size:11px;line-height:1.5}.sc-st{min-height:16px;font-size:12px;color:#9ca3af}'
        + '.sc-r{display:flex;gap:8px;flex-wrap:wrap}.sc-b{flex:1 1 140px;padding:11px 12px;border-radius:12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;font-weight:700;font-size:13px}.sc-b.sc-main{background:rgba(168,85,247,.3);border-color:rgba(168,85,247,.7)}.sc-b:disabled{opacity:.5;cursor:wait}';
    document.head.appendChild(css);

    const base = typeof renderAll === 'function' ? renderAll : null;
    if (base) renderAll = function () { base(); addButtons(); };
    addButtons();
})();
} catch (err) { console.error('[MIRVEL] 64-showcase.js', err); }

;/* 65-auto-backup.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const DAY = 864e5;
    const MIN_ITEMS = 10;                 // меньше — копировать нечего
    const KEEP = 5;                       // сколько файлов держим в папке
    const PREFIX = 'mirvel_auto_';
    const DB = 'mirvel_hub_backup', ST = 'h', HK = 'dir';
    const FS = typeof window.showDirectoryPicker === 'function';
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const esc2 = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    let busy = false;

    /* ---------- настройки ---------- */
    const cfg = () => Object.assign({ on: true, days: 7, snooze: 0, dir: '' },
        (data && data.autoBackup && typeof data.autoBackup === 'object' && !Array.isArray(data.autoBackup)) ? data.autoBackup : {});
    function setCfg(patch) {
        data.autoBackup = Object.assign(cfg(), patch);
        try { persistData(); } catch (_) {}
    }
    const itemCount = () => ['cds', 'vinyls', 'games', 'stuff', 'wishlists'].reduce((n, k) => n + (Array.isArray(data[k]) ? data[k].length : 0), 0);
    const fmt = ts => new Date(ts).toLocaleString((window.mirvelLocale ? mirvelLocale() : 'ru-RU'), { dateStyle: 'medium', timeStyle: 'short' });

    /* ---------- папка (handle) в IndexedDB ---------- */
    const openDb = () => new Promise((res, rej) => {
        if (!('indexedDB' in window)) return rej(new Error('no idb'));
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(ST);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
    async function getDir() {
        if (!FS) return null;
        try {
            const db = await openDb();
            return await new Promise((res, rej) => { const q = db.transaction(ST).objectStore(ST).get(HK); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); });
        } catch (_) { return null; }
    }
    async function putDir(handle) {
        try {
            const db = await openDb();
            await new Promise((res, rej) => {
                const tx = db.transaction(ST, 'readwrite');
                if (handle) tx.objectStore(ST).put(handle, HK); else tx.objectStore(ST).delete(HK);
                tx.oncomplete = res; tx.onerror = () => rej(tx.error);
            });
            return true;
        } catch (_) { return false; }
    }
    async function hasAccess(dir, ask) {
        const o = { mode: 'readwrite' };
        try {
            if ((await dir.queryPermission(o)) === 'granted') return true;
            if (ask) return (await dir.requestPermission(o)) === 'granted';
        } catch (_) {}
        return false;
    }

    /* ---------- запись копии ---------- */
    const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`; };
    async function writeToDir(dir) {
        const prevLast = data.lastBackup;
        data.lastBackup = Date.now();                       // чтобы это время уже лежало внутри файла
        try {
            const fh = await dir.getFileHandle(`${PREFIX}${stamp()}.json`, { create: true });
            const w = await fh.createWritable();
            await w.write(JSON.stringify(data));
            await w.close();
        } catch (e) { data.lastBackup = prevLast; throw e; }
        try {                                               // оставляем KEEP последних, трогаем только свои файлы
            const names = [];
            for await (const [n, h] of dir.entries()) if (h.kind === 'file' && n.startsWith(PREFIX) && n.endsWith('.json')) names.push(n);
            names.sort();
            while (names.length > KEEP) await dir.removeEntry(names.shift());
        } catch (_) {}
        persistData();
    }

    /** manual = true, когда это клик пользователя (можно показывать диалоги доступа) */
    async function run(manual) {
        if (busy) return;
        busy = true;
        try {
            const dir = await getDir();
            if (dir && await hasAccess(dir, manual)) {
                try {
                    await writeToDir(dir);
                    hideBanner();
                    toast(`Авто-бэкап сохранён в папку «${esc2(dir.name)}» 🛟`, 'success');
                } catch (e) {
                    console.warn('[MIRVEL] авто-бэкап: не записалось', e);
                    toast('Не удалось записать в папку — скачиваю файл вместо этого', 'error');
                    if (manual) window.exportData(); else showBanner('dl');
                }
            } else if (manual) {
                window.exportData();                         // нет папки / отказали в доступе — обычное скачивание
                hideBanner();
            } else {
                showBanner(dir ? 'perm' : 'dl', dir && dir.name);
            }
        } finally { busy = false; refresh(); }
    }

    /* ---------- когда пора ---------- */
    function isDue() {
        const c = cfg();
        if (!c.on || itemCount() < MIN_ITEMS || Date.now() < (Number(c.snooze) || 0)) return false;
        return Date.now() - (Number(data.lastBackup) || 0) >= c.days * DAY;
    }
    function check() {
        try { if (!isDue() || document.visibilityState !== 'visible' || $('ab-banner')) return; } catch (_) { return; }
        run(false);
    }

    /* ---------- карточка-напоминание ---------- */
    function css() {
        if ($('ab-style')) return;
        const s = document.createElement('style'); s.id = 'ab-style';
        s.textContent = `#ab-banner{position:fixed;right:14px;bottom:70px;z-index:60;max-width:330px;padding:14px 16px;border-radius:18px;background:rgba(18,18,26,.96);border:1px solid rgba(52,211,153,.35);box-shadow:0 12px 40px rgba(0,0,0,.5);color:#e5e7eb;font:500 13px/1.4 system-ui,sans-serif}
#ab-banner b{display:block;font-size:14px;margin-bottom:4px}
#ab-banner .ab-row{display:flex;gap:8px;margin-top:10px}
#ab-banner button{flex:1;padding:8px 10px;border-radius:12px;font-weight:700;font-size:12px;cursor:pointer;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#e5e7eb}
#ab-banner button.ab-go{background:rgba(16,185,129,.35);border-color:rgba(52,211,153,.5);color:#d1fae5}
#ab-box select{background:#14141c;color:#e5e7eb}`;
        document.head.appendChild(s);
    }
    function hideBanner() { const b = $('ab-banner'); if (b) b.remove(); }
    function showBanner(kind, dirName) {
        if ($('ab-banner')) return;
        css();
        const last = Number(data.lastBackup) || 0;
        const ago = last ? `Последняя копия — ${Math.max(1, Math.round((Date.now() - last) / DAY))} дн. назад.` : 'Копию ещё ни разу не делали.';
        const b = document.createElement('div');
        b.id = 'ab-banner';
        b.innerHTML = kind === 'perm'
            ? `<b>🛟 Пора сделать бэкап</b>${ago} Браузеру нужно подтвердить доступ к папке «${esc2(dirName || '')}».<div class="ab-row"><button type="button" class="ab-go" data-ab="go">Сохранить в папку</button><button type="button" data-ab="later">Позже</button></div>`
            : `<b>🛟 Пора сделать бэкап</b>${ago} Данные лежат только в этом браузере.<div class="ab-row"><button type="button" class="ab-go" data-ab="go">Скачать .json</button><button type="button" data-ab="later">Позже</button></div>`;
        b.addEventListener('click', e => {
            const t = e.target.closest('[data-ab]'); if (!t) return;
            if (t.dataset.ab === 'go') run(true);
            else { setCfg({ snooze: Date.now() + DAY }); hideBanner(); }
        });
        document.body.appendChild(b);
    }

    /* ---------- блок в «Настройках» ---------- */
    function build() {
        if ($('ab-box')) return;
        const card = $('last-backup-text') && $('last-backup-text').closest('.glass');
        if (!card) return;
        css();
        const box = document.createElement('div');
        box.id = 'ab-box';
        box.className = 'pt-4 mt-1 border-t border-white/10 space-y-3';
        box.innerHTML = `<p class="text-xs font-black text-emerald-400 uppercase tracking-widest">🛟 Авто-бэкап</p>
            <label class="flex items-center justify-between gap-3 text-xs text-gray-300"><span>Делать копию сам / напоминать</span><input type="checkbox" id="ab-on" class="w-4 h-4"></label>
            <div class="flex items-center justify-between gap-3 text-xs text-gray-300"><span>Как часто</span>
                <select id="ab-days" class="border border-white/10 rounded-lg px-2 py-1">
                    <option value="1">каждый день</option><option value="3">раз в 3 дня</option><option value="7">раз в неделю</option>
                    <option value="14">раз в 2 недели</option><option value="30">раз в месяц</option></select></div>
            <div id="ab-dir-row" class="space-y-2"></div>
            <p id="ab-info" class="text-[11px] text-gray-500"></p>
            <button type="button" id="ab-now" class="w-full py-2.5 rounded-xl text-xs font-bold transition" style="background:rgba(16,185,129,.18);border:1px solid rgba(52,211,153,.35);color:#6ee7b7">🛟 Сделать бэкап сейчас</button>`;
        card.appendChild(box);
        $('ab-on').onchange = e => { setCfg({ on: e.target.checked }); if (e.target.checked) check(); else hideBanner(); refresh(); };
        $('ab-days').onchange = e => { setCfg({ days: Number(e.target.value) || 7, snooze: 0 }); refresh(); check(); };
        $('ab-now').onclick = () => run(true);
        $('ab-dir-row').addEventListener('click', async e => {
            const t = e.target.closest('[data-abdir]'); if (!t) return;
            if (t.dataset.abdir === 'forget') { await putDir(null); setCfg({ dir: '' }); toast('Папка отвязана — дальше будет напоминание со скачиванием'); refresh(); return; }
            try {
                const dir = await window.showDirectoryPicker({ id: 'mirvel-backup', mode: 'readwrite' });
                if (!(await putDir(dir))) throw new Error('не удалось запомнить папку');
                setCfg({ dir: dir.name, snooze: 0 });
                toast(`Папка «${esc2(dir.name)}» выбрана ✅`, 'success');
                await run(true);                              // сразу проверяем, что запись работает
            } catch (err) {
                if (err && err.name !== 'AbortError') toast('Не удалось выбрать папку: ' + esc2(err.message || err), 'error');
            }
            refresh();
        });
        refresh();
    }

    function refresh() {
        const box = $('ab-box'); if (!box) return;
        const c = cfg();
        $('ab-on').checked = !!c.on;
        $('ab-days').value = String(c.days);
        $('ab-days').disabled = !c.on;
        const row = $('ab-dir-row');
        if (!FS) {
            row.innerHTML = '<p class="text-[11px] text-gray-500">Этот браузер не умеет сам писать в папку (так умеют Chrome / Edge / Opera на компьютере). Вместо этого придёт напоминание и кнопка «Скачать».</p>';
        } else if (c.dir) {
            row.innerHTML = `<p class="text-[11px] text-emerald-300">📁 Папка: «${esc2(c.dir)}» — копии кладутся туда сами (хранятся ${KEEP} последних).</p>
                <button type="button" data-abdir="pick" class="w-full bg-white/5 border border-white/10 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition">📁 Другая папка</button>
                <button type="button" data-abdir="forget" class="w-full bg-white/5 border border-white/10 py-2 rounded-xl text-xs font-bold text-gray-400 hover:bg-white/10 transition">Не сохранять в папку</button>`;
        } else {
            row.innerHTML = `<button type="button" data-abdir="pick" class="w-full bg-white/5 border border-white/10 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 transition">📁 Выбрать папку для авто-копий</button>
                <p class="text-[11px] text-gray-500">Выберите папку, которую синхронизирует Google Drive / Dropbox / OneDrive — копия окажется и в облаке. Chrome не пускает в корень диска и системные папки («Документы», «Загрузки») — создайте внутри них свою подпапку.</p>`;
        }
        const last = Number(data.lastBackup) || 0;
        let info = last ? `Последняя копия: ${fmt(last)}. ` : 'Копию ещё не делали. ';
        if (!c.on) info += 'Авто-бэкап выключен.';
        else if (itemCount() < MIN_ITEMS) info += `Включится, когда в коллекции будет хотя бы ${MIN_ITEMS} записей.`;
        else {
            const left = Math.ceil((last + c.days * DAY - Date.now()) / DAY);
            info += (!last || left <= 0) ? 'Пора — следующая копия сделается при ближайшей проверке.' : `Следующая — примерно через ${left} дн.`;
        }
        $('ab-info').textContent = info;
    }

    /* ---------- запуск ---------- */
    const baseRender = typeof renderAll === 'function' ? renderAll : null;
    if (baseRender) renderAll = function () { baseRender.apply(this, arguments); try { build(); refresh(); } catch (_) {} };
    window.runAutoBackup = () => run(true);

    function start() {
        try { build(); } catch (_) {}
        setTimeout(check, 4000);
        setInterval(check, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(check, 1500); });
    }
    if (window.MirvelStore && !MirvelStore.booting) start();
    else document.addEventListener('mirvel-ready', start, { once: true });
})();
} catch (err) { console.error('[MIRVEL] 65-auto-backup.js', err); }

;/* 66-mobile.js */
try {
(() => {
    'use strict';
    const OV = '[id="modal"], [id$="-modal"]';
    const PANEL = '[id="modal"] > .glass, [id$="-modal"] > .glass';
    const mq = window.matchMedia('(max-width: 640px)');
    const phone = () => mq.matches;
    const openOv = () => [...document.querySelectorAll(OV)].filter(m => !m.classList.contains('hidden'));
    const zOf = el => parseInt(getComputedStyle(el).zIndex, 10) || 0;
    const topOv = () => openOv().reduce((a, b) => (!a || zOf(b) >= zOf(a) ? b : a), null);

    /* ---------- Кнопка «Назад» ----------
       Пока открыто окно, в историю кладётся одна «заглушка». «Назад» её снимает — и мы закрываем верхнее окно.
       Если окно закрыли крестиком / тапом по фону — заглушка убирается обратно, чтобы «Назад» вёл себя как раньше. */
    const MARK = 'mhSheet';
    let pushed = false, skip = 0, queued = false;

    function sync() {
        queued = false;
        const any = phone() && openOv().length > 0;
        if (any && !pushed) {
            try { history.pushState({ [MARK]: 1 }, '', location.href); pushed = true; } catch (e) { /* file:// и т. п. */ }
        } else if (!any && pushed) {
            pushed = false;
            // если за это время страница уже сменила запись (переход по разделу) — историю не трогаем
            if (history.state && history.state[MARK]) { skip++; history.back(); }
        }
    }
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
    new MutationObserver(queue).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });

    window.addEventListener('popstate', () => {
        if (skip > 0) { skip--; return; }      // это наш собственный history.back() после закрытия окна
        if (!pushed) return;                   // обычная навигация по разделам — не наше дело
        pushed = false;
        const t = topOv();
        if (t) t.classList.add('hidden');
        queue();                               // осталось ещё окно — заглушка встанет заново
    });

    /* ---------- Свайп вниз за ручку ---------- */
    let drag = null;
    const clean = p => { p.classList.remove('mh-sheet-drag', 'mh-sheet-snap'); p.style.transform = ''; };

    document.addEventListener('touchstart', e => {
        drag = null;
        if (!phone() || e.touches.length !== 1 || !(e.target instanceof Element)) return;
        const panel = e.target.closest(PANEL);
        if (!panel || panel.parentElement.classList.contains('hidden')) return;
        if (panel.scrollTop > 2) return;                              // ручка видна только в самом верху
        const y = e.touches[0].clientY;
        if (y - panel.getBoundingClientRect().top > 40) return;       // тянуть можно только за верхнюю полоску
        drag = { panel, ov: panel.parentElement, y0: y, dy: 0, t0: e.timeStamp, on: false };
    }, { passive: true });

    document.addEventListener('touchmove', e => {
        if (!drag) return;
        const dy = e.touches[0].clientY - drag.y0;
        if (!drag.on) {
            if (dy < -6) { drag = null; return; }
            if (dy < 6) return;
            drag.on = true;
            drag.panel.classList.remove('mh-sheet-snap');
            drag.panel.classList.add('mh-sheet-drag');
        }
        drag.dy = Math.max(0, dy);
        drag.panel.style.transform = `translateY(${drag.dy}px)`;
        if (e.cancelable) e.preventDefault();
    }, { passive: false });

    function end(e) {
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.on) return;
        const speed = d.dy / Math.max(1, e.timeStamp - d.t0);        // px/мс
        d.panel.classList.remove('mh-sheet-drag');
        d.panel.classList.add('mh-sheet-snap');
        if (e.type !== 'touchcancel' && (d.dy > 110 || (d.dy > 50 && speed > 0.5))) {
            d.panel.style.transform = 'translateY(100%)';
            setTimeout(() => { d.ov.classList.add('hidden'); clean(d.panel); }, 210);
        } else {
            d.panel.style.transform = '';
            setTimeout(() => clean(d.panel), 240);
        }
    }
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
})();
} catch (err) { console.error('[MIRVEL] 66-mobile.js', err); }

;/* 67-lazy-lists.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const GRIDS = ['cd-grid', 'vinyl-grid', 'games-grid', 'stuff-grid', 'wishlist-grid'];
    const DEF = { on: true, size: 30 };
    const SIZES = [30, 60, 100, 0];
    const commit = () => { try { persistData(); } catch (_) {} };
    const prefs = () => {
        const p = (typeof data !== 'undefined' && data) ? (data.lazyLists && typeof data.lazyLists === 'object' ? data.lazyLists : (data.lazyLists = {})) : {};
        if (typeof p.on !== 'boolean') p.on = DEF.on;
        if (!SIZES.includes(p.size)) p.size = DEF.size;
        return p;
    };

    const css = document.createElement('style');
    css.textContent = `
    [data-lz]{display:none!important}
    .lz-more{display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 0 34px;color:#9ca3af;font-size:12px;font-weight:700}
    .lz-more button{font-size:13px;font-weight:800;color:#fff;padding:10px 22px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);cursor:pointer;transition:background .2s,transform .2s}
    .lz-more button:hover{background:rgba(255,255,255,.14);transform:translateY(-1px)}
    #ui-custom-card .lz-sel{background:rgba(255,255,255,.07);color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:7px 10px;font-size:13px;font-weight:700;max-width:100%}
    #ui-custom-card .lz-sel option{background:#15151c;color:#fff}
    `;
    document.head.appendChild(css);

    const isCard = el => !!(el.dataset && (el.dataset.gid || el.dataset.mid));
    const counted = (c, g) => !c.hidden && c.style.display !== 'none' && !c.classList.contains('hidden')
        && !c.hasAttribute('data-wlc') && !c.hasAttribute('data-hs-gone')
        && !(g.classList.contains('wp-only') && !c.classList.contains('wp-in'));
    const st = {};          // id сетки → { limit, sig, sentinel, io, mo }
    let busy = false;

    function sigOf(cards) { return cards.slice(0, 6).map(c => c.dataset.gid || c.dataset.mid).join('|'); }

    // При замене сетки удалённые элементы вместе с отложенной отрисовкой освобождаются сборщиком мусора.
    const builders = new WeakMap();
    const wishlistDisplay = new WeakMap();

    // Списки сохраняют все строки для клавиатуры и поиска. Встроенные фото больших списков
    // передаём браузеру по мере приближения к экрану, без изменения самих изображений.
    const batches = new WeakMap();
    function imageBatch(root, total) {
        batches.get(root)?.disconnect();
        batches.delete(root);
        const p = prefs();
        if (!p.on || !p.size || total <= p.size || !window.IntersectionObserver) return null;
        const pending = new Map();
        function load(row) {
            const entry = pending.get(row);
            if (!entry) return;
            observer.unobserve(row);
            pending.delete(row);
            entry.img.src = entry.src;
            if (!pending.size) batches.delete(root);
        }
        const observer = new IntersectionObserver(entries => {
            for (const e of entries) if (e.isIntersecting) load(e.target);
        }, { rootMargin: '900px 0px' });
        batches.set(root, {
            disconnect() { observer.disconnect(); pending.clear(); },
            flush() { for (const row of pending.keys()) load(row); }
        });
        return (row, img, src, index) => {
            if (index < p.size || !/^data:image\//i.test(src)) { img.src = src; return; }
            pending.set(row, { img, src });
            observer.observe(row);
        };
    }
    function flushImages() {
        document.querySelectorAll('.mh-list, #wishlist-grid').forEach(root => batches.get(root)?.flush());
    }
    window.addEventListener('beforeprint', flushImages);
    function defer(el, build) {
        el.setAttribute('data-lz', '1');
        el.setAttribute('data-pending-card', '');
        builders.set(el, build);
    }
    function apply(id) {
        const grid = $(id);
        if (!grid) return;
        apply0(id);
        if (id === 'games-grid') { window.mhFillGameImgs?.(grid); return; }
        if (id === 'wishlist-grid') return;
        const ready = grid.querySelectorAll('[data-pending-card]:not([data-lz])');
        if (!ready.length) return;
        ready.forEach(el => {
            const build = builders.get(el);
            if (!build) return;
            build();
            builders.delete(el);
            el.removeAttribute('data-pending-card');
        });
        if (id !== 'stuff-grid') document.dispatchEvent(new CustomEvent('mh-music-cards-ready', { detail: grid }));
        document.dispatchEvent(new CustomEvent('mh-more-cards', { detail: grid }));
    }

    /* Для отрисовки: сколько карточек показывать в первой порции (0 = без порций). Игры используют это, чтобы сразу
       создавать скрытые карточки лёгкими, а не строить все и потом прятать. Правила те же, что в apply(). */
    function plan(id, sig, total) {
        const p = prefs();
        if (!p.on || !p.size || !total || total <= p.size) return 0;
        const s = st[id] || (st[id] = { limit: 0, sig: '', sentinel: null, io: null, mo: null, mo2: null });
        if (!s.limit || sig !== s.sig) { s.limit = p.size; s.sig = sig; }
        if (s.limit < p.size) s.limit = p.size;
        return s.limit >= total ? 0 : s.limit;
    }

    function apply0(id) {
        const g = $(id);
        if (!g) return;
        const s = st[id] || (st[id] = { limit: 0, sig: '', sentinel: null, io: null, mo: null, mo2: null });
        const p = prefs();
        const kids = Array.from(g.children);
        if (id === 'wishlist-grid') kids.forEach(k => wishlistDisplay.set(k, k.style.display));
        busy = true;
        try {
            // counted() не зависит от data-lz. Изменяем только те элементы, которые перешли границу порции.
            const cards = p.on && p.size ? kids.filter(c => isCard(c) && counted(c, g)) : [];
            if (cards.length) {
                const sig = sigOf(cards);
                if (!s.limit || sig !== s.sig) { s.limit = p.size; s.sig = sig; }
                s.limit = Math.max(s.limit, p.size);
            }
            if (!cards.length || cards.length <= s.limit) {
                kids.forEach(k => { if (k.hasAttribute('data-lz')) k.removeAttribute('data-lz'); });
                drop(s);
                return;
            }
            let nextHidden = false, j = cards.length - 1;
            for (let i = kids.length - 1; i >= 0; i--) {
                const k = kids[i];
                let hide = nextHidden;
                if (k === cards[j]) { hide = nextHidden = j >= s.limit; j--; }
                else if (isCard(k)) hide = false;
                if (hide !== k.hasAttribute('data-lz')) {
                    if (hide) k.setAttribute('data-lz', '1'); else k.removeAttribute('data-lz');
                }
            }
            showSentinel(g, s, cards.length);
        } finally { busy = false; }
    }

    function drop(s) {
        if (s.sentinel) { s.io && s.io.disconnect(); s.sentinel.remove(); s.sentinel = null; s.io = null; }
    }

    function showSentinel(g, s, total) {
        if (!s.sentinel) {
            const d = document.createElement('div');
            d.className = 'lz-more';
            d.innerHTML = '<span class="lz-cnt"></span><button type="button">Показать ещё</button>';
            d.querySelector('button').onclick = () => more(g.id);
            g.insertAdjacentElement('afterend', d);
            s.sentinel = d;
            if ('IntersectionObserver' in window) {
                s.io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) more(g.id); }, { rootMargin: '0px 0px 1400px 0px' });
                s.io.observe(d);
            }
        }
        const label = s.sentinel.querySelector('.lz-cnt');
        const text = `Показано ${Math.min(s.limit, total)} из ${total}`;
        if (label.dataset.source !== text) { label.dataset.source = text; label.textContent = text; }
    }

    function more(id) {
        const s = st[id], p = prefs();
        if (!s || !s.sentinel) return;
        s.limit += p.size || 30;
        apply(id);
        // если полоска «Показать ещё» всё ещё близко к экрану — IntersectionObserver надо перезапустить, иначе событие не придёт
        if (s.io && s.sentinel) { s.io.unobserve(s.sentinel); s.io.observe(s.sentinel); }
    }

    // кто-то прокручивает к скрытой карточке (Ctrl+K, «Избранное», подсветка новой карточки) — раскрываем нужную порцию
    function reveal(el) {
        const card = el.closest && el.closest('[data-lz]');
        if (!card) return;
        const g = card.parentElement;
        if (!g || !st[g.id]) return;
        const cards = Array.from(g.children).filter(isCard);
        const idx = cards.indexOf(card);
        const s = st[g.id];
        if (idx >= 0) { s.limit = Math.max(s.limit, idx + 1 + 12); apply(g.id); }
        else { card.removeAttribute('data-lz'); }
    }
    const origScroll = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () {
        try { if (this.closest && this.closest('[data-lz]')) reveal(this); } catch (_) {}
        return origScroll.apply(this, arguments);
    };

    function watch(id) {
        const g = $(id);
        if (!g || (st[id] && st[id].mo)) return;
        const s = st[id] || (st[id] = { limit: 0, sig: '', sentinel: null, io: null, mo: null, mo2: null });
        s.mo = new MutationObserver(() => { if (!busy) apply(id); });
        s.mo.observe(g, { childList: true, attributes: true, attributeFilter: ['class'] });
        if (id === 'wishlist-grid') {   // группы сворачиваются / фильтры и «Только набор» меняют атрибуты карточек без перерисовки
            // Подсветка под мышью меняет --mx/--my на вложенных узлах. Она не меняет состав порции.
            s.mo2 = new MutationObserver(records => {
                if (!busy && records.some(r => r.target.parentElement === g &&
                    (r.attributeName !== 'style' || r.target.style.display !== wishlistDisplay.get(r.target)))) apply(id);
            });
            s.mo2.observe(g, { subtree: true, attributes: true, attributeFilter: ['data-wlc', 'style', 'class', 'hidden'] });
        }
        apply(id);
    }

    function applyAll() { GRIDS.forEach(id => { if (st[id]) apply(id); }); }

    /* ---------- настройки ---------- */
    function build() {
        const card = $('ui-custom-card');
        if (!card) return false;
        if ($('lz-on')) return true;
        const anchor = $('uc-reset');
        const box = document.createElement('div');
        box.className = 'space-y-4';
        box.innerHTML = `<label class="uc-sw"><span>Списки порциями<small>Сначала показываются первые карточки, остальные подгружаются при прокрутке — быстрее на большой коллекции</small></span><input type="checkbox" id="lz-on"></label>
            <div class="uc-row" id="lz-size-row"><div class="uc-lbl"><span>Размер порции</span></div>
                <select id="lz-size" class="lz-sel" aria-label="Размер порции"><option value="30">30 карточек</option><option value="60">60 карточек</option><option value="100">100 карточек</option><option value="0">Все сразу</option></select></div>`;
        if (anchor) anchor.insertAdjacentElement('beforebegin', box); else card.appendChild(box);
        const sync = () => { const p = prefs(); $('lz-on').checked = p.on; $('lz-size').value = String(p.size); $('lz-size-row').style.opacity = p.on ? '' : '.45'; };
        box.addEventListener('change', e => {
            const p = prefs();
            if (e.target.id === 'lz-on') p.on = e.target.checked;
            else if (e.target.id === 'lz-size') p.size = Number(e.target.value);
            else return;
            Object.values(st).forEach(s => { s.limit = 0; });
            if (!p.on || !p.size) flushImages();
            commit(); sync(); applyAll();
        });
        sync();
        return true;
    }

    function init() {
        prefs();
        GRIDS.forEach(watch);
        if (!build()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (build()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }
    document.addEventListener('mirvel-ready', init, { once: true });
    window.MirvelLazy = { apply: applyAll, reveal, plan, defer, imageBatch };
})();
} catch (err) { console.error('[MIRVEL] 67-lazy-lists.js', err); }

;/* 68-view-transitions.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const SUPPORTED = typeof document.startViewTransition === 'function';
    const commit = () => { try { persistData(); } catch (_) {} };
    const prefs = () => {
        const p = (typeof data !== 'undefined' && data) ? (data.vtPrefs && typeof data.vtPrefs === 'object' ? data.vtPrefs : (data.vtPrefs = {})) : {};
        if (typeof p.on !== 'boolean') p.on = true;
        return p;
    };
    const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
    const enabled = () => SUPPORTED && prefs().on && !reduced() && !(data.uiPrefs && data.uiPrefs.noAnim) && document.visibilityState === 'visible';

    const css = document.createElement('style');
    css.textContent = `
    ::view-transition-group(mh-cover){animation-duration:.42s;animation-timing-function:cubic-bezier(.22,1,.36,1);z-index:2}
    ::view-transition-old(mh-cover),::view-transition-new(mh-cover){width:100%;height:100%;object-fit:cover;overflow:clip;border-radius:14px}
    :root.mh-vt-detail::view-transition-group(root){animation-duration:.3s}
    :root.mh-vt-page::view-transition-old(root){animation:mhVtOut .2s ease both}
    :root.mh-vt-page::view-transition-new(root){animation:none}
    @keyframes mhVtOut{to{opacity:0}}
    #ui-custom-card .vt-note{display:block;font-size:11px;color:#9ca3af;margin-top:2px}
    `;
    document.head.appendChild(css);

    const root = document.documentElement;
    let lastCard = null, lastT = 0;
    document.addEventListener('click', e => {
        const c = e.target && e.target.closest && e.target.closest('[data-gid],[data-mid]');
        if (c) { lastCard = c; lastT = Date.now(); }
    }, true);

    const inView = i => {
        const r = i.getBoundingClientRect();
        return r.width > 8 && r.height > 8 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    };

    // Карточка в списке, которой соответствует обложка в окне (ищем по картинке; нет картинки или карточка не на экране — без «полёта»)
    function pickCard(modal, kind) {
        const mimg = modal.querySelector('.gd-cover img');
        if (!mimg) return null;
        const src = mimg.getAttribute('src');
        const sel = modal.id === 'game-detail-modal' ? '#games-grid [data-gid]' : '#cd-grid [data-mid], #vinyl-grid [data-mid]';
        const ok = c => { const i = c.querySelector('img'); return !!i && i.getAttribute('src') === src && inView(i); };
        if (lastCard && lastCard.isConnected && lastCard.matches(sel) && (kind === 'close' || Date.now() - lastT < 900) && ok(lastCard)) return lastCard;
        try { return Array.from(document.querySelectorAll(sel)).find(ok) || null; } catch (_) { return null; }
    }

    function runTransition(cls, update) {
        let done = false;
        const run = () => { if (done) return; done = true; update(); };
        let vt;
        try {
            root.classList.add(cls);
            vt = document.startViewTransition(run);
        } catch (_) { root.classList.remove(cls); run(); return null; }
        const clean = () => { root.classList.remove(cls); };
        vt.finished.then(clean, clean);
        vt.ready.catch(() => {});
        setTimeout(run, 1500);      // страховка: если по какой-то причине колбэк не вызвался
        return vt;
    }

    function modalTransition(modal, kind, apply) {
        const big = (modal.id === 'game-detail-modal' ? ['games-grid'] : ['cd-grid', 'vinyl-grid']).some(id => { const g = $(id); return g && g.children.length > 60 && g.offsetParent; });   // только видимый список
        if (!enabled() || (kind === 'close' && big)) { apply(); return; }
        const card = pickCard(modal, kind);
        const cardImg = card && card.querySelector('img');
        const modalImg = modal.querySelector('.gd-cover img');
        const NAME = 'mh-cover';
        const setName = (el, on) => { try { if (el) el.style.viewTransitionName = on ? NAME : ''; } catch (_) {} };
        // старое состояние: открытие — имя у картинки на карточке, закрытие — у картинки в окне
        if (cardImg && modalImg) setName(kind === 'open' ? cardImg : modalImg, true);
        const vt = runTransition('mh-vt-detail', () => {
            apply();
            // новое состояние: имя переезжает на второй элемент (в один момент оно должно быть только у одного)
            if (cardImg && modalImg) {
                if (kind === 'open') { setName(cardImg, false); setName(modalImg, true); }
                else { setName(modalImg, false); setName(cardImg, true); }
            }
        });
        // после перехода имена убираем
        const vtDone = () => { setName(cardImg, false); setName(modalImg, false); };
        if (vt) vt.finished.then(vtDone, vtDone); else vtDone();
        setTimeout(vtDone, 1700);
    }

    function patchModal(id) {
        const el = $(id);
        if (!el || el.__mhVt) return;
        el.__mhVt = true;
        const cl = el.classList;
        const rm = cl.remove.bind(cl), ad = cl.add.bind(cl);
        cl.remove = function (...t) {
            if (t.includes('hidden') && cl.contains('hidden')) { modalTransition(el, 'open', () => rm(...t)); return; }
            return rm(...t);
        };
        cl.add = function (...t) {
            if (t.includes('hidden') && !cl.contains('hidden')) { modalTransition(el, 'close', () => ad(...t)); return; }
            return ad(...t);
        };
    }

    // переключение разделов из бокового меню
    function patchPages() {
        const base = window.showPage;
        if (typeof base !== 'function' || base.__mhVt) return;
        const wrapped = function (id, ...rest) {
            let fromNav = false;
            try { const ev = window.event; fromNav = !!(ev && ev.type === 'click' && ev.target && ev.target.closest && ev.target.closest('.nav-btn')); } catch (_) {}
            const cur = document.querySelector('main > section:not(.hidden)');
            // на страницах с большим списком снимок всей страницы (старой и новой) — самая дорогая часть; там переход пропускаем
            const GRIDS = { games: 'games-grid', cds: 'cd-grid', vinyls: 'vinyl-grid', stuff: 'stuff-grid' };
            const heavy = pid => { const g = GRIDS[pid] && $(GRIDS[pid]); return !!g && g.children.length > 60; };
            if (!fromNav || !enabled() || (cur && cur.id === id) || heavy(id) || (cur && heavy(cur.id))) return base.apply(this, [id, ...rest]);
            const self = this;
            let result;
            runTransition('mh-vt-page', () => { result = base.apply(self, [id, ...rest]); });
            return result;
        };
        wrapped.__mhVt = true;
        window.showPage = wrapped;
    }

    /* ---------- настройки ---------- */
    function build() {
        const card = $('ui-custom-card');
        if (!card) return false;
        if ($('vt-on')) return true;
        const anchor = $('uc-reset');
        const lab = document.createElement('label');
        lab.className = 'uc-sw';
        lab.innerHTML = `<span>Плавные переходы между страницами<small>Обложка «перелетает» из карточки на страницу релиза или игры и обратно</small>${SUPPORTED ? '' : '<small class="vt-note">Этот браузер пока не поддерживает такие переходы</small>'}</span><input type="checkbox" id="vt-on">`;
        if (anchor) anchor.insertAdjacentElement('beforebegin', lab); else card.appendChild(lab);
        const inp = $('vt-on');
        inp.checked = SUPPORTED && prefs().on;
        inp.disabled = !SUPPORTED;
        inp.addEventListener('change', () => { prefs().on = inp.checked; commit(); });
        return true;
    }

    function init() {
        prefs();
        patchModal('game-detail-modal');
        patchModal('music-detail-modal');
        patchPages();
        if (!build()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (build()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 68-view-transitions.js', err); }

;/* 69-release-calendar.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const commit = () => { try { persistData(); } catch (_) {} };
    const prefs = () => {
        const p = (typeof data !== 'undefined' && data) ? (data.rcPrefs && typeof data.rcPrefs === 'object' ? data.rcPrefs : (data.rcPrefs = {})) : {};
        if (typeof p.on !== 'boolean') p.on = true;
        if (typeof p.home !== 'boolean') p.home = true;
        if (typeof p.open !== 'boolean') p.open = false;
        return p;
    };
    const lang = () => { try { return data.lang || 'ru'; } catch (_) { return 'ru'; } };
    const LOC = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const loc = () => LOC[lang()] || 'ru-RU';
    const wl = () => (typeof data !== 'undefined' && data && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const CAT = { cd: '💿 CD', vinyl: '💽 Винил', games: '🎮 Игры', clothing: '👕 Одежда', gear: '🔌 Техника', collectible: '🗿 Коллекционки', event: '🎟 Концерты', book: '📚 Книги', other: '🎁 Другое' };
    const catOf = i => { try { return typeof wishCat === 'function' ? wishCat(i) : (i.category || 'other'); } catch (_) { return i.category || 'other'; } };
    const groupOf = i => i.platform ? String(i.platform) : (CAT[catOf(i)] || CAT.other);
    const logo = n => { try { return window.mhPlatLogo ? window.mhPlatLogo.svg(n, 14) : ''; } catch (_) { return ''; } };

    const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    const today0 = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const parse = s => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
        if (!m) return null;
        const d = new Date(+m[1], +m[2] - 1, +m[3]); d.setHours(0, 0, 0, 0);
        return isNaN(d) ? null : d;
    };
    function entries() {
        const t = today0().getTime();
        return wl().map(i => {
            const d = parse(i.releaseDate); if (!d) return null;
            return { i, d, key: ymd(d), days: Math.round((d.getTime() - t) / 864e5), grp: groupOf(i) };
        }).filter(Boolean).sort((a, b) => a.d - b.d || String(a.i.title).localeCompare(String(b.i.title)));
    }

    let view = (() => { const t = today0(); return new Date(t.getFullYear(), t.getMonth(), 1); })();
    let fGrp = '', selDay = '';

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #rc-btn{background:rgba(34,211,238,.14);color:#a5f3fc;border:1px solid rgba(34,211,238,.4)}
    #rc-btn.is-on{background:rgba(34,211,238,.32);color:#fff}
    #rc-panel{margin:0 0 22px;padding:16px 18px;border-radius:24px;background:linear-gradient(160deg,rgba(34,211,238,.09),rgba(139,92,246,.06));border:1px solid rgba(255,255,255,.08)}
    #rc-panel.hidden{display:none}
    .rc-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
    .rc-head h3{flex:1;min-width:140px;font-size:1.15rem;font-weight:900;color:#fff}
    .rc-nav{width:36px;height:36px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);color:#fff;font-weight:900;cursor:pointer}
    .rc-nav:hover{background:rgba(255,255,255,.16)}
    .rc-today{height:36px;padding:0 14px;border-radius:12px;font-size:12px;font-weight:800;color:#e5e7eb;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);cursor:pointer}
    .rc-today:hover{background:rgba(255,255,255,.16)}
    .rc-chips{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
    .rc-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .rc-chip:hover{color:#fff;background:rgba(255,255,255,.1)}
    .rc-chip.is-on{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.85);background:rgba(var(--theme-rgb,139,92,246),.28)}
    .rc-chip i{font-style:normal;opacity:.7}
    .rc-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
    .rc-dow{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;text-align:center;padding:2px 0 4px}
    .rc-cell{position:relative;aspect-ratio:7/4;min-height:44px;border-radius:12px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.05);padding:4px 5px;font-size:11px;font-weight:700;color:#9ca3af;text-align:left;overflow:hidden;cursor:default}
    .rc-cell.is-out{opacity:.35}
    .rc-cell.is-today{border-color:rgba(var(--theme-rgb,139,92,246),.9);color:#fff}
    .rc-cell.has{cursor:pointer;color:#fff;background:rgba(var(--theme-rgb,139,92,246),.16);border-color:rgba(var(--theme-rgb,139,92,246),.4)}
    .rc-cell.has:hover{background:rgba(var(--theme-rgb,139,92,246),.3)}
    .rc-cell.is-sel{outline:2px solid #22d3ee;outline-offset:-2px}
    .rc-cell.is-past.has{background:rgba(52,211,153,.12);border-color:rgba(52,211,153,.35)}
    .rc-cell img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.38;z-index:0}
    .rc-cell > span,.rc-cell > b{position:relative;z-index:1}
    .rc-cell b{position:absolute;right:5px;bottom:3px;font-size:10px;background:rgba(0,0,0,.65);border-radius:999px;padding:0 6px;color:#fff}
    .rc-sec{display:flex;align-items:center;gap:10px;margin:16px 0 8px;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280}
    .rc-sec button{font-size:11px;letter-spacing:0;text-transform:none;color:#22d3ee;cursor:pointer;font-weight:700}
    .rc-list{display:flex;flex-direction:column;gap:8px}
    .rc-row{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07);cursor:pointer;text-align:left;width:100%;transition:background .2s,border-color .2s}
    .rc-row:hover{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.18)}
    .rc-ph{flex:0 0 auto;width:46px;height:46px;border-radius:10px;background:rgba(255,255,255,.06) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden}
    .rc-ph img{width:100%;height:100%;object-fit:cover}
    .rc-info{flex:1;min-width:0}
    .rc-info b{display:block;font-size:13px;font-weight:800;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rc-info small{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:11px;color:#9ca3af;overflow:hidden;white-space:nowrap}
    .rc-when{flex:0 0 auto;text-align:right;font-size:11px;color:#9ca3af;line-height:1.3}
    .rc-when strong{display:block;font-size:13px;color:#67e8f9;font-weight:900}
    .rc-when strong.is-out{color:#6ee7b7}
    .rc-empty{padding:14px;border-radius:16px;border:1px dashed rgba(255,255,255,.14);color:#9ca3af;font-size:13px;text-align:center}
    #home-release{cursor:pointer}
    #home-release.hidden{display:none}
    #home-release .hr-in{display:flex;align-items:center;gap:14px}
    #home-release .rc-ph{width:64px;height:64px;border-radius:14px}
    #home-release .hr-k{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280}
    #home-release .hr-t{font-size:1.05rem;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #home-release .hr-d{font-size:12px;color:#9ca3af;margin-top:2px}
    #home-release .hr-n{margin-left:auto;text-align:right;font-weight:900;color:#67e8f9;font-size:1.4rem;line-height:1}
    #home-release .hr-n small{display:block;font-size:10px;color:#9ca3af;font-weight:700;margin-top:3px}
    @media (max-width:640px){.rc-cell{aspect-ratio:1/1;min-height:38px;border-radius:9px;font-size:10px}#rc-panel{padding:12px}}
    `;
    document.head.appendChild(css);

    /* ---------- разметка ---------- */
    const fmtLong = d => d.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
    const ph = i => i.img ? `<span class="rc-ph"><img src="${E(i.img)}" alt="" loading="lazy"></span>` : `<span class="rc-ph">${i.category === 'games' ? '🎮' : '🎁'}</span>`;
    function when(e) {
        if (e.days > 1) return `<strong><span>${e.days}</span> <span>дн.</span></strong><span>${E(fmtLong(e.d))}</span>`;
        if (e.days === 1) return `<strong>Завтра</strong><span>${E(fmtLong(e.d))}</span>`;
        if (e.days === 0) return `<strong class="is-out">Вышло!</strong><span>Сегодня</span>`;
        return `<strong class="is-out">Вышло!</strong><span>${E(fmtLong(e.d))}</span>`;
    }
    function row(e) {
        const sub = [e.i.platform ? `${logo(e.i.platform)}<span>${E(e.i.platform)}</span>` : `<span>${E(e.grp)}</span>`];
        return `<button type="button" class="rc-row" data-rc-open="${E(e.i.id)}">${ph(e.i)}<span class="rc-info"><b>${E(e.i.title)}</b><small>${sub.join('')}</small></span><span class="rc-when">${when(e)}</span></button>`;
    }

    function paint() {
        const p = $('rc-panel'); if (!p || p.classList.contains('hidden')) return;
        const all = entries();
        const groups = {}; all.forEach(e => { groups[e.grp] = (groups[e.grp] || 0) + 1; });
        const gk = Object.keys(groups).sort((a, b) => groups[b] - groups[a]);
        if (fGrp && !groups[fGrp]) fGrp = '';
        const list = all.filter(e => !fGrp || e.grp === fGrp);

        const y = view.getFullYear(), m = view.getMonth();
        const first = new Date(y, m, 1), startOff = (first.getDay() + 6) % 7;      // неделя с понедельника
        const dim = new Date(y, m + 1, 0).getDate();
        const byDay = {}; list.forEach(e => { (byDay[e.key] = byDay[e.key] || []).push(e); });
        const tKey = ymd(today0());
        const dow = [];
        for (let k = 0; k < 7; k++) dow.push(new Date(2024, 0, 1 + k).toLocaleDateString(loc(), { weekday: 'short' }));
        let cells = '';
        const total = Math.ceil((startOff + dim) / 7) * 7;
        for (let c = 0; c < total; c++) {
            const d = new Date(y, m, 1 - startOff + c), key = ymd(d), es = byDay[key] || [];
            const cls = ['rc-cell'];
            if (d.getMonth() !== m) cls.push('is-out');
            if (key === tKey) cls.push('is-today');
            if (es.length) { cls.push('has'); if (d < today0() || key === tKey) cls.push('is-past'); }
            if (key === selDay) cls.push('is-sel');
            const img = es.find(e => e.i.img);
            cells += `<div class="${cls.join(' ')}"${es.length ? ` data-rc-day="${key}" role="button" tabindex="0" title="${E(es.map(e => e.i.title).join(', '))}"` : ''}>${img ? `<img src="${E(img.i.img)}" alt="" loading="lazy">` : ''}<span>${d.getDate()}</span>${es.length > 1 ? `<b>${es.length}</b>` : ''}</div>`;
        }

        let body;
        if (selDay) {
            const es = byDay[selDay] || [];
            body = `<div class="rc-sec"><span>${E(fmtLong(parse(selDay)))}</span><button type="button" data-rc-clear="1">Показать все</button></div>
                <div class="rc-list">${es.length ? es.map(row).join('') : ''}</div>`;
        } else {
            const up = list.filter(e => e.days >= 0), past = list.filter(e => e.days < 0).reverse();
            body = `<div class="rc-sec"><span>Ближайшие</span></div>
                <div class="rc-list">${up.length ? up.slice(0, 10).map(row).join('') : `<div class="rc-empty">${all.length ? 'Впереди релизов нет' : 'Пока нет позиций с датой выхода — укажи «Дату выхода» у игры в желаемом'}</div>`}</div>
                ${past.length ? `<div class="rc-sec"><span>Уже вышли</span></div><div class="rc-list">${past.slice(0, 6).map(row).join('')}</div>` : ''}`;
        }

        p.innerHTML = `
            <div class="rc-head">
                <button type="button" class="rc-nav" data-rc-nav="-1" aria-label="◀">◀</button>
                <h3>${E(cap(view.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }).replace(/\s?г\.$/, '')))}</h3>
                <button type="button" class="rc-today" data-rc-today="1">Сегодня</button>
                <button type="button" class="rc-nav" data-rc-nav="1" aria-label="▶">▶</button>
            </div>
            ${gk.length > 1 ? `<div class="rc-chips"><button type="button" class="rc-chip${fGrp ? '' : ' is-on'}" data-rc-g="">Все</button>${gk.map(g => `<button type="button" class="rc-chip${fGrp === g ? ' is-on' : ''}" data-rc-g="${E(g)}">${E(g)} <i>${groups[g]}</i></button>`).join('')}</div>` : ''}
            <div class="rc-grid">${dow.map(x => `<div class="rc-dow">${E(x)}</div>`).join('')}${cells}</div>
            ${body}`;
    }

    function openItem(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        try { window.openModal('wishlists', it.id); } catch (_) {}
    }

    function panel() {
        let p = $('rc-panel');
        const grid = $('wishlist-grid'); if (!grid) return null;
        if (!p) {
            p = document.createElement('div'); p.id = 'rc-panel'; p.className = 'hidden';
            const head = grid.closest('section') && grid.closest('section').firstElementChild;   // сразу под шапкой «Желаемого»
            if (head && head !== grid) head.insertAdjacentElement('afterend', p); else grid.insertAdjacentElement('beforebegin', p);
            p.addEventListener('click', e => {
                const t = e.target;
                const o = t.closest('[data-rc-open]'); if (o) { openItem(o.dataset.rcOpen); return; }
                const n = t.closest('[data-rc-nav]'); if (n) { view = new Date(view.getFullYear(), view.getMonth() + (+n.dataset.rcNav), 1); selDay = ''; paint(); return; }
                if (t.closest('[data-rc-today]')) { const d = today0(); view = new Date(d.getFullYear(), d.getMonth(), 1); selDay = ''; paint(); return; }
                const g = t.closest('[data-rc-g]'); if (g) { fGrp = g.dataset.rcG; selDay = ''; paint(); return; }
                if (t.closest('[data-rc-clear]')) { selDay = ''; paint(); return; }
                const dd = t.closest('[data-rc-day]'); if (dd) { selDay = selDay === dd.dataset.rcDay ? '' : dd.dataset.rcDay; paint(); }
            });
            p.addEventListener('keydown', e => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const dd = e.target.closest && e.target.closest('[data-rc-day]'); if (!dd) return;
                e.preventDefault(); selDay = selDay === dd.dataset.rcDay ? '' : dd.dataset.rcDay; paint();
            });
        }
        return p;
    }

    function setOpen(on) {
        const p = panel(); if (!p) return;
        prefs().open = !!on; commit();
        p.classList.toggle('hidden', !on || !prefs().on);
        const b = $('rc-btn'); if (b) { b.classList.toggle('is-on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
        if (on) {
            const e = entries().find(x => x.days >= 0);      // открываем на месяце ближайшего релиза
            if (e && !selDay) view = new Date(e.d.getFullYear(), e.d.getMonth(), 1);
            paint();
            try { p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
    }

    /* ---------- кнопка в шапке «Желаемого» ---------- */
    function mountBtn() {
        const on = prefs().on;
        let b = $('rc-btn');
        if (!on) { if (b) b.remove(); const p = $('rc-panel'); if (p) p.classList.add('hidden'); return; }
        if (b) return;
        const add = document.querySelector('#wishlists button[onclick*="openModal(\'wishlists\')"]');
        if (!add) return;
        b = document.createElement('button');
        b.id = 'rc-btn'; b.type = 'button'; b.className = add.className;
        b.textContent = '📅 Календарь';
        b.onclick = () => setOpen(!(prefs().open && !$('rc-panel').classList.contains('hidden')));
        add.insertAdjacentElement('beforebegin', b);
        if (add.parentElement) add.parentElement.style.flexWrap = 'wrap';      // на телефоне кнопки не должны уезжать за край
        if (prefs().open) setOpen(true);
    }

    /* ---------- блок «Ближайший релиз» на главной ---------- */
    function homeBlock() {
        const home = $('home'); if (!home) return;
        let el = $('home-release');
        const pr = prefs();
        const next = entries().find(e => e.days >= 0);
        if (!pr.on || !pr.home || !next) { if (el) el.classList.add('hidden'); return; }
        if (!el) {
            el = document.createElement('div');
            el.id = 'home-release'; el.className = 'glass p-5 rounded-3xl mb-10';
            const goal = $('home-goal');
            if (goal && goal.parentElement === home) goal.insertAdjacentElement('afterend', el);
            else { const spot = $('spot-section'); if (spot && spot.parentElement === home) spot.insertAdjacentElement('beforebegin', el); else home.appendChild(el); }
            el.addEventListener('click', () => {
                try { window.showPage('wishlists'); } catch (_) {}
                if (prefs().on) { const d = next && next.d; if (d) view = new Date(d.getFullYear(), d.getMonth(), 1); selDay = ''; fGrp = ''; setOpen(true); }
            });
        }
        el.classList.remove('hidden');
        const n = next.days;
        el.innerHTML = `<div class="hr-k">🎁 Ближайший релиз</div><div class="hr-in" style="margin-top:8px">${ph(next.i)}<div style="min-width:0"><div class="hr-t">${E(next.i.title)}</div><div class="hr-d">${E(next.i.platform || next.grp)} · ${E(fmtLong(next.d))}</div></div><div class="hr-n">${n === 0 ? '<span>Вышло!</span>' : n === 1 ? '<span>Завтра</span>' : `<span>${n}</span><small>дн.</small>`}</div></div>`;
    }

    /* ---------- настройки ---------- */
    function buildSettings() {
        const card = $('ui-custom-card');
        if (!card) return false;
        if ($('rc-on')) return true;
        const anchor = $('uc-reset');
        const mk = (id, title, sub, key) => {
            const lab = document.createElement('label');
            lab.className = 'uc-sw';
            lab.innerHTML = `<span>${title}<small>${sub}</small></span><input type="checkbox" id="${id}">`;
            if (anchor) anchor.insertAdjacentElement('beforebegin', lab); else card.appendChild(lab);
            const inp = $(id); inp.checked = prefs()[key];
            inp.addEventListener('change', () => { prefs()[key] = inp.checked; commit(); sync(); });
        };
        mk('rc-on', 'Календарь релизов', 'Кнопка «📅 Календарь» в «Желаемом»: месяц сеткой и список ближайших релизов', 'on');
        mk('rc-home', 'Ближайший релиз на главной', 'Небольшой блок с самым ближайшим релизом из желаемого', 'home');
        return true;
    }

    function sync() {
        try { mountBtn(); } catch (_) {}
        const p = $('rc-panel'); if (p && prefs().on && prefs().open) { p.classList.remove('hidden'); paint(); }
        try { homeBlock(); } catch (_) {}
    }

    /* блок главной учитывается в «Перемещать блоки» (60-home-layout.js читает его по id #home-release) */
    function init() {
        prefs(); panel(); sync();
        if (!buildSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (buildSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
        const grid = $('wishlist-grid');
        if (grid) {
            let t = 0;
            new MutationObserver(() => { clearTimeout(t); t = setTimeout(sync, 60); }).observe(grid, { childList: true });
        }
        document.addEventListener('mirvel-lang', () => setTimeout(sync, 0));
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 69-release-calendar.js', err); }

;/* 70-print-catalog.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const commit = () => { try { persistData(); } catch (_) {} };

    const SECTIONS = [['cds', '💿 CD'], ['vinyls', '💽 Винил'], ['games', '🎮 Игры'], ['stuff', '📦 Вещи'], ['wishlists', '🎁 Желаемое']];
    const FIELDS = [['cover', 'Обложка'], ['artist', 'Артист / автор'], ['title', 'Название'], ['year', 'Год'], ['platform', 'Платформа'], ['condition', 'Состояние'], ['price', 'Цена'], ['note', 'Заметки']];
    const SORTS = [['title', 'По названию'], ['artist', 'По артисту'], ['price', 'Сначала дорогие'], ['year', 'По году'], ['added', 'По дате добавления'], ['site', 'Как на сайте']];
    const DEF = { sections: ['cds', 'vinyls', 'games', 'stuff'], fields: ['cover', 'artist', 'title', 'year', 'platform', 'condition', 'price'], sort: 'title', view: 'compact' };

    const prefs = () => {
        const d = (typeof data !== 'undefined' && data) ? data : {};
        let p = d.printPrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = d.printPrefs = {};
        if (!Array.isArray(p.sections)) p.sections = DEF.sections.slice();
        if (!Array.isArray(p.fields)) p.fields = DEF.fields.slice();
        if (!SORTS.some(s => s[0] === p.sort)) p.sort = DEF.sort;
        if (p.view !== 'compact' && p.view !== 'detailed') p.view = DEF.view;
        return p;
    };
    const lang = () => { try { return data.lang || 'ru'; } catch (_) { return 'ru'; } };
    const LOC = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const num = v => Number(v) || 0;

    /* ---------- данные (вся коллекция) ---------- */
    function listOf(key) {
        if (key === 'games') {
            let all = [];
            try { all = typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []); } catch (_) { all = data.games || []; }
            return (all || []).filter(g => g && !g.hidden);
        }
        return Array.isArray(data[key]) ? data[key].filter(Boolean) : [];
    }
    function priceTxt(i) {
        try { if (typeof fmtPrice === 'function') return String(fmtPrice(i)).replace(/<[^>]*>/g, ''); } catch (_) {}
        return num(i.price) + ' ₴';
    }
    const sortFn = mode => {
        const cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'ru', { sensitivity: 'base', numeric: true });
        switch (mode) {
            case 'artist': return (a, b) => cmp(a.artist || a.brand || a.developer, b.artist || b.brand || b.developer) || cmp(a.title, b.title);
            case 'price': return (a, b) => num(b.price) - num(a.price) || cmp(a.title, b.title);
            case 'year': return (a, b) => num(a.year) - num(b.year) || cmp(a.title, b.title);
            case 'added': return (a, b) => num(b.id) - num(a.id);
            case 'site': return null;
            default: return (a, b) => cmp(a.title, b.title);
        }
    };
    function build(key, i, f, sec) {
        const who = key === 'games' ? (i.developer || '') : key === 'stuff' ? (i.brand || i.artist || '') : (i.artist || '');
        const cond = [i.condition, key === 'games' && i.edition ? i.edition : '', (key === 'cds' || key === 'vinyls') && i.formatDetails ? i.formatDetails : ''].filter(Boolean).join(' · ');
        return {
            cover: f.cover && i.img && /^(data:image|https?:|blob:)/.test(String(i.img)) ? String(i.img) : '',
            artist: who, title: i.title || '—', year: i.year || '',
            platform: key === 'games' ? (i.platform || '') : '',
            condition: cond, price: priceTxt(i), pnum: num(i.price), note: String(i.note || '').replace(/\s+/g, ' ').trim()
        };
    }

    /* ---------- печатная вёрстка ---------- */
    const COL = { cover: '', artist: 'Артист / автор', title: 'Название', year: 'Год', platform: 'Платформа', condition: 'Состояние', price: 'Цена', note: 'Заметки' };
    function render(p) {
        const f = {}; p.fields.forEach(k => { f[k] = true; });
        const cols = FIELDS.map(x => x[0]).filter(k => f[k] && k !== 'cover');
        const fmt = n => Math.round(n * 100) / 100;
        const sortF = sortFn(p.sort);
        let totalN = 0, totalS = 0, out = '';
        const sums = [];
        SECTIONS.filter(s => p.sections.includes(s[0])).forEach(([key, label]) => {
            let items = listOf(key).slice();
            if (sortF) items.sort(sortF);
            if (!items.length) return;
            const rows = items.map(i => build(key, i, f, key));
            const sum = rows.reduce((s, r) => s + r.pnum, 0);
            totalN += rows.length; totalS += sum; sums.push([label, rows.length, sum]);
            const head = `<h2 class="pc-h"><span>${E(label)}</span><small><span>${rows.length}</span>${f.price ? ` · <span>${fmt(sum)}</span> <span>₴</span>` : ''}</small></h2>`;
            if (p.view === 'detailed') {
                out += `<section class="pc-sec">${head}<div class="pc-cards">${rows.map(r => `
                    <div class="pc-card">${f.cover ? `<div class="pc-cv">${r.cover ? `<img src="${E(r.cover)}" alt="">` : ''}</div>` : ''}
                    <div class="pc-tx"><b>${E(r.title)}</b>
                    ${f.artist && r.artist ? `<div>${E(r.artist)}</div>` : ''}
                    <div class="pc-m">${[f.year && r.year ? E(r.year) : '', f.platform && r.platform ? E(r.platform) : '', f.condition && r.condition ? E(r.condition) : ''].filter(Boolean).join(' · ')}</div>
                    ${f.price ? `<div class="pc-p">${E(r.price)}</div>` : ''}
                    ${f.note && r.note ? `<div class="pc-n">${E(r.note.length > 400 ? r.note.slice(0, 400) + '…' : r.note)}</div>` : ''}</div></div>`).join('')}</div></section>`;
            } else {
                out += `<section class="pc-sec">${head}<table class="pc-t"><thead><tr>${f.cover ? '<th class="c"></th>' : ''}${cols.map(k => `<th class="k-${k}">${E(COL[k])}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
                    `<tr>${f.cover ? `<td class="c">${r.cover ? `<img src="${E(r.cover)}" alt="">` : ''}</td>` : ''}${cols.map(k => `<td class="k-${k}">${E(k === 'note' && r.note.length > 200 ? r.note.slice(0, 200) + '…' : r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
            }
        });
        const date = new Date().toLocaleDateString(LOC[lang()] || 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
        const foot = sums.length ? `<section class="pc-sum"><h2 class="pc-h"><span>Итого</span></h2>
            ${sums.map(s => `<div class="pc-sr"><span>${E(s[0])}</span><span><span>${s[1]}</span>${f.price ? ` · <span>${fmt(s[2])}</span> <span>₴</span>` : ''}</span></div>`).join('')}
            <div class="pc-sr pc-tot"><span>Всего</span><span><span>${totalN}</span>${f.price ? ` · <span>${fmt(totalS)}</span> <span>₴</span>` : ''}</span></div></section>` : '';
        return { html: `<header class="pc-top"><h1>MIRVEL HUB</h1><div>${E(date)}</div></header>${out || '<p class="pc-empty">Нечего печатать — выбранные разделы пусты</p>'}${foot}`, count: totalN };
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #pc-modal{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #pc-modal.hidden{display:none}
    #pc-modal .pc-box{width:100%;max-width:560px;max-height:92vh;overflow:auto;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:22px;color:#e5e7eb}
    #pc-modal h3{font-size:1.25rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px}
    #pc-modal h3 button{color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer}
    #pc-modal .pc-s{font-size:12px;color:#6b7280;margin:0 0 14px}
    #pc-modal .pc-l{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280;margin:14px 0 7px}
    #pc-modal .pc-chips{display:flex;flex-wrap:wrap;gap:7px}
    #pc-modal .pc-chips label{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;font-size:13px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;user-select:none}
    #pc-modal .pc-chips input{display:none}
    #pc-modal .pc-chips label:has(input:checked){color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.85);background:rgba(var(--theme-rgb,139,92,246),.28)}
    #pc-modal select{width:100%;background:#0d0d14;color:#d1d5db;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:11px 12px;font-size:14px}
    #pc-modal .pc-act{display:flex;gap:10px;margin-top:20px}
    #pc-modal .pc-act button{flex:1;padding:13px;border-radius:14px;font-weight:800;font-size:14px;cursor:pointer}
    #pc-modal .pc-go{background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff}
    #pc-modal .pc-cancel{background:rgba(255,255,255,.08);color:#e5e7eb}
    #pc-modal .pc-info{margin-top:10px;font-size:12px;color:#9ca3af;min-height:16px}
    .pc-open-btn{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;padding:12px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer}
    .pc-open-btn:hover{background:rgba(255,255,255,.1)}
    #mh-print-root{display:none}

    /* печать: всё, кроме каталога, прячется; действует только пока идёт печать каталога */
    body.mh-printing > *:not(#mh-print-root){display:none!important}
    body.mh-printing #mh-print-root{display:block!important}
    body.mh-printing{background:#fff!important;color:#111!important;overflow:visible!important;height:auto!important}
    html:has(body.mh-printing){background:#fff!important;height:auto!important;overflow:visible!important}
    body.mh-printing::before,body.mh-printing::after,html:has(body.mh-printing)::before,html:has(body.mh-printing)::after{display:none!important;content:none!important}
    @page{margin:12mm;background:#fff}
    #mh-print-root{font-family:Arial,"Helvetica Neue",sans-serif;font-size:11px;line-height:1.35;color:#111;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #mh-print-root *{animation:none!important;transition:none!important;box-shadow:none!important;text-shadow:none!important;color:inherit}
    #mh-print-root .pc-top{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:12px}
    #mh-print-root .pc-top h1{font-size:20px;font-weight:900;letter-spacing:.06em;margin:0}
    #mh-print-root .pc-h{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:800;margin:16px 0 6px;padding-bottom:3px;border-bottom:1px solid #999;break-after:avoid;page-break-after:avoid}
    #mh-print-root .pc-h small{font-size:11px;font-weight:600;color:#444}
    #mh-print-root .pc-t{width:100%;border-collapse:collapse;table-layout:auto}
    #mh-print-root .pc-t thead{display:table-header-group}
    #mh-print-root .pc-t th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #666;padding:3px 6px}
    #mh-print-root .pc-t td{padding:3px 6px;border-bottom:1px solid #ddd;vertical-align:middle}
    #mh-print-root .pc-t tr{break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-t .c{width:34px;padding:2px 6px 2px 0}
    #mh-print-root .pc-t .c img{display:block;width:30px;height:30px;object-fit:cover;border-radius:3px}
    #mh-print-root .pc-t .k-title{font-weight:700}
    #mh-print-root .pc-t .k-year{width:38px}
    #mh-print-root .pc-t .k-price{white-space:nowrap;text-align:right}
    #mh-print-root .pc-t th.k-price{text-align:right}
    #mh-print-root .pc-t .k-note{color:#444;font-size:10px}
    #mh-print-root .pc-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
    #mh-print-root .pc-card{display:flex;gap:10px;border:1px solid #ccc;border-radius:6px;padding:7px;break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-cv{flex:0 0 auto;width:66px;height:66px;background:#eee;border-radius:4px;overflow:hidden}
    #mh-print-root .pc-cv img{display:block;width:100%;height:100%;object-fit:cover}
    #mh-print-root .pc-tx{min-width:0;flex:1}
    #mh-print-root .pc-tx b{font-size:12px;font-weight:800}
    #mh-print-root .pc-m{color:#444;font-size:10px}
    #mh-print-root .pc-p{font-weight:800;margin-top:2px}
    #mh-print-root .pc-n{color:#444;font-size:10px;margin-top:3px;font-style:italic}
    #mh-print-root .pc-sum{margin-top:22px;break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-sr{display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dotted #bbb}
    #mh-print-root .pc-tot{font-weight:900;font-size:13px;border-bottom:0;border-top:2px solid #111;margin-top:4px;padding-top:5px}
    #mh-print-root .pc-empty{padding:30px;text-align:center;color:#666}
    `;
    document.head.appendChild(css);

    /* ---------- окно настройки ---------- */
    function ensureModal() {
        let m = $('pc-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'pc-modal'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="pc-box">
            <h3><span>🖨 Печать / PDF</span><button type="button" data-pc="close" aria-label="Закрыть">✕</button></h3>
            <p class="pc-s">Каталог коллекции для печати. Чтобы получить PDF, в окне печати выбери «Сохранить как PDF».</p>
            <div class="pc-l">Разделы</div><div class="pc-chips" id="pc-secs"></div>
            <div class="pc-l">Поля</div><div class="pc-chips" id="pc-flds"></div>
            <div class="pc-l">Сортировка</div><select id="pc-sort"></select>
            <div class="pc-l">Вид</div><select id="pc-view"><option value="compact">Компактный (таблица)</option><option value="detailed">Подробный (карточки)</option></select>
            <div class="pc-info" id="pc-info"></div>
            <div class="pc-act"><button type="button" class="pc-cancel" data-pc="close">Отмена</button><button type="button" class="pc-go" data-pc="go">🖨 Печать / PDF</button></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) close(); });
        m.addEventListener('click', e => {
            const b = e.target.closest('[data-pc]'); if (!b) return;
            if (b.dataset.pc === 'close') close(); else if (b.dataset.pc === 'go') go();
        });
        m.addEventListener('change', () => { read(); info(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) close(); });
        return m;
    }
    function fill(preKey) {
        const p = prefs();
        if (preKey && !p.sections.includes(preKey)) p.sections = p.sections.concat(preKey);
        $('pc-secs').innerHTML = SECTIONS.map(s => `<label><input type="checkbox" data-s="${s[0]}"${p.sections.includes(s[0]) ? ' checked' : ''}>${E(s[1])}</label>`).join('');
        $('pc-flds').innerHTML = FIELDS.map(s => `<label><input type="checkbox" data-f="${s[0]}"${p.fields.includes(s[0]) ? ' checked' : ''}>${E(s[1])}</label>`).join('');
        $('pc-sort').innerHTML = SORTS.map(s => `<option value="${s[0]}"${p.sort === s[0] ? ' selected' : ''}>${E(s[1])}</option>`).join('');
        $('pc-view').value = p.view;
        info();
    }
    function read() {
        const p = prefs();
        p.sections = Array.from(document.querySelectorAll('#pc-secs input:checked')).map(x => x.dataset.s);
        p.fields = Array.from(document.querySelectorAll('#pc-flds input:checked')).map(x => x.dataset.f);
        p.sort = $('pc-sort').value; p.view = $('pc-view').value;
        commit();
        return p;
    }
    function info() {
        const p = prefs(); let n = 0;
        p.sections.forEach(k => { n += listOf(k).length; });
        const el = $('pc-info'); if (el) el.innerHTML = `<span>Записей в печати:</span> <b>${n}</b>`;
    }
    function open(preKey) {
        const m = ensureModal(); prefs(); fill(preKey);
        m.classList.remove('hidden');
    }
    function close() { const m = $('pc-modal'); if (m) m.classList.add('hidden'); }

    /* ---------- печать ---------- */
    let printing = false;
    function go() {
        if (printing) return;
        const p = read();
        if (!p.sections.length) { try { showToast('Выбери хотя бы один раздел'); } catch (_) {} return; }
        const r = render(p);
        if (!r.count) { try { showToast('Нечего печатать — выбранные разделы пусты'); } catch (_) {} return; }
        close();
        let root = $('mh-print-root'); if (root) root.remove();
        root = document.createElement('div'); root.id = 'mh-print-root'; root.innerHTML = r.html;
        document.body.appendChild(root);
        printing = true;
        const done = () => {
            window.removeEventListener('afterprint', done);
            document.body.classList.remove('mh-printing');
            const x = $('mh-print-root'); if (x) x.remove();
            printing = false;
        };
        window.addEventListener('afterprint', done);
        const imgs = Array.from(root.querySelectorAll('img'));
        const ready = Promise.race([
            Promise.all(imgs.map(im => im.complete ? 0 : new Promise(res => { im.onload = im.onerror = res; }))),
            new Promise(res => setTimeout(res, 5000))
        ]);
        ready.then(() => {
            document.body.classList.add('mh-printing');
            requestAnimationFrame(() => setTimeout(() => {
                try { window.print(); } catch (_) { done(); }
                setTimeout(() => { if (printing) done(); }, 120000);      // запасной вариант, если браузер не прислал afterprint
            }, 60));
        });
    }
    window.mhPrintCatalog = open;

    /* ---------- кнопки ---------- */
    function addPageButtons() {
        [['cds', 'cds'], ['vinyls', 'vinyls'], ['games', 'games']].forEach(([page, key]) => {
            const bar = document.querySelector(`#${page} > div:first-child > div:last-child`);
            if (!bar || bar.querySelector('[data-print-col]')) return;
            const b = document.createElement('button');
            b.type = 'button'; b.dataset.printCol = key;
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.title = 'Каталог для печати или PDF';
            b.textContent = '🖨 Печать';
            b.addEventListener('click', () => open(key));
            const share = bar.querySelector('[data-share-col]');
            if (share) share.insertAdjacentElement('afterend', b); else bar.insertBefore(b, bar.firstChild);
        });
    }
    function addSettings() {
        if ($('print-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'print-card'; card.className = 'glass p-8 rounded-3xl space-y-4';
        card.dataset.stab = 'data';
        card.innerHTML = `<h3 class="font-bold text-xl">🖨 Печать / PDF</h3>
            <p class="text-sm text-gray-400">Каталог всей коллекции в аккуратном виде: выбери разделы и поля, а в окне печати — «Сохранить как PDF».</p>
            <button type="button" class="pc-open-btn" id="pc-open">🖨 Печать / PDF…</button>`;
        host.appendChild(card);
        $('pc-open').addEventListener('click', () => open());
        return true;
    }

    function init() {
        prefs(); ensureModal();
        try { addPageButtons(); } catch (_) {}
        if (typeof renderAll === 'function') {
            const base = renderAll;
            renderAll = function () { const r = base.apply(this, arguments); try { addPageButtons(); } catch (_) {} return r; };
        }
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 70-print-catalog.js', err); }

;/* 71-game-covers.js */
try {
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
} catch (err) { console.error('[MIRVEL] 71-game-covers.js', err); }

;/* 72-play-queue.js */
try {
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
        b.querySelectorAll('.mq-list').forEach(l => { keep[l.dataset.tier] = l.scrollTop; });
        const cl = b.querySelector('.mq-candlist'); const candTop = cl ? cl.scrollTop : 0;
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
} catch (err) { console.error('[MIRVEL] 72-play-queue.js', err); }
