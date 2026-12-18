/* =========================================================
   MIRVEL HUB — 73-compact-ui.js (подключается последним)
   Экономия места: главным остаётся то, что листаешь.
   1) «Игры»: статистика (карточки, бэклог, прогресс по платформам) — одной тонкой полоской «📊 Статистика ▾».
      ПКМ по полоске (или ⋯) — выбрать, какие цифры показывать в строке. По умолчанию свёрнуто.
   2) «Игры»: фильтры (платформа, статус, формат, режим, ачивки) и сортировка — под кнопкой «🎚 Фильтры ▾».
      Включённые фильтры остаются видны чипами с ✕, сортировка — рядом в строке. По умолчанию свёрнуто.
   3) «Желаемое»: планировщик бюджета и фильтры сворачиваются так же.
   4) Главная: карточки статистики сворачиваются в одну строку (по умолчанию развёрнуто),
      «Статистика по артистам», «Цитата дня», «Сайты» — по клику на заголовок.
   5) Меню по ПКМ (долгое нажатие на телефоне) и кнопка ⋯ на карточках игр, CD, винила, вещей и желаемого.
      Выключается в «Настройки → Интерфейс» — тогда всё как раньше (старые кнопки на карточках).
   6) ПКМ по кнопке «Вид» — выбрать «карточки / обложки / список» сразу.
   7) Сайдбар: разделы сворачиваются, чуть обновлён вид.
   Данные: data.cmpUi (необязательное поле; старые данные не ломаются). Старые кнопки и функции не трогаем:
   там, где можно, меню просто нажимает уже существующие кнопки.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const commit = () => { try { persistData(); } catch (_) {} };
    const txt = id => { const e = $(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };

    /* ---------- настройки ---------- */
    const DEF = { gsOpen: false, gfOpen: false, gsChips: ['cnt', 'done', 'avg', 'sum'], wbOpen: false, wfOpen: false, hsOpen: true, hc: {}, nvg: {}, cardMenu: true };
    function S() {
        let p = data.cmpUi;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = data.cmpUi = {};
        Object.keys(DEF).forEach(k => {
            const d = DEF[k];
            const bad = Array.isArray(d) ? !Array.isArray(p[k]) : (typeof p[k] !== typeof d || p[k] === null);
            if (bad) p[k] = Array.isArray(d) ? d.slice() : (typeof d === 'object' ? {} : d);
        });
        return p;
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* --- полоска-переключатель --- */
    .cu-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px;padding:7px 8px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
    .cu-bar-t{display:inline-flex;align-items:center;gap:8px;min-height:34px;padding:0 13px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#fff;font-weight:800;font-size:13px;cursor:pointer;transition:background .2s,border-color .2s}
    .cu-bar-t:hover,.cu-bar-t:focus-visible{background:rgba(255,255,255,.1);border-color:var(--theme-btn,#8b5cf6);outline:0}
    .cu-bar-ar{display:inline-block;font-size:11px;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
    .cu-bar-t[aria-expanded="true"] .cu-bar-ar{transform:rotate(180deg)}
    .mh-badge{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--theme-btn,#8b5cf6);color:#fff;font-size:11px;line-height:18px;text-align:center;font-weight:900}
    .mh-sum{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;min-width:0;flex:1}
    .mh-sc{display:inline-flex;align-items:center;gap:5px;font-size:13px;color:#d1d5db;white-space:nowrap}
    .mh-sc i{font-style:normal;opacity:.85}
    .mh-sc b{color:#fff;font-weight:800}
    .mh-fc{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border-radius:999px;border:1px solid rgba(var(--theme-rgb,139,92,246),.5);background:rgba(var(--theme-rgb,139,92,246),.16);color:#fff;font-size:12px;font-weight:700;cursor:pointer;transition:background .2s}
    .mh-fc:hover{background:rgba(var(--theme-rgb,139,92,246),.3)}
    .mh-fc b{opacity:.7;font-size:11px}
    .cu-bar-sp{flex:1}
    .cu-bar-sort{display:flex;align-items:center;gap:6px;margin-left:auto}
    .cu-bar-sort select{min-height:34px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#fff;font-size:13px;padding:0 10px;font-weight:700}
    .cu-bar-sort select option{background:#14141c;color:#fff}
    .cu-bar-sort button{min-height:34px;min-width:34px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#fff;font-weight:800;cursor:pointer}
    .cu-bar-sort button:hover{border-color:var(--theme-btn,#8b5cf6)}
    .cu-bar-cfg{min-height:34px;min-width:34px;border-radius:11px;border:1px solid rgba(255,255,255,.08);background:transparent;color:#9ca3af;font-size:18px;letter-spacing:1px;cursor:pointer;margin-left:auto}
    .cu-bar-cfg:hover{color:#fff;background:rgba(255,255,255,.07)}
    .cu-bar-sort + .cu-bar-cfg{margin-left:0}
    /* --- кнопки-фильтры (клик или ПКМ → меню выбора) --- */
    .mh-pks{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;flex:1}
    .mh-pkw{display:inline-flex;align-items:center;min-height:34px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);transition:background .2s,border-color .2s,box-shadow .2s}
    .mh-pkw:hover,.mh-pkw:focus-within,.mh-pkw.mh-cm-src{background:rgba(255,255,255,.1);border-color:var(--theme-btn,#8b5cf6)}
    .mh-pkw.is-on{background:rgba(var(--theme-rgb,139,92,246),.2);border-color:rgba(var(--theme-rgb,139,92,246),.65);box-shadow:0 2px 12px rgba(var(--theme-rgb,139,92,246),.18)}
    .mh-pkw.mh-cm-src{outline:0}
    .mh-pk{display:inline-flex;align-items:center;gap:7px;min-height:32px;padding:0 10px 0 12px;border:0;border-radius:10px;background:transparent;color:#e5e7eb;font-size:13px;font-weight:700;white-space:nowrap;cursor:pointer}
    .mh-pk:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:-2px}
    .mh-pkw.is-on .mh-pk{color:#fff}
    .mh-pk b{font-weight:800}
    .mh-pk-i{font-size:14px;line-height:1}
    .mh-pk-ar{font-size:10px;opacity:.6}
    .mh-pk-x{display:grid;place-items:center;flex:none;width:22px;height:22px;margin-right:5px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font-size:10px;cursor:pointer;transition:background .15s}
    .mh-pk-x:hover,.mh-pk-x:focus-visible{background:rgba(239,68,68,.5);outline:0}
    .mh-pk .mh-badge{margin-left:-2px}
    .mh-pk-v{margin-left:-6px}
    .mh-sortbox{display:flex;align-items:center;gap:8px;margin-left:auto}
    /* иконки статусов на карточках и в меню статуса — цветными эмодзи (⏸ ▶ ✔ 🗓️ иначе рисуются мелкими значками); только там, где нет цифр */
    .st-pill,.st-menu-it,.gx-status{font-variant-emoji:emoji}
    .mh-dirb{display:inline-flex;align-items:center;gap:7px;min-height:32px;padding:0 12px 0 10px;border:0;border-radius:10px;background:transparent;color:#e5e7eb;font-size:13px;font-weight:700;white-space:nowrap;cursor:pointer}
    .mh-dirb:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:-2px}
    .mh-dirb .mh-dir-ic{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:rgba(var(--theme-rgb,139,92,246),.28);color:#fff}
    .mh-dirb .mh-dir-ic svg{width:12px;height:12px}
    .mh-dirb .mh-dir-t{font-weight:700;color:#d1d5db}
    .mh-dirb:hover .mh-dir-t{color:#fff}
    @media(max-width:640px){
        #mh-gf-bar .mh-pks{flex:1 1 100%}
        #mh-gf-bar .mh-sortbox{margin-left:0;width:100%}
        #mh-gf-bar .mh-sortbox .mh-pkw:first-child{flex:1}
        #mh-gf-bar .mh-sortbox .mh-pkw:first-child .mh-pk{width:100%}
    }

    /* --- свёрнутые блоки --- */
    #games.mh-gs-closed .mh-gs-grid,#games.mh-gs-closed #game-strip,#games.mh-gs-closed #mh-plat{display:none!important}
    #games.mh-gp #game-platform-filters,#games.mh-gp #game-filter-ext,#games.mh-gp #game-sort-bar,#games.mh-gp #game-collections-bar,#games.mh-gp:not(.mh-gb-show) #game-bundles-panel{display:none!important}
    #wishlists.mh-wb-closed .mh-wb-blk{display:none!important}
    #wishlists.mh-wp #filter-bar,#wishlists.mh-wp .mh-wsort-row{display:none!important}
    #wishlists > #mh-wb-bar,#wishlists > #mh-wf-bar{margin-bottom:10px}
    #games > #mh-gs-bar,#games > #mh-gf-bar{margin-bottom:12px}
    #games.mh-anim .mh-gs-grid,#games.mh-anim #game-strip,#games.mh-anim #mh-plat,
    #wishlists.mh-anim .mh-wb-blk{animation:mh-cu-in .32s cubic-bezier(.2,.8,.2,1) both}
    @keyframes mh-cu-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}

    /* --- главная: карточки статистики --- */
    #home .mh-hs-grid{position:relative}
    #home .mh-hs-grid > .cu-bar{grid-column:1/-1;margin:0}
    #home .mh-hs-grid:not(.is-closed) > .cu-bar{position:absolute;right:2px;top:-35px;z-index:3;padding:0;background:none;border:0;min-height:0}
    #home .mh-hs-grid:not(.is-closed) > .cu-bar .cu-bar-t{min-height:26px;padding:0 10px;font-size:11px;opacity:.55;background:transparent}
    #home .mh-hs-grid:not(.is-closed) > .cu-bar .cu-bar-t:hover,#home .mh-hs-grid:not(.is-closed) > .cu-bar .cu-bar-t:focus-visible{opacity:1}
    #home .mh-hs-grid:not(.is-closed) > .cu-bar .mh-sum{display:none}
    #home .mh-hs-grid.is-closed > :not(.cu-bar){display:none!important}
    #home .mh-hs-grid.is-anim > :not(.cu-bar){animation:mh-cu-in .32s cubic-bezier(.2,.8,.2,1) both}

    /* --- главная: сворачиваемые блоки --- */
    .mh-hc-h{cursor:pointer;display:flex;align-items:center;gap:8px;user-select:none}
    .mh-hc-ar{display:inline-block;font-size:11px;opacity:.7;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
    .mh-hc-closed .mh-hc-ar{transform:rotate(-90deg)}
    .mh-hc-closed > :not(.mh-hc-head){display:none!important}
    .mh-hc-closed .mh-hc-head > :not(:first-child){display:none!important}
    .mh-hc-closed.glass{padding-top:1rem!important;padding-bottom:1rem!important}
    .mh-hc-closed .mh-hc-head{margin-bottom:0!important}
    .mh-hc-open-anim > :not(.mh-hc-head){animation:mh-cu-in .32s cubic-bezier(.2,.8,.2,1) both}

    /* --- меню (карточки, «Вид», выбор цифр) --- */
    .mh-cm{position:fixed;z-index:10000;min-width:210px;max-width:min(290px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:6px;border-radius:16px;background:rgba(20,20,30,.97);border:1px solid rgba(255,255,255,.12);box-shadow:0 18px 50px rgba(0,0,0,.6);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);opacity:0;transform:scale(.94);transition:opacity .14s ease,transform .16s cubic-bezier(.2,.8,.2,1)}
    .mh-cm.is-open{opacity:1;transform:none}
    .mh-cm.is-closing{opacity:0;transform:scale(.96);pointer-events:none}
    .mh-cm-h{padding:7px 10px 8px;border-bottom:1px solid rgba(255,255,255,.07);margin-bottom:4px}
    .mh-cm-h span{display:block;font-size:13px;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-cm-h small{display:block;font-size:11px;color:#9ca3af;margin-top:1px}
    .mh-cm-it{display:flex;align-items:center;gap:10px;width:100%;min-height:38px;padding:0 10px;border-radius:10px;border:0;background:transparent;color:#e5e7eb;font-size:13px;font-weight:700;text-align:left;cursor:pointer;transition:background .12s}
    .mh-cm-it:hover,.mh-cm-it:focus-visible{background:rgba(255,255,255,.09);outline:0;color:#fff}
    .mh-cm-it i{font-style:normal;width:20px;text-align:center;flex:0 0 auto}
    .mh-cm-it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mh-cm-it b{color:var(--theme-btn,#a78bfa);font-size:13px}
    .mh-cm-it em{font-style:normal;font-size:11px;font-weight:800;color:#9ca3af;flex:none}
    .mh-cm-it i svg{display:block;width:18px;height:18px;margin:0 auto}
    .mh-cm-it.is-on span{font-weight:800}
    .mh-cm-it.is-on{color:#fff}
    .mh-cm-it.is-danger{color:#fca5a5}
    .mh-cm-it.is-danger:hover,.mh-cm-it.is-danger:focus-visible{background:rgba(239,68,68,.16)}
    .mh-cm-sep{height:1px;margin:4px 6px;background:rgba(255,255,255,.07)}
    .mh-cm-stars{display:flex;gap:2px;padding:4px 8px}
    .mh-cm-q{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:4px;padding:4px 8px}
    .mh-cm-q button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:46px;padding:4px 2px;border-radius:11px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.05);color:#d1d5db;font-size:10px;font-weight:800;line-height:1.15;text-align:center;cursor:pointer;transition:background .12s,transform .12s,border-color .12s,color .12s}
    .mh-cm-q button i{font-style:normal;font-size:16px;line-height:1.1}
    .mh-cm-q button:hover,.mh-cm-q button:focus-visible{outline:0;color:#fff;background:rgba(255,255,255,.13);transform:translateY(-1px)}
    .mh-cm-q button.is-on{color:#fff;background:rgba(167,139,250,.28);border-color:rgba(167,139,250,.8)}
    .mh-cm-q button.is-danger:hover{background:rgba(239,68,68,.2)}
    .mh-cm-ql{padding:6px 12px 0;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#6b7280}
    .mh-cm.mh-cm-wide{min-width:272px}
    .mh-cm-rec{display:flex;gap:6px;padding:6px 8px 4px}
    .mh-cm-rec button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.06);color:#d1d5db;font-size:13px;font-weight:800;cursor:pointer;transition:background .12s,transform .12s,border-color .12s,color .12s}
    .mh-cm-rec button span{font-size:17px;line-height:1}
    .mh-cm-rec button small{font-size:10px;font-weight:800;opacity:.5}
    .mh-cm-rec button:hover,.mh-cm-rec button:focus-visible{outline:0;color:#fff;transform:translateY(-1px)}
    .mh-cm-rec button[data-rec="1"]:hover,.mh-cm-rec button[data-rec="1"]:focus-visible,.mh-cm-rec button[data-rec="1"].is-on{background:rgba(52,211,153,.28);border-color:rgba(52,211,153,.8);color:#fff}
    .mh-cm-rec button[data-rec="-1"]:hover,.mh-cm-rec button[data-rec="-1"]:focus-visible,.mh-cm-rec button[data-rec="-1"].is-on{background:rgba(251,113,133,.28);border-color:rgba(251,113,133,.8);color:#fff}
    .mh-cm-stars button{flex:1;height:34px;border:0;border-radius:9px;background:transparent;color:#4b5563;font-size:20px;cursor:pointer;transition:color .12s,transform .12s,background .12s}
    .mh-cm-stars button.is-on{color:#facc15}
    .mh-cm-stars button:hover,.mh-cm-stars button:focus-visible{background:rgba(255,255,255,.08);transform:scale(1.12);outline:0}
    /* --- плиточное меню (ПКМ по кнопкам-фильтрам), как меню статуса игры --- */
    .mh-cm.mh-cm-g{width:336px;min-width:0;max-width:calc(100vw - 16px);padding:12px;border-radius:24px;background:radial-gradient(120% 80% at 0% 0%,rgba(168,85,247,.20),transparent 55%),radial-gradient(100% 70% at 100% 100%,rgba(34,211,238,.12),transparent 55%),rgba(16,14,28,.94);box-shadow:0 24px 70px rgba(0,0,0,.6),0 0 0 1px rgba(168,85,247,.14),inset 0 1px 0 rgba(255,255,255,.08);display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-content:start;transform:scale(.78) translateY(-8px);transition:opacity .16s ease,transform .3s cubic-bezier(.34,1.45,.64,1)}
    .mh-cm.mh-cm-g.is-open{transform:none}
    .mh-cm.mh-cm-g .mh-cm-h{grid-column:1/-1;border:0;margin:0;padding:2px 6px 4px}
    .mh-cm.mh-cm-g .mh-cm-h span{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#a78bfa;font-weight:900}
    .mh-cm.mh-cm-g .mh-cm-h small{font-size:14px;font-weight:800;color:#fff;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-cm.mh-cm-g .mh-cm-sep{grid-column:1/-1;margin:0 4px}
    .mh-cm-t{position:relative;flex-direction:column;justify-content:center;text-align:center!important;gap:7px;min-height:84px;padding:12px 4px 10px;border-radius:16px;font-size:10.5px;font-weight:800;line-height:1.15;color:#d1d5db;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07);opacity:0;transform:translateY(8px) scale(.9);transition:background-color .18s,border-color .18s,color .18s,box-shadow .18s,opacity .22s ease,transform .3s cubic-bezier(.34,1.5,.64,1)}
    .mh-cm-g.is-open .mh-cm-t{opacity:1;transform:none;transition-delay:0s,0s,0s,0s,calc(var(--i) * 22ms),calc(var(--i) * 22ms)}
    .mh-cm-t i{display:flex!important;align-items:center;justify-content:center;width:38px!important;height:38px;border-radius:13px;font-size:18px;background:rgba(var(--theme-rgb,139,92,246),.18);border:1px solid rgba(var(--theme-rgb,139,92,246),.38);box-shadow:0 4px 16px rgba(var(--theme-rgb,139,92,246),.2);transition:transform .25s cubic-bezier(.34,1.6,.64,1)}
    .mh-cm-t i svg{width:20px;height:20px}
    .mh-cm-t span{flex:none;max-width:100%;padding:0 2px;white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
    .mh-cm-t em{position:absolute;top:5px;left:6px;font-size:10px;color:#9ca3af}
    .mh-cm-t b{position:absolute;top:5px;right:5px;width:17px;height:17px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;color:#0b0b14;background:var(--theme-btn,#a78bfa)}
    .mh-cm-t:hover,.mh-cm-t:focus-visible{background:rgba(var(--theme-rgb,139,92,246),.16);border-color:rgba(var(--theme-rgb,139,92,246),.55);transform:translateY(-2px);color:#fff;transition-delay:0s}
    .mh-cm-t:hover i,.mh-cm-t:focus-visible i{transform:scale(1.12) rotate(-4deg)}
    .mh-cm-t.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:rgba(var(--theme-rgb,139,92,246),.2);box-shadow:0 0 0 1px var(--theme-btn,#8b5cf6),0 8px 24px rgba(var(--theme-rgb,139,92,246),.28)}
    .mh-cm-t.is-wide{grid-column:1/-1;flex-direction:row;justify-content:flex-start;min-height:46px;gap:10px;padding:8px 12px}
    .mh-cm-t.is-wide i{width:30px!important;height:30px;font-size:15px}
    .mh-cm-t.is-wide span{flex:1;text-align:left;-webkit-line-clamp:1}
    .mh-cm-t.is-wide em,.mh-cm-t.is-wide b{position:static}
    .mh-cm-t.is-wide em{margin-left:auto}
    .mh-cm-t.is-danger i{background:rgba(239,68,68,.16);border-color:rgba(239,68,68,.4)}
    @media(prefers-reduced-motion:reduce){.mh-cm-t,.mh-cm-t i{transition:opacity .1s!important;transform:none!important}}
    .mh-cm-src{outline:2px solid rgba(var(--theme-rgb,139,92,246),.55);outline-offset:2px}
    @media(prefers-reduced-motion:reduce){.mh-cm{transition:none}.cu-bar-ar,.mh-hc-ar{transition:none}#games.mh-anim *,#wishlists.mh-anim *,.mh-hs-grid.is-anim > *,.mh-hc-open-anim > *{animation:none!important}}

    /* --- кнопка ⋯ на карточках; старые кнопки прячутся, пока меню включено --- */
    .mh-cm-dots{background:rgba(0,0,0,.8);border:1px solid rgba(255,255,255,.1);color:#fff;border-radius:12px;padding:3px 9px;font-size:15px;font-weight:900;letter-spacing:1px;line-height:1.35;cursor:pointer;transition:background .15s,border-color .15s}
    .mh-cm-dots:hover,.mh-cm-dots:focus-visible{background:rgba(var(--theme-rgb,139,92,246),.5);border-color:var(--theme-btn,#8b5cf6);outline:0}
    body:not(.mh-cm-on) .mh-cm-dots{display:none!important}
    body.mh-cm-on #games-grid .game-act > :not(.mh-cm-dots),
    body.mh-cm-on #games-grid .game-ov [data-act="edit"],
    body.mh-cm-on #games-grid .game-ov [data-act="del"],
    body.mh-cm-on #games-grid .game-ov [data-act="hidegame"],
    body.mh-cm-on .release-card > div.absolute.right-3.top-3 > :not(.mh-cm-dots),
    body.mh-cm-on .release-card > .wl-acts > .wl-edit,
    body.mh-cm-on .release-card > .wl-acts > .wl-del{display:none!important}
    @media(hover:none){.release-card > div.absolute.right-3.top-3{opacity:1!important}}

    /* --- переключатель в настройках --- */
    #ui-custom-card .uc-sw.mh-cm-sw{border-top:1px solid rgba(255,255,255,.06);margin-top:4px;padding-top:12px}

    /* --- сайдбар --- */
    @media(min-width:768px){
        .sidebar .nav-list{gap:2px}
        .sidebar .nav-btn{border-radius:14px;min-height:42px}
        .sidebar .nav-btn.is-active{box-shadow:inset 0 0 0 1px rgba(var(--theme-rgb,139,92,246),.28),0 6px 22px rgba(var(--theme-rgb,139,92,246),.14)}
        .mh-nvg-h{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:14px 0 4px;padding:4px 10px 4px 12px;border:0;border-radius:8px;background:transparent;color:#6b7280;font-size:10.5px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;transition:color .2s,background .2s}
        .mh-nvg-h:hover,.mh-nvg-h:focus-visible{color:#d1d5db;background:rgba(255,255,255,.04);outline:0}
        .mh-nvg-h i{font-style:normal;font-size:10px;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
        .mh-nvg-h[aria-expanded="false"] i{transform:rotate(-90deg)}
        .mh-nvg-h::before{content:"";flex:0 0 14px;height:1px;background:rgba(255,255,255,.12);margin-right:-2px}
        .mh-nvg-h span{flex:1;text-align:left}
        @media(min-width:768px){
    .nav-list .nav-btn[data-nvg]{max-height:64px;overflow:hidden;transition:max-height .35s cubic-bezier(.22,1,.36,1),padding .35s cubic-bezier(.22,1,.36,1),margin .35s cubic-bezier(.22,1,.36,1),opacity .25s,translate .35s cubic-bezier(.22,1,.36,1),visibility .35s,background-color .25s,color .25s,transform .3s}
    .nav-list.mh-nvg-c-col .nav-btn[data-nvg="col"]:not(.is-active),.nav-list.mh-nvg-c-plan .nav-btn[data-nvg="plan"]:not(.is-active),.nav-list.mh-nvg-c-view .nav-btn[data-nvg="view"]:not(.is-active){max-height:0!important;min-height:0!important;padding-top:0!important;padding-bottom:0!important;margin-top:-6px!important;margin-bottom:0!important;border-top-width:0!important;border-bottom-width:0!important;opacity:0;visibility:hidden;translate:-14px 0}
    }
    @media(max-width:767px){.nav-list.mh-nvg-c-col .nav-btn[data-nvg="col"]:not(.is-active),.nav-list.mh-nvg-c-plan .nav-btn[data-nvg="plan"]:not(.is-active),.nav-list.mh-nvg-c-view .nav-btn[data-nvg="view"]:not(.is-active){display:none!important}}
        .nav-btn[data-nvg]{animation:mh-nv-in .22s ease-out both}
    }
    @keyframes mh-nv-in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
    @media(max-width:767px){.mh-nvg-h{display:none!important}}
    @media(prefers-reduced-motion:reduce){.nav-btn[data-nvg]{animation:none}}
    `;
    document.head.appendChild(css);

    /* =========================================================
       Общее меню
       ========================================================= */
    let M = null, opener = null;
    function closeMenu() {
        if (!M) return;
        const m = M; M = null;
        m.classList.remove('is-open'); m.classList.add('is-closing');
        setTimeout(() => m.remove(), 170);
        if (opener && document.contains(opener)) opener.classList.remove('mh-cm-src');
        opener = null;
    }
    function showMenu(x, y, o) {
        closeMenu();
        const m = document.createElement('div');
        m.className = 'mh-cm';
        m.setAttribute('role', 'menu');
        let h = '';
        if (o.title) h += `<div class="mh-cm-h"><span>${E(o.title)}</span>${o.sub ? `<small>${E(o.sub)}</small>` : ''}</div>`;
        if (o.grid) m.classList.add('mh-cm-g');
        o.rows.forEach((r, i) => {
            if (o.grid && !r.sep && !r.stars) {
                h += `<button type="button" role="menuitem" data-i="${i}" style="--i:${i}" class="mh-cm-it mh-cm-t${r.wide ? ' is-wide' : ''}${r.danger ? ' is-danger' : ''}${r.on ? ' is-on' : ''}"><i aria-hidden="true">${r.ico || ''}</i><span>${E(r.t)}</span>${r.n != null && r.n !== '' ? `<em>${E(r.n)}</em>` : ''}${r.on ? '<b>✓</b>' : ''}</button>`;
                return;
            }
            if (r.sep) h += '<div class="mh-cm-sep"></div>';
            else if (r.quick) h += `${r.label ? `<div class="mh-cm-ql">${E(r.label)}</div>` : ''}<div class="mh-cm-q" style="--n:${r.cols || r.quick.length}" role="group" aria-label="${E(r.label || 'Быстрые действия')}">${r.quick.map((q, k) => `<button type="button" data-q="${i}:${k}" class="${q.on ? 'is-on' : ''}${q.danger ? ' is-danger' : ''}" aria-pressed="${!!q.on}" title="${E(q.title || q.t)}"><i aria-hidden="true">${q.ico}</i>${E(q.t)}</button>`).join('')}</div>`;
            else if (r.rec) h += `<div class="mh-cm-rec" role="group" aria-label="Отзыв">${[[1, '👍', 'Рекомендую'], [-1, '👎', 'Не рекомендую']].map(([v, ico, t]) => `<button type="button" data-rec="${v}" class="${r.val === v ? 'is-on' : ''}" aria-pressed="${r.val === v}" title="${t} (клавиша ${v > 0 ? 1 : 2})"><span>${ico}</span>${t}</button>`).join('')}</div>`;
            else if (r.stars) h += `<div class="mh-cm-stars" role="group" aria-label="Оценка">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="${(r.val || 0) >= n ? 'is-on' : ''}" aria-label="Оценка ${n}">★</button>`).join('')}</div>`;
            else h += `<button type="button" role="menuitem" data-i="${i}" class="mh-cm-it${r.danger ? ' is-danger' : ''}${r.on ? ' is-on' : ''}"><i aria-hidden="true">${r.ico || ''}</i><span>${E(r.t)}</span>${r.n != null && r.n !== '' ? `<em>${E(r.n)}</em>` : ''}${r.on ? '<b>✓</b>' : ''}</button>`;
        });
        if (o.rows.some(r => r.rec || r.quick)) m.classList.add('mh-cm-wide');
        m.innerHTML = h;
        m._rows = o.rows;
        document.body.appendChild(m);
        M = m;
        if (o.src) { opener = o.src; o.src.classList.add('mh-cm-src'); }
        const w = m.offsetWidth, hh = m.offsetHeight, pad = 8;
        const left = Math.max(pad, Math.min(x, innerWidth - w - pad));
        const flip = y + hh + pad > innerHeight;
        const top = Math.max(pad, flip ? Math.max(pad, y - hh) : y);
        m.style.left = left + 'px'; m.style.top = top + 'px';
        m.style.transformOrigin = `${Math.min(Math.max(x - left, 0), w)}px ${flip ? '100%' : '0'}`;
        void m.offsetWidth;
        m.classList.add('is-open');
        (m.querySelector('.mh-cm-it.is-on') || m.querySelector('.mh-cm-it') || m.querySelector('[data-star],[data-rec],[data-q]'))?.focus({ preventScroll: true });
    }
    document.addEventListener('click', e => {
        if (!M) return;
        if (!M.contains(e.target)) { closeMenu(); return; }
        const qB = e.target.closest('[data-q]');
        if (qB) {
            const [ri, qi] = qB.dataset.q.split(':').map(Number);
            const q = M._rows[ri] && M._rows[ri].quick && M._rows[ri].quick[qi];
            closeMenu();
            q && q.fn && setTimeout(() => q.fn(), 0);
            return;
        }
        const recB = e.target.closest('[data-rec]');
        if (recB) {
            const r = M._rows.find(x => x.rec);
            closeMenu();
            r && r.fn(Number(recB.dataset.rec));
            return;
        }
        const star = e.target.closest('[data-star]');
        if (star) {
            const r = M._rows.find(x => x.stars);
            closeMenu();
            r && r.fn(Number(star.dataset.star));
            return;
        }
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const r = M._rows[Number(b.dataset.i)];
        if (!r || !r.fn) return;
        if (r.keep) {
            r.fn();
            b.classList.toggle('is-on', !!r.on);
            const mark = b.querySelector('b');
            if (r.on && !mark) b.insertAdjacentHTML('beforeend', '<b>✓</b>'); else if (!r.on && mark) mark.remove();
            return;
        }
        closeMenu();
        setTimeout(() => r.fn(), 0);
    });
    let lastSrc = null, lastAt = 0;      // чтобы повторный клик по той же кнопке закрывал меню, а не открывал заново
    document.addEventListener('pointerdown', e => { if (M && !M.contains(e.target)) { lastSrc = opener; lastAt = performance.now(); closeMenu(); } }, true);
    document.addEventListener('scroll', e => { if (M && !(e.target.closest && e.target.closest('.mh-cm'))) closeMenu(); }, true);
    addEventListener('resize', closeMenu);
    document.addEventListener('keydown', e => {
        if (!M) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const o = opener; closeMenu(); o && o.focus && o.focus({ preventScroll: true }); return; }
        if ((e.key === '1' || e.key === '2') && !e.ctrlKey && !e.metaKey && !e.altKey) {      // быстрые клавиши: 1 — 👍, 2 — 👎
            const rb = M.querySelector(`[data-rec="${e.key === '1' ? 1 : -1}"]`);
            if (rb) { e.preventDefault(); e.stopPropagation(); rb.click(); return; }
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (M.classList.contains('mh-cm-g') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))) {
            e.preventDefault();
            const it = [...M.querySelectorAll('.mh-cm-it,[data-star],[data-rec],[data-q]')];
            if (!it.length) return;
            const i = it.indexOf(document.activeElement);
            it[(i + ((e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1) + it.length) % it.length].focus({ preventScroll: true });
        }
    }, true);

    /* =========================================================
       Полоски и сворачивание
       ========================================================= */
    function mkBar(id, html) {
        const b = document.createElement('div');
        b.id = id; b.className = 'cu-bar';
        b.innerHTML = html;
        return b;
    }
    const arrow = '<span class="cu-bar-ar" aria-hidden="true">▾</span>';
    let animT = {};
    function animate(sec, cls) {
        if (!sec || reduce()) return;
        sec.classList.add(cls);
        clearTimeout(animT[sec.id + cls]);
        animT[sec.id + cls] = setTimeout(() => sec.classList.remove(cls), 420);
    }

    function watch(el) {
        if (!el || el.dataset.cuObs) return;
        el.dataset.cuObs = '1';
        new MutationObserver(schedule).observe(el, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true, characterData: true });
    }

    /* ----- Игры ----- */
    const GCHIPS = {
        cnt:  { ico: '🎮', name: 'Игр всего',        get: () => txt('count-games') },
        sum:  { ico: '💰', name: 'Сумма',            get: () => txt('total-games') + ' ₴' },
        plat: { ico: '🕹️', name: 'Платформ',          get: () => txt('games-platform-count') + ' платф.' },
        done: { ico: '✔', name: 'Пройдено',          get: () => txt('games-owned-count') },
        avg:  { ico: '⭐', name: 'Средняя оценка',    get: () => txt('games-avg-rating') },
        fav:  { ico: '❤️', name: 'Любимая платформа', get: () => txt('games-latest-platform') }
    };
    // группы фильтров «Игр»: берём варианты из настоящих чипов (они остаются в DOM скрытыми), выбор — это клик по настоящему чипу
    const GF = [
        { k: 'plat',   ico: '🎮', name: 'Платформа', root: '#game-platform-filters', attr: 'data-plat' },
        { k: 'status', ico: '🚦', name: 'Статус',    root: '#game-status-chips',     attr: 'data-status' },
        { k: 'format', ico: '☁️', name: 'Формат',    root: '#game-format-chips',     attr: 'data-format' },
        { k: 'mode',   ico: '🕹️', name: 'Режим',     root: '#game-mode-chips',       attr: 'data-mode' },
        { k: 'trophy', ico: '🏆', name: 'Ачивки',    root: '#game-trophy-chips',     attr: 'data-trophy' },
        { k: 'col',    ico: '📁', name: 'Коллекция', root: '#game-collections-bar',  attr: 'data-col', manage: '[data-col-manage]' }
    ];
    // принудительный «эмодзи»-вид (VS16) для символов, которые иначе рисуются мелкими чёрно-белыми значками: ⏸ ▶ ✔ ☁ 🗓️ ⏱ …
    function emo(str) {
        return String(str || '').replace(/(\p{Extended_Pictographic})(?!\uFE0F|\u200D)/gu, (m, c) => (/\p{Emoji_Presentation}/u.test(c) ? c : c + '\uFE0F'));
    }
    // единые иконки для типичных вариантов (чтобы везде были и были одного стиля)
    const ICO_BY_LABEL = {
        'Все': '✨', 'В планах': '🗓️', 'В процессе': '▶️', 'Недопройдено': '⏸️', 'Пройдено': '✅', 'Онлайн-игра': '🌐', 'Песочница': '🏖️',
        'Заброшено': '🚫', 'Не в планах': '💤', 'Приложение': '🧩', 'Без статуса': '❔', 'Без коллекции': '📂', 'Все теги': '🏷️', 'Все категории': '✨'
    };
    // «🗓️ В планах» → { ico: '🗓️', label: 'В планах' }
    function splitIco(t) {
        t = String(t || '').replace(/\s+/g, ' ').trim();
        const m = t.match(/^([^\p{L}\p{N}]+?)\s+(.+)$/u);
        return m ? { ico: E(emo(m[1])), label: m[2] } : { ico: '', label: t };
    }
    function optsOf(g) {
        const root = document.querySelector(g.root);
        if (!root) return [];
        return [...root.querySelectorAll(`button[${g.attr}]`)].map(b => {
            const v = b.getAttribute(g.attr) || '';
            const cnt = b.querySelector('.gp-count');
            let ico = '', label = '';
            const pb = b.querySelector('.plat-badge');
            if (pb) {
                const ic = pb.querySelector('.plat-ico');
                ico = ic ? ic.innerHTML : '';
                label = (pb.getAttribute('title') || pb.textContent || '').replace(/\s+/g, ' ').trim();
            } else {
                const c = b.cloneNode(true);
                c.querySelectorAll('.gp-count').forEach(n => n.remove());
                const sp = splitIco(c.textContent);
                label = sp.label; if (v) ico = sp.ico;
            }
            label = (label || 'Все').trim();
            if (ICO_BY_LABEL[label]) ico = ICO_BY_LABEL[label];
            if (!ico) ico = pb ? '🎮' : '🔹';
            return { v, label, ico, n: cnt ? cnt.textContent.trim() : null, on: b.classList.contains('is-on'), el: b };
        });
    }
    const activeOf = g => optsOf(g).find(o => o.on && o.v);
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-hid]')) { window.mhShowHidden = !window.mhShowHidden; try { updateUI(); } catch (_) {} } });
    const pickBtn = (k, ico, name, act, extra) => {
        const arrow2 = '<span class="mh-pk-ar" aria-hidden="true">▾</span>';
        return `<span class="mh-pkw${act ? ' is-on' : ''}"><button type="button" class="mh-pk" data-pk="${k}" aria-haspopup="menu" title="Нажмите или ПКМ — выбрать"><span class="mh-pk-i" aria-hidden="true">${ico}</span><span class="mh-pk-t">${E(name)}</span>${act ? `<span class="mh-pk-v">: <b>${E(act.label)}</b></span>` : ''}${extra || ''}${arrow2}</button>`
            + (act ? `<button type="button" class="mh-pk-x" data-pkx="${k}" aria-label="Сбросить: ${E(name)}" title="Сбросить">✕</button>` : '') + '</span>';
    };

    // наборы (📦): берём из настоящей панели наборов
    function bundlesInfo() {
        const pn = $('game-bundles-panel');
        if (!pn) return null;
        const sets = [...pn.querySelectorAll('.gb-set')].map(el => {
            const chips = [...el.querySelectorAll('.gb-set-head .gd-chip')].map(c => c.textContent.trim());
            const ed = el.querySelector('[data-gb="edit"]');
            return { name: (el.querySelector('.gb-name') ? el.querySelector('.gb-name').textContent.replace(/^\s*📦\s*/, '') : 'Набор').trim(), price: chips[0] || '', cnt: chips[1] || '', ed };
        });
        return { pn, sets, newBtn: pn.querySelector('[data-gb="new"]') };
    }

    function refreshGames() {
        const sec = $('games'), s = S();
        if (!sec) return;
        const grid = $('games-platform-count') && $('games-platform-count').closest('.grid');
        if (grid) {
            grid.classList.add('mh-gs-grid');
            let bar = $('mh-gs-bar');
            if (!bar) {
                bar = mkBar('mh-gs-bar', `<button type="button" class="cu-bar-t" data-tg="gs" aria-expanded="false">${arrow}<span>📊 Статистика</span></button><div class="mh-sum"></div><button type="button" class="cu-bar-cfg" data-cfg="gs" title="Какие цифры показывать (или ПКМ по полоске)" aria-label="Какие цифры показывать">⋯</button>`);
                bar.dataset.cm = 'gs';
            }
            if (bar.nextElementSibling !== grid) grid.insertAdjacentElement('beforebegin', bar);
            bar.querySelector('.cu-bar-t').setAttribute('aria-expanded', String(!!s.gsOpen));
            const sum = bar.querySelector('.mh-sum');
            const html = s.gsChips.filter(k => GCHIPS[k]).map(k => `<span class="mh-sc"><i>${GCHIPS[k].ico}</i><b>${E(GCHIPS[k].get() || '—')}</b></span>`).join('');
            if (sum.innerHTML !== html) sum.innerHTML = html;
        }
        sec.classList.toggle('mh-gs-closed', !s.gsOpen);

        const plat = $('game-platform-filters');
        if (plat) {
            let bar = $('mh-gf-bar');
            if (!bar) {
                bar = mkBar('mh-gf-bar', `<div class="mh-pks" role="toolbar" aria-label="Фильтры"></div><div class="mh-sortbox" id="mh-gf-sort"><span class="mh-pkw"><button type="button" class="mh-pk" id="mh-gf-sortpick" data-pk="gsort" aria-haspopup="menu" title="Нажмите или ПКМ — выбрать сортировку"></button></span><span class="mh-pkw" id="mh-gf-dirw"><button type="button" class="mh-dirb" id="mh-gf-dir" aria-label="Направление сортировки"></button></span></div>`);
            }
            if (bar.nextElementSibling !== plat) plat.insertAdjacentElement('beforebegin', bar);
            let activeN = 0;
            const parts = GF.map(g => {
                const opts = optsOf(g);
                if (!document.querySelector(g.root)) return '';
                const act = opts.find(o => o.on && o.v);
                if (act) activeN++;
                if (!opts.some(o => o.v) && g.k !== 'col') return '';          // нечего выбирать — кнопку не показываем
                return pickBtn(g.k, g.ico, g.name, act);
            });
            const bi = bundlesInfo();
            if (bi) parts.push(pickBtn('bun', '📦', 'Наборы', null, bi.sets.length ? `<span class="mh-badge">${bi.sets.length}</span>` : ''));
            const hidN = window.mhAllGames ? window.mhAllGames().filter(g => g && g.hidden).length : 0;      // «Скрытые» (архив): переключатель из 33-hidden-games.js жил в старой панели, которую эта строка прячет
            if (hidN) parts.push(`<span class="mh-pkw${window.mhShowHidden ? ' is-on' : ''}"><button type="button" class="mh-pk" data-hid aria-pressed="${!!window.mhShowHidden}" title="Показать или спрятать скрытые игры"><span class="mh-pk-i" aria-hidden="true">🙈</span><span class="mh-pk-t">Скрытые</span><span class="mh-badge">${hidN}</span></button></span>`);
            if (activeN > 1) parts.push('<button type="button" class="mh-fc" data-fc="all" title="Сбросить все фильтры">Сбросить всё</button>');
            const html = parts.join('');
            const box = bar.querySelector('.mh-pks');
            if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
            // сортировка: кнопка + меню вместо стандартного выпадающего списка; выбор передаётся настоящему списку
            const osel = $('game-sort-sel'), od = $('game-sort-dir');
            const sp = $('mh-gf-sortpick'), db = $('mh-gf-dir'), dw = $('mh-gf-dirw');
            if (osel && sp) {
                const opt = osel.options[osel.selectedIndex];
                const c = splitIco(opt ? opt.textContent : '');
                const h = `<span class="mh-pk-i" aria-hidden="true">${c.ico || '↕'}</span><span class="mh-pk-t">Сортировка</span><span class="mh-pk-v">: <b>${E(c.label)}</b></span><span class="mh-pk-ar" aria-hidden="true">▾</span>`;
                if (sp.dataset.h !== h) { sp.dataset.h = h; sp.innerHTML = h; }
            }
            if (dw) dw.hidden = !od;
            if (od && db) {
                const t = (od.textContent || '').replace(/\s+/g, ' ').trim();
                const m = t.match(/^([↑↓])\s*(.*)$/);
                const up = m ? m[1] === '↑' : false;
                const label = (m ? m[2] : t).replace(/\s*→\s*/g, ' → ');
                const h = `<span class="mh-dir-ic" aria-hidden="true"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${up ? '<path d="M10 16V4M5 9l5-5 5 5"/>' : '<path d="M10 4v12M5 11l5 5 5-5"/>'}</svg></span><span class="mh-dir-t">${E(label || 'Направление')}</span>`;
                if (db.dataset.h !== h) { db.dataset.h = h; db.innerHTML = h; }
                db.title = od.title || 'Направление сортировки';
            }
            sec.classList.add('mh-gp');
            ['game-collections-bar', 'game-bundles-panel', 'game-status-chips', 'game-format-chips', 'game-mode-chips', 'game-trophy-chips'].forEach(id => watch($(id)));
        }
    }

    /* ----- Желаемое ----- */
    function refreshWish() {
        const sec = $('wishlists'), s = S();
        if (!sec) return;
        const blk = $('hobby-budget-slider') && $('hobby-budget-slider').closest('.glass');
        if (blk) {
            blk.classList.add('mh-wb-blk');
            let bar = $('mh-wb-bar');
            if (!bar) bar = mkBar('mh-wb-bar', `<button type="button" class="cu-bar-t" data-tg="wb" aria-expanded="false">${arrow}<span>💰 Бюджет</span></button><div class="mh-sum"></div><button type="button" class="cu-bar-cfg" data-cfg="wb" title="Быстро выбрать лимит (или ПКМ по полоске)" aria-label="Быстро выбрать лимит в месяц">⋯</button>`);
            if (bar.nextElementSibling !== blk) blk.insertAdjacentElement('beforebegin', bar);
            bar.querySelector('.cu-bar-t').setAttribute('aria-expanded', String(!!s.wbOpen));
            const html = `<span class="mh-sc"><i>🗓️</i><b>${E(txt('hobby-budget-display') || '—')}</b>&nbsp;в месяц</span><span class="mh-sc"><i>⏳</i>весь список закроется за&nbsp;<b>${E(txt('wishlist-completion-time') || '—')}</b></span>`;
            const sum = bar.querySelector('.mh-sum');
            if (sum.innerHTML !== html) sum.innerHTML = html;
        }
        sec.classList.toggle('mh-wb-closed', !s.wbOpen);

        const fb = $('filter-bar');
        if (fb) {
            let bar = $('mh-wf-bar');
            if (!bar) bar = mkBar('mh-wf-bar', `<div class="mh-pks" role="toolbar" aria-label="Фильтры"></div>`);
            if (bar.nextElementSibling !== fb) fb.insertAdjacentElement('beforebegin', bar);
            const o = wishOpts();
            const parts = [];
            parts.push(pickBtn('wcat', '📂', 'Категория', o.cat.find(x => x.on && x.v)));
            if (o.tag.length) parts.push(pickBtn('wtag', '🏷️', 'Тег', o.tag.find(x => x.on && x.v)));
            const sortAct = o.sort.find(x => x.on);
            if (o.sort.length) parts.push(`<span class="mh-pkw"><button type="button" class="mh-pk" data-pk="wsort" aria-haspopup="menu" title="Нажмите или ПКМ — выбрать"><span class="mh-pk-i" aria-hidden="true">↕</span><span class="mh-pk-t">Сортировка</span>${sortAct ? `<span class="mh-pk-v">: <b>${E(sortAct.label)}</b></span>` : ''}<span class="mh-pk-ar" aria-hidden="true">▾</span></button></span>`);
            if (o.cat.some(x => x.on && x.v) || o.tag.some(x => x.on && x.v)) parts.push('<button type="button" class="mh-fc" data-wfc title="Сбросить фильтры">Сбросить</button>');
            const html = parts.join('');
            const box = bar.querySelector('.mh-pks');
            if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
            const sr = $('sort-wishlists-priority') && $('sort-wishlists-priority').parentElement;
            if (sr) sr.classList.add('mh-wsort-row');
            sec.classList.add('mh-wp');
            watch($('filter-tags'));
            if (sr) watch(sr);
        }
    }

    // варианты фильтров «Желаемого» из настоящих кнопок
    function wishOpts() {
        const fb = $('filter-bar');
        const cat = [...fb.querySelectorAll('button[id^="filter-cat-"]')].map(b => {
            const all = b.id === 'filter-cat-all';
            const sp = splitIco(b.textContent);
            return { v: all ? '' : b.id, label: all ? 'Все' : sp.label, ico: all ? '✨' : (sp.ico || '🔹'), on: all ? false : b.classList.contains('ring-1'), el: b, all };
        });
        const anyCat = cat.some(x => x.on);
        cat.forEach(x => { if (x.all) x.on = !anyCat; });
        const tag = [...document.querySelectorAll('#filter-tags button')].map(b => {
            const col = b.style.backgroundColor || '#8b5cf6';
            return { v: b.textContent.trim(), label: b.textContent.replace(/\s+/g, ' ').trim(), ico: `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${E(col)}"></span>`, on: b.classList.contains('ring-2'), el: b };
        });
        const sort = [...document.querySelectorAll('button[id^="sort-wishlists-"]')].map(b => {
            const t = b.textContent.replace(/\s+/g, ' ').trim();
            const m = t.match(/^(.*?)\s*([^\p{L}\p{N}\s]+)$/u);
            return { v: b.id, label: m ? m[1] : t, ico: m ? E(emo(m[2])) : '↕', on: b.classList.contains('border-purple-500'), el: b };
        });
        return { cat, tag, sort };
    }

    // быстрый выбор бюджета: ПКМ по полоске «Бюджет» или ⋯
    function budgetMenu(x, y, src) {
        const sl = $('hobby-budget-slider');
        if (!sl) return;
        const min = Number(sl.min) || 0, max = Number(sl.max) || 15000, cur = Number(sl.value);
        const presets = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000].filter(v => v >= min && v <= max);
        if (!presets.includes(cur)) presets.push(cur), presets.sort((a, b) => a - b);
        showMenu(x, y, {
            title: 'Бюджет в месяц', sub: 'Быстро выбрать лимит на покупки', src,
            rows: presets.map(v => ({ ico: '💰', t: `${v.toLocaleString('ru-RU')} ₴ в месяц`, on: v === cur, fn: () => { sl.value = String(v); sl.dispatchEvent(new Event('input', { bubbles: true })); sl.dispatchEvent(new Event('change', { bubbles: true })); schedule(); } }))
        });
    }

    // меню выбора для кнопок-фильтров
    function pickMenu(k, x, y, src, grid) {
        const sm = (mx, my, o) => showMenu(mx, my, grid ? Object.assign({}, o, { grid: true, rows: o.rows.map((r, n) => (r.sep || r.stars) ? r : Object.assign({}, r, { wide: r.wide || r.all || r.last })) }) : o);
        const GFg = GF.find(g => g.k === k);
        if (GFg) {
            const opts = optsOf(GFg);
            const rows = opts.map(o => ({ ico: o.ico, t: o.label, n: o.n, on: o.on, wide: !o.v, fn: () => o.el.click() }));
            if (GFg.manage) {
                const mb = document.querySelector(GFg.root + ' ' + GFg.manage);
                if (mb) { const sp = splitIco(mb.textContent); rows.push({ sep: true }, { ico: sp.ico || '⚙', t: sp.label, wide: true, fn: () => mb.click() }); }
            }
            sm(x, y, { title: GFg.name, sub: opts.some(o => o.on && o.v) ? 'Выбрано: ' + opts.find(o => o.on && o.v).label : 'Не выбрано (все)', rows, src });
            return;
        }
        if (k === 'gsort') {
            const sel = $('game-sort-sel');
            if (!sel) return;
            const rows = [...sel.options].map(op => {
                const c = splitIco(op.textContent);
                return { ico: c.ico || '↕', t: c.label, on: op.value === sel.value, fn: () => { sel.value = op.value; sel.dispatchEvent(new Event('change', { bubbles: true })); schedule(); } };
            });
            sm(x, y, { title: 'Сортировка', rows, src });
            return;
        }
        if (k === 'bun') {
            const bi = bundlesInfo();
            if (!bi) return;
            const rows = bi.sets.map(st => ({ ico: '📦', t: st.name, n: [st.price, st.cnt].filter(Boolean).join(' · '), fn: () => st.ed && st.ed.click() }));
            if (rows.length) rows.push({ sep: true });
            if (bi.newBtn) rows.push({ ico: '＋', t: 'Новый набор', wide: true, fn: () => bi.newBtn.click() });
            rows.push({ ico: '📋', wide: true, t: $('games').classList.contains('mh-gb-show') ? 'Скрыть панель наборов' : 'Показать панель наборов', fn: () => {
                const sec = $('games'), on = !sec.classList.contains('mh-gb-show');
                sec.classList.toggle('mh-gb-show', on);
                const d = bi.pn.querySelector('details'); if (d) d.open = on;
                if (on) bi.pn.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
            } });
            sm(x, y, { title: 'Наборы', sub: bi.sets.length ? 'Выберите набор, чтобы изменить' : 'Наборов пока нет', rows, src });
            return;
        }
        const o = wishOpts();
        if (k === 'wcat') {
            sm(x, y, { title: 'Категория', sub: o.cat.some(c => c.on && !c.all) ? 'Выбрано: ' + o.cat.find(c => c.on && !c.all).label : 'Все категории',
                rows: o.cat.map(c => ({ ico: c.ico, t: c.label, on: c.on, wide: c.all, fn: () => c.el.click() })), src });
        } else if (k === 'wtag') {
            const rows = [{ ico: '🏷️', wide: true, t: 'Все теги', on: !o.tag.some(t => t.on), fn: () => { try { window.setFilter(null); } catch (_) {} } }]
                .concat(o.tag.map(t => ({ ico: t.ico, t: t.label, on: t.on, fn: () => t.el.click() })));
            sm(x, y, { title: 'Тег', rows, src });
        } else if (k === 'wsort') {
            sm(x, y, { title: 'Сортировка', rows: o.sort.map(t => ({ ico: t.ico, t: t.label, on: t.on, fn: () => t.el.click() })), src });
        }
    }
    function clearPick(k) {
        const GFg = GF.find(g => g.k === k);
        if (GFg) { const all = optsOf(GFg).find(o => !o.v); all && all.el.click(); return; }
        if (k === 'wcat' || k === 'wtag') { try { window.setFilter(null); } catch (_) {} }
    }

    /* ----- Главная ----- */
    const HC = [
        { k: 'artists', get: () => $('artist-stats-grid') && $('artist-stats-grid').closest('.glass') },
        { k: 'quote',   get: () => $('quote-card-container') && $('quote-card-container').closest('.glass') },
        { k: 'sites',   get: () => $('music-sites-grid') && $('music-sites-grid').closest('.glass') }
    ];
    function refreshHome() {
        const s = S();
        const grid = $('stat-music-col-val') && $('stat-music-col-val').closest('.grid');
        if (grid) {
            grid.classList.add('mh-hs-grid');
            let bar = $('mh-hs-bar');
            if (!bar) {
                bar = mkBar('mh-hs-bar', `<button type="button" class="cu-bar-t" data-tg="hs" aria-expanded="true">${arrow}<span>📊 Статистика</span></button><div class="mh-sum"></div>`);
                grid.insertBefore(bar, grid.firstChild);
            }
            const t = bar.querySelector('.cu-bar-t');
            t.setAttribute('aria-expanded', String(!!s.hsOpen));
            t.title = s.hsOpen ? 'Свернуть карточки статистики в одну строку' : 'Показать карточки статистики';
            const sp = t.querySelector('span:not(.cu-bar-ar)');
            const label = s.hsOpen ? 'Свернуть' : '📊 Статистика';
            if (sp.textContent !== label) sp.textContent = label;
            const html = [['📦', txt('stat-count-val') + ' предметов'], ['💰', txt('stat-total-value')], ['🆕', '+' + txt('stat-added-month') + ' за месяц']]
                .map(([i, v]) => `<span class="mh-sc"><i>${i}</i><b>${E(v)}</b></span>`).join('');
            const sum = bar.querySelector('.mh-sum');
            if (sum.innerHTML !== html) sum.innerHTML = html;
            grid.classList.toggle('is-closed', !s.hsOpen);
        }
        HC.forEach(b => {
            const g = b.get();
            if (!g) return;
            const h3 = g.querySelector('h3');
            if (!h3) return;
            g.dataset.hcKey = b.k;
            if (!h3.classList.contains('mh-hc-h')) {
                h3.classList.add('mh-hc-h');
                h3.setAttribute('role', 'button'); h3.setAttribute('tabindex', '0');
                h3.insertAdjacentHTML('afterbegin', '<span class="mh-hc-ar" aria-hidden="true">▾</span>');
                let head = h3;
                while (head.parentElement && head.parentElement !== g) head = head.parentElement;
                head.classList.add('mh-hc-head');
            }
            const closed = !!s.hc[b.k];
            g.classList.toggle('mh-hc-closed', closed);
            h3.setAttribute('aria-expanded', String(!closed));
        });
    }

    /* ---------- действия ---------- */
    function toggle(k) {
        const s = S();
        const f = k + 'Open';
        s[f] = !s[f];
        commit();
        if (k === 'gs' || k === 'gf') animate($('games'), 'mh-anim');
        if (k === 'wb' || k === 'wf') animate($('wishlists'), 'mh-anim');
        if (k === 'hs') { const g = document.querySelector('.mh-hs-grid'); if (g && s.hsOpen && !reduce()) { g.classList.add('is-anim'); setTimeout(() => g.classList.remove('is-anim'), 420); } }
        refreshAll();
    }
    function toggleHc(g) {
        const s = S(), k = g.dataset.hcKey;
        if (!k) return;
        s.hc[k] = !s.hc[k];
        commit();
        if (!s.hc[k] && !reduce()) { g.classList.add('mh-hc-open-anim'); setTimeout(() => g.classList.remove('mh-hc-open-anim'), 420); }
        refreshHome();
    }
    function chipMenu(x, y, src) {
        const s = S();
        showMenu(x, y, {
            title: 'Цифры в строке', sub: 'Что показывать в свёрнутой статистике', src,
            rows: Object.keys(GCHIPS).map(k => {
                const r = { ico: GCHIPS[k].ico, t: GCHIPS[k].name, on: s.gsChips.includes(k), keep: true };
                r.fn = () => {
                    const p = S();
                    if (p.gsChips.includes(k)) { if (p.gsChips.length <= 1) return; p.gsChips = p.gsChips.filter(z => z !== k); r.on = false; }
                    else { p.gsChips = Object.keys(GCHIPS).filter(z => p.gsChips.includes(z) || z === k); r.on = true; }
                    commit(); refreshGames();
                };
                return r;
            })
        });
    }

    document.addEventListener('click', e => {
        const tg = e.target.closest('.cu-bar-t[data-tg]');
        if (tg) { e.preventDefault(); toggle(tg.dataset.tg); return; }
        const cfg = e.target.closest('.cu-bar-cfg[data-cfg]');
        if (cfg) {
            e.preventDefault(); e.stopPropagation();
            const r = cfg.getBoundingClientRect();
            if (cfg.dataset.cfg === 'wb') budgetMenu(r.left, r.bottom + 4, cfg); else chipMenu(r.left, r.bottom + 4, cfg);
            return;
        }
        // кнопки-фильтры: ЛКМ → список (ПКМ — плиточное меню, см. contextmenu)
        const pkx = e.target.closest('.mh-pk-x');
        if (pkx) { e.preventDefault(); clearPick(pkx.dataset.pkx); return; }
        const pk = e.target.closest('.mh-pk');
        if (pk) {
            e.preventDefault();
            const w = pk.closest('.mh-pkw');
            if (lastSrc === w && performance.now() - lastAt < 400) { lastSrc = null; return; }   // повторный клик — просто закрыть меню
            const r = pk.getBoundingClientRect();
            pickMenu(pk.dataset.pk, r.left, r.bottom + 6, w);
            return;
        }
        const fc = e.target.closest('#mh-gf-bar .mh-fc');
        if (fc) {
            const rb = $('game-reset-filters'); rb && rb.click();
            const all = optsOf(GF.find(g => g.k === 'col')).find(o => !o.v); if (all && !all.on) all.el.click();
            return;
        }
        if (e.target.closest('#mh-wf-bar .mh-fc')) { try { window.setFilter(null); } catch (_) {} return; }
        if (e.target.closest('#mh-gf-dir')) { const od = $('game-sort-dir'); od && od.click(); setTimeout(refreshGames, 0); return; }
        const hh = e.target.closest('.mh-hc-h');
        if (hh && !e.target.closest('a')) { const g = hh.closest('[data-hc-key]'); g && toggleHc(g); }
    });
    document.addEventListener('change', e => {
        if (e.target.closest && e.target.closest('#mh-gf-sort') && e.target.tagName === 'SELECT') {
            const orig = $('game-sort-sel');
            if (orig) { orig.value = e.target.value; orig.dispatchEvent(new Event('change', { bubbles: true })); }
        }
    });
    document.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('mh-hc-h')) {
            e.preventDefault();
            const g = e.target.closest('[data-hc-key]'); g && toggleHc(g);
        }
    });

    /* =========================================================
       ПКМ: полоска статистики, «Вид», карточки
       ========================================================= */
    function setMode(k, m) {
        const listOn = () => !!(data.listMode && data.listMode[k]);
        const setList = on => {
            if (listOn() === on) return;
            const b = document.querySelector(`[data-mh-list="${k}"]`);
            if (b) { b.click(); return; }
            if (!data.listMode) data.listMode = {};
            data.listMode[k] = on; save();
        };
        const setBase = v => { if (k === 'games') data.gameViewMode = v; else { if (!data.viewMode) data.viewMode = {}; data.viewMode[k] = v; } };
        const curMode = () => listOn() ? 'list' : ((k === 'games' ? data.gameViewMode : (data.viewMode || {})[k]) === 'covers' ? 'covers' : 'cards');
        if (curMode() === m) return;
        if (m === 'list') { setBase('grid'); save(); setList(true); }
        else { setList(false); setBase(m === 'covers' ? 'covers' : 'grid'); save(); }
    }
    function viewMenu(x, y, k, src) {
        const listOn = !!(data.listMode && data.listMode[k]);
        const base = k === 'games' ? data.gameViewMode : (data.viewMode || {})[k];
        const cur = listOn ? 'list' : (base === 'covers' ? 'covers' : 'cards');
        showMenu(x, y, {
            title: 'Вид', src,
            rows: [['cards', '🗂️', 'Карточки'], ['covers', '🖼️', 'Обложки'], ['list', '☰', 'Список']]
                .map(([m, ico, t]) => ({ ico, t, on: cur === m, fn: () => setMode(k, m) }))
        });
    }

    function findItem(kind, key, id) {
        const arr = data[kind === 'games' ? 'games' : key];
        return Array.isArray(arr) ? arr.find(i => i.id === id) : null;
    }
    const clickIn = (el, sel) => { const b = el && el.querySelector(sel); if (b) { b.click(); return true; } return false; };
    function btnByTitle(el, re) { return [...el.querySelectorAll('button')].find(b => re.test(b.title || b.getAttribute('aria-label') || '')); }

    function cardRows(c) {
        const { kind, key, id, el } = c;
        const item = findItem(kind, key, id);
        if (!item) return null;
        const rows = [];
        const open = () => { const t = el.querySelector('.release-card') || el; t.click(); };
        const rate = n => { item.rating = (Number(item.rating) === n ? 0 : n); save(); };
        const favBtn = el.querySelector('.mh-fav');
        const fav = () => { if (favBtn && favBtn.isConnected) favBtn.click(); else { item.fav = !item.fav; save(); } };
        const favRow = { ico: item.fav ? '💔' : '⭐', t: item.fav ? 'Убрать из избранного' : 'В избранное', fn: fav };
        const del = () => {
            const b = kind === 'games' ? el.querySelector('[data-act="del"]') : (btnByTitle(el, /^Удалить/) || null);
            if (b) { b.click(); return; }
            if (confirm('Удалить «' + (item.title || '') + '»?')) { data[kind === 'games' ? 'games' : key] = data[kind === 'games' ? 'games' : key].filter(x => x.id !== id); save(); }
        };
        if (kind === 'games') {
            if (window.mhRv) window.mhRv.menuRows(item).forEach(r => rows.push(r));          // 👍 / 👎 — самой первой строкой
            if (!(window.mhRv && window.mhRv.hideStars())) rows.push({ stars: true, val: Number(item.rating) || 0, fn: rate });
            // быстрый статус одной кнопкой (повторный клик по текущему — снимает); остальные статусы — в «Статус…»
            if (typeof window.mhSetGameStatus === 'function') {
                const cur = item.status || '';
                rows.push({
                    label: 'Статус', cols: 5,
                    quick: [['playing', '▶', 'Играю'], ['backlog', '🗓️', 'В планах'], ['completed', '✔', 'Пройдено'], ['unfinished', '⏸', 'Недопройд.'], ['dropped', '✖', 'Брошено']]
                        .map(([k, ico, t]) => ({ ico, t, on: cur === k, title: t, fn: () => window.mhSetGameStatus(id, cur === k ? '' : k) }))
                });
            }
            const hb = el.querySelector('[data-act="hidegame"]');
            const quick = [{ ico: item.fav ? '💔' : '⭐', t: item.fav ? 'Из избранного' : 'В избранное', on: !!item.fav, fn: fav }];
            if (hb) quick.push({ ico: item.hidden ? '👁' : '🙈', t: item.hidden ? 'Вернуть' : 'Скрыть', fn: () => hb.click() });
            quick.push({ ico: '✏️', t: 'Изменить', fn: () => { if (!clickIn(el, '[data-act="edit"]') && window.openGameModal) window.openGameModal(id); } });
            rows.push({ quick });
            rows.push({ sep: true });
            rows.push({ ico: '📖', t: 'Открыть', fn: open });
            const cyc = el.querySelector('[data-act="cycle"]');
            if (cyc) rows.push({ ico: '🚦', t: 'Все статусы…', fn: () => { const r = cyc.getBoundingClientRect(); cyc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left, clientY: r.bottom + 4 })); } });
            if (typeof window.shareCard === 'function') rows.push({ ico: '📤', t: 'Поделиться', fn: () => window.shareCard(item, 'games') });
            rows.push({ ico: '🗑', t: 'Удалить', danger: true, fn: del });
        } else if (key === 'cds' || key === 'vinyls') {
            rows.push({ stars: true, val: Number(item.rating) || 0, fn: rate });
            rows.push({ ico: '📖', t: 'Открыть', fn: open });
            rows.push(favRow);
            rows.push({ sep: true });
            rows.push({ ico: '✏️', t: 'Изменить', fn: () => window.openModal(key, id) });
            if (typeof window.shareCard === 'function') rows.push({ ico: '📤', t: 'Поделиться', fn: () => window.shareCard(item, key) });
            rows.push({ ico: '🗑', t: 'Удалить', danger: true, fn: del });
        } else if (key === 'stuff') {
            if (favBtn) rows.push(favRow);
            rows.push({ ico: '💬', t: 'Заметка', fn: () => window.openNote && window.openNote(key, id) });
            rows.push({ sep: true });
            rows.push({ ico: '✏️', t: 'Изменить', fn: () => window.openModal(key, id) });
            rows.push({ ico: '🗑', t: 'Удалить', danger: true, fn: del });
        } else {
            const prio = el.querySelector('.wl-prio');
            rows.push({ ico: '📥', t: 'В коллекцию (куплено)', fn: () => window.openPurchaseMoveModal && window.openPurchaseMoveModal(id) });
            if (prio) rows.push({ ico: '🎯', t: 'Приоритет…', fn: () => prio.click() });
            if (favBtn) rows.push(favRow);
            rows.push({ sep: true });
            rows.push({ ico: '✏️', t: 'Изменить', fn: () => window.openModal('wishlists', id) });
            rows.push({ ico: '🗑', t: 'Удалить', danger: true, fn: del });
        }
        return { item, rows };
    }

    const GRIDS = '#cd-grid,#vinyl-grid,#stuff-grid,#wishlist-grid,#games-grid';
    function cardOf(t) {
        const grid = t.closest && t.closest(GRIDS);
        if (!grid) return null;
        const g = t.closest('[data-gid]');
        if (g && grid.contains(g)) return { kind: 'games', key: 'games', id: Number(g.dataset.gid), el: g };
        const r = t.closest('[data-mkey][data-mid]');
        if (r && grid.contains(r)) return { kind: 'rel', key: r.dataset.mkey, id: Number(r.dataset.mid), el: r };
        return null;
    }
    function openCardMenu(c, x, y, src) {
        const d = cardRows(c);
        if (!d) return false;
        showMenu(x, y, { title: d.item.title || 'Без названия', sub: d.item.artist || d.item.platform || '', rows: d.rows, src: src || c.el });
        return true;
    }

    document.addEventListener('contextmenu', e => {
        const t = e.target;
        if (!t.closest) return;
        // кнопки-фильтры: ЛКМ — список, ПКМ — плиточное меню (как у статуса игры) прямо под курсором
        const pk = t.closest('.mh-pk');
        if (pk) { e.preventDefault(); e.stopPropagation(); pickMenu(pk.dataset.pk, e.clientX || pk.getBoundingClientRect().left, e.clientY || pk.getBoundingClientRect().bottom + 6, pk.closest('.mh-pkw'), true); return; }
        // полоска бюджета → быстрый выбор лимита
        if (t.closest('#mh-wb-bar')) { e.preventDefault(); budgetMenu(e.clientX, e.clientY, null); return; }
        // полоска статистики игр → выбор цифр
        const bar = t.closest('#mh-gs-bar');
        if (bar) { e.preventDefault(); chipMenu(e.clientX, e.clientY, null); return; }
        // «Вид»
        const vb = t.closest('.mh-tb-view, #game-view-btn');
        if (vb) {
            const sec = vb.closest('section.page');
            const k = sec && sec.id;
            if (k === 'games' || k === 'cds' || k === 'vinyls') {
                e.preventDefault(); e.stopPropagation();
                const r = vb.getBoundingClientRect();
                viewMenu(e.clientX || r.left, e.clientY || r.bottom + 4, k, vb);
                return;
            }
        }
        if (!S().cardMenu) return;
        if (t.closest('[data-act="cycle"], .wl-prio, input, textarea, select, a[href], .mh-cm')) return;
        const c = cardOf(t);
        if (!c) return;
        if (openCardMenu(c, e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // кнопка ⋯ на карточке (вместо ✏️ ✕ 🙈 при наведении)
    document.addEventListener('click', e => {
        const d = e.target.closest && e.target.closest('.mh-cm-dots');
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        const c = cardOf(d);
        if (!c) return;
        const r = d.getBoundingClientRect();
        openCardMenu(c, r.right - 8, r.bottom + 4, d);
    }, true);
    document.addEventListener('keydown', e => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            const a = document.activeElement;
            if (!a || !S().cardMenu) return;
            const c = cardOf(a);
            if (!c) return;
            const r = a.getBoundingClientRect();
            if (openCardMenu(c, r.left + 12, r.top + 12)) e.preventDefault();
        }
    });

    function addDots() {
        const vis = document.querySelector('main > section.page:not(.hidden)');       // скрытые страницы не трогаем: при открытии renderAll вызовет это снова
        if (!vis) return;
        vis.querySelectorAll(
            '#games-grid .game-act, #games-grid .game-ov .justify-end, .release-card > div.absolute.right-3.top-3, .release-card > .wl-acts'
        ).forEach(box => {
            for (const c of box.children) if (c.classList.contains('mh-cm-dots')) return;
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mh-cm-dots';
            b.textContent = '⋯'; b.title = 'Действия (или ПКМ по карточке)'; b.setAttribute('aria-label', 'Действия с карточкой');
            b.setAttribute('aria-haspopup', 'menu');
            box.appendChild(b);
        });
    }
    function applyCardMenu() { document.body.classList.toggle('mh-cm-on', !!S().cardMenu); }

    /* =========================================================
       Настройки: переключатель
       ========================================================= */
    function buildSetting() {
        const card = $('ui-custom-card');
        if (!card) return false;
        if (card.querySelector('#mh-cm-sw')) return true;
        const lab = document.createElement('label');
        lab.className = 'uc-sw mh-cm-sw';
        lab.innerHTML = '<span>Меню по ПКМ на карточках<small>ПКМ (на телефоне — долгое нажатие) или кнопка ⋯. Выключи, чтобы вернуть старые кнопки ✏️ ✕ на карточках</small></span><input type="checkbox" id="mh-cm-sw">';
        const reset = card.querySelector('.uc-reset');
        card.insertBefore(lab, reset || null);
        const inp = lab.querySelector('input');
        inp.checked = !!S().cardMenu;
        inp.addEventListener('change', () => { S().cardMenu = inp.checked; commit(); applyCardMenu(); closeMenu(); });
        return true;
    }

    /* =========================================================
       Сайдбар
       ========================================================= */
    const NVG = [
        { k: 'col', t: 'Коллекция', ids: ['cds', 'vinyls', 'games', 'stuff'] },
        { k: 'plan', t: 'Планы', ids: ['wishlists', 'tiers'] },
        { k: 'view', t: 'Обзор', ids: ['analytics', 'achievements'] }
    ];
    function setupNav() {
        const list = document.querySelector('.sidebar .nav-list');
        if (!list) return;
        const s = S();
        const btn = id => $('nav-' + id);
        const sig = NVG.map(g => g.ids.map(i => btn(i) ? i : '').join(',')).join('|');
        if (list.dataset.nvgSig !== sig) {
            list.dataset.nvgSig = sig;
            const used = new Set(['nav-home']);
            const order = [];
            if (btn('home')) order.push(btn('home'));
            NVG.forEach(g => {
                const bs = g.ids.map(btn).filter(Boolean);
                if (!bs.length) return;
                let h = list.querySelector(`.mh-nvg-h[data-nvg-h="${g.k}"]`);
                if (!h) {
                    h = document.createElement('button');
                    h.type = 'button'; h.className = 'mh-nvg-h'; h.dataset.nvgH = g.k;
                    h.innerHTML = `<span>${g.t}</span><i aria-hidden="true">▾</i>`;
                }
                order.push(h);
                bs.forEach(b => { b.dataset.nvg = g.k; used.add(b.id); order.push(b); });
            });
            const rest = [...list.children].filter(c => !order.includes(c));
            list.append(...order, ...rest);
        }
        NVG.forEach(g => {
            const closed = !!s.nvg[g.k];
            list.classList.toggle('mh-nvg-c-' + g.k, closed);
            const h = list.querySelector(`.mh-nvg-h[data-nvg-h="${g.k}"]`);
            if (h) { h.setAttribute('aria-expanded', String(!closed)); h.title = closed ? 'Развернуть раздел' : 'Свернуть раздел'; }
        });
    }
    document.addEventListener('click', e => {
        const h = e.target.closest && e.target.closest('.mh-nvg-h');
        if (!h) return;
        const s = S(), k = h.dataset.nvgH;
        s.nvg[k] = !s.nvg[k];
        commit(); setupNav();
    });

    /* =========================================================
       Обновление
       ========================================================= */
    let pending = false;
    function refreshAll() {
        try { refreshGames(); } catch (err) { console.error('[73-compact-ui] games', err); }
        try { refreshWish(); } catch (err) { console.error('[73-compact-ui] wish', err); }
        try { refreshHome(); } catch (err) { console.error('[73-compact-ui] home', err); }
        try { addDots(); } catch (_) {}
        try { setupNav(); } catch (_) {}
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; refreshAll(); });
    }
    document.addEventListener('mh-game-cards-ready', schedule);   // достроенные при прокрутке карточки игр получают кнопку ⋯

    function init() {
        applyCardMenu();
        refreshAll();
        let tries = 0;
        const t = setInterval(() => { if (buildSetting() || ++tries > 30) clearInterval(t); }, 400);
        const wrap = name => {
            const orig = window[name];
            if (typeof orig !== 'function' || orig.__mhCu) return;
            const w = function () { const r = orig.apply(this, arguments); schedule(); return r; };
            w.__mhCu = true;
            window[name] = w;
        };
        wrap('updateUI');
        ['cd-grid', 'vinyl-grid', 'stuff-grid', 'wishlist-grid', 'games-grid'].forEach(id => {
            const g = $(id);
            if (g) new MutationObserver(schedule).observe(g, { childList: true });
        });
        // значения в карточках статистики меняются без перерисовки страницы
        ['games-owned-count', 'games-avg-rating', 'games-platform-count', 'games-latest-platform', 'count-games', 'total-games',
            'stat-count-val', 'stat-total-value', 'stat-added-month', 'hobby-budget-display', 'wishlist-completion-time'].forEach(id => {
            const e = $(id);
            if (e) new MutationObserver(schedule).observe(e, { childList: true, characterData: true, subtree: true });
        });
        const fb = $('filter-bar');
        if (fb) { watch(fb); watch($('filter-tags')); }
        ['game-platform-filters', 'game-filter-ext', 'game-collections-bar', 'game-bundles-panel'].forEach(id => watch($(id)));
        const nav = document.querySelector('.sidebar .nav-list');
        if (nav) new MutationObserver(schedule).observe(nav, { childList: true });
        setTimeout(refreshAll, 600);
        setTimeout(refreshAll, 2000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(() => { applyCardMenu(); refreshAll(); }, 0), { once: true });
})();
