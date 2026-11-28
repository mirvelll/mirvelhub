/* Раскладка главной: блоки можно перетаскивать, менять им ширину; соседние «половинки» встают рядом.
   Хранится в data.homeLayout = { order: [ключи блоков], size: { ключ: 'half' } }. Нет записи — главная как раньше.
   Работает только на широких экранах (от 768px): на телефоне главная остаётся прежней.
   Порядок задаётся CSS-свойством order, DOM не переставляется — другие скрипты ничего не замечают. */
(() => {
    const $ = id => document.getElementById(id);
    const home = () => $('home');
    const BLOCKS = [
        { k: 'banner',  t: '👋 Приветствие',           get: () => $('greeting-banner') },
        { k: 'daily',   t: '🎮 Игра и пластинка дня',  get: () => document.querySelector('#home > .daily-row') },
        { k: 'stats',   t: '📊 Карточки статистики',   get: () => $('stat-music-col-val')?.closest('.grid') },
        { k: 'fav',     t: '⭐ Любимое',               get: () => $('mh-fav-row') },
        { k: 'goal',    t: '🎯 Цели',                  get: () => $('home-goal') },
        { k: 'ach',     t: '🏆 Достижения',            get: () => $('home-ach') },
        { k: 'spot',    t: '✨ Избранное',             get: () => $('spot-section') },
        { k: 'month',   t: '📅 Артист и альбом месяца', get: () => $('fav-artist-img-wrapper')?.closest('.grid') },
        { k: 'artists', t: '🎤 Статистика по артистам', get: () => $('artist-stats-grid')?.closest('.glass') },
        { k: 'quote',   t: '💬 Цитата дня',            get: () => $('quote-card-container')?.closest('.glass') },
        { k: 'sites',   t: '🌐 Сайты',                 get: () => $('music-sites-grid')?.closest('.glass') }
    ];
    let editing = false, drag = null, lastSig = '', defaultKeys = null;
    const wide = () => window.matchMedia('(min-width:768px)').matches;
    const reduce = () => window.matchMedia('(prefers-reduced-motion:reduce)').matches;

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
    @media (min-width:768px){
      #home.mh-lay{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:1.5rem;row-gap:0;align-items:stretch}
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
      #home.mh-lay-edit>[data-mh-lay]:not([data-mh-hidden]){position:relative;outline:2px dashed rgba(var(--theme-rgb),.6);outline-offset:6px;border-radius:1.5rem;cursor:grab;user-select:none;-webkit-user-select:none}
      #home.mh-lay-edit>[data-mh-lay]>*:not(.lay-tb){pointer-events:none}
      #home.mh-lay-edit>[data-mh-lay]{overflow:visible!important}
      #home.mh-lay-edit>[data-mh-lay].lay-src{opacity:.4;outline-color:#22d3ee}
      #home.mh-lay-edit>[data-mh-lay].lay-merge{outline:3px solid #22d3ee}
      .lay-tb{display:none;position:absolute;top:-20px;right:14px;z-index:50;gap:6px;align-items:center;cursor:default}
      #home.mh-lay-edit .lay-tb{display:flex}
      .lay-tb .lay-name{background:rgba(0,0,0,.65);border-radius:10px;padding:6px 10px;font-size:12px;font-weight:800;color:#fff;pointer-events:none}
      .lay-tb .lay-grip{cursor:grab;touch-action:none}
      .lay-tb button{pointer-events:auto}
      .lay-hint{position:fixed;z-index:200;pointer-events:none;border-radius:12px;background:rgba(34,211,238,.28);border:2px solid #22d3ee}
      .lay-ghost{position:fixed;z-index:210;pointer-events:none;padding:8px 14px;border-radius:12px;background:rgba(124,58,237,.9);color:#fff;font-weight:800;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
    }
    @media (max-width:767px){.mh-lay-bar,.lay-tb,.mh-lay-btn{display:none!important}}
    .mh-lay-btn{position:absolute;top:12px;right:56px;width:36px;height:36px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);font-size:16px;cursor:pointer;color:#fff}
    .mh-lay-btn:hover{background:rgba(255,255,255,.16)}`;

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
        ranked.forEach((b, i) => { b.el.dataset.mhLay = b.k; b.el.style.order = String(i); });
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

    /* ---- плавное перемещение (FLIP) ---- */
    function snap() { const m = new Map(); els().filter(shown).forEach(b => m.set(b.el, b.el.getBoundingClientRect())); return m; }
    function flip(before) {
        if (reduce()) return;
        before.forEach((r0, el) => {
            const r1 = el.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top;
            if (!dx && !dy) return;
            el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
        });
    }

    /* ---- перетаскивание ---- */
    function blockAt(x, y, skip) {
        return els().filter(b => b.el !== skip && shown(b)).find(b => { const r = b.el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
    }
    function clearHint() { document.querySelectorAll('.lay-hint').forEach(n => n.remove()); document.querySelectorAll('.lay-merge').forEach(n => n.classList.remove('lay-merge')); }
    function onMove(e) {
        const d = drag; if (!d) return;
        d.x = e.clientX; d.y = e.clientY;
        if (!d.on) {
            if (Math.hypot(d.x - d.sx, d.y - d.sy) < 6) return;
            d.on = true; d.el.classList.add('lay-src'); document.body.style.cursor = 'grabbing';
            d.ghost = document.createElement('div'); d.ghost.className = 'lay-ghost'; d.ghost.textContent = d.b.t; document.body.appendChild(d.ghost);
        }
        d.ghost.style.left = d.x + 14 + 'px'; d.ghost.style.top = d.y + 10 + 'px';
        if (!d.raf) d.raf = requestAnimationFrame(tick);
    }
    function tick() {
        const d = drag; if (!d) return; d.raf = 0;
        // автопрокрутка у краёв окна
        const edge = 70; if (d.y < edge) scrollBy(0, -Math.ceil((edge - d.y) / 4)); else if (d.y > innerHeight - edge) scrollBy(0, Math.ceil((d.y - (innerHeight - edge)) / 4));
        if (d.y < edge || d.y > innerHeight - edge) d.raf = requestAnimationFrame(tick);
        clearHint(); d.merge = null;
        const t = blockAt(d.x, d.y, d.el); if (!t) return;
        const r = t.el.getBoundingClientRect(), hr = home().getBoundingClientRect();
        const isFull = r.width > hr.width * 0.7, fx = (d.x - r.left) / r.width;
        if (isFull && (fx < 0.22 || fx > 0.78)) {                               // край широкого блока → поставить рядом
            d.merge = { t, side: fx < 0.5 ? 'left' : 'right' };
            t.el.classList.add('lay-merge');
            const h = document.createElement('div'); h.className = 'lay-hint';
            h.style.cssText = `top:${r.top}px;height:${r.height}px;width:${r.width * 0.4}px;left:${d.merge.side === 'left' ? r.left : r.right - r.width * 0.4}px`;
            document.body.appendChild(h); return;
        }
        if (performance.now() < d.cool) return;
        const after = isFull ? (d.y - r.top) / r.height > 0.5 : fx > 0.5;
        const cur = fullOrder(els()), rest = cur.filter(k => k !== d.b.k);
        const idx = rest.indexOf(t.k) + (after ? 1 : 0);
        const next = rest.slice(0, idx).concat(d.b.k, rest.slice(idx));
        if (next.join() === cur.join()) return;
        const rects = snap(); mut().order = next; apply(); flip(rects); d.cool = performance.now() + 180; d.moved = true;
    }
    function onUp() {
        const d = drag; if (!d) return;
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
        cancelAnimationFrame(d.raf); drag = null;
        clearHint(); d.el.classList.remove('lay-src'); document.body.style.cursor = '';
        if (d.ghost) d.ghost.remove();
        if (!d.on) return;
        if (d.merge) {
            const rects = snap(), L = mut(), rest = fullOrder(els()).filter(k => k !== d.b.k);
            const i = rest.indexOf(d.merge.t.k) + (d.merge.side === 'right' ? 1 : 0);
            rest.splice(i, 0, d.b.k); L.order = rest; L.size[d.b.k] = L.size[d.merge.t.k] = 'half';
            apply(); flip(rects);
        }
        if (d.moved || d.merge) { mut().order = fullOrder(els()); persistData(); }
    }
    function down(e) {
        if (!editing || drag || e.button > 0 || !wide()) return;
        const el = e.target.closest('#home > [data-mh-lay]'); if (!el) return;
        if (e.target.closest('.lay-tb') && !e.target.closest('.lay-grip')) return;
        const b = els().find(x => x.el === el); if (!b) return;
        drag = { b, el, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, raf: 0, cool: 0, ghost: null, merge: null, moved: false };
        window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
        e.preventDefault();
    }

    /* ---- режим правки ---- */
    function setEdit(on) {
        if (!wide()) { try { showToast('Раскладка главной доступна на широком экране (ПК/планшет)'); } catch (_) {} return; }
        editing = on; const h = home();
        h.querySelectorAll('.lay-tb').forEach(n => on || n.remove());
        h.querySelector(':scope > .mh-lay-bar')?.remove();
        if (on) {
            const bar = document.createElement('div'); bar.className = 'mh-lay-bar';
            bar.innerHTML = '<span class="grow"><b>🧩 Раскладка главной.</b> Тяните блок мышью, чтобы переставить. Бросьте у левого/правого края широкого блока — встанут рядом. Кнопка ширины — «Половина / Во всю ширину».</span><button type="button" data-a="reset">↺ Сбросить</button><button type="button" class="ok" data-a="done">Готово</button>';
            bar.addEventListener('click', e => {
                const a = e.target.closest('button')?.dataset.a;
                if (a === 'done') setEdit(false);
                if (a === 'reset') { if (confirm('Сбросить раскладку главной к стандартной?')) reset(); }
            });
            const tools = h.querySelector(':scope > .mh-home-tools');
            (tools || h).insertAdjacentElement(tools ? 'afterend' : 'afterbegin', bar);
            scrollTo({ top: 0, behavior: 'smooth' });
        }
        apply();
    }
    function reset() {
        delete data.homeLayout;
        els().forEach(b => { b.el.style.order = ''; delete b.el.dataset.lay; delete b.el.dataset.mhLay; b.el.querySelector(':scope > .lay-tb')?.remove(); });
        apply(); persistData();
        try { showToast('Раскладка сброшена'); } catch (_) {}
        if (editing) { const l = els(); toolbars(l); }
    }

    function mount() {
        const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        let tries = 0;
        const iv = setInterval(() => {
            const tools = home() && home().querySelector(':scope > .mh-home-tools');
            if (tools && !tools.querySelector('.mh-lay-btn')) {
                const b = document.createElement('button'); b.type = 'button'; b.className = 'mh-lay-btn'; b.textContent = '🧩'; b.title = 'Раскладка главной: перетаскивание и размеры блоков';
                b.addEventListener('click', () => setEdit(!editing)); tools.appendChild(b);
            }
            if ((tools && tools.querySelector('.mh-lay-btn')) || ++tries > 40) { clearInterval(iv); apply(); }
        }, 500);
        home().addEventListener('pointerdown', down);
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
