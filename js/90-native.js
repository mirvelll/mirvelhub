// Свои подсказки вместо title и свои выпадающие списки вместо системных. Только для мыши.
// Обложки проявляются плавно — только при первой загрузке, чтобы не мигать после перерисовок.
(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const seen = new Set();
    document.addEventListener('load', e => {
        const img = e.target;
        if (img.tagName !== 'IMG' || data.uiPrefs?.noAnim || seen.has(img.src)) return;
        // Не удерживать старые обложки base64 после импорта и замены изображений.
        if (seen.size >= 512) seen.delete(seen.values().next().value);
        seen.add(img.src);
        img.animate([{ opacity: 0 }, { opacity: getComputedStyle(img).opacity }], { duration: 350, easing: 'ease-out' });
    }, true);
})();

(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    // ---- подсказки ----
    let el = null, text = '', tip = null, timer = 0;
    const hideBubble = () => { clearTimeout(timer); tip?.remove(); tip = null; };
    // сайт может заново выставить title после клика — забираем и его
    const watch = new MutationObserver(() => {
        const t = el?.getAttribute('title');
        if (!t) return;
        text = t; el.removeAttribute('title');
        if (tip) tip.textContent = t;
    });
    function hideTip() {
        watch.disconnect(); hideBubble();
        if (el && !el.hasAttribute('title')) el.setAttribute('title', text);   // возвращаем как было
        el = null;
    }
    document.addEventListener('pointerover', e => {
        const t = e.target.closest?.('[title]');
        if (!t && el && el.contains(e.target)) return;
        if (t === el) return;
        hideTip();
        if (!t || !t.title || t.tagName === 'IFRAME') return;
        el = t; text = t.title; t.removeAttribute('title');
        watch.observe(t, { attributes: true, attributeFilter: ['title'] });
        if (!t.textContent.trim() && !t.hasAttribute('aria-label')) t.setAttribute('aria-label', text);
        timer = setTimeout(() => {
            if (!el.isConnected) return;
            tip = document.createElement('div'); tip.id = 'mv-tip'; tip.textContent = text;
            (el.closest('dialog') || document.body).appendChild(tip);
            const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
            tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
            tip.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
        }, 350);
    });
    document.addEventListener('pointerdown', hideBubble, true);
    document.addEventListener('keydown', hideBubble, true);

    // ---- списки: значение по-прежнему хранит настоящий <select> ----
    let list = null, sel = null;
    const close = () => { list?.remove(); list = sel = null; };
    function open(s) {
        close(); hideTip(); sel = s; s.focus();
        list = document.createElement('div'); list.className = 'mv-list'; list.setAttribute('role', 'listbox');
        let group = null;
        for (const o of s.options) {
            if (o.hidden) continue;
            const g = o.parentElement.tagName === 'OPTGROUP' ? o.parentElement : null;
            if (g && g !== group) { const d = document.createElement('div'); d.textContent = g.label; list.append(d); }
            group = g;
            const b = document.createElement('button');
            b.type = 'button'; b.textContent = o.text; b.disabled = o.disabled || !!g?.disabled;
            b.setAttribute('role', 'option'); b.setAttribute('aria-selected', o.selected);
            b.onclick = () => {
                const changed = s.selectedIndex !== o.index;
                s.selectedIndex = o.index; close(); s.focus();
                if (changed) for (const n of ['input', 'change']) s.dispatchEvent(new Event(n, { bubbles: true }));
            };
            list.append(b);
        }
        for (const n of ['pointerdown', 'mousedown', 'click']) list.addEventListener(n, e => e.stopPropagation());
        (s.closest('dialog') || document.body).appendChild(list);
        const r = s.getBoundingClientRect(), below = innerHeight - r.bottom - 12, up = below < 220 && r.top > below;
        list.style.minWidth = r.width + 'px';
        list.style.maxHeight = Math.min(320, up ? r.top - 12 : below) + 'px';
        list.style.left = Math.max(8, Math.min(r.left, innerWidth - list.offsetWidth - 8)) + 'px';
        list.style.top = (up ? r.top - list.offsetHeight - 4 : r.bottom + 4) + 'px';
        list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }
    document.addEventListener('mousedown', e => {
        const s = e.target.closest?.('select');
        if (s && e.button === 0 && !s.disabled && !s.multiple && s.size < 2) {
            e.preventDefault(); sel === s ? close() : open(s);
        } else if (list && !list.contains(e.target)) close();
    }, true);
    window.addEventListener('keydown', e => {
        if (!list) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); const s = sel; close(); s.focus(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const b = [...list.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
            b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length]?.focus();
        } else if (e.key === 'Tab') close();
    }, true);
    window.addEventListener('scroll', e => { hideTip(); if (list && !list.contains(e.target)) close(); }, true);
    window.addEventListener('resize', close);
})();
