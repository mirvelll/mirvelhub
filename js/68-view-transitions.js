/* =========================================================
   MIRVEL HUB — 68-view-transitions.js (подключается последним)
   Плавные переходы на View Transitions API:
   • открытие/закрытие страницы релиза (CD / винил) и страницы игры — обложка «перелетает» из карточки
     в окно и обратно;
   • переключение разделов из бокового меню — старая страница мягко растворяется, новая выезжает как раньше.

   Как это устроено (чтобы ничего не ломать):
   • сам код страниц/окон не меняется: у двух окон (#game-detail-modal, #music-detail-modal) подменяются
     только методы classList.add/remove для класса hidden — открытие/закрытие просто оборачивается в переход;
   • если браузер не умеет View Transitions, включён «Без анимаций» / «уменьшить движение» в системе или
     тумблер выключен — всё работает ровно как раньше, без ошибок;
   • выключается в Настройки → «Интерфейс» → «Плавные переходы между страницами».
   Данные: data.vtPrefs = { on: true }.
   Откат: убрать '68-view-transitions.js' из списка в 00-storage.js.
   ========================================================= */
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
