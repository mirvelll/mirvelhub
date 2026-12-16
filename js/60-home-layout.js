/* Раскладка главной: блоки можно перетаскивать, менять им ширину; соседние «половинки» встают рядом.
   Перетаскивание сделано так же, как на странице «Статистика»: блоки покачиваются, взятый блок летит за курсором,
   на его месте — пунктирная заготовка, остальные плавно расступаются, при броске блок «садится» на место.
   Хранится в data.homeLayout = { order: [ключи блоков], size: { ключ: 'half' } }. Нет записи — главная как раньше.
   Работает только на широких экранах (от 768px): на телефоне главная остаётся прежней.
   Порядок задаётся CSS-свойством order, DOM не переставляется — другие скрипты ничего не замечают. */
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
