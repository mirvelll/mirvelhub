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
