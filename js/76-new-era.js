/* =========================================================
   MIRVEL HUB — 76-new-era.js (v20.94, подключается последним)
   Логика «Новой эры» (стили — css/era.css, они работают, пока у <html> есть класс era-new):
   • переключатель «Эра оформления» в Настройки → Внешний вид (Новая эра / Классика, живой фон, свет за курсором);
   • слои #mh-aurora (фон) и #mh-cursor-glow (свет за курсором);
   • пятно света на карточках (--mx / --my);
   • команда в Ctrl+K.
   Выбор хранится только в браузере (localStorage, ключ mh_era), в данные и бэкапы не попадает.
   Откат: убрать '76-new-era.js' из SCRIPTS и <link css/era.css> из index.html — сайт станет «Классикой».
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const KEY = 'mh_era';
    const root = document.documentElement;

    function load() {
        let s = {};
        try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {}
        return { era: s.era === 'classic' ? 'classic' : 'new', aurora: s.aurora !== false, glow: s.glow !== false };
    }
    let st = load();
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} }

    function apply() {
        root.classList.toggle('era-new', st.era === 'new');
        root.classList.toggle('no-aurora', !st.aurora);
        root.classList.toggle('no-glow', !st.glow);
        renderCard();
    }

    /* ---------- слои ---------- */
    function mkLayers() {
        if (!$('mh-aurora')) {
            const a = document.createElement('div'); a.id = 'mh-aurora'; a.setAttribute('aria-hidden', 'true');
            a.innerHTML = '<i></i><i></i><i></i>';
            document.body.prepend(a);
        }
        if (!$('mh-cursor-glow')) {
            const g = document.createElement('div'); g.id = 'mh-cursor-glow'; g.setAttribute('aria-hidden', 'true');
            document.body.prepend(g);
        }
    }

    /* ---------- мышь: свет за курсором + пятно на карточках (один делегированный обработчик) ---------- */
    let raf = 0, ev = null;
    const SPOT = '.game-card, .release-card, .mh-st-card';
    document.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch' || !root.classList.contains('era-new')) return;
        ev = e;
        if (raf) return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            if (!ev) return;
            const g = $('mh-cursor-glow');
            if (g) { g.style.transform = `translate3d(${ev.clientX}px,${ev.clientY}px,0)`; g.classList.add('is-on'); }
            const t = ev.target, c = t && t.closest && t.closest(SPOT);
            if (c) {
                const r = c.getBoundingClientRect();
                c.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
                c.style.setProperty('--my', (ev.clientY - r.top) + 'px');
            }
        });
    }, { passive: true });
    document.addEventListener('pointerleave', () => { const g = $('mh-cursor-glow'); if (g) g.classList.remove('is-on'); });
    document.documentElement.addEventListener('mouseleave', () => { const g = $('mh-cursor-glow'); if (g) g.classList.remove('is-on'); });

    /* ---------- прокрутка: на время прокрутки фон замирает (см. era.css) ---------- */
    let scT = 0;
    window.addEventListener('scroll', () => {
        if (!root.classList.contains('era-new')) return;
        if (!scT) root.classList.add('is-scrolling');
        clearTimeout(scT);
        scT = setTimeout(() => { scT = 0; root.classList.remove('is-scrolling'); }, 200);
    }, { passive: true });

    /* ---------- карточка в настройках ---------- */
    const TILE = (key, title, text) => `<button type="button" class="era-tile${st.era === key ? ' is-on' : ''}" data-era="${key}" aria-pressed="${st.era === key}">
        <div class="era-prev ${key === 'new' ? 'is-new' : 'is-old'}"></div><b>${title}</b><small>${text}</small></button>`;
    function cardHTML() {
        const off = st.era !== 'new' ? ' disabled' : '';
        return '<h3 class="font-bold text-xl">✨ Оформление: эра</h3>'
            + '<p class="text-[12.5px] text-gray-400" style="line-height:1.5">Выбери, как выглядит сайт. Данные и бэкапы это не меняет — переключать можно в любой момент.</p>'
            + '<div class="era-tiles">'
            + TILE('new', 'Новая эра', 'Живой фон, стекло, свет под курсором')
            + TILE('classic', 'Классика', 'Тёмный спокойный вид, как раньше')
            + '</div>'
            + `<label class="era-sw"><span>Живой фон<small>Плавно плывущие цветные пятна и тонкое зерно</small></span><input type="checkbox" data-era-opt="aurora"${st.aurora ? ' checked' : ''}${off}></label>`
            + `<label class="era-sw"><span>Свет за курсором<small>Мягкое сияние следует за мышкой (только на компьютере)</small></span><input type="checkbox" data-era-opt="glow"${st.glow ? ' checked' : ''}${off}></label>`;
    }
    function renderCard() {
        const c = $('era-card'); if (!c) return;
        c.innerHTML = cardHTML();
    }
    function ensureCard() {
        if ($('era-card')) return;
        const grid = document.querySelector('#profile > .grid'); if (!grid) return;
        const c = document.createElement('div');
        c.id = 'era-card'; c.className = 'glass p-8 rounded-3xl space-y-4';
        c.innerHTML = cardHTML();
        c.addEventListener('click', e => {
            const t = e.target.closest('[data-era]'); if (!t) return;
            set({ era: t.dataset.era });
        });
        c.addEventListener('change', e => {
            const o = e.target.closest('[data-era-opt]'); if (!o) return;
            set({ [o.dataset.eraOpt]: o.checked });
        });
        grid.insertBefore(c, grid.firstChild);
    }

    function set(patch) {
        const before = st.era;
        st = Object.assign({}, st, patch); save(); apply();
        if (patch.era && patch.era !== before) { try { showToast(st.era === 'new' ? 'Новая эра включена ✨' : 'Классика вернулась', 'success'); } catch (_) {} }
    }
    window.mhEra = { get: () => ({ ...st }), set };

    /* ---------- старт ---------- */
    function init() {
        mkLayers(); apply();
        const prof = $('profile');
        if (prof) {
            ensureCard();
            new MutationObserver(() => { if (!$('era-card')) { ensureCard(); } }).observe(prof, { childList: true });
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    try {
        if (typeof PALETTE_ACTIONS !== 'undefined' && Array.isArray(PALETTE_ACTIONS) && !PALETTE_ACTIONS.some(a => a && a.title === 'Эра оформления'))
            PALETTE_ACTIONS.push({ icon: '✨', title: 'Эра оформления', hint: 'Переключить «Новая эра» / «Классика»', run: () => set({ era: st.era === 'new' ? 'classic' : 'new' }) });
    } catch (_) {}
})();
