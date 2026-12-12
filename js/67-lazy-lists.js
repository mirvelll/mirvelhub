/* =========================================================
   MIRVEL HUB — 67-lazy-lists.js (подключается последним)
   Списки порциями: в длинных сетках (CD, винил, игры, вещи, желаемое) сначала видны первые N карточек
   (по умолчанию 30), остальные подгружаются при прокрутке (или кнопкой «Показать ещё»).

   Как это устроено (чтобы ничего не ломать):
   • карточки НЕ удаляются из страницы — лишние просто скрыты атрибутом data-lz. Поэтому поиск, фильтры,
     сортировка, «Выбрать все», массовые действия, счётчики и статистика работают по всему списку;
   • если другой код прокручивает к скрытой карточке (Ctrl+K, «Избранное» и т. п.) — порция раскрывается сама;
   • выключается в Настройки → «Интерфейс» → «Списки порциями». Выключено = всё как раньше.
   Данные: data.lazyLists = { on: true, size: 30 }  (size 0 = «Все»).
   Откат: убрать '67-lazy-lists.js' из списка в 00-storage.js.
   ========================================================= */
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

    function apply(id) {
        try { apply0(id); }
        finally { if (id === 'games-grid' && window.mhFillGameImgs) window.mhFillGameImgs($(id)); }   // карточки игр рождаются без картинок — подставляем у тех, что стали видны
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
        busy = true;
        try {
            // 1) всё показываем (сбрасываем свои пометки)
            kids.forEach(k => { if (k.hasAttribute('data-lz')) k.removeAttribute('data-lz'); });
            // в порцию считаем только карточки, которые не спрятал другой код (свёрнутая группа, фильтр, «Только набор»)
            let cards = kids.filter(c => isCard(c) && counted(c, g));
            if (!p.on || !p.size || !cards.length) { drop(s); return; }
            const sig = sigOf(cards);
            if (!s.limit || sig !== s.sig) { s.limit = p.size; s.sig = sig; }   // другой список (фильтр/сортировка) — начинаем сначала
            if (s.limit < p.size) s.limit = p.size;
            if (cards.length <= s.limit) { drop(s); return; }
            // 2) скрываем лишние карточки
            const hide = new Set(cards.slice(s.limit));
            const cardSet = new Set(cards);
            // 3) заголовки групп, под которыми всё скрыто, тоже прячем
            let nextHidden = false;
            for (let i = kids.length - 1; i >= 0; i--) {
                const k = kids[i];
                if (isCard(k)) { if (cardSet.has(k)) nextHidden = hide.has(k); }
                else if (nextHidden) hide.add(k);
            }
            hide.forEach(k => k.setAttribute('data-lz', '1'));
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
        s.sentinel.querySelector('.lz-cnt').textContent = `Показано ${Math.min(s.limit, total)} из ${total}`;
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
            s.mo2 = new MutationObserver(() => { if (!busy) apply(id); });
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
    window.MirvelLazy = { apply: applyAll, reveal, plan };
})();
