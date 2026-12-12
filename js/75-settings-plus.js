/* =========================================================
   MIRVEL HUB — 75-settings-plus.js (v20.93, подключается последним)
   Редизайн страницы «Настройки» без изменения данных и старой логики:
   • слева панель: поиск по настройкам + вертикальные вкладки (на телефоне — вкладки сверху, как раньше);
   • поиск работает сразу по ВСЕМ вкладкам, показывает подходящие карточки, подсвечивает найденный текст
     (CSS Custom Highlight API — текст на странице не переписывается) и считает совпадения у вкладок;
   • стеклянные карточки: свечение под курсором, мягкое появление, подъём при наведении;
   • лёгкая анимация наведения у карточек на «Главной».
   Вкладки и карточки по-прежнему делает 42-platform-settings.js (атрибут data-stab) — этот модуль только красит и ищет.
   Откат: убрать '75-settings-plus.js' из SCRIPTS в 00-storage.js (или удалить файл).
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    const css = document.createElement('style');
    css.id = 'mh-sp-css';
    css.textContent = `
    /* ---------- каркас: слева панель, справа карточки (только ПК) ---------- */
    @media (min-width:1024px){
        #profile:not(.hidden){display:grid;grid-template-columns:250px minmax(0,1fr);column-gap:32px;align-items:start}
        #profile > h2{grid-column:1/-1}
        #profile > #mh-set-side{grid-column:1;grid-row:2;position:sticky;top:20px}
        #profile > .grid{grid-column:2;grid-row:2;max-width:none!important;grid-template-columns:minmax(0,1fr)!important;min-width:0}
        #mh-set-side #mh-set-tabs{flex-direction:column;align-items:stretch;overflow:visible;gap:6px;margin:0!important;padding:0!important;position:static!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
        #mh-set-side .mhst{justify-content:flex-start;border-radius:16px;padding:11px 14px;font-size:14px;width:100%;background:transparent;border-color:transparent;position:relative}
        #mh-set-side .mhst:hover{background:rgba(255,255,255,.06);transform:translateX(3px)}
        #mh-set-side .mhst.is-on{background:linear-gradient(135deg,rgba(var(--theme-rgb,139,92,246),.28),rgba(34,211,238,.08));border-color:rgba(var(--theme-rgb,139,92,246),.5);transform:none;box-shadow:0 8px 24px rgba(var(--theme-rgb,139,92,246),.18)}
        #mh-set-side .mhst.is-on::before{content:'';position:absolute;left:-1px;top:20%;bottom:20%;width:3px;border-radius:3px;background:var(--theme-btn,#8b5cf6);box-shadow:0 0 12px rgba(var(--theme-rgb,139,92,246),.9)}
    }
    @media (max-width:1023px){
        #mh-set-side{margin:-12px 0 6px}
        #mh-set-side #mh-set-tabs{margin-top:10px!important}
    }
    #mh-set-side{display:block}
    #mh-set-side .mhst[data-n]::after{content:attr(data-n);margin-left:auto;min-width:20px;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:900;text-align:center;color:#fff;background:rgba(var(--theme-rgb,139,92,246),.7)}
    #mh-set-side .mhst[data-n="0"]{opacity:.35}
    #mh-set-side .mhst[data-n="0"]::after{background:rgba(255,255,255,.12);color:#9ca3af}
    #mh-set-side .mhst > span.ico{display:inline-block;transition:transform .25s var(--ease-out,ease)}
    #mh-set-side .mhst:hover > span.ico{transform:scale(1.25) rotate(-6deg)}

    /* ---------- поиск ---------- */
    #mh-set-search{position:relative;margin-bottom:14px}
    #mh-set-q{width:100%;padding:12px 44px 12px 42px;border-radius:16px;font-size:14px;color:#fff;
        background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);outline:0;
        -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);
        transition:border-color .2s,box-shadow .25s,background .2s}
    #mh-set-q::placeholder{color:#6b7280}
    #mh-set-q:hover{background:rgba(255,255,255,.08)}
    #mh-set-q:focus{border-color:rgba(var(--theme-rgb,139,92,246),.8);background:rgba(255,255,255,.08);box-shadow:0 0 0 4px rgba(var(--theme-rgb,139,92,246),.18),0 10px 30px rgba(0,0,0,.35)}
    #mh-set-search .ic{position:absolute;left:15px;top:50%;translate:0 -50%;font-size:15px;pointer-events:none;opacity:.75}
    #mh-set-search .clr{position:absolute;right:10px;top:50%;translate:0 -50%;width:28px;height:28px;border-radius:999px;border:0;background:rgba(255,255,255,.1);color:#d1d5db;font-size:13px;cursor:pointer;display:none}
    #mh-set-search .clr:hover{background:rgba(255,255,255,.2);color:#fff}
    #profile.mh-q-on #mh-set-search .clr{display:block}
    #mh-set-count{font-size:12px;color:#9ca3af;margin:8px 4px 0;min-height:16px}
    #mh-set-empty{display:none;padding:34px 20px;border-radius:24px;text-align:center;color:#9ca3af;font-size:14px;border:1px dashed rgba(255,255,255,.14);background:rgba(255,255,255,.03)}
    #mh-set-empty b{display:block;font-size:30px;margin-bottom:6px}
    #profile.mh-q-on.mh-q-none #mh-set-empty{display:block}

    /* поиск по всем вкладкам: показываем найденные карточки (перекрывает правила вкладок из 42-platform-settings.js) */
    #profile.mh-q-on [data-stab]:not(.mh-q-hit){display:none!important}
    #profile.mh-q-on [data-stab].mh-q-hit{display:block!important}
    #profile.mh-q-on [data-stab].mh-q-hit > h3[data-qtab]::after{content:attr(data-qtab)!important;flex:0 0 auto!important;margin-left:auto;font-size:10px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#c4b5fd;padding:3px 9px;border-radius:999px;background:rgba(var(--theme-rgb,139,92,246),.18);border:1px solid rgba(var(--theme-rgb,139,92,246),.35)}
    ::highlight(mh-q){background-color:rgba(250,204,21,.38);color:#fff}

    /* ---------- стеклянные карточки настроек ---------- */
    #profile .glass{
        background:linear-gradient(150deg,rgba(255,255,255,.075),rgba(255,255,255,.02) 55%),var(--glass,rgba(20,20,28,.6));
        border-color:rgba(255,255,255,.1)!important;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 14px 40px rgba(0,0,0,.32);
    }
    #profile .glass::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
        background:radial-gradient(420px circle at var(--mx,50%) var(--my,0%),rgba(var(--theme-rgb,139,92,246),.16),transparent 60%)}
    #profile .glass:hover::after{opacity:1}
    #profile .glass{transition:translate .3s var(--ease-out,ease),border-color .3s,box-shadow .3s,background-color .3s}
    #profile .glass:hover{translate:0 -2px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 20px 50px rgba(0,0,0,.4),0 0 0 1px rgba(var(--theme-rgb,139,92,246),.25)}
    #profile .glass > h3{display:flex;align-items:center;gap:10px}
    /* переключатели и ползунки в настройках — чуть живее */
    #profile input[type=checkbox]{transition:transform .15s}
    #profile input[type=checkbox]:active{transform:scale(.9)}
    #profile label:hover > input[type=checkbox]{filter:brightness(1.15)}

    /* ---------- «Главная»: карточки реагируют на курсор ---------- */
    #home .glass{position:relative;transition:translate .3s var(--ease-out,ease),transform .3s var(--ease-out,ease),border-color .3s,box-shadow .3s}
    #home .glass::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
        background:radial-gradient(360px circle at var(--mx,50%) var(--my,0%),rgba(var(--theme-rgb,139,92,246),.13),transparent 60%)}
    #home .glass:hover::after{opacity:1}
    @media (hover:hover){#home .glass:hover{translate:0 -3px;border-color:rgba(var(--theme-rgb,139,92,246),.35)}}

    @media (prefers-reduced-motion:reduce){
        #profile .glass:hover,#home .glass:hover{translate:none!important}
        #mh-set-side .mhst:hover{transform:none!important}
        #profile .glass::after,#home .glass::after{transition:none}
    }
    @media print{#mh-set-side{display:none!important}}
    `;
    document.head.appendChild(css);

    /* ---------- слова-синонимы по вкладкам: «бэкап» найдёт «Данные и хранилище» и т. п. ---------- */
    const ALIAS = [
        [/аккаунт/i, 'профиль ник никнейм имя аватар баннер описание исполнители опыт уровень xp'],
        [/интерфейс/i, 'язык русский english українська звуки скробблинг компактный плотность'],
        [/внешний вид|оформлен/i, 'тема цвет фон анимации шрифт карточки'],
        [/атмосфер|проигрыв/i, 'звук музыка пластинка шум громкость'],
        [/платформ/i, 'игры платформа логотип steam xbox playstation'],
        [/обложк/i, 'картинки игры постер'],
        [/данные и хранилище/i, 'бэкап backup экспорт импорт резервная копия json сохранить файл'],
        [/печать|pdf/i, 'принтер каталог распечатать'],
        [/промпт/i, 'нейросеть шаблон chatgpt']
    ];
    const aliasOf = b => { const h = (b.querySelector('h2,h3')?.textContent || '') + ' ' + (b.id || ''); return ALIAS.filter(a => a[0].test(h)).map(a => a[1]).join(' '); };
    const TAB_NAMES = { profile: '👤 Профиль', look: '🎨 Внешний вид', games: '🎮 Игры', sound: '🔊 Атмосфера', prompts: '📝 Промпты', data: '💾 Данные' };

    const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
    let side, input, countEl, emptyEl;

    function blocks() {
        const prof = $('profile');
        return prof ? [...prof.querySelectorAll('[data-stab]')].filter(b => b.dataset.stab !== 'none' && b.parentElement) : [];
    }

    function clearHighlight() { try { if (window.CSS && CSS.highlights) CSS.highlights.delete('mh-q'); } catch (_) {} }
    function highlight(hits, q) {
        clearHighlight();
        try {
            if (!(window.CSS && CSS.highlights && typeof Highlight === 'function') || !q) return;
            const ranges = [];
            for (const b of hits) {
                const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, {
                    acceptNode: n => (n.parentElement && !/^(SCRIPT|STYLE|TEXTAREA|OPTION)$/.test(n.parentElement.tagName) && n.nodeValue.trim()) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
                });
                let n;
                while ((n = w.nextNode()) && ranges.length < 250) {
                    const t = norm(n.nodeValue);
                    let i = t.indexOf(q);
                    while (i >= 0 && ranges.length < 250) {
                        const r = new Range(); r.setStart(n, i); r.setEnd(n, i + q.length); ranges.push(r);
                        i = t.indexOf(q, i + q.length);
                    }
                }
            }
            if (ranges.length) CSS.highlights.set('mh-q', new Highlight(...ranges));
        } catch (_) {}
    }

    function run() {
        const prof = $('profile'); if (!prof || !input) return;
        const q = norm(input.value).trim();
        const all = blocks();
        all.forEach(b => b.classList.remove('mh-q-hit'));
        const nav = $('mh-set-tabs');
        if (!q) {
            prof.classList.remove('mh-q-on', 'mh-q-none');
            if (countEl) countEl.textContent = '';
            if (nav) nav.querySelectorAll('[data-n]').forEach(b => b.removeAttribute('data-n'));
            clearHighlight();
            return;
        }
        const perTab = {}, hits = [];
        const words = q.split(/\s+/).filter(Boolean);
        all.forEach(b => {
            const tab = b.dataset.stab;
            const hay = norm(b.textContent) + ' ' + norm(aliasOf(b));
            if (words.every(w => hay.includes(w))) {
                b.classList.add('mh-q-hit');
                const h = b.querySelector(':scope > h3, :scope > h2'); if (h) h.dataset.qtab = TAB_NAMES[tab] || '';
                hits.push(b); perTab[tab] = (perTab[tab] || 0) + 1;
            }
        });
        prof.classList.add('mh-q-on');
        prof.classList.toggle('mh-q-none', !hits.length);
        if (countEl) countEl.textContent = hits.length ? `Найдено карточек: ${hits.length}` : '';
        if (nav) nav.querySelectorAll('[data-t]').forEach(b => b.setAttribute('data-n', String(perTab[b.dataset.t] || 0)));
        highlight(hits, words.length === 1 ? q : words.sort((a, b) => b.length - a.length)[0]);
    }

    function clearSearch(focus) {
        if (!input) return;
        input.value = ''; run();
        if (focus) input.focus();
    }

    function build() {
        const prof = $('profile');
        if (!prof || $('mh-set-side')) return !!$('mh-set-side');
        const h2 = prof.querySelector(':scope > h2'); if (!h2) return false;
        side = document.createElement('div'); side.id = 'mh-set-side';
        side.innerHTML = '<div id="mh-set-search"><span class="ic" aria-hidden="true">🔎</span>'
            + '<input id="mh-set-q" type="text" autocomplete="off" spellcheck="false" placeholder="Поиск по настройкам…" aria-label="Поиск по настройкам">'
            + '<button type="button" class="clr" aria-label="Очистить">✕</button></div><div id="mh-set-count"></div>';
        h2.insertAdjacentElement('afterend', side);
        input = $('mh-set-q'); countEl = $('mh-set-count');
        input.addEventListener('input', run);
        input.addEventListener('keydown', e => {
            if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); clearSearch(false); }
        });
        side.querySelector('.clr').addEventListener('click', () => clearSearch(true));
        // «ничего не найдено» — в конец сетки карточек
        const grid = prof.querySelector(':scope > .grid');
        emptyEl = document.createElement('div'); emptyEl.id = 'mh-set-empty';
        emptyEl.innerHTML = '<b>🤷</b>Такой настройки нет. Попробуй другое слово — например «тема», «бэкап» или «звук».';
        (grid || prof).appendChild(emptyEl);
        return true;
    }

    // панель вкладок (создаёт 42-platform-settings.js) переезжает под поиск
    function adoptNav() {
        const nav = $('mh-set-tabs'), s = $('mh-set-side');
        if (!nav || !s) return;
        if (nav.parentElement !== s) s.appendChild(nav);
        // иконка вкладки в отдельный span — чтобы анимировать только её
        nav.querySelectorAll('.mhst:not([data-ico])').forEach(b => {
            b.dataset.ico = '1';
            const m = b.textContent.match(/^\s*(\S+)\s+([\s\S]*)$/);
            if (m && !b.querySelector('.ico')) b.innerHTML = '<span class="ico">' + m[1] + '</span><span>' + m[2].replace(/</g, '&lt;') + '</span>';
        });
    }

    // клик по вкладке сбрасывает поиск (раньше старого обработчика — он перерисует вкладку)
    function hookNavClick() {
        const s = $('mh-set-side'); if (!s || s.dataset.hooked) return;
        s.dataset.hooked = '1';
        s.addEventListener('click', e => {
            if (e.target.closest('[data-t]') && input && input.value) { input.value = ''; run(); }
        }, true);
    }

    /* ---------- свечение под курсором (одно делегированное событие на всю страницу) ---------- */
    let rafId = 0, lastEv = null;
    document.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch' || reduce.matches) return;
        lastEv = e;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = 0;
            const t = lastEv && lastEv.target;
            const g = t && t.closest && t.closest('#profile .glass, #home .glass');
            if (!g) return;
            const r = g.getBoundingClientRect();
            g.style.setProperty('--mx', (lastEv.clientX - r.left) + 'px');
            g.style.setProperty('--my', (lastEv.clientY - r.top) + 'px');
        });
    }, { passive: true });

    /* ---------- старт ---------- */
    function init() {
        if (!build()) return;
        adoptNav(); hookNavClick();
        const prof = $('profile');
        // вкладки и карточки подъезжают позже (другие модули) — подхватываем без лишней работы
        let q = 0;
        new MutationObserver(() => {
            if (q) return;
            q = requestAnimationFrame(() => {
                q = 0; adoptNav();
                if (input && input.value) run();
            });
        }).observe(prof, { childList: true, subtree: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    // команда в Ctrl+K
    try {
        if (typeof PALETTE_ACTIONS !== 'undefined' && Array.isArray(PALETTE_ACTIONS) && !PALETTE_ACTIONS.some(a => a && a.title === 'Поиск по настройкам'))
            PALETTE_ACTIONS.push({
                icon: '⚙️', title: 'Поиск по настройкам', hint: 'Открыть настройки и искать нужную',
                run: () => { try { showPage('profile'); } catch (_) {} setTimeout(() => { const i = $('mh-set-q'); if (i) { i.focus(); i.select(); } }, 150); }
            });
    } catch (_) {}
})();
