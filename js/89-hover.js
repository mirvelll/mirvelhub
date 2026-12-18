// Одна обработка за кадр. Сначала читаем геометрию, затем меняем стили.
// Общие координаты для подсветки, наклона карточек и кнопок справа.
(() => {
    const root = document.documentElement;
    const motion = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    const cardSelector = 'main .glass, .game-card, .release-card, .an-card, .gdx-tile, .ax-tile, .opt-card, .mh-st-card, .cd-card';
    const spot = document.getElementById('mh-spot');
    const glow = document.getElementById('mh-cursor-glow');
    const magnets = [
        ['deck', document.getElementById('cozy-turntable-deck')],
        ['add', document.querySelector('.dk-wrap button.fab-add')],
        ['notes', document.querySelector('.dk-wrap button.notes-fab')]
    ].filter(([, el]) => el).map(([key, el]) => ({ key, el, x: 0, y: 0, nx: 0, ny: 0 }));
    const clamp = v => Math.max(-16, Math.min(16, v * .28));
    let frame = 0, target = null, x = 0, y = 0, tilted = null, active = false;

    function resetTilt() {
        if (!tilted) return;
        tilted.classList.remove('mh-tilt');
        tilted.style.removeProperty('--rx');
        tilted.style.removeProperty('--ry');
        tilted = null;
    }
    function move(m, dx, dy) {
        if (m.x === dx && m.y === dy) return;
        m.x = dx; m.y = dy;
        m.el.style.translate = dx || dy ? dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px' : '';
    }
    function clear() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0; target = null;
        if (!active) return;
        active = false;
        resetTilt();
        spot?.classList.remove('is-on');
        glow?.classList.remove('is-on');
        magnets.forEach(m => move(m, 0, 0));
    }
    function paint() {
        frame = 0;
        if (!motion.matches || data.uiPrefs?.noAnim || !target?.isConnected) { clear(); return; }
        const el = target.closest?.(cardSelector);
        target = null;
        const box = el?.getBoundingClientRect();
        const tilt = el && data.fxTilt !== false && el.matches('.game-card, .release-card') &&
            box.width && box.height && !el.closest('[data-lz]') ? el : null;
        for (const m of magnets) {
            m.nx = m.ny = 0;
            if (data.magnet?.[m.key] === false || !m.el.isConnected) continue;
            if (m.key === 'deck' && m.el.matches(':hover')) { m.nx = m.x; m.ny = m.y; continue; }
            const r = m.el.getBoundingClientRect();
            const dx = x - (r.left + r.width / 2 - m.x), dy = y - (r.top + r.height / 2 - m.y);
            if (dx * dx + dy * dy < 12100) { m.nx = clamp(dx); m.ny = clamp(dy); }
        }
        active = true;
        if (tilted !== tilt) {
            resetTilt();
            tilted = tilt;
            tilted?.classList.add('mh-tilt');
        }
        if (el) {
            const dx = x - box.left, dy = y - box.top;
            el.style.setProperty('--mx', dx + 'px');
            el.style.setProperty('--my', dy + 'px');
            if (!el.classList.contains('mv-lit')) el.classList.add('mv-lit');
            if (tilt) {
                el.style.setProperty('--ry', ((dx / box.width - .5) * 9).toFixed(2) + 'deg');
                el.style.setProperty('--rx', ((.5 - dy / box.height) * 9).toFixed(2) + 'deg');
            }
        }
        if (spot) {
            spot.classList.toggle('is-on', data.fxSpot !== false);
            if (data.fxSpot !== false) { spot.style.setProperty('--sx', x + 'px'); spot.style.setProperty('--sy', y + 'px'); }
        }
        if (glow) {
            const on = root.classList.contains('era-new') && !root.classList.contains('no-glow');
            glow.classList.toggle('is-on', on);
            if (on) glow.style.transform = `translate3d(${x}px,${y}px,0)`;
        }
        for (const m of magnets) move(m, m.nx, m.ny);
    }
    document.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch' || !motion.matches || data.uiPrefs?.noAnim) { clear(); return; }
        target = e.target; x = e.clientX; y = e.clientY;
        if (!frame) frame = requestAnimationFrame(paint);
    }, { passive: true });
    document.addEventListener('pointerleave', clear);
    root.addEventListener('mouseleave', clear);
    window.addEventListener('blur', clear);
    window.addEventListener('scroll', resetTilt, { passive: true });
    motion.addEventListener?.('change', clear);
    document.addEventListener('change', e => { if (e.target.id === 'uc-noanim') clear(); });
})();
