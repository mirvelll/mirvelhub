// Свет за курсором на карточках (стили — css/hover.css). Только для мыши.
(() => {
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const SEL = 'main .glass:not(.no-hover), .an-card, .gdx-tile, .ax-tile, .opt-card, .mh-st-card, .cd-card';
    let ev = null;
    function paint() {
        const el = ev.target.closest && ev.target.closest(SEL);
        if (el) {
            const r = el.getBoundingClientRect();
            el.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
            el.style.setProperty('--my', (ev.clientY - r.top) + 'px');
            el.classList.add('mv-lit');
        }
        ev = null;
    }
    document.addEventListener('pointermove', e => {
        if (!ev) requestAnimationFrame(paint);
        ev = e;
    }, { passive: true });
})();
