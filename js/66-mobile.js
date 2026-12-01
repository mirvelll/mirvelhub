/* =========================================================
   MIRVEL HUB — 66-mobile.js (подключать последним)
   Только для телефона (экран ≤ 640px); на ПК ничего не делает.
   • Системная кнопка / жест «Назад» закрывает верхнее окно, а не уходит с сайта
   • Свайп вниз за «ручку» (верх шторки) закрывает окно
   Стили шторки — в css/mobile.css
   ========================================================= */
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
