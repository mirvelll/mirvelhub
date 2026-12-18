
;/* 73-compact-ui.js */
try {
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
            else if (r.stars) h += `<div class="mh-cm-stars" role="group" aria-label="Оценка">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="${(r.val || 0) >= n ? 'is-on' : ''}" aria-label="Оценка ${n}">★</button>`).join('')}</div>`;
            else h += `<button type="button" role="menuitem" data-i="${i}" class="mh-cm-it${r.danger ? ' is-danger' : ''}${r.on ? ' is-on' : ''}"><i aria-hidden="true">${r.ico || ''}</i><span>${E(r.t)}</span>${r.n != null && r.n !== '' ? `<em>${E(r.n)}</em>` : ''}${r.on ? '<b>✓</b>' : ''}</button>`;
        });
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
        (m.querySelector('.mh-cm-it.is-on') || m.querySelector('.mh-cm-it') || m.querySelector('[data-star]'))?.focus({ preventScroll: true });
    }
    document.addEventListener('click', e => {
        if (!M) return;
        if (!M.contains(e.target)) { closeMenu(); return; }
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
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (M.classList.contains('mh-cm-g') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))) {
            e.preventDefault();
            const it = [...M.querySelectorAll('.mh-cm-it,[data-star]')];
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
            if (!(window.mhRv && window.mhRv.hideStars())) rows.push({ stars: true, val: Number(item.rating) || 0, fn: rate });
            if (window.mhRv) window.mhRv.menuRows(item).forEach(r => rows.push(r));
            rows.push({ ico: '📖', t: 'Открыть', fn: open });
            const cyc = el.querySelector('[data-act="cycle"]');
            if (cyc) rows.push({ ico: '🚦', t: 'Статус…', fn: () => { const r = cyc.getBoundingClientRect(); cyc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left, clientY: r.bottom + 4 })); } });
            rows.push(favRow);
            const hb = el.querySelector('[data-act="hidegame"]');
            if (hb) rows.push({ ico: item.hidden ? '👁' : '🙈', t: item.hidden ? 'Вернуть в список' : 'Скрыть игру', fn: () => hb.click() });
            rows.push({ sep: true });
            rows.push({ ico: '✏️', t: 'Изменить', fn: () => { if (!clickIn(el, '[data-act="edit"]') && window.openGameModal) window.openGameModal(id); } });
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
    document.addEventListener('mh-music-cards-ready', schedule);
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
} catch (err) { console.error('[MIRVEL] 73-compact-ui.js', err); }

;/* 74-comfort.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const phone = window.matchMedia('(max-width: 767px)');

    const css = document.createElement('style');
    css.id = 'mh-comfort-css';
    css.textContent = `
    /* ---------- «наверх» ---------- */
    #mh-totop{position:fixed;z-index:44;right:100px;bottom:32px;width:44px;height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;
        font-size:18px;font-weight:900;color:#fff;background:rgba(var(--theme-rgb,139,92,246),.85);border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 24px rgba(0,0,0,.45);
        cursor:pointer;opacity:0;pointer-events:none;translate:0 12px;transition:opacity .25s,translate .25s,filter .2s;-webkit-tap-highlight-color:transparent}
    #mh-totop.is-on{opacity:1;pointer-events:auto;translate:0 0}
    #mh-totop:hover{filter:brightness(1.15)}
    @media(max-width:767px){#mh-totop{right:auto;left:12px;bottom:calc(72px + env(safe-area-inset-bottom,0px))}}
    @media print{#mh-totop{display:none!important}}

    /* ---------- область нажатия на тач-экранах ---------- */
    @media (pointer:coarse){
        .theme-dot,.mq-chip,.hero-chip,.cu-bar-t,.cu-bar-cfg,.mq-add,.mq-toggle,.fv-b{position:relative}
        .theme-dot::after{content:'';position:absolute;inset:-10px}
        .mq-chip::after,.hero-chip::after,.cu-bar-t::after,.cu-bar-cfg::after,.mq-add::after,.mq-toggle::after,.fv-b::after{content:'';position:absolute;inset:-8px -3px}
    }

    /* ---------- телефон ---------- */
    @media (max-width:767px){
        div.fixed.bottom-8.right-8{transition:translate .25s ease,opacity .25s ease}
        body.mh-fab-away div.fixed.bottom-8.right-8{translate:0 160px;opacity:0;pointer-events:none}
        #toast-container .toast{padding:10px 12px;font-size:13px;gap:8px}
        #toast-container .toast > span:last-child{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
        body #ab-banner{left:12px;right:12px;max-width:none;bottom:calc(68px + env(safe-area-inset-bottom,0px));padding:10px 12px;border-radius:16px}
        body #ab-banner .ab-row{margin-top:8px}
    }
    #ab-banner .ab-row{flex-wrap:wrap}
    #ab-banner .mh-share-btn{flex:1 1 100%}
    .mh-share-row{margin-top:10px}
    .mh-share-btn{width:100%;padding:10px 12px;border-radius:12px;font-size:12px;font-weight:800;color:#fff;cursor:pointer;
        background:rgba(var(--theme-rgb,139,92,246),.3);border:1px solid rgba(var(--theme-rgb,139,92,246),.55)}
    .mh-share-btn:hover{filter:brightness(1.15)}
    .mh-share-btn:disabled{opacity:.5;cursor:default}
    `;
    document.head.appendChild(css);

    /* ---------- кнопка «наверх» + прячем плавающие кнопки при прокрутке вниз ---------- */
    const top = document.createElement('button');
    top.id = 'mh-totop'; top.type = 'button'; top.textContent = '↑';
    top.setAttribute('aria-label', 'Наверх'); top.title = 'Наверх';
    top.addEventListener('click', () => { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); } });
    document.body.appendChild(top);

    let lastY = window.scrollY, ticking = false, idle = 0;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            const y = window.scrollY, d = y - lastY;
            top.classList.toggle('is-on', y > 700);
            if (phone.matches) {
                if (d > 12 && y > 160) document.body.classList.add('mh-fab-away');
                else if (d < -6 || y < 120) document.body.classList.remove('mh-fab-away');
                clearTimeout(idle);
                idle = setTimeout(() => document.body.classList.remove('mh-fab-away'), 1400);   // остановился — кнопки возвращаются
            }
            lastY = y;
        });
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ---------- «Отправить бэкап» ---------- */
    const mk = (type) => new File(['{}'], 'mirvel_backup.json', { type });
    function shareType() {
        try {
            if (!navigator.share || !navigator.canShare) return '';
            if (navigator.canShare({ files: [mk('application/json')] })) return 'application/json';
            if (navigator.canShare({ files: [mk('text/plain')] })) return 'text/plain';   // имя .json остаётся, тип — «текст»: так принимают больше приложений
        } catch (_) {}
        return '';
    }
    const SHARE_TYPE = shareType();
    async function sendBackup(btn) {
        if (!SHARE_TYPE || typeof data === 'undefined') return;
        const label = btn && btn.textContent;
        if (btn) { btn.disabled = true; btn.textContent = 'Готовлю файл…'; }
        try {
            const stamp = typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);
            const file = new File([JSON.stringify(data, null, 2)], `mirvel_backup_${stamp}.json`, { type: SHARE_TYPE });
            await navigator.share({ files: [file], title: 'MIRVEL HUB — бэкап' });
            data.lastBackup = Date.now();
            if (typeof persistData === 'function') persistData();
            if (typeof showToast === 'function') showToast('Бэкап отправлен 📤', 'success');
            const b = $('ab-banner'); if (b) b.remove();
            if (typeof updateUI === 'function') { try { updateUI(); } catch (_) {} }
        } catch (e) {
            if (!e || e.name !== 'AbortError') { if (typeof showToast === 'function') showToast('Не получилось отправить — скачай файл кнопкой «.json»', 'error'); }
        } finally { if (btn) { btn.disabled = false; btn.textContent = label; } }
    }
    function addShareButtons() {
        if (!SHARE_TYPE) return;
        // карточка «Пора сделать бэкап»
        const row = document.querySelector('#ab-banner .ab-row');
        if (row && !row.querySelector('.mh-share-btn')) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mh-share-btn'; b.textContent = '📤 Отправить (Telegram, Drive…)';
            b.style.flexBasis = '100%';
            b.addEventListener('click', () => sendBackup(b));
            row.prepend(b);
        }
        // настройки → «Данные и хранилище»
        const last = $('last-backup-text');
        if (last && !document.getElementById('mh-share-settings')) {
            const w = document.createElement('div'); w.id = 'mh-share-settings'; w.className = 'mh-share-row';
            w.innerHTML = '<button type="button" class="mh-share-btn">📤 Отправить бэкап (Telegram, Drive, почта…)</button>';
            w.firstChild.addEventListener('click', () => sendBackup(w.firstChild));
            last.insertAdjacentElement('afterend', w);
        }
    }
    if (SHARE_TYPE) {
        new MutationObserver(addShareButtons).observe(document.body, { childList: true, subtree: true });
        addShareButtons();
    }

    /* ---------- v20.92: окна-помощники (свои id без «-modal», чтобы не пересекаться со старой логикой окон) ---------- */
    const st2 = document.createElement('style');
    st2.id = 'mh-comfort-css2';
    st2.textContent = `
    .mh-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:mhOvIn .16s ease-out}
    .mh-ov-card{width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:22px 24px;border-radius:22px;color:#e5e7eb;background:rgba(17,17,24,.97);border:1px solid rgba(255,255,255,.1);box-shadow:0 24px 70px rgba(0,0,0,.6)}
    .mh-ov-card h3{font-size:18px;font-weight:900;color:#fff;margin:0 0 4px}
    .mh-ov-card .mh-sub{font-size:12px;color:#9ca3af;margin-bottom:14px;line-height:1.4}
    .mh-ov-x{float:right;margin:-6px -8px 0 8px;width:32px;height:32px;border-radius:999px;border:0;background:rgba(255,255,255,.06);color:#9ca3af;font-size:15px;cursor:pointer}
    .mh-ov-x:hover{background:rgba(255,255,255,.14);color:#fff}
    .mh-keys{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;font-size:13px}
    .mh-keys h4,.mh-bk h4{grid-column:1/-1;margin:10px 0 0;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#9ca3af;font-weight:800}
    .mh-keys h4:first-child{margin-top:0}
    .mh-keys kbd{display:inline-block;min-width:26px;text-align:center;padding:3px 8px;border-radius:8px;font:800 12px ui-monospace,Menlo,Consolas,monospace;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-bottom-width:2px}
    .mh-bk table{width:100%;border-collapse:collapse;font-size:13px}
    .mh-bk th{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#9ca3af;text-align:right;padding:4px 6px;font-weight:800}
    .mh-bk th:first-child,.mh-bk td:first-child{text-align:left}
    .mh-bk td{padding:7px 6px;border-top:1px solid rgba(255,255,255,.06);text-align:right;font-variant-numeric:tabular-nums}
    .mh-bk .d-up{color:#34d399;font-weight:800}.mh-bk .d-down{color:#f87171;font-weight:800}.mh-bk .d-eq{color:#6b7280}
    .mh-bk .mh-verdict{margin-top:14px;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.45;font-weight:600}
    .mh-bk .v-ok{background:rgba(52,211,153,.12);border:1px solid rgba(52,211,153,.35);color:#a7f3d0}
    .mh-bk .v-warn{background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.4);color:#fecaca}
    @keyframes mhOvIn{from{opacity:0}to{opacity:1}}
    @media(prefers-reduced-motion:reduce){.mh-ov{animation:none}}
    `;
    document.head.appendChild(st2);

    const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function closeOv() { const o = $('mh-ov'); if (o) o.remove(); }
    function openOv(html) {
        closeOv();
        const o = document.createElement('div');
        o.id = 'mh-ov'; o.className = 'mh-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
        o.innerHTML = '<div class="mh-ov-card"><button type="button" class="mh-ov-x" aria-label="Закрыть">✕</button>' + html + '</div>';
        o.addEventListener('mousedown', e => { if (e.target === o) closeOv(); });
        o.querySelector('.mh-ov-x').addEventListener('click', closeOv);
        document.body.appendChild(o);
        o.querySelector('.mh-ov-x').focus();
        return o;
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('mh-ov')) { e.stopPropagation(); closeOv(); } }, true);

    /* ---------- справка по клавишам («?») и переходы «g» → буква ---------- */
    const GO = { h: ['home', 'Главная'], c: ['cds', 'CD'], v: ['vinyls', 'Винил'], g: ['games', 'Игры'], s: ['stuff', 'Вещи'], w: ['wishlists', 'Желаемое'], t: ['tiers', 'Тир-листы'], a: ['analytics', 'Статистика'], r: ['achievements', 'Достижения'], p: ['profile', 'Настройки'] };
    function showKeys() {
        const k = (...a) => a.map(x => '<kbd>' + x + '</kbd>').join(' ');
        const go = Object.keys(GO).map(l => '<span>' + k('g', l) + '</span><span>' + GO[l][1] + '</span>').join('');
        openOv('<h3>Горячие клавиши</h3><div class="mh-sub">Работают, когда курсор не в поле ввода и нет открытых окон.</div><div class="mh-keys">'
            + '<h4>Основное</h4>'
            + '<span>' + k('Ctrl', 'K') + '</span><span>Поиск по всему хабу и команды</span>'
            + '<span>' + k('/') + '</span><span>Поиск на текущей странице</span>'
            + '<span>' + k('N') + '</span><span>Быстро добавить</span>'
            + '<span>' + k('M') + '</span><span>Заметки</span>'
            + '<span>' + k('Esc') + '</span><span>Закрыть окно</span>'
            + '<span>' + k('?') + '</span><span>Эта справка</span>'
            + '<h4>Переходы: нажми G, затем букву</h4>' + go + '</div>');
    }
    window.mhShowKeys = showKeys;
    let gAt = 0;
    document.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        const pal = $('command-palette');
        if ((pal && !pal.classList.contains('hidden')) || $('mh-ov')) return;
        if (typeof openModals === 'function' && openModals().length) return;
        if (e.key === '?') { e.preventDefault(); showKeys(); return; }
        const now = Date.now();
        if (gAt && now - gAt < 1200 && !e.shiftKey) {
            const dest = GO[(e.key || '').toLowerCase()];
            gAt = 0;
            if (dest && typeof showPage === 'function' && $(dest[0])) { e.preventDefault(); showPage(dest[0]); window.scrollTo(0, 0); return; }
        }
        gAt = (e.code === 'KeyG' && !e.shiftKey) ? now : 0;
    });
    try {
        if (typeof PALETTE_ACTIONS !== 'undefined' && Array.isArray(PALETTE_ACTIONS) && !PALETTE_ACTIONS.some(a => a && a.title === 'Горячие клавиши'))
            PALETTE_ACTIONS.push({ icon: '⌨️', title: 'Горячие клавиши', hint: 'Справка (клавиша ?)', run: showKeys });
    } catch (_) {}

    /* ---------- «Проверить файл бэкапа»: читает .json и показывает, что в нём, ничего не записывая ---------- */
    const BK_ROWS = [['cds', 'CD'], ['vinyls', 'Винил'], ['games', 'Игры'], ['stuff', 'Вещи'], ['wishlists', 'Желаемое'], ['quickNotes', 'Заметки'], ['prompts', 'Промпты'], ['unlockedAchievements', 'Ачивки']];
    function checkBackupFile(file) {
        const rd = new FileReader();
        rd.onerror = () => openOv('<h3>Не удалось прочитать файл</h3>');
        rd.onload = () => {
            let j;
            try { j = JSON.parse(rd.result); } catch (_) { j = null; }
            if (!j || typeof j !== 'object' || Array.isArray(j)) {
                openOv('<div class="mh-bk"><h3>Файл не подходит</h3><div class="mh-sub">' + escH(file.name) + '</div><div class="mh-verdict v-warn">Это не бэкап MIRVEL HUB (не читается как JSON-объект). Импортировать его не стоит.</div></div>');
                return;
            }
            const cur = (typeof data !== 'undefined' && data) || {};
            const len = o => (Array.isArray(o) ? o.length : 0);
            let rows = '', less = 0, known = 0;
            BK_ROWS.forEach(([k, name], ix) => {
                const a = len(j[k]), b = len(cur[k]);
                if (Array.isArray(j[k])) known++;
                const d = a - b;
                if (d < 0 && ix < 5) less++;   // предупреждаем только про коллекцию (CD, винил, игры, вещи, желаемое)
                rows += '<tr><td>' + name + '</td><td>' + a + '</td><td>' + b + '</td><td class="' + (d > 0 ? 'd-up' : d < 0 ? 'd-down' : 'd-eq') + '">' + (d > 0 ? '+' + d : d === 0 ? '=' : d) + '</td></tr>';
            });
            const withImg = ['cds', 'vinyls', 'games', 'stuff'].reduce((n, k) => n + (Array.isArray(j[k]) ? j[k].filter(x => x && x.img).length : 0), 0);
            const when = j.lastBackup ? new Date(j.lastBackup).toLocaleString('ru-RU') : '—';
            const kb = file.size > 1048576 ? (file.size / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(file.size / 1024)) + ' КБ';
            let verdict;
            if (!known) verdict = '<div class="mh-verdict v-warn">В файле нет ни одного раздела коллекции. Похоже, это не бэкап — импорт заменит данные пустыми.</div>';
            else if (less) verdict = '<div class="mh-verdict v-warn">В файле меньше записей, чем у тебя сейчас (красные «−»). Если импортируешь его, текущие данные будут заменены — сначала скачай свежий бэкап.</div>';
            else verdict = '<div class="mh-verdict v-ok">Файл читается, записей не меньше, чем сейчас. Импорт полностью заменяет текущие данные содержимым файла.</div>';
            openOv('<div class="mh-bk"><h3>Проверка бэкапа</h3><div class="mh-sub">' + escH(file.name) + ' · ' + kb + ' · последний бэкап в файле: ' + escH(when) + ' · обложек: ' + withImg + '<br>Ничего не записано и не изменено — это только просмотр.</div>'
                + '<table><thead><tr><th>Раздел</th><th>В файле</th><th>Сейчас</th><th>Разница</th></tr></thead><tbody>' + rows + '</tbody></table>' + verdict + '</div>');
        };
        rd.readAsText(file);
    }
    function addCheckButton() {
        const last = $('last-backup-text');
        if (!last || $('mh-bk-check')) return;
        const w = document.createElement('div'); w.id = 'mh-bk-check'; w.className = 'mh-share-row';
        w.innerHTML = '<button type="button" class="mh-share-btn" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.14)">🔎 Проверить файл бэкапа (без импорта)</button><input type="file" accept=".json,application/json" class="hidden" style="display:none">';
        const btn = w.firstChild, inp = w.lastChild;
        btn.addEventListener('click', () => inp.click());
        inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) checkBackupFile(f); });
        const after = $('mh-share-settings') || last;
        after.insertAdjacentElement('afterend', w);
    }
    new MutationObserver(addCheckButton).observe(document.body, { childList: true, subtree: true });
    addCheckButton();

    onScroll();
})();
} catch (err) { console.error('[MIRVEL] 74-comfort.js', err); }

;/* 75-settings-plus.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);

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
} catch (err) { console.error('[MIRVEL] 75-settings-plus.js', err); }

;/* 76-new-era.js */
try {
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

    // Координаты подсветки обновляет общий обработчик в 89-hover.js.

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
} catch (err) { console.error('[MIRVEL] 76-new-era.js', err); }

;/* 77-fx.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const fxOff = k => { try { return typeof data !== 'undefined' && data && data[k] === false; } catch (_) { return false; } };

    /* ---------- 1. ползунки ---------- */
    function fill(r) {
        const min = parseFloat(r.min || 0), max = parseFloat(r.max || 100), v = parseFloat(r.value || 0);
        const p = max > min ? ((v - min) / (max - min)) * 100 : 0;
        const s = p.toFixed(1) + '%';
        if (r.style.getPropertyValue('--p') !== s) r.style.setProperty('--p', s);
    }
    const allRanges = () => document.querySelectorAll('input[type="range"]');
    document.addEventListener('input', e => { if (e.target && e.target.type === 'range') fill(e.target); }, true);
    document.addEventListener('change', e => { if (e.target && e.target.type === 'range') fill(e.target); }, true);
    // При открытии формы или обновлении данных значение может меняться программно.
    // Объединяем события в один проход и не опрашиваем страницу в простое.
    let rangeFrame = 0;
    function syncRanges() {
        if (rangeFrame || document.hidden) return;
        rangeFrame = requestAnimationFrame(() => {
            rangeFrame = 0;
            allRanges().forEach(fill);
        });
    }
    for (const name of ['mirvel-ready', 'visibilitychange', 'change', 'click', 'focusin']) {
        document.addEventListener(name, syncRanges, true);
    }
    syncRanges();

    /* ---------- 2. подсветка плеера ---------- */
    const plate = $('turntable-vinyl-plate'), deck = $('cozy-turntable-deck');
    if (plate && deck) {
        const sync = () => deck.classList.toggle('is-on', plate.classList.contains('spin-slow'));
        new MutationObserver(sync).observe(plate, { attributes: true, attributeFilter: ['class'] });
        sync();
    }

    /* ---------- подсветка выбранного режима в плеере ---------- */
    if (deck) {
        const MAP = { vinyl: 'vinyl', vinyl_pure: 'vinyl', vinyl_old: 'vinyl', rain: 'rain', space: 'space', tape: 'tape' };
        const syncModes = () => {
            let m = 'vinyl'; try { m = MAP[data.cozyAtmosphereMode] || 'vinyl'; } catch (_) {}
            deck.querySelectorAll('.dk-modes button').forEach(b => b.classList.toggle('is-act', b.dataset.m === m));
        };
        deck.addEventListener('pointerenter', syncModes);
        deck.addEventListener('focusin', syncModes);
        deck.addEventListener('click', () => setTimeout(syncModes, 60));
        document.addEventListener('mirvel-ready', syncModes);
        syncModes();
    }

    /* ---------- 3. превью игры ---------- */
    const ST = {
        backlog: 'В планах', playing: 'В процессе', unfinished: 'Недопройдено', completed: 'Пройдено',
        online: 'Онлайн-игра', sandbox: 'Песочница', dropped: 'Заброшено', skipped: 'Не в планах', app: 'Приложение'
    };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let box = null, timer = 0, curCard = null;

    function enabled() { try { return !(typeof data !== 'undefined' && data && data.fxPeek === false); } catch (_) { return true; } }
    function ensure() {
        if (box) return box;
        box = document.createElement('div'); box.id = 'mh-peek'; box.setAttribute('aria-hidden', 'true');
        document.body.appendChild(box);
        return box;
    }
    function hide() {
        clearTimeout(timer); curCard = null;
        if (box) box.classList.remove('is-in');
    }
    function show(card) {
        if (!enabled() || !card.isConnected) return;
        const id = card.dataset.gid;
        const g = ((typeof data !== 'undefined' && data && data.games) || []).find(x => String(x.id) === String(id));
        if (!g) return;
        const img = card.querySelector('img');
        const src = g.imgBanner || (img && (img.currentSrc || img.src));    // своя картинка баннера или обложка
        const hours = Number(g.hours) || 0;
        const rating = Math.round(Number(g.rating) || 0);
        const done = Number(g.trophyDone) || 0, total = Number(g.trophyTotal) || 0;
        const chips = [
            g.status && ST[g.status] ? `<span class="pk-st">${esc(ST[g.status])}</span>` : '',
            g.platform ? `<span>${esc(g.platform)}</span>` : '',
            hours ? `<span>⏱ ${hours % 1 ? hours.toFixed(1) : hours} ч</span>` : '',
            window.mhRv ? window.mhRv.peekChip(g, rating > 0 ? `<span>${'★'.repeat(Math.min(5, rating))}${'☆'.repeat(Math.max(0, 5 - rating))}</span>` : '') : (rating > 0 ? `<span>${'★'.repeat(Math.min(5, rating))}${'☆'.repeat(Math.max(0, 5 - rating))}</span>` : ''),
            Number(g.price) > 0 ? `<span>💰 ${esc(g.price)}</span>` : ''
        ].join('');
        const ach = total ? `<div class="pk-ach"><span>🏆 Достижения</span><span>${done} / ${total}</span></div><div class="pk-bar"><i style="width:${Math.min(100, done / total * 100)}%"></i></div>` : '';
        // больше сведений: время прохождения, даты, разработчик, дополнения, очередь, заметка
        const ttb = Number(g.ttb) || 0, nf = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
        const dmy = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
        const QT = { first: '🔥 Сначала', later: '⏳ Потом', someday: '💤 Когда-нибудь' };
        const tm = ttb ? `<div class="pk-ach pk-tm"><span>⏳ Время прохождения</span><span>${hours ? nf(Math.min(hours, ttb)) + ' / ' : '~'}${nf(ttb)} ч</span></div>${hours ? `<div class="pk-bar pk-bar2"><i style="width:${Math.min(100, hours / ttb * 100)}%"></i></div>` : ''}${hours && hours < ttb && g.status !== 'completed' ? `<div class="pk-sub">Осталось ≈ ${nf(ttb - hours)} ч</div>` : ''}` : '';
        const facts = [
            g.developer ? ['🛠', g.developer] : null,
            g.releaseDate ? ['📅', 'Выход: ' + (dmy(g.releaseDate) || g.releaseDate)] : null,
            g.startedAt && dmy(g.startedAt) ? ['▶', 'Начато: ' + dmy(g.startedAt)] : null,
            g.finishedAt && dmy(g.finishedAt) ? ['✅', 'Пройдено: ' + dmy(g.finishedAt)] : null,
            Array.isArray(g.dlcs) && g.dlcs.length ? ['🧩', 'Дополнений: ' + g.dlcs.length] : null,
            QT[g.queueTier] ? ['🎯', 'В очереди: ' + QT[g.queueTier].replace(/^\S+\s/, '')] : null,
            g.coop ? ['🤝', 'Можно с другом'] : null
        ].filter(Boolean);
        const factsH = facts.length ? `<div class="pk-facts">${facts.map(f => `<span><i>${f[0]}</i>${esc(f[1])}</span>`).join('')}</div>` : '';
        const nt = String(g.note || '').trim().replace(/\s+/g, ' ');
        const noteH = nt ? `<div class="pk-note">“${esc(nt.length > 110 ? nt.slice(0, 108) + '…' : nt)}”</div>` : '';
        const el = ensure();
        el.classList.toggle('pk-plat', typeof window.mhGameGlow === 'function' && window.mhGameGlow(g) === ' gc-plat');   // v21.11
        el.classList.toggle('pk-done', typeof window.mhGameGlow === 'function' && window.mhGameGlow(g) === ' gc-done');
        el.innerHTML = `<div class="pk-ban"${src ? '' : ' style="background:linear-gradient(135deg,#4c1d95,#0e7490)"'}>${src ? `<img src="${esc(src)}" alt="" style="${window.mhFitCss(g.imgFit?.bn)}">` : ''}</div>
            <div class="pk-body"><h4>${esc(g.title)}</h4><div class="pk-row">${chips || '<span>Пока без отметок</span>'}</div>${ach}${tm}${factsH}${noteH}</div>`;
        const r = card.getBoundingClientRect(), w = 300, gap = 14;
        const h = el.offsetHeight || 160;
        let left = r.right + gap, side = 'left';
        if (left + w > innerWidth - 8) { left = r.left - w - gap; side = 'right'; }
        if (left < 8) { left = Math.max(8, Math.min(innerWidth - w - 8, r.left)); }
        const top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2));
        el.style.left = left + 'px'; el.style.top = top + 'px';
        el.style.setProperty('--pk-o', side); el.style.setProperty('--pk-dx', side === 'left' ? '-14px' : '14px');
        requestAnimationFrame(() => el.classList.add('is-in'));
    }

    document.addEventListener('mouseover', e => {
        if (!matchMedia('(hover:hover)').matches) return;
        const card = e.target.closest && !e.target.closest('.mh-friend') && e.target.closest('.game-card[data-gid]');
        if ((card || null) === curCard) return;
        hide();
        if (!card) return;
        curCard = card;
        timer = setTimeout(() => show(card), 520);
    }, { passive: true });
    document.addEventListener('mouseout', e => {
        const to = e.relatedTarget;
        if (curCard && (!to || !curCard.contains(to))) hide();
    }, { passive: true });
    ['scroll', 'mousedown', 'keydown', 'wheel'].forEach(ev => document.addEventListener(ev, hide, { passive: true, capture: true }));

    /* ---------- размер свечения за курсором (data.fxSpotSize, % от нормы; по умолчанию 55) ---------- */
    function glowSize() { try { const v = Number(data.fxSpotSize); return v >= 30 && v <= 160 ? v : 55; } catch (_) { return 55; } }
    function applyGlow() { document.documentElement.style.setProperty('--glow-k', (glowSize() / 100).toFixed(2)); }
    applyGlow();
    document.addEventListener('mirvel-ready', applyGlow);

    /* ---------- 4. подсветка за курсором + полоска прокрутки ---------- */
    (() => {
        const spot = document.createElement('div'); spot.id = 'mh-spot'; document.body.appendChild(spot);
        const prog = document.createElement('div'); prog.id = 'mh-prog'; document.body.appendChild(prog);
        // Подсветка, наклон и притяжение кнопок обрабатываются вместе в 89-hover.js.
        let t = 0;
        const upd = () => {
            t = 0;
            const h = document.documentElement.scrollHeight - innerHeight, y2 = window.scrollY;
            prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y2 / h) : 0) + ')';
            prog.classList.toggle('is-on', h > 400 && y2 > 40 && !fxOff('fxProg'));
        };
        window.addEventListener('scroll', () => { if (!t) t = requestAnimationFrame(upd); }, { passive: true });
    })();

    /* ---------- 5. конфетти: игра стала «Пройдено» или набрала 100% ачивок ---------- */
    let snap = null;
    const gState = g => (g.status === 'completed' ? 'c' : '') + ((Number(g.trophyTotal) > 0 && Number(g.trophyDone) >= Number(g.trophyTotal)) ? 'a' : '');
    function takeSnap() { const m = new Map(); ((typeof data !== 'undefined' && data && data.games) || []).forEach(g => m.set(g.id, gState(g))); return m; }
    function confetti() {
        if (data.uiPrefs?.noAnim || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (typeof data !== 'undefined' && data && data.fxConfetti === false) return;
        const cv = document.createElement('canvas'); cv.id = 'mh-confetti'; document.body.appendChild(cv);
        const dpr = Math.min(2, devicePixelRatio || 1), W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
        const ctx = cv.getContext('2d'), cols = ['#22d3ee', '#a855f7', '#f472b6', '#facc15', '#34d399', '#fff'];
        const ps = Array.from({ length: 140 }, (_, i) => {
            const side = i % 2 ? 1 : -1, a = (-Math.PI / 2) + side * (0.25 + Math.random() * 0.7);
            const v = (9 + Math.random() * 11) * dpr;
            return { x: W / 2 + side * W * 0.18, y: H * 0.72, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: (6 + Math.random() * 7) * dpr, h: (3 + Math.random() * 5) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length] };
        });
        const t0 = performance.now();
        (function frame(t) {
            const k = t - t0; ctx.clearRect(0, 0, W, H);
            ps.forEach(p => { p.vy += .35 * dpr; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
                ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k / 2600); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
            if (k < 2600) requestAnimationFrame(frame); else cv.remove();
        })(t0);
    }
    window.mhConfetti = confetti;
    const saveBase = window.save;
    if (typeof saveBase === 'function') {
        window.save = function () {
            const r = saveBase.apply(this, arguments);
            try {
                if (!snap) { snap = takeSnap(); return r; }
                const now = takeSnap(); let win = false;
                now.forEach((v, id) => { const o = snap.get(id); if (o !== undefined && v.length > o.length && v.split('').some(c => !o.includes(c))) win = true; });
                snap = now; if (win) setTimeout(confetti, 250);
            } catch (_) {}
            return r;
        };
        document.addEventListener('mirvel-ready', () => { snap = null; setTimeout(() => { snap = takeSnap(); }, 1500); }, { once: true });
        setTimeout(() => { if (!snap) snap = takeSnap(); }, 4000);
    }

    /* ---------- 6. числа на главной «набегают» ---------- */
    (() => {
        const SEL = '.page:not(.hidden) .glass.p-6 > h3.font-black';
        const last = new WeakMap(), anim = new WeakMap();
        const NUM = /\d[\d\s\u00a0.,]*\d|\d/;
        function parse(t) {
            const m = t.match(NUM); if (!m) return null;
            const raw = m[0].replace(/[\s\u00a0]/g, ''); const dec = /[.,](\d{1,2})$/.exec(raw);
            const n = parseFloat(dec ? raw.slice(0, raw.length - dec[0].length).replace(/[.,]/g, '') + '.' + dec[1] : raw.replace(/[.,]/g, ''));
            return isFinite(n) ? { m, n, d: dec ? dec[1].length : 0 } : null;
        }
        function run(el) {
            const txt = el.textContent;
            if (anim.get(el)?.current === txt) return;
            anim.delete(el);
            const p = parse(txt);
            if (!p || p.n <= 0 || el.children.length) { last.delete(el); return; }
            const prev = last.get(el); last.set(el, txt);
            if (prev === txt) return;
            const from = prev ? (parse(prev) || { n: 0 }).n : 0; if (from === p.n) return;
            const t0 = performance.now(), dur = 900, a = txt.slice(0, p.m.index), b = txt.slice(p.m.index + p.m[0].length);
            const state = { current: txt };
            anim.set(el, state);
            (function step(t) {
                // Редактирование или импорт во время анимации важнее её предыдущего итога.
                if (anim.get(el) !== state) return;
                if (!el.isConnected || el.textContent !== state.current) { anim.delete(el); return; }
                const k = document.hidden || data.uiPrefs?.noAnim || fxOff('fxCount') ? 1 : Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3), v = from + (p.n - from) * e;
                state.current = k >= 1 ? txt : a + v.toLocaleString('ru-RU', { minimumFractionDigits: p.d, maximumFractionDigits: p.d }) + b;
                el.textContent = state.current;
                if (k < 1) requestAnimationFrame(step); else anim.delete(el);
            })(t0);
        }
        let scanFrame = 0;
        function schedule() {
            if (scanFrame || document.hidden || data.uiPrefs?.noAnim || fxOff('fxCount')) return;
            scanFrame = requestAnimationFrame(() => {
                scanFrame = 0;
                if (!document.hidden && !data.uiPrefs?.noAnim && !fxOff('fxCount')) document.querySelectorAll(SEL).forEach(run);
            });
        }
        const render = window.renderAll;
        if (typeof render === 'function') {
            window.renderAll = function () {
                const result = render.apply(this, arguments);
                syncRanges();
                schedule();
                return result;
            };
        }
        document.addEventListener('visibilitychange', schedule);
        document.addEventListener('mirvel-ready', schedule, { once: true });
    })();

    /* ---------- 7. карточка «✨ Эффекты» в настройках ---------- */
    (() => {
        const ROWS = [['fxPeek', 'Превью игры при наведении', 'Мини-окно со статусом, часами и ачивками'], ['fxConfetti', 'Конфетти', 'Когда игра пройдена или набрала 100% ачивок'], ['fxSpot', 'Свечение за курсором', 'Мягкий свет следует за мышкой'], ['fxCount', 'Набегающие числа', 'Цифры на главной считаются вверх'], ['fxTilt', 'Наклон карточек', 'Карточки игр и релизов слегка поворачиваются к курсору (только на компьютере)'], ['fxProg', 'Полоска прокрутки', 'Цветная линия сверху страницы — показывает, насколько ты прокрутил']];
        function build() {
            if ($('fx-card')) return true;
            const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
            const ui0 = $('ui-custom-card');
            if (!host || !ui0 || typeof data === 'undefined' || !data) return false;
            const card = document.createElement('div'); card.id = 'fx-card'; card.className = 'glass p-8 rounded-3xl space-y-2'; card.dataset.stab = ui0.dataset.stab || 'look';
            card.innerHTML = '<h3 class="font-bold text-xl" style="margin-bottom:6px">✨ Эффекты</h3>' + ROWS.map(r => '<label class="uc-sw"><span>' + r[1] + '<small>' + r[2] + '</small></span><input type="checkbox" data-fx="' + r[0] + '"' + (fxOff(r[0]) ? '' : ' checked') + '></label>').join('');
            const phm = (data.perHourMode || 'cards');
            card.insertAdjacentHTML('beforeend', '<div class="uc-sw" style="display:block"><span>💸 Цена за час игры<small>Цена ÷ сыгранные часы. Где показывать плашку</small></span><div class="hx-seg" id="fx-ph" style="margin-top:8px">' + [['cards', 'На карточках'], ['page', 'Только на странице игры'], ['off', 'Выключено']].map(o => '<button type="button" data-ph="' + o[0] + '" class="' + (phm === o[0] ? 'is-on' : '') + '">' + o[1] + '</button>').join('') + '</div></div>');
            card.addEventListener('click', e => {
                const b = e.target.closest && e.target.closest('[data-ph]'); if (!b) return;
                data.perHourMode = b.dataset.ph; try { persistData(); updateUI(); } catch (_) {}
                card.querySelectorAll('[data-ph]').forEach(x => x.classList.toggle('is-on', x === b));
            });
            card.insertAdjacentHTML('beforeend', '<label class="uc-sw" style="display:block"><span>Размер свечения за курсором<small>Меньше — аккуратнее, больше — сильнее заливает фон</small></span><div style="display:flex;align-items:center;gap:10px;margin-top:8px"><input type="range" id="fx-glow-size" min="30" max="160" step="5" value="' + glowSize() + '" style="flex:1"><b id="fx-glow-val" style="min-width:44px;text-align:right;font-size:12px">' + glowSize() + '%</b></div></label>');
            card.addEventListener('input', e => {
                if (e.target.id !== 'fx-glow-size') return;
                const v = Number(e.target.value); data.fxSpotSize = v; applyGlow();
                const o = $('fx-glow-val'); if (o) o.textContent = v + '%';
            });
            card.addEventListener('change', e => {
                if (e.target.id === 'fx-glow-size') { try { persistData(); } catch (_) {} return; }
                const k = e.target.dataset && e.target.dataset.fx; if (!k) return;
                data[k] = e.target.checked;
                try { persistData(); } catch (_) {}
            });
            const ui = $('ui-custom-card'); if (ui && ui.parentNode === host) ui.after(card); else host.appendChild(card);
            return true;
        }
        let observed = null;
        function tryBuild() {
            if (!build()) return;
            const c = $('fx-card'), u = $('ui-custom-card');
            if (!c || !u) return;
            if (c.dataset.stab !== u.dataset.stab) c.dataset.stab = u.dataset.stab;
            if (observed !== u) {
                observed = u;
                new MutationObserver(tryBuild).observe(u, { attributes: true, attributeFilter: ['data-stab'] });
                syncRanges();
            }
        }
        document.addEventListener('mirvel-ready', tryBuild, { once: true });
        const host = $('profile');
        if (host) {
            const waitForSettings = new MutationObserver(() => {
                if ($('ui-custom-card')) { tryBuild(); if (observed) waitForSettings.disconnect(); }
            });
            if (!$('ui-custom-card')) waitForSettings.observe(host, { childList: true, subtree: true });
            else tryBuild();
        }
    })();

    /* ---------- 8. v21.00: эквалайзер, «магнитные» кнопки, секрет на логотипе ---------- */
    (() => {
        const pb = document.querySelector('.dk-plate-btn');
        if (pb && !pb.querySelector('.dk-eq')) { const eq = document.createElement('span'); eq.className = 'dk-eq'; eq.setAttribute('aria-hidden', 'true'); eq.innerHTML = '<i></i><i></i><i></i><i></i>'; pb.appendChild(eq); }
        // секрет: 5 быстрых кликов по логотипу
        const logo = document.querySelector('.logo'); let n = 0, t = 0;
        if (logo) logo.addEventListener('click', () => {
            n++; clearTimeout(t); t = setTimeout(() => { n = 0; }, 1600);
            if (n >= 5) { n = 0; try { window.mhConfetti && window.mhConfetti(); showToast('🎉 Секрет найден! Ты настоящий коллекционер', 'success'); } catch (_) {} }
        });
    })();
})();
} catch (err) { console.error('[MIRVEL] 77-fx.js', err); }

;/* 78-social-look.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const commit = () => { try { return persistData() !== false; } catch (_) { return false; } };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const imgSafe = s => { const v = String(s || ''); return /^data:image\//i.test(v) || /^(https?:|blob:)/i.test(v) ? v : ''; };
    const gameById = id => ((data && data.games) || []).find(x => String(x.id) === String(id));
    const clipImage = e => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => i.kind === 'file' && /^image\//.test(i.type)); return it ? it.getAsFile() : null; };
    const isOpen = id => { const m = $(id); return !!m && !m.classList.contains('hidden'); };

    /* ================= 1. ОБЛОЖКА ================= */
    const DEF = () => ({ x: 50, y: 50, z: 1 });
    const isDef = f => !f || (f.x === 50 && f.y === 50 && f.z === 1);
    const copyFit = f => ({ sq: Object.assign(DEF(), f && f.sq), bn: Object.assign(DEF(), f && f.bn) });

    let draft = null, draftFor = '';          // кадрирование в открытом редакторе игры и картинка, к которой оно относится
    const editingGame = () => { const id = Number($('game-edit-id')?.value) || 0; return id ? gameById(id) : null; };
    let draftBanner = '', workBanner = '';    // своя картинка баннера (game.imgBanner); пусто — берётся обложка
    const currentCover = () => window.tempGameImg || (editingGame() || {}).img || '';

    function syncCoverUI() {
        const btn = $('cvfit-open'), th = $('gxm-thumb'), src = currentCover();
        if (btn) btn.hidden = !imgSafe(src);
        const im = th && th.querySelector('img');
        if (im) {
            const css = draft && draftFor === src ? window.mhFitCss(draft.sq) : '';
            if (im.getAttribute('style') !== (css || null)) css ? im.setAttribute('style', css) : im.removeAttribute('style');
        }
    }
    function mountCoverButton() {
        const box = document.querySelector('#game-modal .gxm-cover-r');
        if (!box) return;
        if (!$('cvfit-open')) {
            const b = document.createElement('button');
            b.type = 'button'; b.id = 'cvfit-open'; b.className = 'gxm-btn'; b.textContent = '🔍 Настроить вид';
            b.addEventListener('click', openFit);
            box.appendChild(b);
            box.insertAdjacentHTML('beforeend', '<small class="cvfit-hint">Картинку можно вставить прямо сюда: Ctrl+V</small>');
            const th = $('gxm-thumb');
            if (th) {
                new MutationObserver(syncCoverUI).observe(th, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
                th.title = 'Настроить вид обложки';
                th.addEventListener('click', () => { if (imgSafe(currentCover())) openFit(); });
            }
        }
        syncCoverUI();
    }

    /* окно настройки */
    let work = null;
    function fitModal() {
        let m = $('cvfit-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'cvfit-modal'; m.className = 'sl-modal hidden';
        const stage = (k, name, inner) => `<div class="cvf-col" data-k="${k}">
            <p class="cvf-t">${name}</p>${inner}
            <label class="cvf-zoom"><span>Выше / ниже</span><input type="range" min="0" max="100" step="0.5" value="50" data-y="${k}"><b></b></label>
            <label class="cvf-zoom"><span>Масштаб</span><input type="range" min="1" max="3" step="0.01" value="1" data-z="${k}"><b></b></label>
            ${k === 'bn' ? '<div class="cvf-own"><button type="button" class="sl-btn" data-a="steamban">🎮 Из Steam</button><button type="button" class="sl-btn" data-a="pickban">🖼️ Своя картинка</button><button type="button" class="sl-btn" data-a="noban">↩ Взять обложку</button><small>или просто Ctrl+V</small></div><input type="file" id="cvf-file" accept="image/*" class="hidden">' : ''}</div>`;
        m.innerHTML = `<div class="sl-box cvf-box" role="dialog" aria-label="Настроить вид обложки">
            <div class="sl-head"><h3>🔍 Как будет выглядеть обложка</h3><button type="button" data-a="close" aria-label="Закрыть">✕</button></div>
            <p class="sl-sub">Тяни картинку мышкой, колёсиком приближай. Сама картинка не обрезается — всегда можно переделать.</p>
            <div class="cvf-grid">
                ${stage('sq', 'Квадрат в карточке', `<div class="cvf-card"><div class="cvf-stage cvf-sq"><img alt="" draggable="false"></div><div class="cvf-meta"><b class="cvf-name"></b><span class="cvf-plat"></span><i></i><i></i></div></div>`)}
                ${stage('bn', 'Баннер при наведении', `<div class="cvf-peek"><div class="cvf-stage cvf-bn"><img alt="" draggable="false"></div><div class="cvf-pbody"><b class="cvf-name"></b><span class="cvf-plat"></span></div></div>`)}
            </div>
            <div class="sl-foot"><button type="button" class="sl-btn" data-a="reset">↺ Как было</button><span></span><button type="button" class="sl-btn" data-a="close">Отмена</button><button type="button" class="sl-btn go" data-a="ok">Готово</button></div>
        </div>`;
        document.body.appendChild(m);
        let drag = null;
        m.addEventListener('pointerdown', e => {
            const st = e.target.closest('.cvf-stage'); if (!st) return;
            e.preventDefault(); st.setPointerCapture(e.pointerId);
            drag = { st, k: st.closest('[data-k]').dataset.k, x: e.clientX, y: e.clientY };
        });
        m.addEventListener('pointermove', e => {
            if (!drag) return;
            const f = work[drag.k], im = drag.st.querySelector('img');
            if (!im.naturalWidth) return;
            const W = drag.st.clientWidth, H = drag.st.clientHeight, k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
            if (Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) makeRoom(drag.k);
            const ox = im.naturalWidth * k * f.z - W, oy = im.naturalHeight * k * f.z - H;
            if (ox > 0.5) f.x = clamp(f.x - (e.clientX - drag.x) / ox * 100, 0, 100);
            if (oy > 0.5) f.y = clamp(f.y - (e.clientY - drag.y) / oy * 100, 0, 100);
            drag.x = e.clientX; drag.y = e.clientY; paintFit();
        });
        ['pointerup', 'pointercancel'].forEach(ev => m.addEventListener(ev, () => { drag = null; }));
        m.addEventListener('wheel', e => {
            const st = e.target.closest('.cvf-stage'); if (!st) return;
            e.preventDefault();
            const f = work[st.closest('[data-k]').dataset.k];
            f.z = clamp(f.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 1, 3); paintFit();
        }, { passive: false });
        m.addEventListener('input', e => {
            const z = e.target.dataset.z, y = e.target.dataset.y;
            if (z) work[z].z = Number(e.target.value);
            else if (y) { makeRoom(y); work[y].y = Number(e.target.value); }
            else return;
            paintFit();
        });
        m.addEventListener('click', e => {
            const a = e.target.closest('[data-a]')?.dataset.a || (e.target === m ? 'close' : '');
            if (!a) return;
            if (a === 'pickban') { $('cvf-file').click(); return; }
            if (a === 'noban') { useBanner(''); return; }
            if (a === 'steamban') { steamBanner(e.target.closest('[data-a]')); return; }
            if (a === 'reset') { work = copyFit(); paintFit(); return; }
            if (a === 'ok') {
                const round = f => ({ x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10, z: Math.round(f.z * 100) / 100 });
                draft = { sq: round(work.sq), bn: round(work.bn) }; draftFor = currentCover(); draftBanner = workBanner;
                syncCoverUI(); toast('Вид обложки настроен — не забудь сохранить игру');
            }
            m.classList.add('hidden');
        });
        m.addEventListener('change', e => {
            if (e.target.id !== 'cvf-file') return;
            const file = e.target.files[0]; e.target.value = '';
            if (file) loadBanner(file);
        });
        return m;
    }
    let banReq = 0;                                          // чтобы поздний ответ Steam не лёг в другое окно
    async function steamBanner(btn) {
        const req = ++banReq, title = $('game-title')?.value.trim() || '', id = (editingGame() || {}).steamAppId;
        if (!id && !title) { toast('Сначала впиши название игры', 'error'); return; }
        btn.disabled = true; btn.textContent = '⏳ Ищу…';
        let found = null;
        try { found = await window.mhSteamBanner(id, title); } catch (_) {}
        btn.disabled = false; btn.textContent = '🎮 Из Steam';
        if (req !== banReq || !isOpen('cvfit-modal')) return;
        if (!found) { toast('В Steam не нашлось. Вставь картинку через Ctrl+V или выбери файл', 'error'); return; }
        useBanner(found.url);
        toast('Баннер из Steam: ' + E(found.name || title));
    }
    function useBanner(src) {
        banReq++;
        workBanner = src; work.bn = DEF();                  // другая картинка — кадрируем заново
        const m = $('cvfit-modal');
        m.querySelector('.cvf-bn img').src = imgSafe(src) || imgSafe(currentCover());
        m.querySelector('[data-a="noban"]').hidden = !src;
        paintFit();
    }
    async function loadBanner(file) {
        try { useBanner(await compressImage(file, { max: 900, quality: 0.75 })); }
        catch (_) { toast('Не удалось прочитать картинку', 'error'); }
    }
    /* если по высоте двигать некуда (картинка ровно по рамке) — чуть приближаем, чтобы появился запас */
    function makeRoom(k) {
        const st = $('cvfit-modal').querySelector(`.cvf-col[data-k="${k}"] .cvf-stage`), im = st.querySelector('img');
        const H = st.clientHeight;
        if (!im.naturalWidth || !H) return;
        const h = im.naturalHeight * Math.max(st.clientWidth / im.naturalWidth, H / im.naturalHeight);
        if (h * work[k].z < H * 1.2) work[k].z = Math.min(3, H * 1.2 / h);
    }
    function paintFit() {
        const m = $('cvfit-modal');
        ['sq', 'bn'].forEach(k => {
            const col = m.querySelector(`.cvf-col[data-k="${k}"]`), f = work[k];
            col.querySelector('img').setAttribute('style', window.mhFitCss(f));
            const r = col.querySelector('[data-z]'); r.value = f.z; r.style.setProperty('--p', ((f.z - 1) / 2 * 100) + '%');
            r.nextElementSibling.textContent = Math.round(f.z * 100) + '%';
            const v = col.querySelector('[data-y]'); v.value = f.y; v.style.setProperty('--p', f.y + '%');
            v.nextElementSibling.textContent = f.y < 45 ? 'верх' : f.y > 55 ? 'низ' : 'центр';
        });
    }
    function openFit() {
        const src = imgSafe(currentCover()); if (!src) return;
        const m = fitModal();
        banReq++;
        work = copyFit(draft); workBanner = draftBanner;
        if (draftFor !== currentCover()) { work.sq = DEF(); if (!workBanner) work.bn = DEF(); }    // обложку сменили
        m.querySelector('.cvf-sq img').src = src;
        m.querySelector('.cvf-bn img').src = imgSafe(workBanner) || src;
        m.querySelector('[data-a="noban"]').hidden = !workBanner;
        m.querySelectorAll('.cvf-name').forEach(n => { n.textContent = $('game-title')?.value || 'Название игры'; });
        m.querySelectorAll('.cvf-plat').forEach(n => { n.textContent = $('game-platform')?.value || ''; });
        m.classList.remove('hidden'); paintFit();
    }

    const openBase = window.openGameModal;
    window.openGameModal = (id = null) => {
        openBase(id);
        const g = id ? gameById(id) : null;
        draft = g && g.imgFit ? copyFit(g.imgFit) : null; draftFor = g ? (g.img || '') : '';
        draftBanner = (g && g.imgBanner) || '';
        const mount = () => { mountCoverButton(); mountFrom('pf-game-from'); };
        mount(); setTimeout(mount, 80);
    };
    const saveGameBase = window.saveGameItem;
    window.saveGameItem = async (...args) => {
        const editId = Number($('game-edit-id')?.value) || 0;
        const before = new Set((data.games || []).map(x => x.id));
        const img = currentCover(), fit = draft, fitFor = draftFor, banner = draftBanner;
        await saveGameBase(...args);
        if (isOpen('game-modal')) return;                                   // не сохранилось (нет названия)
        const g = editId ? gameById(editId) : (data.games || []).find(x => !before.has(x.id));
        if (!g) return;
        let changed = false;
        if ((g.imgBanner || '') !== banner) { if (banner) g.imgBanner = banner; else delete g.imgBanner; changed = true; }
        // квадрат привязан к обложке, баннер — к своей картинке, если она есть
        const next = fit ? { sq: fitFor === img ? fit.sq : DEF(), bn: banner || fitFor === img ? fit.bn : DEF() } : null;
        if (next && !(isDef(next.sq) && isDef(next.bn))) { g.imgFit = next; changed = true; }
        else if (g.imgFit) { delete g.imgFit; changed = true; }
        if (!changed) return;
        commit(); try { updateUI(); } catch (_) {}
        if (isOpen('game-detail-modal') && typeof window.openGameDetail === 'function') window.openGameDetail(g.id);
    };

    /* ================= 2. ДРУЗЬЯ ================= */
    const fkey = n => String(n || '').trim().toLowerCase();
    const KIND = { family: '👨‍👩‍👧 Семья', gift: '🎁 Подарок', code: '🔑 Код', free: '🆓 Бесплатно' };
    const gameKind = g => g.priceFamily ? 'family' : g.priceGift ? 'gift' : g.priceCode ? 'code' : g.priceFree ? 'free' : '';

    /** всё считается из самих игр и дополнений — вручную обновлять нечего */
    function friendsMap() {
        const map = new Map();
        const at = name => {
            const k = fkey(name);
            if (!map.has(k)) map.set(k, { key: k, name: String(name).trim(), items: [], n: {}, hours: 0, done: 0 });
            return map.get(k);
        };
        (data.games || []).forEach(g => {
            if (typeof isGameHidden === 'function' && isGameHidden(g)) return;
            const k = gameKind(g);
            if (k && fkey(g.priceFrom)) {
                const f = at(g.priceFrom);
                f.items.push({ g, kind: k }); f.n[k] = (f.n[k] || 0) + 1;
                f.hours += Number(g.hours) || 0; if (g.status === 'completed') f.done++;
            }
            (g.dlcs || []).forEach(d => {
                if (!fkey(d.giftFrom) || (d.free !== 'gift' && d.free !== 'family')) return;
                const f = at(d.giftFrom);
                f.items.push({ g, kind: d.free, dlc: d.title || 'Дополнение' }); f.n.dlc = (f.n.dlc || 0) + 1;
            });
        });
        Object.entries(data.friends || {}).forEach(([k, v]) => { if (v && (map.has(k) || v.avatar || v.note || v.link)) at(v.name || k); });
        return map;
    }
    const info = k => (data.friends && data.friends[k]) || {};
    const ava = (f, cls) => {
        const src = imgSafe(info(f.key).avatar);
        const hue = [...f.key].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
        return `<span class="fr-ava ${cls || ''}" style="--h:${hue}">${src ? `<img src="${E(src)}" alt="">` : E(Array.from(f.name)[0]?.toUpperCase() || '?')}</span>`;
    };
    const chips = f => Object.keys(KIND).filter(k => f.n[k]).map(k => `<span>${KIND[k]}: ${f.n[k]}</span>`).join('') + (f.n.dlc ? `<span>🧩 Дополнения: ${f.n.dlc}</span>` : '');
    const thumb = g => imgSafe(g.img) ? `<img src="${E(g.img)}" alt="" style="${window.mhFitCss(g.imgFit && g.imgFit.sq)}">` : '🎮';
    const uniqueGames = f => [...new Map(f.items.map(x => [x.g.id, x.g])).values()];
    const hoursTxt = h => h % 1 ? h.toFixed(1) : String(h);

    let pop = null, popTimer = 0, popEl = null;
    function hidePop() { clearTimeout(popTimer); popEl = null; if (pop) pop.classList.remove('is-in'); }
    function showPop(el) {
        const f = friendsMap().get(fkey(el.dataset.friend)); if (!f || !el.isConnected) return;
        if (!pop) { pop = document.createElement('div'); pop.id = 'fr-pop'; document.body.appendChild(pop); }
        const games = uniqueGames(f), more = games.length - 5;
        const note = info(f.key).note;
        pop.innerHTML = `<div class="fr-top">${ava(f)}<div><b>${E(f.name)}</b><small>Друг · игр от него: ${games.length}</small></div></div>
            <div class="fr-chips">${chips(f)}${f.hours ? `<span>⏱ ${hoursTxt(f.hours)} ч сыграно</span>` : ''}${f.done ? `<span>✅ Пройдено: ${f.done}</span>` : ''}</div>
            ${note ? `<p class="fr-note">${E(note)}</p>` : ''}
            <div class="fr-strip">${games.slice(0, 5).map(g => `<span title="${E(g.title)}">${thumb(g)}</span>`).join('')}${more > 0 ? `<span class="fr-more">+${more}</span>` : ''}</div>
            <p class="fr-hint">Нажми — открыть профиль</p>`;
        const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        let top = r.bottom + 10; if (top + h > innerHeight - 8) top = r.top - h - 10;
        pop.style.left = clamp(r.left - 20, 8, innerWidth - w - 8) + 'px';
        pop.style.top = Math.max(8, top) + 'px';
        pop.classList.add('is-in');
    }
    document.addEventListener('mouseover', e => {
        if (!matchMedia('(hover:hover)').matches) return;
        const el = e.target.closest && e.target.closest('.mh-friend');
        if (el === popEl) return;
        hidePop(); if (!el) return;
        popEl = el; popTimer = setTimeout(() => showPop(el), 180);
    }, { passive: true });
    ['scroll', 'wheel'].forEach(ev => document.addEventListener(ev, hidePop, { passive: true, capture: true }));
    document.addEventListener('click', e => {
        const el = e.target.closest && e.target.closest('.mh-friend, [data-open-friend]');
        if (!el) return;
        e.preventDefault(); e.stopPropagation();
        openFriend(fkey(el.dataset.friend || el.dataset.openFriend));
    }, true);

    let curFriend = '';
    function rec() {
        if (!data.friends || typeof data.friends !== 'object') data.friends = {};
        return data.friends[curFriend] || (data.friends[curFriend] = { name: friendsMap().get(curFriend)?.name || curFriend });
    }
    async function setAvatar(file) {
        try {
            const src = await compressImage(file, 'avatar');
            const r = rec(), prev = r.avatar; r.avatar = src;
            if (!commit()) { r.avatar = prev; return; }
            paintFriend(); paintFriendsCard(); toast('Аватарка друга сохранена 📷', 'success');
        } catch (_) { toast('Не удалось прочитать картинку', 'error'); }
    }
    function friendModal() {
        let m = $('friend-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'friend-modal'; m.className = 'sl-modal hidden';
        m.innerHTML = '<div class="sl-box fr-box" role="dialog" aria-label="Профиль друга"></div><input type="file" id="fr-file" accept="image/*" class="hidden">';
        document.body.appendChild(m);
        m.addEventListener('click', e => {
            if (e.target === m || e.target.closest('[data-a="close"]')) { m.classList.add('hidden'); if (isOpen('game-modal')) mountFrom('pf-game-from'); return; }
            if (e.target.closest('[data-a="ava"]')) { $('fr-file').click(); return; }
            if (e.target.closest('[data-a="noava"]')) { delete rec().avatar; commit(); paintFriend(); paintFriendsCard(); return; }
            const g = e.target.closest('[data-g]');
            if (g && !isOpen('game-modal') && typeof window.openGameDetail === 'function') { m.classList.add('hidden'); showPage('games'); window.openGameDetail(Number(g.dataset.g)); }
        });
        m.addEventListener('change', e => {
            if (e.target.id === 'fr-file') { const f = e.target.files[0]; e.target.value = ''; if (f) setAvatar(f); return; }
            const k = e.target.dataset.f; if (!k) return;
            const v = e.target.value.trim(), r = rec();
            if (v) r[k] = v; else delete r[k];
            commit(); paintFriendsCard();
        });
        return m;
    }
    function paintFriend() {
        const box = friendModal().querySelector('.fr-box');
        const f = friendsMap().get(curFriend) || { key: curFriend, name: rec().name, items: [], n: {}, hours: 0, done: 0 };
        const i = info(curFriend), games = uniqueGames(f);
        const link = /^https?:\/\//i.test(i.link || '') ? i.link : '';
        box.innerHTML = `<div class="sl-head"><h3>👥 Профиль друга</h3><button type="button" data-a="close" aria-label="Закрыть">✕</button></div>
            <div class="fr-scroll">
            <div class="fr-hero"><button type="button" data-a="ava" title="Выбрать аватарку (или Ctrl+V)">${ava(f, 'is-big')}<em>📷</em></button>
                <div><b>${E(f.name)}</b><div class="fr-chips">${chips(f)}</div>${i.avatar ? '<button type="button" class="fr-link" data-a="noava">Убрать аватарку</button>' : ''}</div></div>
            <div class="fr-stats"><div><b>${games.length}</b><small>игр от него</small></div><div><b>${hoursTxt(f.hours)}</b><small>часов сыграно</small></div><div><b>${f.done}</b><small>пройдено</small></div></div>
            <textarea data-f="note" maxlength="300" placeholder="Заметка: кто это, во что играете вместе…">${E(i.note || '')}</textarea>
            <div class="fr-linkrow"><input data-f="link" maxlength="300" value="${E(i.link || '')}" placeholder="Ссылка на профиль (Steam, Discord…)">${link ? `<a class="sl-btn" href="${E(link)}" target="_blank" rel="noopener noreferrer">Открыть</a>` : ''}</div>
            <div class="fr-games">${f.items.map(x => `<button type="button" data-g="${x.g.id}"><span>${thumb(x.g)}</span><b>${E(x.g.title)}</b><small>${x.dlc ? '🧩 ' + E(x.dlc) : KIND[x.kind]}</small></button>`).join('') || '<p class="sl-sub">Игр от него пока нет.</p>'}</div>
            </div>`;
    }
    function openFriend(k, name) {
        if (!k) return;
        hidePop(); curFriend = k;
        if (name && !friendsMap().has(k)) rec().name = name;      // новый друг: запоминаем имя, как его написали
        paintFriend(); friendModal().classList.remove('hidden');
    }

    function paintFriendsCard() {
        const body = $('friends-body'); if (!body) return;
        const list = [...friendsMap().values()].sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
        const html = list.map(f => `<button type="button" class="fr-tile" data-open-friend="${E(f.key)}">${ava(f)}<b>${E(f.name)}</b><small>игр: ${uniqueGames(f).length}</small></button>`).join('')
            || '<p class="sl-sub">Друзья появятся сами: отметь у игры «Семья» или «Подарок» и впиши, от кого.</p>';
        if (body.dataset.sig !== html) { body.dataset.sig = html; body.innerHTML = html; }
    }

    /* ---------- поле «От кого»: кнопка профиля и быстрый выбор друга ---------- */
    function paintFrom(input) {
        const box = input.closest('.fr-from'); if (!box) return;
        const name = input.value.trim(), k = fkey(name), map = friendsMap();
        const f = map.get(k) || { key: k, name: name || '?' };
        const btn = box.querySelector('.fr-open');
        btn.innerHTML = (name ? ava(f, 'is-mini') : '👤') + '<span>Профиль</span>';
        const q = map.has(k) ? '' : k;                       // выбран существующий — показываем всех остальных
        box.querySelector('.fr-pick').innerHTML = [...map.values()].filter(x => x.key !== k && x.key.includes(q)).slice(0, 8)
            .map(x => `<button type="button" data-name="${E(x.name)}">${ava(x, 'is-mini')}<span>${E(x.name)}</span></button>`).join('');
    }
    function mountFrom(id) {
        const input = $(id); if (!input) return;
        if (!input.closest('.fr-from')) {
            const box = document.createElement('div'); box.className = 'fr-from';
            box.innerHTML = '<div class="fr-row"><button type="button" class="fr-open" title="Заполнить профиль друга: фото, заметка, ссылка"></button></div><div class="fr-pick"></div>';
            input.before(box);
            box.querySelector('.fr-row').prepend(input);
            input.setAttribute('autocomplete', 'off');
            input.addEventListener('input', () => paintFrom(input));
            box.addEventListener('click', e => {
                const pick = e.target.closest('[data-name]');
                if (pick) { e.preventDefault(); input.value = pick.dataset.name; input.dispatchEvent(new Event('input', { bubbles: true })); return; }
                if (e.target.closest('.fr-open')) {
                    e.preventDefault();
                    const name = input.value.trim();
                    if (!name) { input.focus(); toast('Сначала впиши имя друга'); return; }
                    openFriend(fkey(name), name);
                }
            });
        }
        paintFrom(input);
    }
    document.addEventListener('focusin', e => { if ((e.target.id === 'pf-game-from' || e.target.id === 'gdx-giftfrom') && !e.target.closest('.fr-from')) { mountFrom(e.target.id); e.target.focus(); } });

    /* ---------- Ctrl+V: обложка игры / релиза, аватарка друга ---------- */
    document.addEventListener('paste', e => {
        const file = clipImage(e); if (!file) return;
        if (isOpen('friend-modal')) { e.preventDefault(); setAvatar(file); return; }
        if (isOpen('cvfit-modal')) { e.preventDefault(); loadBanner(file); return; }
        const target = isOpen('game-modal') ? 'game' : isOpen('modal') ? 'item' : '';
        if (!target) return;
        e.preventDefault();
        processImage({ target: { files: [file], value: '' } }, target);
        if (target === 'game') setTimeout(mountCoverButton, 300);
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const id = ['cvfit-modal', 'friend-modal'].find(isOpen);
        if (id) { e.stopImmediatePropagation(); e.preventDefault(); $(id).classList.add('hidden'); }
    }, true);

    /* ================= 3. АККАУНТ ================= */
    function buildAccount() {
        if ($('ac-hero')) return true;
        const name = $('profile-name'), desc = $('profile-desc'), arts = $('profile-artists');
        const card = name && name.closest('.glass');
        if (!card || !desc || !arts) return false;
        card.id = 'account-card';
        const btnAv = card.querySelector('[onclick*="avatar-input"]');
        const hero = document.createElement('div'); hero.id = 'ac-hero';
        hero.innerHTML = `<button type="button" class="ac-banner" data-pick="banner-input"><span class="ac-pill">🖼️ Сменить баннер</span></button>
            <div class="ac-id"><button type="button" class="ac-ava" data-pick="avatar-input" aria-label="Сменить аватар"><span></span><em>📷</em></button>
            <div class="ac-who"><b></b><small></small></div></div>`;
        hero.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) $(b.dataset.pick).click(); });
        btnAv?.parentElement.replaceWith(hero);
        const fields = document.createElement('div'); fields.className = 'ac-fields';
        [[name, '✏️'], [desc, '💬'], [arts, '🎤']].forEach(([el, ico]) => {
            const box = el.parentElement; box.className = 'ac-field';
            box.querySelector('label').dataset.ico = ico;
            fields.appendChild(box);
        });
        arts.parentElement.insertAdjacentHTML('beforeend', '<div id="ac-arts"></div>');
        hero.after(fields);

        // аудит опыта и экспорт/импорт — на вкладку «Данные»
        const saveBtn = card.querySelector('[onclick="saveProfile()"]');
        const tail = saveBtn.parentElement;
        const audit = tail.querySelector('[onclick="auditAndSyncXP()"]')?.parentElement;
        const backup = tail.querySelector('#import-file')?.parentElement;
        const storage = $('storage-meter-bar')?.closest('.glass');
        if (backup && storage) storage.appendChild(backup);
        if (audit) {
            const x = document.createElement('div'); x.id = 'audit-card'; x.className = 'glass p-8 rounded-3xl space-y-4';
            x.innerHTML = '<h3 class="font-bold text-xl">🛡️ Проверка опыта</h3>';
            audit.querySelector('p')?.remove();
            x.appendChild(audit);
            (storage || card).after(x);
        }
        tail.className = 'ac-save';
        card.addEventListener('input', paintAccount);
        paintAccount();
        return true;
    }
    function paintAccount() {
        const hero = $('ac-hero'); if (!hero) return;
        const nm = $('profile-name').value || 'Без ника';
        const ban = imgSafe(data.bannerImg), av = imgSafe(data.avatar);
        const list = splitArtists($('profile-artists').value);
        const sig = [nm, $('profile-desc').value, list.join('|'), ban.length, ban.slice(-40), av.length, av.slice(-40)].join('~');
        if (hero.dataset.sig === sig) return;
        hero.dataset.sig = sig;
        hero.querySelector('.ac-banner').style.backgroundImage = ban ? `url("${ban.replace(/["\\]/g, '')}")` : '';
        hero.querySelector('.ac-ava span').innerHTML = av ? `<img src="${E(av)}" alt="">` : E(Array.from(nm)[0].toUpperCase());
        hero.querySelector('.ac-who b').textContent = nm;
        hero.querySelector('.ac-who small').textContent = $('profile-desc').value;
        $('ac-arts').innerHTML = list.map(a => `<span>${E(a)}</span>`).join('');
    }

    /* ================= карточки в настройках ================= */
    const MAG = [['deck', '📻 Атмосфера плеера', 'Пластинка в правом нижнем углу'], ['add', '＋ Быстрое добавление', 'Кнопка с плюсом'], ['notes', '📝 Заметки', 'Кнопка заметок']];
    const magOn = k => !(data.magnet && data.magnet[k] === false);
    function buildCards() {
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return;
        if (!$('friends-card')) {
            const c = document.createElement('div'); c.id = 'friends-card'; c.className = 'glass p-8 rounded-3xl space-y-4'; c.dataset.stab = 'profile';
            c.innerHTML = '<h3 class="font-bold text-xl">👥 Друзья и семья</h3><div id="friends-body" class="fr-list"></div>';
            host.prepend(c);
        }
        if (!$('magnet-card')) {
            const c = document.createElement('div'); c.id = 'magnet-card'; c.className = 'glass p-8 rounded-3xl space-y-4'; c.dataset.stab = 'look';
            c.innerHTML = '<h3 class="font-bold text-xl">🧲 Примагничивать к курсору</h3><p class="sl-sub">Кнопка тянется к мышке, когда курсор рядом.</p><div class="mg-list">'
                + MAG.map(([k, t, d]) => `<label><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-mg="${k}"${magOn(k) ? ' checked' : ''}><i></i></label>`).join('') + '</div>';
            c.addEventListener('change', e => {
                const k = e.target.dataset.mg; if (!k) return;
                data.magnet = Object.assign({}, data.magnet, { [k]: e.target.checked }); commit();
            });
            host.appendChild(c);
        }
    }

    function tick() {
        if (typeof data === 'undefined' || !data) return;
        buildCards();
        if (buildAccount()) paintAccount();
        paintFriendsCard();
    }
    const start = () => {
        tick();
        setInterval(() => { if (!document.hidden && !$('profile')?.classList.contains('hidden')) tick(); }, 800);
    };
    if (window.MirvelStore && window.MirvelStore.booting) document.addEventListener('mirvel-ready', () => setTimeout(start, 50), { once: true });
    else start();

    /* ================= стили ================= */
    const css = document.createElement('style');
    css.textContent = `
    .cvfit-hint{font-size:11px;color:#6b7280}
    #cvfit-open[hidden]{display:none!important}
    #gxm-thumb{cursor:pointer}
    .sl-modal{position:fixed;inset:0;z-index:310;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,3,9,.68);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .sl-modal.hidden{display:none}
    .sl-box{width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:auto;border-radius:28px;padding:20px 22px;color:#e5e7eb;
        background:linear-gradient(145deg,rgba(255,255,255,.11),rgba(255,255,255,.025) 60%),rgba(15,15,26,.94);border:1px solid rgba(255,255,255,.16);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 30px 70px rgba(0,0,0,.6),0 0 60px -20px rgba(var(--theme-rgb),.7);animation:slIn .35s cubic-bezier(.34,1.4,.64,1)}
    @keyframes slIn{from{opacity:0;transform:translateY(14px) scale(.96)}}
    .sl-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
    .sl-head h3{font-size:1.15rem;font-weight:900;color:#fff}
    .sl-head button{color:#9ca3af;padding:4px 10px;border-radius:10px;cursor:pointer}
    .sl-head button:hover{background:rgba(255,255,255,.1);color:#fff}
    .sl-sub{font-size:12px;color:#8b93a1;margin:4px 0}
    .sl-btn{padding:9px 16px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#e5e7eb}
    .sl-btn:hover{background:rgba(255,255,255,.16)}
    .sl-btn.go{background:linear-gradient(90deg,#7c3aed,#06b6d4);border-color:transparent;color:#fff}
    .sl-foot{display:flex;gap:8px;margin-top:16px}
    .sl-foot span{flex:1}

    .cvf-box{max-width:760px;overflow-x:hidden}
    .cvf-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:12px;align-items:start}
    .cvf-col{min-width:0}
    .cvf-card{min-width:0}
    .cvf-zoom input{min-width:0}
    @media(max-width:700px){.cvf-grid{grid-template-columns:minmax(0,1fr)}}
    .cvf-t{font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#67e8f9;margin-bottom:8px}
    .cvf-card{display:flex;gap:14px;padding:16px;border-radius:24px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
    .cvf-peek{width:300px;max-width:100%;border-radius:16px;overflow:hidden;background:rgb(14,14,22);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 44px rgba(0,0,0,.55)}
    .cvf-stage{position:relative;overflow:hidden;cursor:grab;touch-action:none;background:#08080f;outline:1px dashed rgba(103,232,249,.45);outline-offset:-1px}
    .cvf-stage:active{cursor:grabbing}
    .cvf-stage img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;user-select:none}
    .cvf-sq{width:144px;height:144px;border-radius:22px;flex:0 0 auto}
    .cvf-bn{width:100%;aspect-ratio:300/78;filter:saturate(1.2)}
    .cvf-bn::after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 30%,rgba(14,14,22,1))}
    .cvf-meta{min-width:0;flex:1;display:flex;flex-direction:column;gap:7px}
    .cvf-meta b{font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cvf-meta span{font-size:11px;color:#c4b5fd}
    .cvf-meta i{height:8px;border-radius:9px;background:rgba(255,255,255,.07)}
    .cvf-meta i:last-child{width:60%}
    .cvf-pbody{padding:0 14px 14px;margin-top:-20px;position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
    .cvf-pbody b{font-weight:900;font-size:16px;color:#fff}
    .cvf-pbody span{font-size:11px;font-weight:700;padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.08)}
    .cvf-own{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}
    .cvf-own button[hidden]{display:none}
    .cvf-own small{font-size:11px;color:#6b7280}
    .cvf-zoom > span{flex:0 0 82px}
    .cvf-zoom{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:#9ca3af}
    .cvf-zoom input{flex:1}
    .cvf-zoom b{min-width:42px;text-align:right;color:#e5e7eb}

    .mh-friend{cursor:pointer;text-decoration:underline dotted rgba(255,255,255,.45);text-underline-offset:3px;transition:color .2s,text-shadow .2s}
    .mh-friend:hover{color:#fff;text-shadow:0 0 12px rgba(var(--theme-rgb),1)}
    .fr-ava{--s:44px;width:var(--s);height:var(--s);flex:0 0 auto;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:calc(var(--s) * .42);color:#fff;
        background:linear-gradient(140deg,hsl(var(--h) 75% 58%),hsl(calc(var(--h) + 70) 70% 38%));box-shadow:0 0 0 2px rgba(255,255,255,.18),0 8px 18px rgba(0,0,0,.4)}
    .fr-ava.is-big{--s:84px}
    .fr-ava.is-mini{--s:22px;box-shadow:none}
    .fr-from .fr-row{display:flex;gap:8px;align-items:stretch}
    /* v21.11: блок «От кого» в форме игры — карточка, а не «пилюля» от .price-flags label (текст вылезал за поле) */
    .price-flags > .pf-from-card{flex:1 1 100%;box-sizing:border-box;min-width:0;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
    .pf-from-card .pf-from-t{display:flex;align-items:baseline;gap:8px;font-size:12px;font-weight:800;color:#e5e7eb;line-height:1.2}
    .pf-from-card .pf-from-t em{font-style:normal;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7280}
    .pf-from-card .pf-from-h{margin:2px 0 8px;font-size:11px;line-height:1.35;color:#6b7280}
    .pf-from-card .fr-row input{height:38px;min-width:0;text-overflow:ellipsis}
    .pf-from-card .fr-open{white-space:nowrap}
    @media(max-width:480px){.pf-from-card .fr-row{flex-wrap:wrap}.pf-from-card .fr-open{flex:1 1 100%;justify-content:center}}
    .fr-from .fr-row input{flex:1;min-width:0}
    .fr-open,.fr-pick button{display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-size:12px;font-weight:800;color:#e5e7eb;border:1px solid rgba(255,255,255,.14);transition:transform .25s cubic-bezier(.34,1.56,.64,1),background .2s}
    .fr-open{flex:0 0 auto;padding:6px 13px;border-radius:12px;background:rgba(var(--theme-rgb),.3)}
    .fr-pick{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
    .fr-pick:empty{display:none}
    .fr-pick button{padding:3px 10px 3px 4px;border-radius:99px;background:rgba(255,255,255,.06)}
    .fr-open:hover,.fr-pick button:hover{transform:translateY(-2px);background:rgba(var(--theme-rgb),.5)}
    .fr-ava img{width:100%;height:100%;object-fit:cover}
    #fr-pop{position:fixed;z-index:320;width:272px;padding:14px;border-radius:20px;pointer-events:none;color:#e5e7eb;
        background:linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.03) 60%),rgba(15,15,26,.95);border:1px solid rgba(255,255,255,.17);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 22px 50px rgba(0,0,0,.65);opacity:0;visibility:hidden;transform:translateY(8px) scale(.95);
        transition:opacity .2s,transform .3s cubic-bezier(.34,1.5,.64,1),visibility .2s}
    #fr-pop.is-in{opacity:1;visibility:visible;transform:none}
    .fr-top{display:flex;align-items:center;gap:12px}
    .fr-top b{display:block;font-weight:900;font-size:15px;color:#fff}
    .fr-top small,.fr-hint{font-size:11px;color:#8b93a1}
    .fr-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px;font-size:11px;font-weight:700;color:#cbd5e1}
    .fr-chips span{padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09)}
    .fr-note{font-size:12px;color:#c4b5fd;margin-top:8px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .fr-strip{display:flex;gap:6px;margin-top:10px}
    .fr-strip span{width:43px;height:43px;border-radius:11px;overflow:hidden;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800}
    .fr-strip img,.fr-games img{width:100%;height:100%;object-fit:cover}
    .fr-hint{margin-top:8px}
    .fr-box{max-width:520px;overflow:hidden}
    .fr-scroll{overflow-y:auto;min-height:0;padding:4px 2px 2px;display:flex;flex-direction:column;gap:12px}
    .fr-scroll > *{flex:0 0 auto}
    .fr-hero{display:flex;align-items:center;gap:16px;margin-top:8px}
    .fr-hero > button{position:relative;cursor:pointer;border-radius:50%}
    .fr-hero em{position:absolute;right:-2px;bottom:-2px;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;background:#171728;border:1px solid rgba(255,255,255,.2)}
    .fr-hero b{font-size:1.35rem;font-weight:900;color:#fff}
    .fr-link{font-size:11px;color:#8b93a1;text-decoration:underline;margin-top:6px;cursor:pointer}
    .fr-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
    .fr-stats div{padding:10px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
    .fr-stats b{display:block;font-size:1.25rem;font-weight:900;color:#fff}
    .fr-stats small{font-size:11px;color:#8b93a1}
    .fr-scroll textarea,.fr-scroll input{width:100%;padding:11px 13px;border-radius:14px;font-size:13px;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);outline:none}
    .fr-scroll textarea{resize:vertical;min-height:62px}
    .fr-scroll textarea:focus,.fr-scroll input:focus{border-color:rgba(var(--theme-rgb),.7)}
    .fr-linkrow{display:flex;gap:8px}
    .fr-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
    .fr-games button{text-align:left;min-width:0;cursor:pointer;transition:transform .25s cubic-bezier(.34,1.56,.64,1)}
    .fr-games button:hover{transform:translateY(-4px)}
    .fr-games span{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:16px;overflow:hidden;background:rgba(255,255,255,.07);font-size:26px}
    .fr-games b{display:block;margin-top:5px;font-size:12px;font-weight:800;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-games small{display:block;font-size:10px;color:#8b93a1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-list{display:flex;flex-wrap:wrap;gap:10px}
    #profile .fr-tile{width:108px;display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 8px;border-radius:18px;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
    #profile .fr-tile:hover{border-color:rgba(var(--theme-rgb),.7);background:rgba(var(--theme-rgb),.14)}
    .fr-tile b{max-width:100%;font-size:12px;font-weight:800;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-tile small{font-size:10px;color:#8b93a1}

    #account-card #ac-hero{border-radius:24px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 16px 40px rgba(0,0,0,.3)}
    #account-card .ac-banner{display:block;width:100%;height:170px;border-radius:0;position:relative;cursor:pointer;background:linear-gradient(120deg,rgba(var(--theme-rgb),.75),rgba(6,182,212,.5)) center/cover}
    #account-card .ac-banner:hover{transform:none;filter:brightness(1.1)}
    .ac-pill{position:absolute;right:12px;top:12px;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;background:rgba(10,10,18,.55);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .ac-id{display:flex;gap:16px;align-items:flex-start;padding:0 20px 16px}
    #account-card .ac-ava{position:relative;margin-top:-46px;flex:0 0 auto;width:96px;height:96px;border-radius:50%;cursor:pointer;z-index:1}
    #account-card .ac-ava span{width:100%;height:100%;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;color:#fff;background:linear-gradient(140deg,#8b5cf6,#06b6d4);border:4px solid #14141f}
    #account-card .ac-ava img{width:100%;height:100%;object-fit:cover}
    .ac-ava em{position:absolute;right:0;bottom:2px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;background:#1b1b2c;border:1px solid rgba(255,255,255,.22);transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
    .ac-ava:hover em{transform:scale(1.18) rotate(-10deg)}
    .ac-who{min-width:0;padding-top:10px}
    .ac-who b{display:block;font-size:1.35rem;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ac-who small{display:block;font-size:13px;color:#9ca3af;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .ac-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    @media(max-width:700px){.ac-fields{grid-template-columns:1fr}}
    .ac-field{padding:12px 14px;border-radius:20px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);transition:border-color .25s,background .25s}
    .ac-field:focus-within{border-color:rgba(var(--theme-rgb),.65);background:rgba(var(--theme-rgb),.09)}
    .ac-field label::before{content:attr(data-ico) ' '}
    .ac-field:last-child{grid-column:1/-1}
    .ac-field textarea{resize:vertical}
    #ac-arts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    #ac-arts span{font-size:12px;font-weight:700;padding:4px 11px;border-radius:999px;background:rgba(var(--theme-rgb),.2);border:1px solid rgba(var(--theme-rgb),.4)}

    .mg-list{display:flex;flex-direction:column;gap:8px}
    .mg-list label{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:16px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);cursor:pointer;position:relative}
    .mg-list span{flex:1}
    .mg-list b{display:block;font-size:13px}
    .mg-list small{font-size:11px;color:#8b93a1}
    .mg-list input{position:absolute;opacity:0}
    .mg-list i{width:42px;height:24px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;transition:background .25s;flex:0 0 auto}
    .mg-list i::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
    .mg-list input:checked + i{background:var(--theme-btn,#8b5cf6)}
    .mg-list input:checked + i::after{transform:translateX(18px)}
    .mg-list input:focus-visible + i{outline:2px solid #fff;outline-offset:2px}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 78-social-look.js', err); }

;/* 79-ttb.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[™®©:’'"\-–—_.,!?&/\\]+/g, ' ')
        .replace(/\b(goty|game of the year|definitive|complete|ultimate|deluxe|gold|standard|remastered|remaster|edition|the|a|an|of|and)\b/g, ' ').replace(/\s+/g, ' ').trim();
    function sim(a, b) {
        const x = norm(a), y = norm(b);
        if (!x || !y) return 0;
        if (x === y) return 1;
        const ta = new Set(x.split(' ')), tb = new Set(y.split(' '));
        let c = 0; ta.forEach(t => { if (tb.has(t)) c++; });
        return (2 * c) / (ta.size + tb.size);
    }
    const gameNow = () => {
        const id = typeof window.mhDetailGameId === 'function' ? window.mhDetailGameId() : null;
        return id == null ? null : (data.games || []).find(g => g.id === Number(id));
    };
    async function viaRawg(title) {
        const key = String((data.coverPrefs && data.coverPrefs.rawg) || '').trim();
        if (!key) return { noKey: true };
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
        try {
            const r = await fetch(`https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&page_size=8&search=${encodeURIComponent(title)}`, { signal: ac.signal });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const j = await r.json();
            const list = ((j && j.results) || []).map(x => ({ name: x.name, h: Number(x.playtime) || 0, s: sim(title, x.name) }))
                .filter(x => x.h > 0 && x.s >= 0.5).sort((a, b) => b.s - a.s);
            return list[0] || null;
        } finally { clearTimeout(t); }
    }
    document.addEventListener('click', async e => {
        const b = e.target.closest && e.target.closest('[data-ttb]');
        if (!b) return;
        const g = gameNow();
        if (!g) return;
        if (b.dataset.ttb === 'hltb') {
            window.open('https://howlongtobeat.com/?q=' + encodeURIComponent(g.title || ''), '_blank', 'noopener');
            toast('Нашёл время на HowLongToBeat — впиши число в поле «Время прохождения» ⏳');
            return;
        }
        if (b.dataset.ttb !== 'rawg') return;
        if (b.disabled) return;
        b.disabled = true; const label = b.textContent; b.textContent = '⏳ Ищу…';
        try {
            const r = await viaRawg(g.title || '');
            if (r && r.noKey) { toast('Нужен бесплатный ключ RAWG: Настройки → Игры → «Обложки игр». Или впиши время вручную / найди на HowLongToBeat.', 'error'); return; }
            if (!r) { toast('В RAWG нет времени для этой игры — впиши вручную или посмотри на HowLongToBeat.', 'error'); return; }
            g.ttb = r.h; g.ttbSrc = 'rawg';
            try { persistData(); } catch (_) {}
            const inp = $('gd-ttb'); if (inp) inp.value = r.h;
            toast(`⏳ ${r.name}: ≈ ${r.h} ч (среднее по RAWG)`, 'success');
            try { if (typeof window.mhRenderPlayQueue === 'function') window.mhRenderPlayQueue(); } catch (_) {}
        } catch (err) {
            toast('Не получилось связаться с RAWG: ' + (err && err.message || 'ошибка сети'), 'error');
        } finally { b.disabled = false; b.textContent = label; }
    });

    /* ---------- переключатель в «Настройки → Игры» (v21.09) ----------
       data.ttbOn === true — на странице игры показываются поле «Время прохождения» и кнопки поиска.
       По умолчанию выключено. Сами часы (game.ttb) не трогаются: очередь прохождения и превью их продолжают использовать. */
    function addSettings() {
        if ($('ttb-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'ttb-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">⏳ Время прохождения</h3>
            <p class="text-sm text-gray-400">Поле «Время прохождения, часов» и кнопки «Найти (RAWG)» / «HowLongToBeat» на странице игры. Если выключить — поле скрыто, а уже введённые часы остаются и дальше работают в очереди прохождения и в превью.</p>
            <label class="ttb-sw"><span>Показывать на странице игры<small>Откроется при следующем заходе на страницу игры</small></span><input type="checkbox" id="ttb-on" ${data.ttbOn === true ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('ttb-on').addEventListener('change', e => { data.ttbOn = e.target.checked; try { persistData(); } catch (_) {} toast(e.target.checked ? '⏳ Время прохождения включено' : 'Время прохождения скрыто'); });
        return true;
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }, 0), { once: true });

    const css = document.createElement('style');
    css.textContent = `
    #ttb-card .ttb-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid rgba(255,255,255,.08);cursor:pointer}
    #ttb-card .ttb-sw > span{font-size:14px;font-weight:700;color:#fff}
    #ttb-card .ttb-sw small{display:block;font-size:11px;font-weight:500;color:#6b7280;margin-top:2px}
    #ttb-card .ttb-sw input{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:46px;height:26px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:background .2s}
    #ttb-card .ttb-sw input::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}
    #ttb-card .ttb-sw input:checked{background:var(--theme-btn,#8b5cf6)}
    #ttb-card .ttb-sw input:checked::after{transform:translateX(20px)}
    .mh-ttb{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px}
    .mh-ttb label{flex:1 1 220px}
    .mh-ttb-btns{display:flex;flex-wrap:wrap;gap:8px}
    .mh-ttb-btns .gx-status{font-size:12px;padding:9px 12px}
    .mq-total{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 12px;padding:9px 14px;border-radius:14px;
        background:linear-gradient(90deg,rgba(99,102,241,.16),rgba(34,211,238,.1));border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700;color:#e5e7eb}
    .mq-total b{color:#fff}
    .mq-total button{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:4px 10px;font-size:12px;font-weight:700;color:#cbd5e1;cursor:pointer;transition:background .2s}
    .mq-total button:hover{background:rgba(255,255,255,.14)}
    .mq-total small{color:#94a3b8;font-weight:600}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 79-ttb.js', err); }

;/* 80-discography.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const MB = 'https://musicbrainz.org/ws/2/';
    const CACHE_KEY = 'mh_disco_v1', TTL = 14 * 24 * 3600 * 1000;
    const lc = s => String(s || '').trim().toLowerCase();

    /* ---------- сравнение названий ---------- */
    const strip = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const EDITION = /\b(deluxe|expanded|remastered|remaster|anniversary|edition|version|bonus( tracks?)?|explicit|reissue|collector'?s|special|limited)\b/g;
    function core(t) {
        const base = strip(t).replace(/\(.*?\)|\[.*?\]/g, ' ');
        const norm = x => x.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
        return norm(base.replace(EDITION, ' ')) || norm(base) || norm(strip(t));     // название из одних «служебных» слов не теряем
    }
    const coreArtist = a => strip(a).replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    function same(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        const x = ' ' + a + ' ', y = ' ' + b + ' ';
        const short = a.length <= b.length ? a : b;
        return short.length >= 5 && (x.includes(y) || y.includes(x));
    }

    /* ---------- кэш ---------- */
    function cacheGet(name) {
        try { const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); const c = all[lc(name)]; return c && Date.now() - c.t < TTL ? c : null; } catch (_) { return null; }
    }
    function cacheSet(name, v) {
        try {
            const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            all[lc(name)] = { ...v, t: Date.now() };
            const keys = Object.keys(all); if (keys.length > 40) keys.sort((a, b) => all[a].t - all[b].t).slice(0, keys.length - 40).forEach(k => delete all[k]);
            localStorage.setItem(CACHE_KEY, JSON.stringify(all));
        } catch (_) {}
    }
    function cacheDrop(name) { try { const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); delete all[lc(name)]; localStorage.setItem(CACHE_KEY, JSON.stringify(all)); } catch (_) {} }

    /* ---------- MusicBrainz ---------- */
    async function timed(url, ms = 14000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try {
            const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/json' } });
            if (r.status === 503) throw new Error('MusicBrainz просит подождать (слишком много запросов) — попробуй через минуту');
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return await r.json();
        } finally { clearTimeout(t); }
    }
    const lucene = s => String(s || '').replace(/([+\-&|!(){}\[\]^"~*?:\\/])/g, '\\$1').trim();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function findArtists(name) {
        const j = await timed(MB + 'artist/?fmt=json&limit=6&query=' + encodeURIComponent('artist:"' + lucene(name) + '"'));
        const want = coreArtist(name);
        return (j.artists || []).filter(a => Number(a.score) >= 70).map(a => ({
            id: a.id, name: a.name, score: Number(a.score) || 0, exact: coreArtist(a.name) === want,
            info: [a.disambiguation, a.type, a.country].filter(Boolean).join(' · ')
        })).sort((x, y) => (y.exact - x.exact) || (y.score - x.score));
    }
    async function loadGroups(id) {
        const out = [];
        for (let off = 0; off < 300; off += 100) {
            if (off) await wait(1100);                       // MusicBrainz: не чаще раза в секунду
            const j = await timed(MB + `release-group?fmt=json&limit=100&offset=${off}&type=album%7Cep&artist=${id}`);
            (j['release-groups'] || []).forEach(g => out.push({
                id: g.id, t: g.title || '', y: String(g['first-release-date'] || '').slice(0, 4),
                p: g['primary-type'] || '', s: (g['secondary-types'] || []).filter(Boolean)
            }));
            if (out.length >= (j['release-group-count'] || 0)) break;
        }
        return out.sort((a, b) => (a.y || '9999').localeCompare(b.y || '9999') || a.t.localeCompare(b.t));
    }
    const kindOf = g => g.s.length ? 'other' : (/^ep$/i.test(g.p) ? 'ep' : 'album');
    const KIND_LBL = { album: 'Альбомы', ep: 'EP', other: 'Прочее' };

    /* ---------- состояние окна ---------- */
    let cur = null;      // { name, data:{artist, alts, groups}, kinds:{album,ep,other}, only:false, busy:false, err:'' }
    const box = () => $('artist-disco');

    function owned(name) {
        const n = coreArtist(name);
        const pick = (list, kind) => (list || []).filter(i => coreArtist(i.artist) === n).map(i => ({ kind, id: i.id, c: core(i.title), t: i.title }));
        return pick(data.cds, 'cds').concat(pick(data.vinyls, 'vinyls'));
    }
    const wished = name => { const n = coreArtist(name); return (data.wishlists || []).filter(w => coreArtist(w.artist) === n).map(w => core(w.title)); };

    function analyse() {
        const mine = owned(cur.name), wish = wished(cur.name);
        const used = new Set();
        const rows = cur.data.groups.map(g => {
            const c = core(g.t);
            const have = mine.filter(m => same(m.c, c));
            have.forEach(m => used.add(m));
            return { g, k: kindOf(g), have, wish: !have.length && wish.some(w => same(w, c)) };
        });
        return { rows, lost: mine.filter(m => !used.has(m)) };
    }

    function render() {
        const b = box(); if (!b || !cur) return;
        if (cur.busy) { b.innerHTML = head() + '<p class="dg-msg">⏳ Загружаю дискографию из MusicBrainz…</p>'; return; }
        if (cur.err) { b.innerHTML = head() + `<p class="dg-msg dg-err">${E(cur.err)}</p><button type="button" class="dg-btn" data-dg="load">Повторить</button>`; return; }
        if (!cur.data) { b.innerHTML = head() + '<button type="button" class="dg-btn dg-main" data-dg="load">🔎 Показать, чего не хватает</button><p class="dg-hint">Список альбомов берётся из MusicBrainz и сравнивается с твоей коллекцией.</p>'; return; }
        const { rows, lost } = analyse();
        const shown = rows.filter(r => cur.kinds[r.k]);
        const have = shown.filter(r => r.have.length).length, total = shown.length;
        const pct = total ? Math.round(have / total * 100) : 0;
        const list = shown.filter(r => !cur.only || !r.have.length);
        const counts = k => rows.filter(r => r.k === k).length;
        const a = cur.data.artist, alts = cur.data.alts || [];
        b.innerHTML = head() + `
            <div class="dg-prog"><div class="dg-prog-t"><b>${have} из ${total}</b><span>${pct}%${total && have === total ? ' · полная! 🎉' : ''}</span></div><div class="dg-bar"><i style="width:${pct}%"></i></div></div>
            <div class="dg-chips">${['album', 'ep', 'other'].filter(k => counts(k)).map(k => `<button type="button" class="dg-chip${cur.kinds[k] ? ' is-on' : ''}" data-dg="kind" data-k="${k}" aria-pressed="${!!cur.kinds[k]}">${KIND_LBL[k]} · ${counts(k)}</button>`).join('')}
                <button type="button" class="dg-chip${cur.only ? ' is-on' : ''}" data-dg="only" aria-pressed="${cur.only}">Только недостающие</button></div>
            <p class="dg-src">MusicBrainz: <b>${E(a.name)}</b>${a.info ? ' · ' + E(a.info) : ''}${alts.length > 1 ? ` · <button type="button" class="dg-link" data-dg="alt">не тот артист?</button>` : ''} · <button type="button" class="dg-link" data-dg="refresh">обновить</button></p>
            <div class="dg-list">${list.map(rowHTML).join('') || `<p class="dg-hint">${total ? 'Всё из выбранного уже есть 👌' : 'Для выбранных типов ничего не найдено.'}</p>`}</div>
            ${lost.length ? `<p class="dg-lost" title="Эти релизы не нашлись в списке MusicBrainz по названию — скорее всего, это синглы, переиздания или другое написание">Не сопоставились: ${lost.map(m => E(m.t)).join(', ')}</p>` : ''}`;
    }
    const head = () => '<p class="text-gray-500 text-[10px] uppercase tracking-wider font-bold">💿 Дискография</p>';
    function rowHTML(r) {
        const g = r.g;
        const ph = `<span class="dg-ph">${r.have.length ? '💿' : '＋'}</span>`;
        const cov = `<span class="dg-cov">${ph}<img src="https://coverartarchive.org/release-group/${E(g.id)}/front-250" alt="" loading="lazy" onerror="this.remove()"></span>`;
        const badges = r.have.map(m => `<button type="button" class="dg-own" data-dg="open" data-k="${m.kind}" data-id="${E(m.id)}" title="Открыть: ${E(m.t)}">${m.kind === 'cds' ? '💿 CD' : '💽 Винил'}</button>`).join('');
        const act = r.have.length ? badges
            : (r.wish ? '<span class="dg-wish" title="Уже лежит в «Желаемом»">♡ в желаемом</span>'
                : `<button type="button" class="dg-add" data-dg="wish" data-gid="${E(g.id)}" data-cat="cd" title="Добавить в «Желаемое» как CD">＋ CD</button><button type="button" class="dg-add" data-dg="wish" data-gid="${E(g.id)}" data-cat="vinyl" title="Добавить в «Желаемое» как винил">＋ 💽</button>`);
        const sub = [g.y, g.p && g.p !== 'Album' ? g.p : '', ...g.s].filter(Boolean).join(' · ');
        return `<div class="dg-row${r.have.length ? ' is-have' : ''}">${cov}<span class="dg-t"><b title="${E(g.t)}">${E(g.t)}</b><small>${E(sub)}</small></span><span class="dg-act">${act}</span></div>`;
    }

    /* ---------- загрузка ---------- */
    async function load(force) {
        if (!cur || cur.busy) return;
        const name = cur.name;
        if (!force) { const c = cacheGet(name); if (c) { cur.data = c; cur.err = ''; render(); return; } }
        cur.busy = true; cur.err = ''; render();
        try {
            const alts = await findArtists(name);
            if (!alts.length) throw new Error('В MusicBrainz не нашёлся исполнитель «' + name + '». Проверь написание имени.');
            await wait(1100);
            const groups = await loadGroups(alts[0].id);
            if (!cur || cur.name !== name) return;
            cur.data = { artist: alts[0], alts, groups, pick: 0 };
            cacheSet(name, cur.data);
        } catch (e) {
            if (cur && cur.name === name) cur.err = (e && e.name === 'AbortError') ? 'MusicBrainz долго не отвечает — попробуй ещё раз.' : (e && e.message) || 'Не получилось загрузить';
        } finally { if (cur && cur.name === name) { cur.busy = false; render(); } }
    }
    async function nextArtist() {
        const d = cur && cur.data; if (!d || cur.busy) return;
        d.pick = ((d.pick || 0) + 1) % d.alts.length;
        const a = d.alts[d.pick];
        cur.busy = true; render();
        try { d.groups = await loadGroups(a.id); d.artist = a; cacheSet(cur.name, d); }
        catch (e) { cur.err = (e && e.message) || 'Не получилось загрузить'; }
        finally { cur.busy = false; render(); }
    }
    function addWish(gid, cat) {
        const g = cur && cur.data && cur.data.groups.find(x => x.id === gid); if (!g) return;
        let id = Date.now(); const ids = new Set((data.wishlists || []).map(w => w.id)); while (ids.has(id)) id++;
        if (!Array.isArray(data.wishlists)) data.wishlists = [];
        data.wishlists.push({
            id, category: cat, title: g.t, artist: cur.name, price: 0, whereBought: '', year: g.y || '', label: '', condition: '',
            formatDetails: cat === 'vinyl' ? 'Винил' : '', discs: '', editionName: '', size: '', style: '', brand: '', priority: '', url: '',
            isGift: false, isCustom: false, rating: '', readStatus: '', playCount: 0, lastPlayed: '', tags: [], img: '', imgPos: 'center', note: ''
        });
        try { save(); } catch (_) { try { persistData(); } catch (__) {} }
        toast(`«${g.t}» — в «Желаемом» (${cat === 'vinyl' ? 'винил' : 'CD'}) ✓`, 'success');
        render();
    }

    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('#artist-disco [data-dg]');
        if (!t || !cur) return;
        switch (t.dataset.dg) {
            case 'load': load(false); break;
            case 'refresh': cacheDrop(cur.name); cur.data = null; load(true); break;
            case 'kind': cur.kinds[t.dataset.k] = !cur.kinds[t.dataset.k]; render(); break;
            case 'only': cur.only = !cur.only; render(); break;
            case 'alt': nextArtist(); break;
            case 'wish': addWish(t.dataset.gid, t.dataset.cat); break;
            case 'open': if (typeof window.openMusicDetail === 'function') window.openMusicDetail(t.dataset.k, t.dataset.id); break;
        }
    });

    /* ---------- подключение к окну исполнителя ---------- */
    function mount(name) {
        const list = $('artist-releases-list'); if (!list) return;
        let b = box();
        if (!b) {
            b = document.createElement('div'); b.id = 'artist-disco'; b.className = 'dg space-y-3';
            (list.parentElement || list).insertAdjacentElement('afterend', b);
        }
        cur = { name, data: null, kinds: { album: true, ep: true, other: false }, only: false, busy: false, err: '' };
        const c = cacheGet(name); if (c) cur.data = c;
        render();
    }
    const base = window.showArtistStats;
    if (typeof base === 'function') {
        window.showArtistStats = function (name) {
            const r = base.apply(this, arguments);
            try { mount(String(name || '')); } catch (e) { console.warn('[MIRVEL] дискография:', e && e.message); }
            return r;
        };
    }

    const css = document.createElement('style');
    css.textContent = `
    .dg{margin-top:4px}
    .dg-msg,.dg-hint{font-size:12px;color:#9ca3af;margin:6px 0 0}.dg-err{color:#fca5a5}
    .dg-btn{margin-top:8px;padding:10px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#e5e7eb;font-size:13px;font-weight:700;cursor:pointer;transition:background .2s,transform .2s}
    .dg-btn:hover{background:rgba(255,255,255,.14)}.dg-btn:active{transform:scale(.98)}
    .dg-main{background:linear-gradient(90deg,rgba(168,85,247,.35),rgba(34,211,238,.3));border-color:rgba(255,255,255,.22);width:100%}
    .dg-prog{margin-top:8px}.dg-prog-t{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:#cbd5e1}.dg-prog-t b{font-size:22px;font-weight:900;color:#fff}
    .dg-bar{height:7px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:6px}
    .dg-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a855f7,#22d3ee);transition:width .5s cubic-bezier(.2,.8,.2,1)}
    .dg-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .dg-chip{padding:5px 11px;border-radius:99px;font-size:11px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .dg-chip.is-on{color:#fff;background:rgba(168,85,247,.3);border-color:rgba(168,85,247,.6)}
    .dg-src{font-size:11px;color:#6b7280;margin:8px 0 0}.dg-src b{color:#9ca3af}
    .dg-link{background:none;border:0;padding:0;color:#67e8f9;font-size:11px;cursor:pointer;text-decoration:underline}
    .dg-list{display:flex;flex-direction:column;gap:6px;margin-top:10px}
    .dg-row{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;background:rgba(255,255,255,.035);border:1px dashed rgba(255,255,255,.12)}
    .dg-row.is-have{background:rgba(52,211,153,.07);border:1px solid rgba(52,211,153,.25)}
    .dg-cov{position:relative;width:40px;height:40px;flex:0 0 auto;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:16px;color:#6b7280}
    .dg-cov img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .dg-row:not(.is-have) .dg-cov img{filter:grayscale(1) opacity(.55)}
    .dg-t{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
    .dg-t b{font-size:13px;font-weight:700;color:#e5e7eb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dg-row:not(.is-have) .dg-t b{color:#9ca3af}
    .dg-t small{font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dg-act{display:flex;gap:5px;flex:0 0 auto}
    .dg-own,.dg-add,.dg-wish{font-size:11px;font-weight:700;padding:4px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.14);white-space:nowrap}
    .dg-own{background:rgba(52,211,153,.18);color:#6ee7b7;border-color:rgba(52,211,153,.4);cursor:pointer}
    .dg-add{background:rgba(255,255,255,.06);color:#cbd5e1;cursor:pointer;transition:background .2s}.dg-add:hover{background:rgba(168,85,247,.35);color:#fff}
    .dg-wish{color:#f9a8d4;background:rgba(244,114,182,.12);border-color:rgba(244,114,182,.3)}
    .dg-lost{font-size:11px;color:#6b7280;margin:10px 0 0}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 80-discography.js', err); }

;/* 81-year-goals.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const KINDS = {
        games_done: { ico: '🎮', t: 'Пройти игр', unit: 'игр' },
        games_buy:  { ico: '🛒', t: 'Купить игр', unit: 'игр' },
        vinyl_buy:  { ico: '💽', t: 'Купить винилов', unit: 'винилов' },
        cd_buy:     { ico: '💿', t: 'Купить CD', unit: 'CD' },
        custom:     { ico: '✨', t: 'Своя цель', unit: '' }
    };
    const thisYear = new Date().getFullYear();
    let viewYear = thisYear, adding = false;

    const all = () => (data.yearGoals && typeof data.yearGoals === 'object' && !Array.isArray(data.yearGoals)) ? data.yearGoals : (data.yearGoals = {});
    const goalsOf = y => Array.isArray(all()[y]) ? all()[y] : [];
    const save = () => { try { persistData(); } catch (_) {} };

    /* ---------- подсчёт ---------- */
    const addedYear = it => { const id = Number(it && it.id); return id > 1.4e12 && id < Date.now() + 864e5 ? new Date(id).getFullYear() : 0; };
    const countAdded = (list, y) => (Array.isArray(list) ? list : []).filter(i => addedYear(i) === y).length;
    function progress(g, y) {
        switch (g.k) {
            case 'games_done': return (data.games || []).filter(x => x.status === 'completed' && String(x.finishedAt || '').slice(0, 4) === String(y)).length;
            case 'games_buy': return countAdded(data.games, y);
            case 'vinyl_buy': return countAdded(data.vinyls, y);
            case 'cd_buy': return countAdded(data.cds, y);
            default: return Math.max(0, Number(g.cur) || 0);
        }
    }
    function pace(cur, n, y) {                 // сравнение с равномерным темпом
        if (y !== thisYear || cur >= n) return '';
        const now = new Date(), start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
        const exp = n * (now - start) / (end - start);
        const diff = Math.round(cur - exp);
        if (diff >= 1) return `<span class="yg-pace is-up">опережаешь на ${diff}</span>`;
        if (diff <= -1) return `<span class="yg-pace is-down">отстаёшь на ${-diff}</span>`;
        return '<span class="yg-pace">в графике</span>';
    }
    const label = g => g.k === 'custom' ? (g.label || 'Своя цель') : `${KINDS[g.k].t} — ${g.n}`;

    /* ---------- отрисовка ---------- */
    function host() {
        let b = $('home-ygoals');
        if (b) return b;
        const anchor = $('home-goal'); if (!anchor || !anchor.parentElement) return null;
        b = document.createElement('div'); b.id = 'home-ygoals'; b.className = 'yg';
        anchor.insertAdjacentElement('afterend', b);
        /* «Настройки: Главная» → «Цели на год»: если блок выключен, прячем сразу при создании */
        try { if (data.pageView && data.pageView.home && data.pageView.home.hide && data.pageView.home.hide.ygoals) b.setAttribute('data-mh-hidden', ''); } catch (_) {}
        return b;
    }
    function render() {
        const b = host(); if (!b) return;
        if (!b.isConnected || !($('home') && $('home').getClientRects().length)) return;      // скрытая страница не перерисовывается
        const list = goalsOf(viewYear);
        const rows = list.map(g => {
            const k = KINDS[g.k]; if (!k) return '';
            const cur = progress(g, viewYear), n = Math.max(1, Number(g.n) || 1), pct = Math.min(100, Math.round(cur / n * 100)), done = cur >= n;
            if (done && viewYear === thisYear && !g.doneAt) { g.doneAt = new Date().toISOString().slice(0, 10); save(); toast(`🎉 Цель выполнена: ${label(g)}`, 'success'); }
            if (!done && g.doneAt) { delete g.doneAt; save(); }
            return `<div class="yg-row${done ? ' is-done' : ''}" data-id="${E(g.id)}">
                <span class="yg-ico" aria-hidden="true">${done ? '🏆' : k.ico}</span>
                <div class="yg-main"><div class="yg-top"><b>${E(label(g))}</b><span class="yg-cnt">${cur} / ${n}${k.unit && g.k !== 'custom' ? '' : ''}</span></div>
                    <div class="yg-bar"><i style="width:${pct}%"></i></div>
                    <div class="yg-sub">${done ? '<span class="yg-pace is-up">выполнено ✓</span>' : `${pace(cur, n, viewYear)}<span>осталось ${n - cur}</span>`}</div></div>
                <div class="yg-btns">${g.k === 'custom' ? '<button type="button" data-yg="minus" aria-label="Меньше" title="−1">−</button><button type="button" data-yg="plus" aria-label="Больше" title="+1">+</button>' : ''}<button type="button" data-yg="edit" aria-label="Изменить цель" title="Изменить число">✎</button><button type="button" data-yg="del" aria-label="Удалить цель" title="Удалить">✕</button></div></div>`;
        }).join('');
        const form = adding ? `<div class="yg-form">
            <select id="yg-kind" aria-label="Вид цели">${Object.keys(KINDS).map(k => `<option value="${k}">${KINDS[k].ico} ${KINDS[k].t}</option>`).join('')}</select>
            <input id="yg-label" type="text" maxlength="60" placeholder="Название (для своей цели)" class="hidden" autocomplete="off">
            <input id="yg-n" type="number" min="1" max="9999" step="1" placeholder="Сколько" value="10" aria-label="Сколько">
            <button type="button" class="yg-ok" data-yg="create">Добавить</button><button type="button" data-yg="cancel">Отмена</button></div>` : '';
        b.innerHTML = `<div class="yg-card"><div class="yg-head">
            <p class="yg-h">🗓️ Цели на год</p>
            <div class="yg-year"><button type="button" data-yg="prev" aria-label="Прошлый год">‹</button><b>${viewYear}</b><button type="button" data-yg="next" aria-label="Следующий год"${viewYear >= thisYear + 1 ? ' disabled' : ''}>›</button></div>
            <button type="button" class="yg-add" data-yg="add" aria-expanded="${adding}">${adding ? '✕' : '＋ Цель'}</button></div>
            ${form}
            ${rows || (adding ? '' : `<p class="yg-empty">${viewYear === thisYear ? 'Поставь цель на год: «Пройти 15 игр», «Купить 10 винилов»… Прогресс считается сам.' : 'На этот год целей нет.'}</p>`)}</div>`;
    }

    /* ---------- действия ---------- */
    async function askNum(msg, val) {
        const v = await window.mhPrompt(msg, { title: '🗓️ Цель на год', value: String(val), placeholder: '10', maxLength: 5, okText: 'Сохранить' });
        if (v == null) return null;
        const n = Math.round(parseFloat(String(v).replace(',', '.')));
        return n >= 1 && n <= 9999 ? n : null;
    }
    const find = id => goalsOf(viewYear).find(g => String(g.id) === String(id));
    document.addEventListener('change', e => { if (e.target && e.target.id === 'yg-kind') { const l = $('yg-label'); if (l) l.classList.toggle('hidden', e.target.value !== 'custom'); } });
    document.addEventListener('click', async e => {
        const t = e.target.closest && e.target.closest('#home-ygoals [data-yg]'); if (!t) return;
        const row = t.closest('.yg-row'), g = row ? find(row.dataset.id) : null;
        switch (t.dataset.yg) {
            case 'prev': viewYear--; render(); break;
            case 'next': if (viewYear <= thisYear) { viewYear++; render(); } break;
            case 'add': adding = !adding; render(); if (adding) { const n = $('yg-n'); if (n) n.focus(); } break;
            case 'cancel': adding = false; render(); break;
            case 'create': {
                const k = ($('yg-kind') || {}).value, n = Math.round(parseFloat(($('yg-n') || {}).value));
                if (!KINDS[k] || !(n >= 1)) { toast('Укажи, сколько нужно', 'error'); return; }
                const lbl = String(($('yg-label') || {}).value || '').trim();
                if (k === 'custom' && !lbl) { toast('Назови свою цель', 'error'); return; }
                const arr = all()[viewYear] = goalsOf(viewYear);
                arr.push({ id: Date.now(), k, n, ...(k === 'custom' ? { label: lbl, cur: 0 } : {}) });
                adding = false; save(); render(); break;
            }
            case 'plus': if (g) { g.cur = Math.max(0, (Number(g.cur) || 0) + 1); save(); render(); } break;
            case 'minus': if (g) { g.cur = Math.max(0, (Number(g.cur) || 0) - 1); save(); render(); } break;
            case 'edit': { if (!g) break; const n = await askNum(`${label(g)}\n\nСколько нужно к концу ${viewYear} года?`, g.n); if (n) { g.n = n; save(); render(); } break; }
            case 'del': {
                if (!g) break;
                if (!(await window.mhConfirm(`Удалить цель «${label(g)}»?`, { title: 'Удалить цель?', okText: 'Удалить', danger: true }))) break;
                all()[viewYear] = goalsOf(viewYear).filter(x => x !== g);
                if (!all()[viewYear].length) delete all()[viewYear];
                save(); render(); break;
            }
        }
    });

    /* ---------- подключение к перерисовке сайта ---------- */
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); try { render(); } catch (e) { console.warn('[MIRVEL] цели на год:', e && e.message); } return r; };
    }
    document.addEventListener('mirvel-ready', () => { try { render(); } catch (_) {} });
    try { render(); } catch (_) {}

    const css = document.createElement('style');
    css.textContent = `
    .yg{margin:0}
    .yg-card{border-radius:24px;padding:18px 20px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);backdrop-filter:blur(14px)}
    .yg-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
    .yg-h{font-weight:900;font-size:18px;margin:0;flex:1 1 auto;color:#fff}
    .yg-year{display:flex;align-items:center;gap:6px;font-size:13px;color:#cbd5e1}
    .yg-year button,.yg-btns button,.yg-form button{width:28px;height:28px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#cbd5e1;cursor:pointer;font-size:14px;font-weight:700;transition:background .2s}
    .yg-year button:hover:not(:disabled),.yg-btns button:hover,.yg-form button:hover{background:rgba(255,255,255,.15);color:#fff}.yg-year button:disabled{opacity:.3;cursor:default}
    .yg-add{padding:6px 12px;border-radius:11px;border:1px solid rgba(168,85,247,.5);background:rgba(168,85,247,.22);color:#fff;font-size:12px;font-weight:800;cursor:pointer}
    .yg-add:hover{background:rgba(168,85,247,.4)}
    .yg-form{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;padding:12px;border-radius:14px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.08)}
    .yg-form select,.yg-form input{background:#0d0d14;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:8px 10px;font-size:13px;min-width:0}
    .yg-form input#yg-n{width:90px}.yg-form input#yg-label{flex:1 1 160px}
    .yg-form button{width:auto;padding:0 14px;height:34px}.yg-form .yg-ok{background:rgba(52,211,153,.25);border-color:rgba(52,211,153,.5);color:#d1fae5}
    .yg-row{display:flex;align-items:center;gap:12px;margin-top:14px}
    .yg-ico{font-size:22px;width:34px;text-align:center;flex:0 0 auto}
    .yg-main{flex:1 1 auto;min-width:0}
    .yg-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    .yg-top b{font-size:14px;color:#e5e7eb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .yg-cnt{font-weight:900;font-size:14px;color:#fff;flex:0 0 auto;font-variant-numeric:tabular-nums}
    .yg-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:6px}
    .yg-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a855f7,#22d3ee);transition:width .6s cubic-bezier(.2,.8,.2,1)}
    .yg-row.is-done .yg-bar i{background:linear-gradient(90deg,#34d399,#facc15)}
    .yg-sub{display:flex;gap:10px;margin-top:5px;font-size:11px;color:#6b7280;font-weight:600}
    .yg-pace{color:#94a3b8}.yg-pace.is-up{color:#34d399}.yg-pace.is-down{color:#fb923c}
    .yg-btns{display:flex;gap:5px;flex:0 0 auto;opacity:.55;transition:opacity .2s}.yg-row:hover .yg-btns,.yg-btns:focus-within{opacity:1}
    .yg-empty{margin:12px 0 0;font-size:13px;color:#9ca3af}
    @media(hover:none){.yg-btns{opacity:1}}
    @media(max-width:640px){.yg-card{padding:14px}.yg-row{gap:9px}}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 81-year-goals.js', err); }

;/* 82-game-info.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };

    /* ---------- сеть ---------- */
    const PROXIES = [
        u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
        u => 'https://corsproxy.io/?' + encodeURIComponent(u),
        u => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u)
    ];
    async function timed(url, ms = 9000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    async function viaProxy(url) {
        let last;
        for (const p of PROXIES) { try { return await (await timed(p(url))).text(); } catch (e) { last = e; } }
        throw last || new Error('proxy');
    }

    /* ---------- сравнение названий ---------- */
    const STOP = /\b(goty|game of the year|definitive|complete|ultimate|deluxe|gold|standard|remastered|remaster|edition|collection|hd|the|a|an|of|and|для|издание)\b/g;
    const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[™®©:’'"\-–—_.,!?&/\\]+/g, ' ').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
    function sim(a, b) {
        const x = norm(a), y = norm(b);
        if (!x || !y) return 0;
        if (x === y) return 1;
        const ta = new Set(x.split(' ')), tb = new Set(y.split(' '));
        let c = 0; ta.forEach(t => { if (tb.has(t)) c++; });
        return (2 * c) / (ta.size + tb.size);
    }
    const yearOf = s => { const m = String(s || '').match(/(19[6-9]\d|20\d\d)/); return m ? Number(m[1]) : 0; };
    const uniq = a => [...new Set(a.map(x => String(x || '').trim()).filter(Boolean))];

    /* ---------- источники: каждый возвращает [{ source, name, dev, pub, year, score }] ---------- */
    async function srcSteam(title, g, fast) {
        // g — игра из списка (массовый режим), false — игнорировать steamAppId, не передано — берём игру из открытой формы
        let gid = 0;
        if (g === false) gid = 0;
        else if (g) gid = Number(g.steamAppId) || 0;
        else { const eid = Number(($('game-edit-id') || {}).value) || 0, eg = eid ? (data.games || []).find(x => x.id === eid) : null; gid = Number(eg && eg.steamAppId) || 0; }
        let items = [];
        if (gid) items.push({ id: gid, name: title, exact: true });
        if (!(fast && gid)) {                                  // известный appid в массовом режиме — поиск по названию не нужен
            try {
                const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=us&l=english`));
                ((j && j.items) || []).slice(0, fast ? 3 : 4).forEach(it => { if (!items.some(x => x.id === it.id)) items.push({ id: it.id, name: it.name }); });
            } catch (_) { if (!items.length) throw _; }
        }
        if (fast) items = items.filter(it => it.exact || sim(title, it.name) >= 0.5).slice(0, 2);   // меньше запросов через прокси
        const out = await Promise.all(items.map(async it => {
            try {
                const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/appdetails?appids=${it.id}&cc=us&l=english&filters=basic,release_date`));
                const d = j && j[it.id] && j[it.id].data; if (!d) return null;
                return { source: 'Steam', name: d.name || it.name, dev: uniq(d.developers || []).join(', '), pub: uniq(d.publishers || []).join(', '),
                    year: yearOf(d.release_date && d.release_date.date), score: it.exact ? 1 : sim(title, d.name || it.name) };
            } catch (_) { return null; }
        }));
        return out.filter(Boolean);
    }
    async function srcWikidata(title) {
        const api = 'https://www.wikidata.org/w/api.php?format=json&origin=*&';
        const s = await (await timed(api + `action=wbsearchentities&language=en&type=item&limit=8&search=${encodeURIComponent(title)}`)).json();
        const hits = ((s && s.search) || []).filter(x => /video game/i.test(x.description || '')).slice(0, 5);
        if (!hits.length) return [];
        const ents = (await (await timed(api + `action=wbgetentities&props=claims&ids=${hits.map(h => h.id).join('|')}`)).json()).entities || {};
        const ids = (e, p) => ((e.claims && e.claims[p]) || []).map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id).filter(Boolean);
        const need = new Set();
        hits.forEach(h => { const e = ents[h.id]; if (e) { ids(e, 'P178').concat(ids(e, 'P123')).forEach(i => need.add(i)); } });
        let labels = {};
        if (need.size) { try { labels = (await (await timed(api + `action=wbgetentities&props=labels&languages=en&ids=${[...need].join('|')}`)).json()).entities || {}; } catch (_) {} }
        const lab = i => (labels[i] && labels[i].labels && labels[i].labels.en && labels[i].labels.en.value) || '';
        return hits.map(h => {
            const e = ents[h.id]; if (!e) return null;
            const years = ((e.claims && e.claims.P577) || []).map(c => yearOf(c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.time)).filter(Boolean);
            return { source: 'Wikidata', name: h.label, dev: uniq(ids(e, 'P178').map(lab)).join(', '), pub: uniq(ids(e, 'P123').map(lab)).join(', '),
                year: years.length ? Math.min.apply(null, years) : 0, score: sim(title, h.label) * 0.97 };
        }).filter(Boolean);
    }
    async function srcRawg(title) {
        const key = String((data.coverPrefs && data.coverPrefs.rawg) || '').trim(); if (!key) return [];
        const j = await (await timed(`https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&page_size=4&search=${encodeURIComponent(title)}`)).json();
        const res = ((j && j.results) || []).slice(0, 4);
        const out = await Promise.all(res.map(async r => {
            try {
                const d = await (await timed(`https://api.rawg.io/api/games/${r.id}?key=${encodeURIComponent(key)}`)).json();
                return { source: 'RAWG', name: d.name || r.name, dev: uniq((d.developers || []).map(x => x.name)).join(', '), pub: uniq((d.publishers || []).map(x => x.name)).join(', '),
                    year: yearOf(d.released || r.released), score: sim(title, d.name || r.name) * 0.95 };
            } catch (_) { return null; }
        }));
        return out.filter(Boolean);
    }
    async function search(title, g) {
        const jobs = [srcSteam(title, g === undefined ? undefined : (g && sim(title, g.title) >= 0.8 ? g : false)), srcWikidata(title), srcRawg(title)];
        const res = await Promise.allSettled(jobs);
        const all = [];
        res.forEach(r => { if (r.status === 'fulfilled') all.push(...r.value); });
        const seen = new Set();
        return all.filter(c => (c.dev || c.pub || c.year) && c.score >= 0.34)
            .sort((a, b) => b.score - a.score)
            .filter(c => { const k = norm(c.name) + '|' + c.dev + '|' + c.year; if (seen.has(k)) return false; seen.add(k); return true; })
            .slice(0, 8);
    }

    /* ---------- окно выбора ---------- */
    let ctx = null;
    function pick() {
        let m = $('gi-pick'); if (m) return m;
        m = document.createElement('div'); m.id = 'gi-pick'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gi-box">
            <h3><span>🔎 Найти данные игры</span><button type="button" data-gi="close" aria-label="Закрыть">✕</button></h3>
            <p class="gi-hint">Выбери подходящий вариант — разработчик, издатель и год подставятся в форму. Сохранятся после «Сохранить».</p>
            <div class="gi-man"><input type="text" id="gi-q" placeholder="Название для поиска"><button type="button" class="gi-go" data-gi="find">Найти</button></div>
            <div class="gi-st" id="gi-st"></div>
            <div class="gi-list" id="gi-list"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) m.classList.add('hidden'); });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gi-q') run(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) m.classList.add('hidden'); });
        m.addEventListener('click', e => {
            const t = e.target.closest('[data-gi]'); if (!t) return;
            if (t.dataset.gi === 'close') return void m.classList.add('hidden');
            if (t.dataset.gi === 'find') return void run();
            const c = ctx && ctx.res && ctx.res[+t.dataset.gi]; if (!c) return;
            apply(c); m.classList.add('hidden');
        });
        return m;
    }
    function setVal(id, v) { const el = $(id); if (!el || v == null || v === '') return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    function apply(c) {
        const n = [setVal('game-developer', c.dev), setVal('game-publisher', c.pub), setVal('game-year', c.year || '')].filter(Boolean).length;
        toast(n ? `🔎 ${c.name}: подставлено полей — ${n}. Нажми «Сохранить»` : 'В этом варианте нет данных', n ? 'success' : 'error');
    }
    async function run() {
        const q = $('gi-q').value.trim(), st = $('gi-st'), list = $('gi-list'); if (!q) return;
        st.textContent = 'Ищу…'; list.innerHTML = '';
        let res = []; try { res = await search(q); } catch (_) {}
        ctx.res = res;
        st.textContent = res.length ? `Найдено: ${res.length}. Нажми на подходящую игру.` : 'Ничего не нашлось. Попробуй другое название (лучше английское) или впиши вручную.';
        list.innerHTML = res.map((c, k) => `<button type="button" class="gi-row" data-gi="${k}">
            <span class="gi-top"><b>${E(c.name)}</b><em>${E(c.source)}</em></span>
            <span class="gi-sub">${c.dev ? '🛠 ' + E(c.dev) : '🛠 —'} · ${c.pub ? '🏢 ' + E(c.pub) : '🏢 —'} · ${c.year ? '📅 ' + c.year : '📅 —'}</span></button>`).join('');
    }
    function open() {
        const title = (($('game-title') || {}).value || '').trim();
        ctx = { res: [] }; const m = pick();
        m.classList.remove('hidden'); $('gi-q').value = title;
        if (title) run(); else { $('gi-st').textContent = 'Введи название игры и нажми «Найти».'; $('gi-list').innerHTML = ''; $('gi-q').focus(); }
    }

    /* ================= v21.11: массовый поиск «🔎 Данные игр» ================= */
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const SURE = 0.82;
    const F = {
        dev:  { ico: '🛠', t: 'Разработчик', has: c => !!c.dev,  show: c => c.dev,  empty: g => !String(g.developer || '').trim(), set: (g, c) => { g.developer = c.dev; } },
        pub:  { ico: '🏢', t: 'Издатель',    has: c => !!c.pub,  show: c => c.pub,  empty: g => !String(g.publisher || '').trim(), set: (g, c) => { g.publisher = c.pub; } },
        year: { ico: '📅', t: 'Год выхода',  has: c => !!c.year, show: c => c.year, empty: g => !Number(g.year),                  set: (g, c) => { g.year = c.year; } }
    };
    const KEYS = ['dev', 'pub', 'year'];
    function prefs() {
        let p = data.infoPrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = data.infoPrefs = {};
        if (typeof p.dev !== 'boolean') p.dev = true;      // по умолчанию — только разработчик
        if (typeof p.pub !== 'boolean') p.pub = false;
        if (typeof p.year !== 'boolean') p.year = false;
        if (typeof p.auto !== 'boolean') p.auto = false;
        return p;
    }
    let saveT = 0;
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { persistData(); } catch (_) {} }, 700); };
    const saveNow = () => { clearTimeout(saveT); try { persistData(); } catch (_) {} };
    const allGames = () => { try { return typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []); } catch (_) { return data.games || []; } };
    const needKeys = () => KEYS.filter(k => prefs()[k]);
    const missing = k => allGames().filter(g => g && String(g.title || '').trim() && F[k].empty(g)).length;
    const todo = () => { const n = needKeys(); return allGames().filter(g => g && String(g.title || '').trim() && n.some(k => F[k].empty(g))); };

    /* быстрый поиск для одной игры: источники по очереди, останавливаемся на первом уверенном совпадении */
    async function quick(g, need, stop) {
        const wants = c => need.some(k => F[k].has(c));
        let best = null;
        const take = list => (list || []).forEach(c => { if (wants(c) && c.score >= 0.5 && (!best || c.score > best.score)) best = c; });
        const sure = () => best && best.score >= SURE;
        try { take(await srcSteam(g.title, g, true)); } catch (_) {}
        if (!sure() && !stop()) { try { take(await srcWikidata(g.title)); } catch (_) {} }
        if (!sure() && !stop()) { try { take(await srcRawg(g.title)); } catch (_) {} }
        return best ? Object.assign({}, best, { sure: best.score >= SURE }) : null;
    }
    function applyCand(g, c, need) {
        let n = 0;
        need.forEach(k => { if (F[k].empty(g) && F[k].has(c)) { F[k].set(g, c); n++; } });
        return n;
    }

    let busy = false, stopFlag = false, rows = [], misses = 0, appliedN = 0, endNote = '';
    function bmodal() {
        let m = $('gib-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'gib-modal'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="gib-box">
            <h3><span>🔎 Найти данные игр</span><button type="button" data-gib="close" aria-label="Закрыть">✕</button></h3>
            <p class="gib-s">Ищу в Steam, Wikidata и RAWG (если указан ключ). Заполненные поля не трогаю — только пустые.</p>
            <div class="gib-t">Что искать</div>
            <div class="gib-chips" id="gib-chips"></div>
            <label class="gib-auto"><input type="checkbox" id="gib-auto"><span>Сразу ставить уверенные совпадения<small>Остальное покажу на проверку</small></span></label>
            <div class="gib-bar"><i id="gib-bar"></i></div>
            <div class="gib-st" id="gib-st"></div>
            <div class="gib-btns" id="gib-btns"></div>
            <div id="gib-list"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) closeB(); });
        m.addEventListener('click', onClick);
        m.addEventListener('change', e => {
            const f = e.target.dataset && e.target.dataset.gibF;
            if (f) { prefs()[f] = e.target.checked; saveSoon(); paintChips(); if (!busy) idle(); }
            else if (e.target.id === 'gib-auto') { prefs().auto = e.target.checked; saveSoon(); }
        });
        m.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gib-man input')) { const row = e.target.closest('.gib-row'); manual(row.dataset.i, row); } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) closeB(); });
        return m;
    }
    function paintChips() {
        const box = $('gib-chips'); if (!box) return;
        box.innerHTML = KEYS.map(k => `<label class="gib-chip${prefs()[k] ? ' on' : ''}${busy ? ' dis' : ''}"><input type="checkbox" data-gib-f="${k}"${prefs()[k] ? ' checked' : ''}${busy ? ' disabled' : ''}><span>${F[k].ico} ${F[k].t}</span><small title="Игр, где поле пустое">${missing(k)}</small></label>`).join('');
    }
    const setSt = (t, pct) => { const s = $('gib-st'); if (s) s.innerHTML = t; if (pct != null) { const b = $('gib-bar'); if (b) b.style.width = pct + '%'; } };
    function btns() {
        const b = $('gib-btns'); if (!b) return;
        const n = todo().length, sure = rows.filter(r => r.cand && r.cand.sure && !r.done).length;
        b.innerHTML = busy
            ? '<button type="button" class="gib-b" data-gib="stop">⏹ Стоп</button>'
            : `<button type="button" class="gib-b go" data-gib="start"${n ? '' : ' disabled'}>▶ Начать (<span>${n}</span>)</button>`
              + (sure ? `<button type="button" class="gib-b ok" data-gib="all">✔ Применить уверенные (<span>${sure}</span>)</button>` : '');
    }
    function idle() {
        const k = needKeys(), n = todo().length;
        setSt(!k.length ? 'Отметь выше, что искать.' : n ? `Игр, у которых есть что найти: <b>${n}</b>. Нажми «Начать».` : 'Всё выбранное уже заполнено 🎉', 0);
        btns();
    }
    function counter() {
        setSt((endNote ? `<b>${endNote}</b> · ` : '') + `Поставлено: <b>${appliedN}</b> · не нашёл: <b>${misses}</b> · осталось без данных: <b>${todo().length}</b>`);
    }
    function rowHtml(r) {
        const g = r.g, c = r.cand;
        const info = r.done ? `<small>${r.done === 'ok' ? '✅ Поставлено' : '⏭ Пропущено'}</small>`
            : c ? `<small>Нашёл: ${E(c.name)} · ${E(c.source)}${c.sure ? '' : ' · <em>не уверен — проверь</em>'}</small>`
            : '<small>Не нашёл автоматически</small>';
        const vals = c ? `<div class="gib-vals">${r.need.map(k => `<span class="${F[k].has(c) ? 'ok' : 'no'}">${F[k].ico} ${F[k].has(c) ? E(F[k].show(c)) : '—'}</span>`).join('')}</div>` : '';
        const act = r.done ? '' : `<div class="gib-act">${c ? '<button type="button" class="gib-b ok" data-gib="yes">Применить</button>' : ''}<button type="button" class="gib-b" data-gib="no">Пропустить</button><button type="button" class="gib-b" data-gib="man">🔎 Другие варианты</button></div>`;
        return `<div class="gib-in"><b>${E(g.title)}</b><small class="gib-pl">${E(g.platform || '')}</small>${info}${vals}${act}<div class="gib-slot"></div></div>`;
    }
    function addRow(r) {
        const list = $('gib-list'); if (!list) return;
        const el = document.createElement('div'); el.className = 'gib-row' + (r.done ? ' done' : ''); el.dataset.i = rows.indexOf(r);
        el.innerHTML = rowHtml(r); list.appendChild(el); r.el = el;
    }
    function redraw(r) { r.el.className = 'gib-row' + (r.done ? ' done' : ''); r.el.innerHTML = rowHtml(r); btns(); paintChips(); }
    function accept(r, c) {
        const n = applyCand(r.g, c, r.need);
        if (n) { r.done = 'ok'; r.cand = c; appliedN++; saveSoon(); } else toast('В этом варианте нет нужных данных — выбери другой', 'error');
        redraw(r); counter();
        return n > 0;
    }
    function onClick(e) {
        const t = e.target.closest('[data-gib],[data-gib-pick]'); if (!t) return;
        const row = t.closest('.gib-row'), r = row ? rows[+row.dataset.i] : null;
        if (t.dataset.gibPick != null) { const c = r && r.picks && r.picks[+t.dataset.gibPick]; if (c) accept(r, c); return; }
        switch (t.dataset.gib) {
            case 'close': return closeB();
            case 'start': return void run();
            case 'stop': stopFlag = true; return;
            case 'all': rows.filter(q => q.cand && q.cand.sure && !q.done).forEach(x => accept(x, x.cand)); return;
            case 'yes': return void accept(r, r.cand);
            case 'no': r.done = 'skip'; return redraw(r);
            case 'man': {
                const slot = row.querySelector('.gib-slot');
                if (slot.querySelector('.gib-man')) return;
                slot.innerHTML = `<div class="gib-man"><input type="text" value="${E(r.g.title)}" placeholder="Название для поиска"><button type="button" class="gib-b go" data-gib="find">Найти</button></div><div class="gib-picks"></div>`;
                slot.querySelector('input').focus(); return;
            }
            case 'find': return void manual(row.dataset.i, row);
        }
    }
    async function manual(i, row) {
        const r = rows[+i], inp = row.querySelector('.gib-man input'), q = inp.value.trim(); if (!q) return;
        const box = row.querySelector('.gib-picks'); box.innerHTML = '<span class="gib-st">Ищу…</span>';
        let res = []; try { res = await search(q, r.g); } catch (_) {}
        r.picks = res.filter(c => r.need.some(k => F[k].has(c)));
        box.innerHTML = r.picks.length ? r.picks.map((c, k) => `<button type="button" class="gib-pk" data-gib-pick="${k}"><span class="gib-top"><b>${E(c.name)}</b><em>${E(c.source)}</em></span><span class="gib-sub">${r.need.map(x => F[x].ico + ' ' + (F[x].has(c) ? E(F[x].show(c)) : '—')).join(' · ')}</span></button>`).join('')
            : '<span class="gib-st">Ничего не нашлось. Попробуй другое название (лучше английское).</span>';
    }
    async function run() {
        if (busy) return;
        const need = needKeys(), list = todo(); if (!need.length || !list.length) return;
        busy = true; stopFlag = false; rows = []; misses = 0; appliedN = 0; endNote = '';
        const L = $('gib-list'); if (L) L.innerHTML = '';
        paintChips(); btns();
        const auto = !!($('gib-auto') && $('gib-auto').checked);
        let n = 0;
        for (const g of list) {
            if (stopFlag) break;
            setSt(`Ищу: <b>${E(g.title)}</b> · <span>${n + 1}</span> / <span>${list.length}</span>`, Math.round(n / list.length * 100));
            const r = { g, need: need.filter(k => F[k].empty(g)), cand: null };
            let c = null; try { c = await quick(g, r.need, () => stopFlag); } catch (_) {}
            n++;
            if (stopFlag && !c) break;
            r.cand = c; rows.push(r);
            if (!c) misses++;
            else if (c.sure && auto && applyCand(g, c, r.need)) { r.done = 'ok'; appliedN++; saveSoon(); }
            addRow(r);
            await sleep(n % 5 === 0 ? 400 : 150);
        }
        busy = false; saveNow();
        endNote = stopFlag ? 'Остановлено' : 'Готово';
        if (!stopFlag) { const b = $('gib-bar'); if (b) b.style.width = '100%'; }
        paintChips(); btns(); counter();
    }
    function openB() {
        const m = bmodal(); m.classList.remove('hidden');
        if (!busy) {
            rows = []; misses = 0; appliedN = 0; endNote = '';
            $('gib-list').innerHTML = ''; $('gib-auto').checked = prefs().auto;
            paintChips(); idle();
        }
    }
    function closeB() { const m = $('gib-modal'); if (m) m.classList.add('hidden'); saveNow(); try { renderAll(); } catch (_) {} }

    function addBtn() {
        const cov = $('gcv-btn'), anchor = cov || $('steam-sync-btn') || $('game-view-btn'); if (!anchor) return;
        let b = $('gib-btn');
        if (!b) {
            b = document.createElement('button');
            b.id = 'gib-btn'; b.type = 'button'; b.className = anchor.className; b.textContent = '🔎 Данные игр';
            b.title = 'Найти разработчика, издателя и год для игр, где они не заполнены'; b.onclick = openB;
        }
        if (cov) { if (cov.nextElementSibling !== b) cov.insertAdjacentElement('afterend', b); }
        else if (b.nextElementSibling !== anchor) anchor.insertAdjacentElement('beforebegin', b);
    }
    function initBulk() {
        addBtn();
        if (typeof renderAll === 'function') {
            const base = renderAll;
            renderAll = function () { const r = base.apply(this, arguments); try { addBtn(); } catch (_) {} return r; };
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(initBulk, 50), { once: true });
    window.MirvelGameInfo = { open: openB, missing: () => todo().length };

    /* ---------- кнопка в форме ---------- */
    function mount() {
        if ($('gi-find')) return true;
        const dev = $('game-developer'); if (!dev || !dev.parentElement) return false;
        const b = document.createElement('button');
        b.id = 'gi-find'; b.type = 'button'; b.className = 'gi-btn';
        b.textContent = '🔎 Найти разработчика, издателя и год'; b.title = 'Ищет игру в Steam / Wikidata / RAWG и подставляет данные в форму';
        b.onclick = open;
        dev.parentElement.appendChild(b);   // внутрь строки «Разработчик / Издатель»: 39-game-editor.js переносит строку целиком, и кнопка едет вместе с ней
        return true;
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => { if (!mount()) { let n = 0; const t = setInterval(() => { if (mount() || ++n > 20) clearInterval(t); }, 500); } }, 0), { once: true });

    const css = document.createElement('style');
    css.textContent = `
    .gi-btn{grid-column:1/-1;justify-self:start;padding:7px 12px;border-radius:11px;border:1px solid rgba(34,211,238,.35);background:rgba(34,211,238,.1);color:#a5f3fc;font-size:12px;font-weight:800;cursor:pointer;transition:background .2s}
    .gi-btn:hover{background:rgba(34,211,238,.2)}
    #gi-pick{position:fixed;inset:0;z-index:330;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gi-pick.hidden{display:none}
    #gi-pick .gi-box{width:100%;max-width:560px;max-height:90vh;overflow:auto;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb}
    #gi-pick h3{display:flex;justify-content:space-between;align-items:center;margin:0 0 4px;font-size:1.2rem;font-weight:900;color:#fff}
    #gi-pick h3 button{color:#9ca3af;font-size:18px;background:none;border:0;cursor:pointer}
    #gi-pick .gi-hint{font-size:12px;color:#6b7280;margin:0 0 10px}
    #gi-pick .gi-man{display:flex;gap:6px}
    #gi-pick .gi-man input{flex:1;min-width:0;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
    #gi-pick .gi-go{padding:9px 14px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;border:0}
    #gi-pick .gi-st{font-size:12px;color:#9ca3af;margin:8px 0;min-height:18px}
    #gi-pick .gi-list{display:flex;flex-direction:column;gap:6px}
    #gi-pick .gi-row{display:block;text-align:left;width:100%;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb;transition:background .15s,border-color .15s}
    #gi-pick .gi-row:hover{background:rgba(34,211,238,.1);border-color:rgba(34,211,238,.45)}
    #gi-pick .gi-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    #gi-pick .gi-top b{font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #gi-pick .gi-top em{font-style:normal;font-size:10px;font-weight:800;color:#67e8f9;flex:0 0 auto;text-transform:uppercase;letter-spacing:.05em}
    #gi-pick .gi-sub{display:block;margin-top:3px;font-size:12px;color:#9ca3af}
    /* массовый поиск */
    #gib-btn{background:rgba(167,139,250,.14);color:#ddd6fe;border:1px solid rgba(167,139,250,.4)}
    #gib-modal{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #gib-modal.hidden{display:none}
    #gib-modal .gib-box{width:100%;max-width:720px;max-height:92vh;display:flex;flex-direction:column;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:20px;color:#e5e7eb}
    #gib-modal h3{font-size:1.25rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px}
    #gib-modal h3 button{color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer;background:none;border:0}
    #gib-modal .gib-s{font-size:12px;color:#6b7280;margin:0 0 12px}
    #gib-modal .gib-t{font-size:10px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#a78bfa;margin-bottom:6px}
    #gib-modal .gib-chips{display:flex;flex-wrap:wrap;gap:8px}
    #gib-modal .gib-chip{position:relative;display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);color:#cbd5e1;font-size:13px;font-weight:700;cursor:pointer;user-select:none;transition:background .15s,border-color .15s,color .15s}
    #gib-modal .gib-chip:hover:not(.dis){background:rgba(255,255,255,.1);color:#fff}
    #gib-modal .gib-chip.on{background:rgba(34,211,238,.16);border-color:rgba(34,211,238,.55);color:#fff}
    #gib-modal .gib-chip.on::before{content:'✓';font-size:11px;font-weight:900;color:#67e8f9}
    #gib-modal .gib-chip.dis{opacity:.55;cursor:default}
    #gib-modal .gib-chip input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
    #gib-modal .gib-chip small{font-size:10px;font-weight:800;color:#9ca3af;padding:1px 7px;border-radius:99px;background:rgba(0,0,0,.35)}
    #gib-modal .gib-chip:has(input:focus-visible){outline:2px solid #22d3ee;outline-offset:2px}
    #gib-modal .gib-auto{display:flex;align-items:center;gap:12px;margin:12px 0 4px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);cursor:pointer}
    #gib-modal .gib-auto span{font-size:13px;font-weight:700;color:#fff}
    #gib-modal .gib-auto small{display:block;font-size:11px;font-weight:500;color:#6b7280;margin-top:1px}
    #gib-modal .gib-auto input{appearance:none;-webkit-appearance:none;flex:0 0 auto;order:2;margin-left:auto;width:42px;height:24px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:background .2s}
    #gib-modal .gib-auto input::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
    #gib-modal .gib-auto input:checked{background:var(--theme-btn,#8b5cf6)}
    #gib-modal .gib-auto input:checked::after{transform:translateX(18px)}
    #gib-modal .gib-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;margin:12px 0 6px}
    #gib-modal .gib-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#06b6d4);transition:width .25s}
    #gib-modal .gib-st{font-size:12px;color:#9ca3af;min-height:18px}
    #gib-modal .gib-btns{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
    .gib-b{padding:9px 14px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.08);color:#e5e7eb;border:1px solid rgba(255,255,255,.1)}
    .gib-b:hover{background:rgba(255,255,255,.16)}
    .gib-b.go{background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;border:0}
    .gib-b.ok{background:rgba(52,211,153,.2);color:#6ee7b7;border-color:rgba(52,211,153,.4)}
    .gib-b[disabled]{opacity:.45;pointer-events:none}
    #gib-list{overflow:auto;display:flex;flex-direction:column;gap:8px;min-height:0;flex:1 1 auto}
    #gib-list > *{flex:0 0 auto}
    .gib-row{padding:11px 13px;border-radius:16px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.07)}
    .gib-row.done{opacity:.55}
    .gib-in b{display:block;font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-in small{display:block;font-size:11px;color:#9ca3af;margin:2px 0}
    .gib-in small em{font-style:normal;color:#fbbf24}
    .gib-in .gib-pl{margin-bottom:4px}
    .gib-vals{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 8px}
    .gib-vals span{max-width:100%;padding:3px 9px;border-radius:9px;font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-vals .ok{background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.3);color:#a5f3fc}
    .gib-vals .no{background:rgba(255,255,255,.04);border:1px dashed rgba(255,255,255,.14);color:#6b7280}
    .gib-act{display:flex;flex-wrap:wrap;gap:6px}
    .gib-man{display:flex;gap:6px;margin-top:8px}
    .gib-man input{flex:1;min-width:0;background:#0d0d14;color:#e5e7eb;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13px}
    .gib-picks{display:flex;flex-direction:column;gap:6px;margin-top:8px}
    .gib-pk{display:block;text-align:left;width:100%;padding:9px 11px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb;transition:background .15s,border-color .15s}
    .gib-pk:hover{background:rgba(34,211,238,.1);border-color:rgba(34,211,238,.45)}
    .gib-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    .gib-top b{font-size:13px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .gib-top em{font-style:normal;font-size:10px;font-weight:800;color:#67e8f9;flex:0 0 auto;text-transform:uppercase;letter-spacing:.05em}
    .gib-sub{display:block;margin-top:2px;font-size:12px;color:#9ca3af}
    .gib-picks .gib-st{font-size:12px;color:#9ca3af}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 82-game-info.js', err); }

;/* 83-profile.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const arr = k => Array.isArray(data[k]) ? data[k] : [];
    const nf = n => { try { return Number(n).toLocaleString('ru-RU'); } catch (_) { return String(n); } };
    const XP_PER_LVL = 500;

    /* ---------- значки ---------- */
    const TIER_NAMES = ['', 'Бронза', 'Серебро', 'Золото', 'Платина'], ROMAN = ['', 'I', 'II', 'III', 'IV'];
    const hoursOf = () => arr('games').reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const BADGES = [
        { id: 'games',  ico: '🎮', t: 'Коллекционер игр',     u: 'игр',          tiers: [10, 25, 50, 100],   val: () => arr('games').length },
        { id: 'vinyl',  ico: '💽', t: 'Виниломан',            u: 'пластинок',    tiers: [5, 15, 30, 60],     val: () => arr('vinyls').length },
        { id: 'cd',     ico: '💿', t: 'CD-коллекционер',      u: 'дисков',       tiers: [10, 30, 60, 100],   val: () => arr('cds').length },
        { id: 'stuff',  ico: '📦', t: 'Хранитель вещей',      u: 'предметов',    tiers: [3, 10, 25, 50],     val: () => arr('stuff').length },
        { id: 'perf',   ico: '🏆', t: 'Перфекционист',        u: 'игр на 100%',  tiers: [1, 5, 10, 25],      val: () => arr('games').filter(g => Number(g.trophyTotal) > 0 && Number(g.trophyDone) >= Number(g.trophyTotal)).length },
        { id: 'done',   ico: '🏁', t: 'Финишер',              u: 'пройдено',     tiers: [5, 15, 30, 60],     val: () => arr('games').filter(g => g.status === 'completed').length },
        { id: 'hours',  ico: '⏱️', t: 'Марафонец',            u: 'часов',        tiers: [100, 500, 1000, 2500], val: () => Math.floor(hoursOf()) },
        { id: 'ach',    ico: '🎖️', t: 'Охотник за ачивками',  u: 'ачивок',       tiers: [10, 25, 50, 100],   val: () => arr('unlockedAchievements').length },
        { id: 'critic', ico: '⭐', t: 'Критик',               u: 'оценок',       tiers: [10, 30, 75, 150],   val: () => [].concat(arr('cds'), arr('vinyls'), arr('games')).filter(i => (Number(i.rating) || 0) > 0).length },
        { id: 'wish',   ico: '🎁', t: 'Мечтатель',            u: 'желаний',      tiers: [5, 15, 30, 60],     val: () => arr('wishlists').length },
        { id: 'vet',    ico: '🕰️', t: 'Ветеран хаба',         u: 'дней',         tiers: [30, 180, 365, 730], val: () => {
            const now = Date.now(); let min = 0;
            [].concat(arr('cds'), arr('vinyls'), arr('games'), arr('stuff'), arr('wishlists')).forEach(i => { const id = Number(i.id); if (id > 1.2e12 && id <= now && (!min || id < min)) min = id; });
            return min ? Math.floor((now - min) / 86400000) : 0;
        } }
    ];
    const DESC = {
        games: 'Все игры, добавленные в твою коллекцию.', vinyl: 'Пластинки на твоей полке.', cd: 'Компакт-диски в коллекции.',
        stuff: 'Предметы из раздела «Вещи».', perf: 'Игры, где собраны все достижения — 100%.', done: 'Игры со статусом «Пройдено».',
        hours: 'Сумма часов во всех твоих играх.', ach: 'Открытые достижения хаба.', critic: 'Релизы и игры, которым ты поставил оценку.',
        wish: 'Позиции в списке желаемого.', vet: 'Дней с первой добавленной позиции в хаб.'
    };
    function badgeState(b) {
        const v = Math.max(0, Number(b.val()) || 0);
        let tier = 0; b.tiers.forEach((r, i) => { if (v >= r) tier = i + 1; });
        const next = tier < 4 ? b.tiers[tier] : null, prev = tier > 0 ? b.tiers[tier - 1] : 0;
        return { b, v, tier, next, pct: next ? Math.max(0, Math.min(100, Math.round((v - prev) / (next - prev) * 100))) : 100 };
    }
    const states = () => BADGES.map(badgeState);

    /* ---------- рамки и фоны (открываются за уровни) ---------- */
    const FRAMES = [
        { id: 'plain',   t: 'Простая',  lvl: 1 },
        { id: 'neon',    t: 'Неон',     lvl: 2 },
        { id: 'gold',    t: 'Золото',   lvl: 4 },
        { id: 'aurora',  t: 'Аврора',   lvl: 6 },
        { id: 'fire',    t: 'Огонь',    lvl: 9 },
        { id: 'rainbow', t: 'Радуга',   lvl: 12 }
    ];
    const BGS = [
        { id: 'classic', t: 'Классика', lvl: 1 },
        { id: 'space',   t: 'Космос',   lvl: 1 },
        { id: 'sunset',  t: 'Закат',    lvl: 3 },
        { id: 'ocean',   t: 'Океан',    lvl: 5 },
        { id: 'matrix',  t: 'Матрица',  lvl: 7 },
        { id: 'sakura',  t: 'Сакура',   lvl: 10 },
        { id: 'goldbg',  t: 'Золотой час', lvl: 14 }
    ];
    const level = () => Math.floor((Number(data.xp) || 0) / XP_PER_LVL) + 1;
    const sp = () => (data.sprofile && typeof data.sprofile === 'object' && !Array.isArray(data.sprofile)) ? data.sprofile : (data.sprofile = {});
    const pickOk = (list, id, lvl) => { const x = list.find(f => f.id === id); return x && x.lvl <= lvl ? x.id : list[0].id; };
    const lvlColor = l => ['spl0', 'spl1', 'spl2', 'spl3', 'spl4', 'spl5'][Math.min(5, Math.floor((l - 1) / 5))];

    /* ---------- «открылось новое» (тихо при первом запуске) ---------- */
    function announce(lvl, st) {
        const p = sp(); let dirty = false;
        if (typeof p.seenLvl !== 'number') { p.seenLvl = lvl; dirty = true; }
        else if (lvl > p.seenLvl) {
            const got = FRAMES.filter(f => f.lvl > p.seenLvl && f.lvl <= lvl).map(f => '🖼️ рамка «' + f.t + '»')
                .concat(BGS.filter(f => f.lvl > p.seenLvl && f.lvl <= lvl).map(f => '🎨 фон «' + f.t + '»'));
            toast(`⬆️ Уровень ${lvl}!` + (got.length ? ' Открыто: ' + got.join(', ') : ''), 'success');
            p.seenLvl = lvl; dirty = true;
        }
        if (!p.tiers || typeof p.tiers !== 'object') { p.tiers = {}; st.forEach(s => { p.tiers[s.b.id] = s.tier; }); dirty = true; }
        else st.forEach(s => {
            const was = p.tiers[s.b.id];
            if (typeof was !== 'number') { p.tiers[s.b.id] = s.tier; dirty = true; }
            else if (s.tier > was) { toast(`${s.b.ico} Значок «${s.b.t}» — ${TIER_NAMES[s.tier]}!`, 'success'); p.tiers[s.b.id] = s.tier; dirty = true; }
        });
        if (dirty) { try { persistData(); } catch (_) {} }
    }

/* ---------- профиль внутри приветствия ---------- */
    function host() {
        const ban = $('greeting-banner'); if (!ban) return null;
        let b = $('home-sprofile');
        if (!b) {
            b = document.createElement('div'); b.id = 'home-sprofile'; b.className = 'spf';
            try { if (data.pageView && data.pageView.home && data.pageView.home.hide && data.pageView.home.hide.sprofile) b.setAttribute('data-mh-hidden', ''); } catch (_) {}
        }
        if (b.parentElement !== ban) ban.appendChild(b);          // всегда последний ребёнок приветствия — нижняя полоса панели
        return b;
    }
    function featured(st) {
        const earned = st.filter(s => s.tier > 0), p = sp();
        if (Array.isArray(p.feat)) { const out = p.feat.map(id => earned.find(s => s.b.id === id)).filter(Boolean).slice(0, 5); return out; }
        return earned.slice().sort((a, b) => b.tier - a.tier || b.v - a.v).slice(0, 5);
    }
    const badgeEl = (s, cls = '') => `<div class="spf-b spt${s.tier} ${cls}" tabindex="0" data-spf-tip="${s.b.id}" aria-label="${E(s.b.t)} — ${TIER_NAMES[s.tier]} (${nf(s.v)} ${E(s.b.u)})"><span>${s.b.ico}</span><i>${ROMAN[s.tier]}</i></div>`;
    function nextUnlock(lvl) {
        return FRAMES.map(f => ({ n: '🖼️ рамка «' + f.t + '»', l: f.lvl })).concat(BGS.map(f => ({ n: '🎨 фон «' + f.t + '»', l: f.lvl }))).filter(x => x.l > lvl).sort((a, b) => a.l - b.l)[0];
    }
    function render() {
        const b = host(); if (!b) return;
        if (!b.isConnected || !($('home') && $('home').getClientRects().length)) return;
        const ban = $('greeting-banner');
        const lvl = level(), st = states(), p = sp();
        if (tipFor && !tipFor.isConnected) tipHide();
        announce(lvl, st);
        const frame = pickOk(FRAMES, p.frame, lvl), bg = pickOk(BGS, p.bg, lvl);
        const name = data.name || 'Коллекционер';
        const feat = featured(st), slots = [];
        for (let i = 0; i < 5; i++) slots.push(feat[i] ? badgeEl(feat[i]) : `<div class="spf-b empty" data-spf="edit" data-spf-tip="empty" aria-label="Выбрать значки">＋</div>`);
        let ach = '—'; try { const as = getAchievementStats(); ach = `${as.count}<small>/${as.total}</small>`; }   /* то же число, что на странице «Достижения» (ступени считаются отдельно) */ catch (_) { ach = String(arr('unlockedAchievements').length); }

        let gach = '—'; try { const g = window.mhGameAchTotals ? window.mhGameAchTotals() : null; if (g) gach = `${nf(g.done)}<small>/${nf(g.total)}</small>`; } catch (_) {}
        /* фон профиля — слой под приветствием */
        let bgl = $('spf-bgl');
        if (!bgl) { bgl = document.createElement('div'); bgl.id = 'spf-bgl'; bgl.setAttribute('aria-hidden', 'true'); const bb = $('banner-bg'); bb ? bb.insertAdjacentElement('afterend', bgl) : ban.insertBefore(bgl, ban.firstChild); }
        bgl.className = 'spf-bgl spf-bg-' + bg;

        /* аватар с рамкой и уровнем — вместо простого аватара справа */
        const col = $('main-avatar') && $('main-avatar').parentElement;
        let ava = $('spf-ava');
        if (!ava && col) { ava = document.createElement('div'); ava.id = 'spf-ava'; col.insertBefore(ava, col.firstChild); }
        if (ava) {
            ava.className = 'spf-ava spf-fr-' + frame;
            ava.innerHTML = `<span class="spf-img"></span><span class="spf-lvl ${lvlColor(lvl)}" tabindex="0" data-spf-tip="level" aria-label="Уровень ${lvl}">${lvl}</span>`;
            const holder = ava.querySelector('.spf-img');
            if (data.avatar) { const im = document.createElement('img'); im.alt = ''; im.src = data.avatar; holder.replaceWith(im); im.className = 'spf-img'; }
            else holder.textContent = (name.trim()[0] || '?').toUpperCase();
        }

        const html = `<div class="spf-strip">
            <div class="spf-showw"><span class="spf-cap">Витрина значков</span><div class="spf-show">${slots.join('')}</div></div>
            <div class="spf-right">
                <div class="spf-stats">
                    <div><b>${nf(arr('games').length)}</b><span>игр</span></div>
                    <div><b>${nf(Math.round(hoursOf()))}</b><span>часов</span></div>
                    <div><b>${ach}</b><span>ачивок сайта</span></div>
                    <div><b>${gach}</b><span>ачивок игр</span></div>
                    <div><b>${st.filter(s => s.tier > 0).length}</b><span>значков</span></div>
                </div>
                <button type="button" class="spf-edit" data-spf="edit">✏️ Оформить</button>
            </div>
        </div>`;
        if (b.__spfHtml !== html) { b.innerHTML = html; b.__spfHtml = html; }   // не пересобираем значки, пока ничего не изменилось — наведённый значок и его подсказка не «моргают»
    }

    
    /* ---------- окно «Оформить» ---------- */
    function closeM() { const m = $('spf-ov'); if (m) m.remove(); }
    function openM() {
        closeM();
        const m = document.createElement('div'); m.id = 'spf-ov'; m.className = 'spf-ov'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) closeM(); });
        paintM();
    }
    function paintM() {
        const m = $('spf-ov'); if (!m) return;
        const lvl = level(), st = states(), p = sp(), top = m.querySelector('.spf-box'), keep = top ? top.scrollTop : 0;
        const feat = Array.isArray(p.feat) ? p.feat : featured(st).map(s => s.b.id);
        const frame = pickOk(FRAMES, p.frame, lvl), bg = pickOk(BGS, p.bg, lvl);
        const tile = s => {
            const on = feat.indexOf(s.b.id), earned = s.tier > 0;
            return `<button type="button" class="spf-bt${earned ? '' : ' off'}${on >= 0 ? ' on' : ''}" ${earned ? `data-spf-feat="${s.b.id}"` : 'disabled'}>
                <span class="spf-bi spt${s.tier}"><span>${s.b.ico}</span>${s.tier ? `<i>${ROMAN[s.tier]}</i>` : ''}</span>
                <span class="spf-bx"><b>${E(s.b.t)}</b><small>${s.tier ? TIER_NAMES[s.tier] + ' · ' : 'Не получен · '}${nf(s.v)}${s.next ? ' / ' + nf(s.next) : ''} ${E(s.b.u)}</small>
                <span class="spf-bar"><i style="width:${s.pct}%"></i></span></span>
                ${on >= 0 ? `<em class="spf-pin">${on + 1}</em>` : ''}</button>`;
        };
        const opt = (list, cur, kind) => list.map(x => {
            const lock = x.lvl > lvl;
            return `<button type="button" class="spf-op${cur === x.id ? ' on' : ''}${lock ? ' lock' : ''}" ${lock ? 'disabled' : `data-spf-${kind}="${x.id}"`}>
                ${kind === 'frame' ? `<span class="spf-ava spf-fr-${x.id} mini"><span class="spf-img">🎧</span></span>` : `<span class="spf-sw spf-bg-${x.id}"></span>`}
                <b>${E(x.t)}</b><small>${lock ? '🔒 уровень ' + x.lvl : 'доступно'}</small></button>`;
        }).join('');
        m.innerHTML = `<div class="spf-box">
            <button type="button" class="spf-x" data-spf="close" aria-label="Закрыть">✕</button>
            <h3>🪪 Оформление профиля</h3>
            <p class="spf-sub">Твой уровень — ${lvl}. Новые рамки и фоны открываются с ростом уровня (XP дают ачивки).</p>
            <h4>Витрина значков <small>выбрано ${feat.filter(id => st.some(s => s.b.id === id && s.tier > 0)).length} из 5</small></h4>
            <div class="spf-bgrid">${st.map(tile).join('')}</div>
            <h4>Рамка аватара</h4><div class="spf-ogrid">${opt(FRAMES, frame, 'frame')}</div>
            <h4>Фон профиля</h4><div class="spf-ogrid">${opt(BGS, bg, 'bg')}</div>
        </div>`;
        const nb = m.querySelector('.spf-box'); if (nb) nb.scrollTop = keep;
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('spf-ov')) closeM(); });
    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('[data-spf],[data-spf-feat],[data-spf-frame],[data-spf-bg]'); if (!t) return;
        const p = sp();
        if (t.dataset.spf === 'edit') return void openM();
        if (t.dataset.spf === 'close') return void closeM();
        if (t.dataset.spfFeat) {
            const st = states(), cur = (Array.isArray(p.feat) ? p.feat : featured(st).map(s => s.b.id)).filter(id => st.some(s => s.b.id === id && s.tier > 0));
            const i = cur.indexOf(t.dataset.spfFeat);
            if (i >= 0) cur.splice(i, 1); else if (cur.length >= 5) { toast('В витрине максимум 5 значков — сними один', 'error'); return; } else cur.push(t.dataset.spfFeat);
            p.feat = cur;
        } else if (t.dataset.spfFrame) p.frame = t.dataset.spfFrame;
        else if (t.dataset.spfBg) p.bg = t.dataset.spfBg;
        else return;
        try { persistData(); } catch (_) {}
        paintM(); render();
    });

    /* ---------- своя подсказка у значков (вместо системной title) ---------- */
    let tipEl = null, tipFor = null, tipT = 0;
    function tipHtml(id) {
        if (id === 'empty') return { tier: 0, html: '<div class="spf-tp-simple">＋ Выбрать значки для витрины</div>' };
        if (id === 'level') {
            const lvl = level(), xp = (Number(data.xp) || 0) % XP_PER_LVL, nu = nextUnlock(lvl), pct = Math.round(xp / XP_PER_LVL * 100);
            return { tier: 3, html: `<div class="spf-tp-head"><span class="spf-tp-ico spf-tp-lv">${lvl}</span><div class="spf-tp-t"><b>Уровень ${lvl}</b><em>Профиль</em></div></div>
                <div class="spf-tp-val"><b>${xp}</b> / ${XP_PER_LVL} XP</div>
                <div class="spf-tp-bar"><i style="width:${pct}%"></i></div>
                <div class="spf-tp-next"><span>Ещё <b>${XP_PER_LVL - xp}</b> XP до уровня ${lvl + 1}</span></div>
                ${nu ? `<div class="spf-tp-unl">Дальше: ${E(nu.n)}<br><span>на уровне ${nu.l}</span></div>` : '<div class="spf-tp-max">✨ Всё оформление открыто</div>'}` };
        }
        const s = states().find(x => x.b.id === id); if (!s) return null;
        const left = s.next ? Math.max(0, s.next - s.v) : 0;
        const ladder = s.b.tiers.map((th, i) => {
            const n = i + 1, cls = n <= s.tier ? 'done' : (n === s.tier + 1 ? 'cur' : '');
            return `<div class="spf-lad spt${n} ${cls}"><span class="spf-lad-dot">${n <= s.tier ? '✓' : ROMAN[n]}</span><b>${nf(th)}</b><small>${TIER_NAMES[n]}</small></div>`;
        }).join('');
        const nextLine = s.next
            ? `<div class="spf-tp-bar"><i style="width:${s.pct}%"></i></div><div class="spf-tp-next"><span>Ещё <b>${nf(left)}</b> до «${TIER_NAMES[s.tier + 1]}»</span><span>${nf(s.v)} / ${nf(s.next)}</span></div>`
            : '<div class="spf-tp-max">✨ Максимальная ступень — так держать!</div>';
        return { tier: s.tier, html: `<div class="spf-tp-head"><span class="spf-tp-ico">${s.b.ico}</span><div class="spf-tp-t"><b>${E(s.b.t)}</b><em>${TIER_NAMES[s.tier] || 'Не получен'} ${ROMAN[s.tier]}</em></div></div>
            ${DESC[s.b.id] ? `<div class="spf-tp-d">${E(DESC[s.b.id])}</div>` : ''}
            <div class="spf-tp-val"><b>${nf(s.v)}</b> ${E(s.b.u)}</div>
            <div class="spf-ladder">${ladder}</div>${nextLine}` };
    }
    function tipShow(target) {
        const t = tipHtml(target.dataset.spfTip); if (!t) return;
        if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'spf-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
        tipFor = target;
        tipEl.className = 'spt' + t.tier; tipEl.innerHTML = t.html;
        tipEl.style.left = '0px'; tipEl.style.top = '0px';
        const r = target.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
        const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
        let top = r.top - h - 12, below = false;
        if (top < 8) { top = r.bottom + 12; below = true; }
        tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
        tipEl.style.setProperty('--ax', Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)) + 'px');
        if (below) tipEl.classList.add('is-below');
        requestAnimationFrame(() => { if (tipEl && tipFor === target) tipEl.classList.add('is-in'); });
    }
    function tipHide() { clearTimeout(tipT); tipFor = null; if (tipEl) tipEl.classList.remove('is-in'); }
    document.addEventListener('mouseover', e => {
        const t = e.target.closest && e.target.closest('[data-spf-tip]');      // без проверки (hover:hover): на сенсорных ноутбуках и в удалённом столе она даёт «нет», и подсказка не показывалась
        if (t === tipFor) return;
        tipHide(); if (t) tipShow(t);
    }, { passive: true });
    document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-spf-tip]'); if (t) { tipHide(); tipShow(t); } });
    document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-spf-tip]')) tipHide(); });
    document.addEventListener('pointerdown', e => {            // на телефоне подсказка показывается по нажатию и сама гаснет
        if (e.pointerType !== 'touch') return;
        const t = e.target.closest && e.target.closest('[data-spf-tip]:not(.empty)');
        if (!t) return void tipHide();
        tipHide(); tipShow(t); tipT = setTimeout(tipHide, 2800);
    }, { passive: true });
    ['wheel', 'keydown'].forEach(ev => document.addEventListener(ev, tipHide, { passive: true, capture: true }));
    /* скролл гасит подсказку только когда прокручивается сама страница: внутренние ленты (бегущая «Любимое», карусели) скроллятся постоянно и раньше убирали подсказку сразу после появления */
    document.addEventListener('scroll', e => { const t = e.target; if (t === document || t === document.documentElement || t === document.body || (t && t.id === 'main')) tipHide(); }, { passive: true, capture: true });

    /* ---------- подключение к перерисовке сайта ---------- */
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); try { render(); } catch (e) { console.warn('[MIRVEL] профиль:', e && e.message); } return r; };
    }
    document.addEventListener('mirvel-ready', () => { try { host(); render(); } catch (_) {} });
    try { host(); } catch (_) {}
    window.mhProfile = { render, badges: states, level };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* v21.12: профиль — нижняя полоса приветствия (одна панель) */
    @media(min-width:768px){#greeting-banner:has(#home-sprofile:not([data-mh-hidden])){display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:stretch;column-gap:1.5rem;row-gap:22px}}
    .spf{position:relative;z-index:10;flex:0 0 100%;width:100%;grid-column:1/-1;margin:0}
    .spf-strip{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px 32px;padding-top:20px;border:0 solid transparent;border-top-width:1px;border-image:linear-gradient(90deg,transparent,rgba(255,255,255,.18),rgba(var(--theme-rgb,139,92,246),.4),rgba(255,255,255,.18),transparent) 1}
    .spf-cap{display:block;margin-bottom:8px;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#94a3b8}
    .spf-right{display:flex;flex-wrap:wrap;align-items:center;gap:14px 26px}
    .spf-lvl{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 8px;border-radius:999px;font-weight:900;font-size:14px;color:#fff;border:2px solid var(--c);box-shadow:0 0 12px -2px var(--c);background:rgba(8,8,14,.85);cursor:default}
    .spf-lvl.spl0{--c:#94a3b8}.spf-lvl.spl1{--c:#34d399}.spf-lvl.spl2{--c:#60a5fa}.spf-lvl.spl3{--c:#a78bfa}.spf-lvl.spl4{--c:#facc15}.spf-lvl.spl5{--c:#f472b6}
    .spf-bar{flex:1 1 auto;height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}
    .spf-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a855f7,#ec4899,#22d3ee)}
    .spf-show{display:flex;gap:10px;flex-wrap:wrap}
    .spf-b{position:relative;width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:24px;background:rgba(0,0,0,.35);border:2px solid var(--tc,rgba(255,255,255,.14));cursor:default;transition:transform .22s cubic-bezier(.34,1.56,.64,1),box-shadow .2s,background .2s}
    .spf-b:not(.empty):hover{transform:translateY(-4px) scale(1.09);background:rgba(0,0,0,.5);box-shadow:0 10px 22px -8px var(--tc),0 0 18px -4px var(--tc)}
    .spf-b i,.spf-bi i{position:absolute;right:-5px;bottom:-6px;font:900 9px Inter,sans-serif;font-style:normal;padding:1px 5px;border-radius:99px;background:var(--tc);color:#111}
    .spf-b.empty{cursor:pointer;border-style:dashed;color:#64748b;font-size:20px;font-weight:700}.spf-b.empty:hover{color:#fff;border-color:#a78bfa}
    .spt1{--tc:#cd7f32}.spt2{--tc:#c0c7d1}.spt3{--tc:#facc15}.spt4{--tc:#67e8f9}
    .spf-b.spt4,.spf-bi.spt4{box-shadow:0 0 14px -2px #67e8f9}
    .spf-stats{display:flex;gap:10px 26px;flex:0 0 auto}
    .spf-stats div{text-align:center}.spf-stats b{display:block;font-size:20px;font-weight:900;color:#fff;line-height:1.1}.spf-stats b small{font-size:12px;color:#94a3b8}
    .spf-stats span{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;font-weight:800}
    .spf-edit{padding:8px 13px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.35);color:#e5e7eb;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;transition:background .2s,transform .2s}
    .spf-edit:hover{background:rgba(255,255,255,.16);transform:translateY(-1px)}
    /* фон профиля — слой под содержимым приветствия */
    .spf-bgl{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.55}
    .spf-bgl::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,8,14,.55),rgba(8,8,14,.15))}
    .spf-bgl.spf-bg-classic{display:none}
    #spf-ava{display:none}
    @media(min-width:768px){#greeting-banner:has(#home-sprofile:not([data-mh-hidden])) #main-avatar{display:none!important}#greeting-banner:has(#home-sprofile:not([data-mh-hidden])) #spf-ava{display:block}}
    /* аватар и рамки */
    .spf-ava{position:relative;flex:0 0 auto;width:96px;height:96px;border-radius:50%;padding:6px}
    .spf-ava>.spf-lvl{position:absolute;right:-6px;bottom:-4px;z-index:3}
    .spf-ava::before{content:'';position:absolute;inset:0;border-radius:50%;background:var(--ring,rgba(255,255,255,.2))}
    .spf-ava .spf-img{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;object-fit:cover;background:#151521;font-size:38px;font-weight:900;color:#c4b5fd}
    .spf-fr-plain{--ring:rgba(255,255,255,.22)}
    .spf-fr-neon{--ring:linear-gradient(135deg,#a855f7,#22d3ee)}.spf-fr-neon::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 18px 1px rgba(168,85,247,.6);pointer-events:none}
    .spf-fr-gold{--ring:linear-gradient(135deg,#fde68a,#d97706 45%,#fef3c7 60%,#b45309)}.spf-fr-gold::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 18px 1px rgba(250,204,21,.45);pointer-events:none}
    .spf-fr-aurora::before{background:conic-gradient(from 0deg,#34d399,#22d3ee,#818cf8,#c084fc,#34d399);animation:spfSpin 7s linear infinite}
    .spf-fr-fire::before{background:conic-gradient(from 0deg,#fde047,#f97316,#dc2626,#f97316,#fde047);animation:spfSpin 4s linear infinite}
    .spf-fr-fire::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 22px 2px rgba(249,115,22,.55);pointer-events:none}
    .spf-fr-rainbow::before{background:conic-gradient(from 0deg,#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#6366f1,#d946ef,#ef4444);animation:spfSpin 5s linear infinite}
    @keyframes spfSpin{to{transform:rotate(360deg)}}
    @media(prefers-reduced-motion:reduce){.spf-ava::before{animation:none!important}}
    .spf-ava.mini{width:46px;height:46px;padding:3px}.spf-ava.mini .spf-img{font-size:18px}
    /* фоны */
    .spf-bg-classic{background:rgba(255,255,255,.04);backdrop-filter:blur(14px)}
    .spf-bg-space{background:radial-gradient(circle at 15% 20%,#4c1d95,transparent 55%),radial-gradient(circle at 85% 80%,#0e7490,transparent 55%),#0b0b16}
    .spf-bg-sunset{background:linear-gradient(120deg,#f97316,#db2777 55%,#6d28d9)}
    .spf-bg-ocean{background:linear-gradient(120deg,#0e7490,#2563eb 60%,#312e81)}
    .spf-bg-matrix{background:repeating-linear-gradient(0deg,rgba(34,197,94,.08) 0 2px,transparent 2px 6px),linear-gradient(120deg,#052e16,#022c22 60%,#000)}
    .spf-bg-sakura{background:linear-gradient(120deg,#be185d,#f472b6 55%,#fbcfe8)}
    .spf-bg-goldbg{background:linear-gradient(120deg,#78350f,#d97706 55%,#fde68a)}
    .spf-sw{display:block;width:100%;height:34px;border-radius:10px}
    /* окно */
    .spf-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.66);backdrop-filter:blur(6px)}
    .spf-box{position:relative;width:min(720px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:24px;border-radius:24px;background:#0f0f19;border:1px solid rgba(255,255,255,.12);color:#e5e7eb}
    .spf-box h3{margin:0;font-size:20px;font-weight:900;color:#fff}
    .spf-box h4{margin:20px 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:800;color:#a78bfa}.spf-box h4 small{color:#6b7280;text-transform:none;letter-spacing:0;font-weight:600;margin-left:6px}
    .spf-sub{margin:4px 0 0;font-size:12px;color:#9ca3af}
    .spf-x{position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:99px;border:0;background:rgba(255,255,255,.07);color:#9ca3af;cursor:pointer}.spf-x:hover{background:rgba(255,255,255,.16);color:#fff}
    .spf-bgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
    .spf-bt{position:relative;display:flex;gap:10px;align-items:center;text-align:left;padding:10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb}
    .spf-bt:hover:not(.off){border-color:#a78bfa}.spf-bt.on{background:rgba(139,92,246,.16);border-color:#8b5cf6}.spf-bt.off{opacity:.45;cursor:default}
    .spf-bi{position:relative;flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:rgba(0,0,0,.35);border:2px solid var(--tc,rgba(255,255,255,.14))}
    .spf-bx{flex:1 1 auto;min-width:0}.spf-bx b{display:block;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.spf-bx small{display:block;font-size:11px;color:#9ca3af;margin:1px 0 5px}
    .spf-bx .spf-bar{height:5px}
    .spf-pin{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:99px;background:#8b5cf6;color:#fff;font:900 11px Inter,sans-serif;font-style:normal;display:flex;align-items:center;justify-content:center}
    .spf-ogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
    .spf-op{display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 8px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb}
    .spf-op b{font-size:12px;color:#fff}.spf-op small{font-size:10px;color:#9ca3af}
    .spf-op:hover:not(.lock){border-color:#a78bfa}.spf-op.on{border-color:#22d3ee;background:rgba(34,211,238,.1)}.spf-op.lock{opacity:.45;cursor:default}
    @media(max-width:767px){.spf-strip{flex-direction:column;align-items:flex-start}.spf-right{width:100%;justify-content:space-between}.spf-stats{gap:10px 18px;flex-wrap:wrap}}
    /* подсказка значка */
    #spf-tip{position:fixed;z-index:9500;width:240px;padding:13px 15px 14px;border-radius:16px;background:rgba(14,14,24,.95);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.13);box-shadow:0 18px 40px -12px rgba(0,0,0,.85),0 0 26px -8px var(--tc,#8b5cf6);color:#e5e7eb;pointer-events:none;opacity:0;transform:translateY(6px) scale(.97);transition:opacity .16s ease,transform .22s cubic-bezier(.2,.9,.3,1.15)}
    #spf-tip.is-below{transform:translateY(-6px) scale(.97)}
    #spf-tip.is-in{opacity:1;transform:none}
    #spf-tip::before{content:'';position:absolute;left:16px;right:16px;top:0;height:2px;border-radius:0 0 4px 4px;background:var(--tc,#8b5cf6);opacity:.9}
    #spf-tip::after{content:'';position:absolute;left:var(--ax,50%);bottom:-6px;width:10px;height:10px;margin-left:-5px;background:#0e0e18;border-right:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);transform:rotate(45deg)}
    #spf-tip.is-below::after{bottom:auto;top:-6px;transform:rotate(225deg)}
    .spf-tp-head{display:flex;align-items:center;gap:11px}
    .spf-tp-ico{flex:0 0 auto;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:rgba(0,0,0,.4);border:2px solid var(--tc,rgba(255,255,255,.2));box-shadow:0 0 14px -3px var(--tc,transparent)}
    .spf-tp-t{min-width:0}.spf-tp-t b{display:block;font-size:14px;font-weight:900;color:#fff;line-height:1.2}
    .spf-tp-t em{display:inline-block;margin-top:3px;padding:1px 8px;border-radius:99px;font:900 10px Inter,sans-serif;font-style:normal;letter-spacing:.08em;text-transform:uppercase;color:#111;background:var(--tc,#94a3b8)}
    .spf-tp-val{margin-top:11px;font-size:12px;color:#9ca3af}.spf-tp-val b{font-size:20px;font-weight:900;color:#fff;margin-right:2px}
    .spf-tp-bar{height:5px;border-radius:99px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}.spf-tp-bar i{display:block;height:100%;border-radius:99px;background:var(--tc,#8b5cf6)}
    .spf-tp-next{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:11px;color:#9ca3af}.spf-tp-next b{color:#e5e7eb}.spf-tp-next span:last-child{font:700 10px ui-monospace,Menlo,Consolas,monospace;color:#6b7280}
    .spf-tp-max{margin-top:9px;font-size:11px;font-weight:800;color:var(--tc,#a78bfa)}
    .spf-tp-simple{font-size:12px;font-weight:700;color:#e5e7eb;text-align:center}
    #spf-tip{width:264px}
    .spf-tp-d{margin-top:10px;font-size:11.5px;line-height:1.4;color:#94a3b8}
    .spf-tp-val{margin-top:10px}
    .spf-ladder{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:12px 0 2px;padding:10px 6px 8px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);position:relative}
    .spf-lad{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;opacity:.5}
    .spf-lad:not(:last-child)::after{content:'';position:absolute;top:11px;left:calc(50% + 14px);right:calc(-50% + 14px);height:2px;border-radius:2px;background:rgba(255,255,255,.12)}
    .spf-lad.done:not(:last-child)::after{background:var(--tc)}
    .spf-lad.done,.spf-lad.cur{opacity:1}
    .spf-lad-dot{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:900 10px Inter,sans-serif;color:var(--tc);border:2px solid var(--tc);background:rgba(0,0,0,.4)}
    .spf-lad.done .spf-lad-dot{background:var(--tc);color:#111}
    .spf-lad.cur .spf-lad-dot{box-shadow:0 0 10px -1px var(--tc)}
    .spf-lad b{margin-top:3px;font-size:11px;font-weight:900;color:#fff}
    .spf-lad small{font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:800}
    .spf-tp-lv{font-size:17px;font-weight:900;color:#fff;--tc:#a78bfa}
    .spf-tp-unl{margin-top:10px;padding:8px 10px;border-radius:10px;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.22);font-size:11px;font-weight:700;color:#e5e7eb;line-height:1.35}.spf-tp-unl span{color:#a78bfa;font-weight:800}
    .spf-b:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}
    @media(prefers-reduced-motion:reduce){#spf-tip{transition:opacity .1s}}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 83-profile.js', err); }

;/* 84-activity.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const arr = k => Array.isArray(data[k]) ? data[k] : [];

    const KINDS = {
        cd:    { ico: '💿', t: 'CD',          go: 'cds' },
        vinyl: { ico: '💽', t: 'Винил',       go: 'vinyls' },
        game:  { ico: '🎮', t: 'Игры',        go: 'games' },
        stuff: { ico: '📦', t: 'Вещи',        go: 'stuff' },
        wish:  { ico: '🎁', t: 'Желаемое',    go: 'wishlists' },
        done:  { ico: '🏁', t: 'Прошёл',      go: 'games' },
        ach:   { ico: '🏆', t: 'Ачивки',      go: 'achievements' },
        gach:  { ico: '🎖️', t: 'Ачивки игр', go: 'achievements' }
    };
    const FIRST = 10, STEP = 20;
    let filter = 'all', shown = FIRST, lastHtml = '';
    try { const f = localStorage.getItem('mh_act_f'); if (f && KINDS[f]) filter = f; } catch (_) {}
    const isOn = () => data.activityOn !== false;

    /* ---------- сбор событий ---------- */
    const addedTs = it => { const id = Number(it && it.id); return id > 1.4e12 && id < Date.now() + 864e5 ? id : 0; };
    const q = t => '«' + E(t || 'Без названия') + '»';
    const dayStart = ts => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

    function achInfo(id) {
        try {
            if (typeof ACHIEVEMENTS_LIST === 'undefined') return null;
            for (const a of ACHIEVEMENTS_LIST) {
                if (a.id === id) return { ico: a.icon, name: a.title };
                if (a.isTiered && id.indexOf(a.id + '_') === 0) {
                    const i = Number(id.slice(a.id.length + 1)), t = a.tiers && a.tiers[i];
                    if (t) return { ico: a.icon, name: a.title + ' — ' + (t.label || 'ур. ' + (i + 1)) };
                }
            }
        } catch (_) {}
        return null;
    }

    function collect() {
        const ev = [];
        const push = (k, ts, verb, name, sub, ico, dateOnly) => { if (ts > 0) ev.push({ k, ts, verb, name, sub: sub || '', ico: ico || KINDS[k].ico, dateOnly: !!dateOnly }); };

        arr('cds').forEach(i => push('cd', addedTs(i), i.fromWish ? 'Купил CD' : 'Добавил CD', q(i.title), i.artist));
        arr('vinyls').forEach(i => push('vinyl', addedTs(i), i.fromWish ? 'Купил винил' : 'Добавил винил', q(i.title), i.artist));
        arr('stuff').forEach(i => push('stuff', addedTs(i), 'Добавил вещь', q(i.title || i.name), i.category));
        arr('wishlists').forEach(i => push('wish', addedTs(i), 'Добавил в желаемое', q(i.title || i.name), i.artist));

        const games = arr('games').filter(g => !g.hidden);
        games.forEach(g => {
            push('game', addedTs(g), 'Добавил игру', q(g.title), g.platform);
            if (g.status === 'completed' && /^\d{4}-\d{2}-\d{2}/.test(String(g.finishedAt || ''))) {
                const t = Date.parse(String(g.finishedAt).slice(0, 10) + 'T12:00:00'); if (t) push('done', t, 'Прошёл игру', q(g.title), g.platform, '', true);
            }
        });

        /* ачивки сайта */
        const dates = data.achievementDates && typeof data.achievementDates === 'object' ? data.achievementDates : {};
        Object.keys(dates).forEach(id => {
            const ts = Number(dates[id]); if (!(ts > 1.4e12)) return;
            const a = achInfo(id); if (!a) return;
            push('ach', ts, 'Получил ачивку', '«' + E(a.name) + '»', '', a.ico);
        });

        /* ачивки в играх — одна строка на игру за день */
        games.forEach(g => {
            const byDay = {};
            (Array.isArray(g.achList) ? g.achList : []).forEach(a => {
                const ts = Number(a && a.ts); if (!a || !a.done || !(ts > 1.4e12)) return;
                const d = dayStart(ts); (byDay[d] = byDay[d] || []).push(ts);
            });
            Object.keys(byDay).forEach(d => {
                const l = byDay[d], n = l.length;
                push('gach', Math.max.apply(null, l), n > 1 ? `+${n} ачивок в игре` : 'Ачивка в игре', q(g.title), g.platform);
            });
        });

        return ev.sort((a, b) => b.ts - a.ts);
    }

    /* ---------- отрисовка ---------- */
    const DAY = 864e5;
    function dayLabel(ts) {
        const today = dayStart(Date.now()), d = dayStart(ts);
        if (d === today) return 'Сегодня';
        if (d === today - DAY) return 'Вчера';
        const dt = new Date(ts), same = dt.getFullYear() === new Date().getFullYear();
        try { return dt.toLocaleDateString('ru-RU', same ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return dt.toDateString(); }
    }
    const timeOf = ts => { try { return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };

    function host() {
        let b = $('home-activity');
        if (!b) {
            const anchor = $('home-ygoals') || $('home-goal'); if (!anchor || !anchor.parentElement) return null;
            b = document.createElement('div'); b.id = 'home-activity'; b.className = 'act';
            try { if (data.pageView && data.pageView.home && data.pageView.home.hide && data.pageView.home.hide.activity) b.setAttribute('data-mh-hidden', ''); } catch (_) {}
        }
        const anchor = $('home-ygoals') || $('home-goal');
        if (anchor && b.previousElementSibling !== anchor) anchor.insertAdjacentElement('afterend', b);   // держим сразу под «Целями на год»
        return b;
    }

    function render() {
        const b = host(); if (!b) return;
        b.classList.toggle('act-off', !isOn());
        if (!isOn()) return;
        if (!b.isConnected || !($('home') && $('home').getClientRects().length)) return;      // скрытая страница не перерисовывается
        const all = collect();
        const counts = {}; all.forEach(e => { counts[e.k] = (counts[e.k] || 0) + 1; });
        if (filter !== 'all' && !counts[filter]) filter = 'all';
        const list = filter === 'all' ? all : all.filter(e => e.k === filter);
        const part = list.slice(0, shown);

        const chip = (id, label, n) => `<button type="button" class="act-chip${filter === id ? ' is-on' : ''}" data-af="${id}">${label} <em>${n}</em></button>`;
        const chips = chip('all', 'Все', all.length) + Object.keys(KINDS).filter(k => counts[k]).map(k => chip(k, `${KINDS[k].ico} ${KINDS[k].t}`, counts[k])).join('');

        let rows = '', lastDay = -1;
        part.forEach(e => {
            const d = dayStart(e.ts);
            if (d !== lastDay) { rows += `<div class="act-day">${E(dayLabel(e.ts))}</div>`; lastDay = d; }
            rows += `<button type="button" class="act-row act-k-${e.k}" data-go="${KINDS[e.k].go}">
                <span class="act-ico">${e.ico}</span>
                <span class="act-tx"><span class="act-v">${E(e.verb)}</span> <b>${e.name}</b>${e.sub ? `<small>${E(e.sub)}</small>` : ''}</span>
                <span class="act-tm">${e.dateOnly ? '' : E(timeOf(e.ts))}</span></button>`;
        });
        const more = list.length > part.length ? `<button type="button" class="act-more" data-amore="1">Показать ещё <em>${list.length - part.length}</em></button>` : '';
        const html = `<div class="act-card">
            <div class="act-head"><h3>🕒 Лента активности</h3><span class="act-n">${all.length ? all.length + ' событий' : ''}</span></div>
            ${all.length ? `<div class="act-chips">${chips}</div><div class="act-list">${rows}</div>${more}` : '<p class="act-empty">Пока тихо — добавь первую позицию, и здесь появится история.</p>'}
        </div>`;
        if (html !== lastHtml) { b.innerHTML = html; lastHtml = html; }
    }

    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('#home-activity [data-af],#home-activity [data-amore],#home-activity [data-go]'); if (!t) return;
        if (t.dataset.af) { filter = t.dataset.af; shown = FIRST; try { localStorage.setItem('mh_act_f', filter); } catch (_) {} render(); }
        else if (t.dataset.amore) { shown += STEP; render(); }
        else if (t.dataset.go) { try { showPage(t.dataset.go); } catch (_) {} }
    });

    /* ---------- переключатель в «Настройки → Внешний вид» ---------- */
    function addSettings() {
        if ($('act-card')) return true;
        const hostEl = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!hostEl) return false;
        const card = document.createElement('div');
        card.id = 'act-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'look';
        card.innerHTML = `<h3 class="font-bold text-xl">🕒 Лента активности</h3>
            <p class="text-sm text-gray-400">Лента событий на главной: что добавлено, пройдено и получено — с датами и фильтром по типу. Собирается из уже сохранённых данных, ничего не хранит.</p>
            <label class="act-sw"><span>Показывать на главной<small>Если выключить — блок пропадёт, данные не тронутся</small></span><input type="checkbox" id="act-on" ${isOn() ? 'checked' : ''}></label>`;
        hostEl.appendChild(card);
        $('act-on').addEventListener('change', ev => {
            data.activityOn = ev.target.checked; try { persistData(); } catch (_) {}
            lastHtml = ''; render();
            toast(ev.target.checked ? '🕒 Лента активности включена' : 'Лента активности скрыта');
        });
        return true;
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }, 0), { once: true });

    /* ---------- подключение к перерисовке сайта ---------- */
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); try { render(); } catch (e) { console.warn('[MIRVEL] лента активности:', e && e.message); } return r; };
    }
    document.addEventListener('mirvel-ready', () => { try { render(); } catch (_) {} });
    window.mhActivity = { render, collect };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    .act{margin:0 0 2.5rem}.act.act-off{display:none!important}
    .act-card{padding:22px 24px;border-radius:24px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
    .act-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
    .act-head h3{margin:0;font-size:18px;font-weight:900;color:#fff}.act-n{font:700 11px ui-monospace,Menlo,Consolas,monospace;color:#6b7280}
    .act-chips{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 4px}
    .act-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:99px;font-size:12px;font-weight:700;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);transition:background .2s,border-color .2s,color .2s}
    .act-chip em{font-style:normal;font-size:10px;color:#9ca3af}
    .act-chip:hover{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.6)}
    .act-chip.is-on{color:#fff;background:rgba(var(--theme-rgb,139,92,246),.28);border-color:rgba(var(--theme-rgb,139,92,246),.7)}
    .act-day{margin:16px 0 6px;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#94a3b8}
    .act-row{display:flex;align-items:center;gap:12px;width:100%;padding:9px 10px;border-radius:14px;border:0;background:transparent;text-align:left;color:#e5e7eb;cursor:pointer;transition:background .15s}
    .act-row:hover{background:rgba(255,255,255,.06)}
    .act-ico{flex:0 0 auto;width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:11px;font-size:17px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08)}
    .act-k-done .act-ico{background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.3)}
    .act-k-ach .act-ico,.act-k-gach .act-ico{background:rgba(250,204,21,.12);border-color:rgba(250,204,21,.3)}
    .act-tx{flex:1 1 auto;min-width:0;font-size:13px;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .act-tx b{color:#fff;font-weight:800}.act-tx small{margin-left:8px;font-size:11px;color:#6b7280}
    .act-tm{flex:0 0 auto;font:700 11px ui-monospace,Menlo,Consolas,monospace;color:#6b7280}
    .act-more{display:block;margin:12px auto 0;padding:8px 18px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#e5e7eb;font-size:12px;font-weight:800;cursor:pointer}
    .act-more em{font-style:normal;color:#9ca3af;margin-left:4px}.act-more:hover{background:rgba(255,255,255,.14)}
    .act-empty{margin:14px 0 0;font-size:13px;color:#9ca3af}
    #act-card .act-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid rgba(255,255,255,.08);cursor:pointer}
    #act-card .act-sw > span{font-size:14px;font-weight:700;color:#fff}
    #act-card .act-sw small{display:block;font-size:11px;font-weight:500;color:#6b7280;margin-top:2px}
    #act-card .act-sw input{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:46px;height:26px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;cursor:pointer;transition:background .2s}
    #act-card .act-sw input::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s}
    #act-card .act-sw input:checked{background:var(--theme-btn,#8b5cf6)}
    #act-card .act-sw input:checked::after{transform:translateX(20px)}
    @media(max-width:767px){.act-card{padding:18px}.act-tx small{display:none}}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 84-activity.js', err); }

;/* 85-reviews.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const MAXLEN = 600;

    /* ---------- состояние ---------- */
    const isOn = () => data.reviewsOn !== false;
    const mode = () => !isOn() ? 'stars' : (data.rvMode === 'stars' || data.rvMode === 'both') ? data.rvMode : 'thumbs';
    const showThumbs = () => mode() !== 'stars';
    const showStars = () => mode() !== 'thumbs';
    const recOf = g => g && g.rec === 1 ? 1 : g && g.rec === -1 ? -1 : 0;
    const textOf = g => String((g && g.review) || '').trim();
    const gameOf = id => (data.games || []).find(x => String(x.id) === String(id));
    const hiddenG = g => { try { return typeof isGameHidden === 'function' && isGameHidden(g); } catch (_) { return false; } };
    const visible = () => (data.games || []).filter(g => !hiddenG(g));
    const persist = () => { try { return persistData(); } catch (_) { return false; } };
    const refreshSite = () => { try { save(); } catch (_) { persist(); try { updateUI(); } catch (__) {} } };
    const detailOpenId = () => { const m = $('game-detail-modal'); return m && !m.classList.contains('hidden') && window.mhDetailGameId ? window.mhDetailGameId() : null; };
    const reopenDetail = id => { if (detailOpenId() != null && String(detailOpenId()) === String(id) && typeof window.openGameDetail === 'function') window.openGameDetail(id); };

    /** меняет отзыв у игры; text === undefined — текст не трогать. Возвращает true, если что-то изменилось */
    function apply(g, rec, text) {
        let ch = false;
        rec = rec === 1 ? 1 : rec === -1 ? -1 : 0;
        if (rec !== recOf(g)) { if (rec) g.rec = rec; else delete g.rec; ch = true; }
        if (text !== undefined) {
            const t = String(text).slice(0, MAXLEN).trim();
            if (t !== textOf(g)) { if (t) g.review = t; else delete g.review; ch = true; }
        }
        if (ch) { if (recOf(g) || textOf(g)) g.recAt = Date.now(); else delete g.recAt; }
        return ch;
    }
    function setRec(id, v) {
        const g = gameOf(id); if (!g) return;
        apply(g, recOf(g) === v ? 0 : v);
        refreshSite(); reopenDetail(id);
    }

    /* ---------- кусочки разметки ---------- */
    const LBL = { 1: 'Рекомендую', '-1': 'Не рекомендую' };
    const ICO = { 1: '👍', '-1': '👎' };
    function chip(g) {
        const r = recOf(g), t = textOf(g);
        if (!r && !t) return '';
        const tip = (r ? LBL[r] : 'Отзыв') + (t ? ': ' + t.slice(0, 140) : '');
        return `<span class="rv-chip${r > 0 ? ' is-up' : r < 0 ? ' is-down' : ''}" title="${E(tip)}">${r ? ICO[r] : ''}${t ? '📝' : ''}</span>`;
    }
    const headBtns = (g, attr) => [1, -1].map(v =>
        `<button type="button" class="rv-btn ${v > 0 ? 'is-up' : 'is-down'}${recOf(g) === v ? ' is-on' : ''}" ${attr}="${v}" aria-pressed="${recOf(g) === v}">${ICO[v]} ${LBL[v]}</button>`).join('');

    /* ---------- крючки для других модулей ---------- */
    function cardRate(g, stars) {
        if (!isOn()) return stars ? `<span class="text-yellow-400">${stars}</span>` : '';
        return (showStars() && stars ? `<span class="text-yellow-400">${stars}</span>` : '') + (showThumbs() ? chip(g) : '');
    }
    function detailRate(g, starsHtml) {
        if (!isOn()) return starsHtml;
        return (showThumbs() ? `<div class="rv-head" role="group" aria-label="Отзыв">${headBtns(g, 'data-rv')}</div>` : '') + (showStars() ? starsHtml : '');
    }
    function detailSec(g) {
        if (!isOn() || !showThumbs()) return '';
        const t = String(g.review || '');
        return `<div class="gd-sec mt-5 rv-sec">
            <p class="gd-sec-title">📝 Мой отзыв <span class="normal-case tracking-normal font-semibold text-gray-600">· как в Steam: 👍 или 👎 и пара слов</span></p>
            <textarea id="rv-text" data-id="${E(g.id)}" class="gd-input rv-ta" rows="2" maxlength="${MAXLEN}" placeholder="Коротко: за что понравилась или чем разочаровала…">${E(t)}</textarea>
            <p class="rv-foot"><span id="rv-cnt">${t.length}/${MAXLEN}</span><span id="rv-saved"></span></p>
        </div>`;
    }
    function peekChip(g, starsChip) {
        if (!isOn()) return starsChip;
        const r = recOf(g);
        const th = r ? `<span class="rv-pk ${r > 0 ? 'is-up' : 'is-down'}">${ICO[r]} ${LBL[r]}</span>` : '';
        return (showStars() ? starsChip : '') + (showThumbs() ? th : '');
    }
    function menuRows(g) {
        if (!isOn() || !showThumbs()) return [];
        return [1, -1].map(v => ({ ico: ICO[v], t: LBL[v], on: recOf(g) === v, fn: () => setRec(g.id, v) }));
    }
    const score = g => !isOn() ? (Number(g.rating) || 0) : mode() === 'thumbs' ? recOf(g) : mode() === 'stars' ? (Number(g.rating) || 0) : recOf(g) * 10 + (Number(g.rating) || 0);

    /* фильтр «Игр» */
    let filter = '';
    try { const f = localStorage.getItem('mh_rv_f'); if (['up', 'down', 'text', 'none'].includes(f)) filter = f; } catch (_) {}
    function pass(g) {
        if (!filter || !isOn() || !showThumbs()) return true;
        const r = recOf(g), t = textOf(g);
        return filter === 'up' ? r === 1 : filter === 'down' ? r === -1 : filter === 'text' ? !!t : (!r && !t);
    }
    function setFilter(k) {
        filter = filter === k ? '' : k;
        try { localStorage.setItem('mh_rv_f', filter); } catch (_) {}
        try { updateUI(); } catch (_) {}
    }

    window.mhRv = { on: isOn, mode, hideStars: () => isOn() && mode() === 'thumbs', cardRate, detailRate, detailSec, peekChip, menuRows, pass, score, setRec, openList: () => openList() };

    /* ---------- строка фильтра над списком игр ---------- */
    function counts() {
        const c = { up: 0, down: 0, text: 0, none: 0 };
        visible().forEach(g => { const r = recOf(g), t = textOf(g); if (r === 1) c.up++; else if (r === -1) c.down++; if (t) c.text++; if (!r && !t) c.none++; });
        return c;
    }
    function mountBar() {
        const host = $('game-platform-filters');
        let b = $('rv-bar');
        if (!host || !(isOn() && showThumbs())) { if (b) b.remove(); return; }
        const c = counts(), tot = c.up + c.down;
        const chipF = (k, ico, label, n) => `<button type="button" class="rv-f${filter === k ? ' is-on' : ''}" data-rv-f="${k}">${ico} ${label}<em>${n}</em></button>`;
        const html = `<span class="rv-bar-t">Отзывы</span>${chipF('up', '👍', 'Рекомендую', c.up)}${chipF('down', '👎', 'Не рекомендую', c.down)}${chipF('text', '📝', 'С текстом', c.text)}${chipF('none', '⚪', 'Без отзыва', c.none)}${tot ? `<span class="rv-pct" title="Доля 👍 среди оценённых">${Math.round(c.up / tot * 100)}% 👍</span>` : ''}<button type="button" class="rv-open" data-rv-open>📖 Мои отзывы</button>`;
        if (!b) { b = document.createElement('div'); b.id = 'rv-bar'; b.className = 'rv-bar'; host.insertAdjacentElement('beforebegin', b); }
        else if (b.nextElementSibling !== host) host.insertAdjacentElement('beforebegin', b);
        if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
    }

    /* карточка статистики «Средняя оценка» → «Рекомендуют» */
    function paintStats() {
        const v = $('games-avg-rating'); if (!v) return;
        const lab = v.previousElementSibling;
        if (isOn() && mode() === 'thumbs') {
            const c = counts(), tot = c.up + c.down;
            v.textContent = tot ? Math.round(c.up / tot * 100) + '% 👍' : '—';
            if (lab && !lab.dataset.rv) { lab.dataset.rv = lab.textContent; lab.textContent = 'Рекомендуют'; }
        } else if (lab && lab.dataset.rv) { lab.textContent = lab.dataset.rv; delete lab.dataset.rv; }
    }
    function sortLabel() {
        const b = $('game-sort-rating'); if (!b) return;
        const want = isOn() && mode() === 'thumbs' ? 'Отзывам 👍' : 'Оценке ⭐';
        if (b.dataset.rvl !== want) { b.dataset.rvl = want; b.textContent = want; }
    }
    function refresh() { try { mountBar(); paintStats(); sortLabel(); } catch (e) { console.warn('[MIRVEL] отзывы:', e && e.message); } }

    /* ---------- страница игры: кнопки и текст ---------- */
    let tmr = null, savedTmr = null;
    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('[data-rv],[data-rv-form],[data-rv-f],[data-rv-open],[data-rv-go],[data-rv-tab],[data-rv-close]');
        if (!t) return;
        if (t.dataset.rv != null && t.closest('#game-detail-modal')) { const id = window.mhDetailGameId && window.mhDetailGameId(); if (id != null) setRec(id, Number(t.dataset.rv)); }
        else if (t.dataset.rvForm != null) { formRec = formRec === Number(t.dataset.rvForm) ? 0 : Number(t.dataset.rvForm); paintForm(); }
        else if (t.dataset.rvF != null) setFilter(t.dataset.rvF);
        else if (t.dataset.rvOpen != null) openList();
        else if (t.dataset.rvGo != null) { closeList(); if (typeof window.openGameDetail === 'function') window.openGameDetail(t.dataset.rvGo); }
        else if (t.dataset.rvTab != null) { listTab = t.dataset.rvTab; renderList(); }
        else if (t.dataset.rvClose != null) closeList();
    });
    document.addEventListener('input', e => {
        const ta = e.target;
        if (ta.id === 'rv-text') {
            const g = gameOf(ta.dataset.id); if (!g) return;
            apply(g, recOf(g), ta.value);
            const c = $('rv-cnt'); if (c) c.textContent = ta.value.length + '/' + MAXLEN;
            const s = $('rv-saved'); if (s) s.textContent = 'Сохраняю…';
            clearTimeout(tmr); tmr = setTimeout(() => { persist(); const s2 = $('rv-saved'); if (s2) s2.textContent = 'Сохранено ✓'; }, 500);
        } else if (ta.id === 'rv-ftext') {
            const c = $('rv-fcnt'); if (c) c.textContent = ta.value.length + '/' + MAXLEN;
        } else if (ta.id === 'rv-q') { renderList(); }
    });
    document.addEventListener('focusout', e => {            // фоновое сохранение уже было; тут обновляем карточки и счётчики
        if (e.target && e.target.id === 'rv-text') { clearTimeout(tmr); persist(); try { updateUI(); } catch (_) {} }
    });
    window.addEventListener('pagehide', () => { if (tmr) { clearTimeout(tmr); persist(); } });

    /* ---------- форма правки игры ---------- */
    let formRec = 0;
    function paintForm() {
        const f = $('rv-form'); if (!f) return;
        f.querySelectorAll('[data-rv-form]').forEach(b => { const on = formRec === Number(b.dataset.rvForm); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    }
    function mountForm(init) {
        const rb = $('game-rating-stars') && $('game-rating-stars').parentElement; if (!rb) return;
        let f = $('rv-form');
        if (!f) {
            f = document.createElement('div'); f.id = 'rv-form'; f.className = 'rv-form';
            f.innerHTML = `<label class="text-[10px] text-gray-400 font-bold block uppercase tracking-wider mb-1">Отзыв как в Steam</label>
                <div class="rv-head" role="group" aria-label="Отзыв">${[1, -1].map(v => `<button type="button" class="rv-btn ${v > 0 ? 'is-up' : 'is-down'}" data-rv-form="${v}" aria-pressed="false">${ICO[v]} ${LBL[v]}</button>`).join('')}</div>
                <textarea id="rv-ftext" class="rv-ta" rows="2" maxlength="${MAXLEN}" placeholder="Коротко: за что понравилась или чем разочаровала…"></textarea>
                <p class="rv-foot"><span id="rv-fcnt">0/${MAXLEN}</span></p>`;
            rb.insertAdjacentElement('afterend', f);
        } else if (f.previousElementSibling !== rb) rb.insertAdjacentElement('afterend', f);
        const on = isOn(), th = on && showThumbs();
        f.classList.toggle('rv-off', !th);
        rb.classList.toggle('rv-off', on && mode() === 'thumbs');      // в режиме «лайки» звёзды в форме прячем (значение в данных остаётся)
        if (init) { $('rv-ftext').value = init.text; const c = $('rv-fcnt'); if (c) c.textContent = init.text.length + '/' + MAXLEN; }
        paintForm();
    }
    const openBase = window.openGameModal;
    if (typeof openBase === 'function') window.openGameModal = (id = null) => {
        openBase(id);
        const g = id ? gameOf(id) : null;
        formRec = recOf(g);
        const init = { text: g ? String(g.review || '') : '' };
        mountForm(init); setTimeout(() => mountForm(), 80);
    };
    const saveBase = window.saveGameItem;
    if (typeof saveBase === 'function') window.saveGameItem = async (...args) => {
        const editId = Number($('game-edit-id') && $('game-edit-id').value) || 0;
        const before = new Set((data.games || []).map(x => x.id));
        const live = isOn() && showThumbs() && $('rv-form') && !$('rv-form').classList.contains('rv-off');
        const rec = formRec, text = $('rv-ftext') ? $('rv-ftext').value : '';
        await saveBase(...args);
        const m = $('game-modal');
        if (!live || (m && !m.classList.contains('hidden'))) return;       // не сохранилось (нет названия)
        const g = editId ? gameOf(editId) : (data.games || []).find(x => !before.has(x.id));
        if (!g) return;
        if (apply(g, rec, text)) { refreshSite(); reopenDetail(g.id); }
    };

    /* ---------- окно «Мои отзывы» ---------- */
    let listTab = 'all';
    function fitDate(ts) { try { return ts ? new Date(ts).toLocaleDateString('ru-RU') : ''; } catch (_) { return ''; } }
    function listModal() {
        let m = $('rv-list-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'rv-list-modal'; m.className = 'rv-modal hidden';
        m.innerHTML = `<div class="rv-box" role="dialog" aria-label="Мои отзывы">
            <div class="rv-bh"><h3>📖 Мои отзывы</h3><button type="button" data-rv-close aria-label="Закрыть">✕</button></div>
            <p class="rv-sum" id="rv-sum"></p>
            <div class="rv-tabs" id="rv-tabs"></div>
            <input id="rv-q" type="search" class="rv-q" placeholder="🔍 Поиск по названию и тексту отзыва…" autocomplete="off">
            <div id="rv-rows" class="rv-rows"></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('click', e => { if (e.target === m) closeList(); });
        return m;
    }
    function renderList() {
        const m = listModal();
        const all = visible().filter(g => recOf(g) || textOf(g));
        const up = all.filter(g => recOf(g) === 1).length, down = all.filter(g => recOf(g) === -1).length, tx = all.filter(g => textOf(g)).length;
        const tot = up + down;
        $('rv-sum').innerHTML = all.length ? `👍 <b>${up}</b> · 👎 <b>${down}</b>${tot ? ` · <b>${Math.round(up / tot * 100)}%</b> рекомендую` : ''}` : 'Пока нет отзывов. Открой игру и нажми 👍 или 👎.';
        const tabs = [['all', 'Все', all.length], ['up', '👍', up], ['down', '👎', down], ['text', '📝 С текстом', tx]];
        $('rv-tabs').innerHTML = tabs.map(([k, l, n]) => `<button type="button" class="rv-f${listTab === k ? ' is-on' : ''}" data-rv-tab="${k}">${l}<em>${n}</em></button>`).join('');
        const q = ($('rv-q').value || '').toLowerCase().trim();
        const rows = all.filter(g => listTab === 'all' || (listTab === 'up' ? recOf(g) === 1 : listTab === 'down' ? recOf(g) === -1 : !!textOf(g)))
            .filter(g => !q || (String(g.title || '') + ' ' + textOf(g)).toLowerCase().includes(q))
            .sort((a, b) => (b.recAt || 0) - (a.recAt || 0) || String(a.title || '').localeCompare(String(b.title || ''), 'ru'));
        $('rv-rows').innerHTML = rows.length ? rows.map(g => {
            const r = recOf(g), t = textOf(g), u = String(g.img || '');
            const cov = /^(data:image\/|https?:\/\/)/i.test(u) ? `<img src="${E(u)}" alt="" loading="lazy">` : '🎮';
            return `<button type="button" class="rv-row" data-rv-go="${E(g.id)}"><span class="rv-cov">${cov}</span>
                <span class="rv-main"><span class="rv-ttl"><b>${E(g.title || 'Без названия')}</b><small>${E([g.platform, fitDate(g.recAt)].filter(Boolean).join(' · '))}</small></span>${t ? `<span class="rv-txt">${E(t)}</span>` : ''}</span>
                <span class="rv-badge${r > 0 ? ' is-up' : r < 0 ? ' is-down' : ''}">${r ? ICO[r] + ' ' + LBL[r] : '📝 Заметка'}</span></button>`;
        }).join('') : `<p class="rv-empty">${all.length ? 'Ничего не нашлось.' : ''}</p>`;
    }
    function openList() { const m = listModal(); renderList(); m.classList.remove('hidden'); }
    function closeList() { const m = $('rv-list-modal'); if (m) m.classList.add('hidden'); }
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = $('rv-list-modal'); if (m && !m.classList.contains('hidden')) { e.stopPropagation(); closeList(); } } }, true);

    /* ---------- настройки: «Настройки → Игры → Отзывы и оценки» ---------- */
    function starsToLikes() {
        const todo = (data.games || []).filter(g => !recOf(g) && Number(g.rating) > 0 && Number(g.rating) !== 3);
        if (!todo.length) { toast('Нечего переносить: у оценённых игр уже есть отзыв или стоит тройка'); return; }
        const likes = todo.filter(g => g.rating >= 4).length;
        if (!confirm(`Перенести звёзды в отзывы?\n\n4–5 ★ → 👍 (${likes} шт.), 1–2 ★ → 👎 (${todo.length - likes} шт.). Тройки и игры с отзывом не трогаем, звёзды остаются в данных.`)) return;
        todo.forEach(g => { g.rec = g.rating >= 4 ? 1 : -1; if (!g.recAt) g.recAt = Date.now(); });
        refreshSite(); toast(`👍 Перенесено игр: ${todo.length}`, 'success');
    }
    function paintSettings() {
        const c = $('rv-card'); if (!c) return;
        c.querySelector('#rv-on').checked = isOn();
        c.querySelectorAll('[data-rv-mode]').forEach(b => { const on = (data.rvMode === 'stars' || data.rvMode === 'both' ? data.rvMode : 'thumbs') === b.dataset.rvMode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
        c.querySelector('.rv-modes').classList.toggle('rv-dim', !isOn());
    }
    function addSettings() {
        if ($('rv-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'rv-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">👍 Отзывы и оценки игр</h3>
            <p class="text-sm text-gray-400">Как оценивать игры: лайком / дизлайком, как в Steam (с коротким отзывом), звёздами или и тем и другим. Сами данные не удаляются — переключайся как хочешь.</p>
            <div class="rv-modes" role="group" aria-label="Способ оценки">
                <button type="button" class="rv-mode" data-rv-mode="thumbs">👍 Лайки<small>Рекомендую / Не рекомендую + отзыв</small></button>
                <button type="button" class="rv-mode" data-rv-mode="stars">⭐ Звёзды<small>Как раньше, 1–5</small></button>
                <button type="button" class="rv-mode" data-rv-mode="both">👍⭐ Оба<small>И лайк, и звёзды</small></button>
            </div>
            <button type="button" class="rv-conv" id="rv-conv">⭐ → 👍 Перенести старые звёзды в отзывы</button>
            <label class="rv-sw"><span>Включить отзывы<small>Если выключить — игры оцениваются звёздами, как до этой функции</small></span><input type="checkbox" id="rv-on"></label>`;
        host.appendChild(card);
        paintSettings();
        card.addEventListener('click', e => {
            const b = e.target.closest('[data-rv-mode]');
            if (b) { data.rvMode = b.dataset.rvMode; persist(); paintSettings(); afterModeChange(); toast({ thumbs: '👍 Игры оцениваются лайками', stars: '⭐ Игры оцениваются звёздами', both: '👍⭐ Лайки и звёзды' }[b.dataset.rvMode]); }
            else if (e.target.closest('#rv-conv')) starsToLikes();
        });
        $('rv-on').addEventListener('change', ev => { data.reviewsOn = ev.target.checked; persist(); paintSettings(); afterModeChange(); toast(ev.target.checked ? '👍 Отзывы включены' : 'Отзывы выключены — снова звёзды'); });
        return true;
    }
    function afterModeChange() {
        try { updateUI(); } catch (_) {}
        refresh(); mountForm();
        const id = detailOpenId(); if (id != null) reopenDetail(id);
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
        refresh();
    }, 0), { once: true });

    /* подключение к перерисовке сайта */
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); refresh(); return r; };
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    .rv-off{display:none!important}
    .rv-chip{display:inline-flex;align-items:center;gap:3px;padding:1px 7px;border-radius:99px;font-size:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1)}
    .rv-chip.is-up{background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.4)}
    .rv-chip.is-down{background:rgba(251,113,133,.14);border-color:rgba(251,113,133,.4)}
    .rv-pk.is-up{color:#6ee7b7}.rv-pk.is-down{color:#fda4af}
    .rv-head{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0}
    .rv-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:12px;font-size:13px;font-weight:800;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);transition:background .15s,border-color .15s,transform .15s,color .15s}
    .rv-btn:hover{background:rgba(255,255,255,.12);color:#fff;transform:translateY(-1px)}
    .rv-btn.is-up.is-on{color:#fff!important;background:rgba(52,211,153,.3)!important;border-color:rgba(52,211,153,.85)!important;box-shadow:0 0 18px rgba(52,211,153,.25)}
    .rv-btn.is-down.is-on{color:#fff!important;background:rgba(251,113,133,.3)!important;border-color:rgba(251,113,133,.85)!important;box-shadow:0 0 18px rgba(251,113,133,.25)}
    .rv-ta{width:100%;margin-top:10px;resize:vertical;min-height:56px;padding:10px 12px;border-radius:12px;font:inherit;font-size:13px;color:#e5e7eb;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
    .rv-ta:focus{outline:0;border-color:rgba(var(--theme-rgb,139,92,246),.7)}
    .rv-foot{display:flex;justify-content:space-between;gap:10px;margin-top:4px;font-size:11px;color:#6b7280}
    .rv-form{margin-top:12px}
    .rv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
    .rv-bar-t{font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#6b7280;margin-right:4px}
    .rv-f{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:99px;font-size:12px;font-weight:700;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);transition:background .2s,border-color .2s}
    .rv-f em{font-style:normal;font-size:10px;color:#9ca3af}
    .rv-f:hover{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.6)}
    .rv-f.is-on{color:#fff;background:rgba(var(--theme-rgb,139,92,246),.28);border-color:rgba(var(--theme-rgb,139,92,246),.7)}
    .rv-pct{font-size:12px;font-weight:800;color:#6ee7b7}
    .rv-open{margin-left:auto;padding:6px 14px;border-radius:12px;font-size:12px;font-weight:800;color:#fff;cursor:pointer;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)}
    .rv-open:hover{background:rgba(255,255,255,.16)}
    .rv-modal{position:fixed;inset:0;z-index:310;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,3,9,.68);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .rv-modal.hidden{display:none}
    .rv-box{width:100%;max-width:720px;max-height:90vh;display:flex;flex-direction:column;gap:12px;padding:20px 22px;border-radius:26px;color:#e5e7eb;background:rgba(18,18,28,.96);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.6)}
    .rv-bh{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .rv-bh h3{margin:0;font-size:20px;font-weight:900;color:#fff}
    .rv-bh button{width:34px;height:34px;border-radius:50%;border:0;color:#9ca3af;background:rgba(255,255,255,.07);cursor:pointer}
    .rv-bh button:hover{color:#fff;background:rgba(255,255,255,.16)}
    .rv-sum{margin:0;font-size:13px;color:#9ca3af}.rv-sum b{color:#fff}
    .rv-tabs{display:flex;flex-wrap:wrap;gap:6px}
    .rv-q{width:100%;padding:9px 14px;border-radius:12px;font-size:13px;color:#e5e7eb;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
    .rv-q:focus{outline:0;border-color:rgba(var(--theme-rgb,139,92,246),.7)}
    .rv-rows{display:flex;flex-direction:column;gap:6px;overflow-y:auto;min-height:0;padding-right:2px}
    .rv-row{display:flex;align-items:flex-start;gap:12px;width:100%;padding:10px;border-radius:16px;text-align:left;color:#e5e7eb;cursor:pointer;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);transition:background .15s,border-color .15s}
    .rv-row:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.18)}
    .rv-cov{flex:0 0 auto;width:52px;height:52px;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:22px;background:rgba(255,255,255,.07)}
    .rv-cov img{width:100%;height:100%;object-fit:cover;display:block}
    .rv-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px}
    .rv-ttl{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}
    .rv-ttl b{color:#fff;font-size:14px;font-weight:800}.rv-ttl small{font-size:11px;color:#6b7280}
    .rv-txt{font-size:13px;line-height:1.45;color:#cbd5e1;white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
    .rv-badge{flex:0 0 auto;padding:4px 10px;border-radius:99px;font-size:11px;font-weight:800;white-space:nowrap;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
    .rv-badge.is-up{color:#6ee7b7;background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.4)}
    .rv-badge.is-down{color:#fda4af;background:rgba(251,113,133,.14);border-color:rgba(251,113,133,.4)}
    .rv-empty{margin:8px 0;font-size:13px;color:#9ca3af;text-align:center}
    @media(max-width:560px){.rv-row{flex-wrap:wrap}.rv-badge{order:3}.rv-open{margin-left:0}}
    .rv-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .rv-modes.rv-dim{opacity:.45}
    @media(max-width:560px){.rv-modes{grid-template-columns:1fr}}
    .rv-mode{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px 14px;border-radius:16px;font-size:14px;font-weight:800;color:#e5e7eb;text-align:left;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);transition:background .2s,border-color .2s}
    .rv-mode small{font-size:11px;font-weight:600;color:#9ca3af}
    .rv-mode:hover{background:rgba(255,255,255,.1)}
    .rv-mode.is-on{background:rgba(var(--theme-rgb,139,92,246),.24);border-color:rgba(var(--theme-rgb,139,92,246),.75)}
    .rv-conv{padding:9px 16px;border-radius:12px;font-size:13px;font-weight:800;color:#e5e7eb;cursor:pointer;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14)}
    .rv-conv:hover{background:rgba(255,255,255,.14)}
    .rv-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;font-size:14px;font-weight:700;color:#e5e7eb}
    .rv-sw small{display:block;margin-top:2px;font-size:11px;font-weight:500;color:#9ca3af}
    .rv-sw input{width:20px;height:20px;accent-color:#8b5cf6;flex:0 0 auto}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 85-reviews.js', err); }

;/* 86-similar.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const MAX_TAGS = 15, MAX_LEN = 24, CLOUD_TOP = 18;
    const GENRES = ['Экшен', 'RPG', 'Приключение', 'Шутер', 'Платформер', 'Гонки', 'Файтинг', 'Стратегия', 'Симулятор', 'Хоррор', 'Инди', 'Головоломка', 'Спорт', 'Выживание', 'Открытый мир', 'Кооператив', 'Сюжетная', 'Мультиплеер'];

    const isOn = () => data.similarOn !== false;
    const key = s => String(s || '').trim().toLowerCase();
    const gameOf = id => (data.games || []).find(x => String(x.id) === String(id));
    const hiddenG = g => { try { return typeof isGameHidden === 'function' && isGameHidden(g); } catch (_) { return false; } };
    const visible = () => (data.games || []).filter(g => !hiddenG(g));
    const tagsOf = g => Array.isArray(g && g.tags) ? g.tags.filter(t => typeof t === 'string' && t.trim()) : [];
    const persist = () => { try { return persistData(); } catch (_) { return false; } };
    const refreshSite = () => { try { save(); } catch (_) { persist(); try { updateUI(); } catch (__) {} } };
    const detailOpenId = () => { const m = $('game-detail-modal'); return m && !m.classList.contains('hidden') && window.mhDetailGameId ? window.mhDetailGameId() : null; };
    const reopenDetail = id => { if (detailOpenId() != null && String(detailOpenId()) === String(id) && typeof window.openGameDetail === 'function') window.openGameDetail(id); };

    /* ---------- теги ---------- */
    const clean = s => String(s || '').replace(/[#,;]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN).trim();
    /** "RPG, инди; Open World" → массив без повторов (регистр не важен) */
    function parse(str) {
        const out = [], seen = new Set();
        String(str || '').split(/[,;\n]+/).forEach(p => { const t = clean(p); if (t && !seen.has(key(t))) { seen.add(key(t)); out.push(t); } });
        return out.slice(0, MAX_TAGS);
    }
    /** в сохранённых тегах уже есть такой же по написанию в другой раскладке регистра — берём его (облако не двоится) */
    function canon(t) {
        const k = key(t);
        for (const g of data.games || []) for (const x of tagsOf(g)) if (key(x) === k) return x;
        return t;
    }
    function setTags(g, list) {
        const seen = new Set(), out = [];
        list.forEach(t => { t = clean(t); if (t && !seen.has(key(t))) { seen.add(key(t)); out.push(t); } });
        if (out.length) g.tags = out.slice(0, MAX_TAGS); else delete g.tags;
    }
    function addTag(id, raw) {
        const g = gameOf(id); if (!g) return;
        const add = parse(raw).map(canon);
        if (!add.length) return;
        const cur = tagsOf(g);
        if (cur.length >= MAX_TAGS) { toast(`Максимум ${MAX_TAGS} тегов на игру`, 'error'); return; }
        setTags(g, [...cur, ...add]);
        persist(); try { updateUI(); } catch (_) {}
        reopenDetail(id);
        setTimeout(() => { const i = $('sim-add'); if (i) i.focus(); }, 30);
    }
    function delTag(id, tag) {
        const g = gameOf(id); if (!g) return;
        setTags(g, tagsOf(g).filter(t => key(t) !== key(tag)));
        persist(); try { updateUI(); } catch (_) {}
        reopenDetail(id);
    }
    function allTags() {
        const m = new Map();
        visible().forEach(g => tagsOf(g).forEach(t => { const k = key(t); const r = m.get(k) || { t, n: 0 }; r.n++; m.set(k, r); }));
        return [...m.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'ru'));
    }

    /* ---------- похожие ---------- */
    const STOPW = new Set(['the', 'a', 'an', 'of', 'and', 'для', 'игра']);
    function seriesKey(g) {
        const w = String(g.title || '').toLowerCase().replace(/[^a-zа-яё0-9\s]/gi, ' ').split(/\s+/).filter(x => x && !STOPW.has(x));
        if (!w.length) return '';
        return w[0].length >= 5 ? w[0] : w.slice(0, 2).join(' ');
    }
    const colsOf = g => Array.isArray(g && g.collections) ? g.collections : [];
    function similarTo(g, limit = 6) {
        const mine = new Set(tagsOf(g).map(key)), sk = seriesKey(g), dev = key(g.developer), pub = key(g.publisher), mc = new Set(colsOf(g));
        const out = [];
        visible().forEach(o => {
            if (o.id === g.id) return;
            let s = 0; const why = [];
            const shared = tagsOf(o).filter(t => mine.has(key(t)));
            if (shared.length) { s += Math.min(10, shared.length * 2.5); why.push('🏷️ ' + shared.slice(0, 3).join(', ')); }
            if (dev && key(o.developer) === dev) { s += 4; why.push('🏢 ' + o.developer); }
            else if (pub && key(o.publisher) === pub) { s += 1.5; why.push('📦 ' + o.publisher); }
            if (sk && seriesKey(o) === sk) { s += 3; why.push('📚 серия'); }
            if (colsOf(o).some(c => mc.has(c))) { s += 2; why.push('📁 коллекция'); }
            if (g.bundleId != null && o.bundleId === g.bundleId) { s += 1.5; why.push('🎁 набор'); }
            if (g.platform && o.platform === g.platform) { s += 1; why.push('🎮 ' + o.platform); }
            if (s >= 2.5) out.push({ g: o, s, why });
        });
        return out.sort((a, b) => b.s - a.s || String(a.g.title || '').localeCompare(String(b.g.title || ''), 'ru')).slice(0, limit);
    }

    /* ---------- страница игры ---------- */
    function detailSec(g) {
        if (!isOn()) return '';
        const mine = tagsOf(g), have = new Set(mine.map(key));
        const sugg = [...allTags().map(x => x.t), ...GENRES].filter((t, i, a) => !have.has(key(t)) && a.findIndex(z => key(z) === key(t)) === i).slice(0, 10);
        const sim = similarTo(g);
        const cov = o => { const u = String(o.img || ''); return /^(data:image\/|https?:\/\/)/i.test(u) ? `<img src="${E(u)}" alt="" loading="lazy">` : '🎮'; };
        return `<div class="gd-sec mt-5 sim-sec">
            <p class="gd-sec-title">🏷️ Теги <span class="normal-case tracking-normal font-semibold text-gray-600">· жанр, настроение, что угодно — по ним ищется похожее</span></p>
            <div class="sim-tags">${mine.map(t => `<span class="sim-tag"><button type="button" class="sim-tg" data-sim-filter="${E(t)}" title="Показать все игры с тегом">${E(t)}</button><button type="button" class="sim-x" data-sim-del="${E(t)}" aria-label="Убрать тег ${E(t)}">✕</button></span>`).join('') || '<span class="sim-none">Пока без тегов</span>'}</div>
            <div class="sim-addrow"><input id="sim-add" class="gd-input sim-inp" maxlength="${MAX_LEN * 4}" placeholder="Новый тег — Enter или запятая" autocomplete="off"><button type="button" class="sim-plus" data-sim-addbtn>＋</button></div>
            ${sugg.length ? `<div class="sim-sugg">${sugg.map(t => `<button type="button" class="sim-s" data-sim-quick="${E(t)}">＋ ${E(t)}</button>`).join('')}</div>` : ''}
        </div>
        <div class="gd-sec mt-5 sim-sec">
            <p class="gd-sec-title">🔗 Похожее в твоей библиотеке</p>
            ${sim.length ? `<div class="sim-grid">${sim.map(r => `<button type="button" class="sim-card" data-sim-go="${E(r.g.id)}"><span class="sim-cov">${cov(r.g)}</span><span class="sim-main"><b>${E(r.g.title || 'Без названия')}</b><small>${E(r.why.join(' · '))}</small></span></button>`).join('')}</div>`
                : `<p class="sim-none">Пока ничего похожего. Поставь теги — и появятся игры с общими тегами, того же разработчика, серии или коллекции.</p>`}
        </div>`;
    }

    /* ---------- облако над списком игр ---------- */
    const sel = new Set();      // выбранные теги (в нижнем регистре); игра должна иметь все
    let showAll = false;
    function pass(g) {
        if (!sel.size || !isOn()) return true;
        const have = new Set(tagsOf(g).map(key));
        for (const k of sel) if (!have.has(k)) return false;
        return true;
    }
    const text = g => isOn() ? tagsOf(g).join(' ') : '';
    function setFilter(tag, only) {
        const k = key(tag);
        if (only) { sel.clear(); sel.add(k); }
        else if (sel.has(k)) sel.delete(k); else sel.add(k);
        try { updateUI(); } catch (_) {}
    }
    function mountCloud() {
        const host = $('game-platform-filters');
        let b = $('sim-cloud');
        const tags = isOn() ? allTags() : [];
        if (!host || !tags.length) { if (b) b.remove(); return; }
        // выбранный тег, у которого игр не осталось (убрали с последней), из фильтра выпадает
        [...sel].forEach(k => { if (!tags.some(x => key(x.t) === k)) sel.delete(k); });
        const max = tags[0].n, min = tags[tags.length - 1].n;
        const size = n => max === min ? 13 : Math.round(11 + (n - min) / (max - min) * 5);
        const list = showAll ? tags : tags.slice(0, CLOUD_TOP);
        const html = `<span class="sim-bar-t">Теги</span>${list.map(x => `<button type="button" class="sim-c${sel.has(key(x.t)) ? ' is-on' : ''}" data-sim-t="${E(x.t)}" style="font-size:${size(x.n)}px">${E(x.t)}<em>${x.n}</em></button>`).join('')}${tags.length > CLOUD_TOP ? `<button type="button" class="sim-more" data-sim-more>${showAll ? 'Свернуть' : 'Все теги (' + tags.length + ')'}</button>` : ''}${sel.size ? '<button type="button" class="sim-clear" data-sim-clear>✕ Сбросить</button>' : ''}`;
        if (!b) { b = document.createElement('div'); b.id = 'sim-cloud'; b.className = 'sim-bar'; host.insertAdjacentElement('beforebegin', b); }
        else if (b.nextElementSibling !== host) host.insertAdjacentElement('beforebegin', b);
        if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
    }
    const refresh = () => { try { mountCloud(); } catch (e) { console.warn('[MIRVEL] теги:', e && e.message); } };

    window.mhSim = { on: isOn, pass, text, detailSec, similarTo, tagsOf };

    /* ---------- события ---------- */
    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('[data-sim-t],[data-sim-more],[data-sim-clear],[data-sim-filter],[data-sim-del],[data-sim-quick],[data-sim-addbtn],[data-sim-go]');
        if (!t) return;
        const id = window.mhDetailGameId && window.mhDetailGameId();
        if (t.dataset.simT != null) setFilter(t.dataset.simT, false);
        else if (t.dataset.simMore != null) { showAll = !showAll; refresh(); }
        else if (t.dataset.simClear != null) { sel.clear(); try { updateUI(); } catch (_) {} }
        else if (t.dataset.simFilter != null) {
            const m = $('game-detail-modal'); if (m) m.classList.add('hidden');
            try { showPage('games'); } catch (_) {}
            setFilter(t.dataset.simFilter, true);
        }
        else if (t.dataset.simDel != null && id != null) delTag(id, t.dataset.simDel);
        else if (t.dataset.simQuick != null && id != null) addTag(id, t.dataset.simQuick);
        else if (t.dataset.simAddbtn != null && id != null) { const i = $('sim-add'); if (i && i.value.trim()) addTag(id, i.value); }
        else if (t.dataset.simGo != null && typeof window.openGameDetail === 'function') window.openGameDetail(t.dataset.simGo);
    });
    document.addEventListener('keydown', e => {
        if (!e.target || e.target.id !== 'sim-add') return;
        const id = window.mhDetailGameId && window.mhDetailGameId();
        if ((e.key === 'Enter' || e.key === ',') && id != null) {
            e.preventDefault(); e.stopPropagation();
            if (e.target.value.trim()) addTag(id, e.target.value);
        }
    }, true);

    /* ---------- форма правки игры ---------- */
    function mountForm(init) {
        const url = $('game-url'); if (!url) return;
        let f = $('sim-fwrap');
        if (!f) {
            f = document.createElement('div'); f.id = 'sim-fwrap'; f.className = 'sim-fwrap';
            f.innerHTML = `<input id="sim-ftags" maxlength="${MAX_TAGS * (MAX_LEN + 2)}" placeholder="🏷️ Теги через запятую (RPG, Инди, Открытый мир…)" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm" autocomplete="off" list="sim-dl"><datalist id="sim-dl"></datalist>`;
            url.insertAdjacentElement('afterend', f);
        } else if (f.previousElementSibling !== url) url.insertAdjacentElement('afterend', f);
        f.classList.toggle('sim-off', !isOn());
        const dl = $('sim-dl'); if (dl) dl.innerHTML = [...allTags().map(x => x.t), ...GENRES].filter((t, i, a) => a.findIndex(z => key(z) === key(t)) === i).map(t => `<option value="${E(t)}"></option>`).join('');
        if (init) $('sim-ftags').value = init.tags;
    }
    const openBase = window.openGameModal;
    if (typeof openBase === 'function') window.openGameModal = (id = null) => {
        openBase(id);
        const g = id ? gameOf(id) : null;
        mountForm({ tags: g ? tagsOf(g).join(', ') : '' }); setTimeout(() => mountForm(), 80);
    };
    const saveBase = window.saveGameItem;
    if (typeof saveBase === 'function') window.saveGameItem = async (...args) => {
        const editId = Number($('game-edit-id') && $('game-edit-id').value) || 0;
        const before = new Set((data.games || []).map(x => x.id));
        const live = isOn() && $('sim-ftags') && !$('sim-fwrap').classList.contains('sim-off');
        const raw = $('sim-ftags') ? $('sim-ftags').value : '';
        await saveBase(...args);
        const m = $('game-modal');
        if (!live || (m && !m.classList.contains('hidden'))) return;       // не сохранилось (нет названия)
        const g = editId ? gameOf(editId) : (data.games || []).find(x => !before.has(x.id));
        if (!g) return;
        const next = parse(raw).map(canon);
        if (next.join('\u0001') === tagsOf(g).join('\u0001')) return;
        setTags(g, next); refreshSite(); reopenDetail(g.id);
    };

    /* ---------- настройки: «Настройки → Игры → Теги и похожие» ---------- */
    function addSettings() {
        if ($('sim-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'sim-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">🏷️ Теги и похожие игры</h3>
            <p class="text-sm text-gray-400">Теги у игр, облако тегов с фильтром над списком и блок «Похожее в твоей библиотеке» на странице игры. Теги — необязательное поле, у старых игр их просто нет.</p>
            <label class="sim-sw"><span>Включить теги и похожие<small>Если выключить — блоки и облако пропадут, сами теги в данных остаются</small></span><input type="checkbox" id="sim-on" ${isOn() ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('sim-on').addEventListener('change', ev => {
            data.similarOn = ev.target.checked; persist();
            try { updateUI(); } catch (_) {}
            refresh(); mountForm();
            const id = detailOpenId(); if (id != null) reopenDetail(id);
            toast(ev.target.checked ? '🏷️ Теги и похожие игры включены' : 'Теги и похожие игры выключены');
        });
        return true;
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
        refresh();
    }, 0), { once: true });

    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); refresh(); return r; };
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    .sim-off{display:none!important}
    .sim-fwrap{margin-top:12px}
    .sim-tags{display:flex;flex-wrap:wrap;gap:6px}
    .sim-tag{display:inline-flex;align-items:center;border-radius:99px;overflow:hidden;background:rgba(var(--theme-rgb,139,92,246),.18);border:1px solid rgba(var(--theme-rgb,139,92,246),.5)}
    .sim-tg{padding:4px 4px 4px 12px;font-size:12px;font-weight:700;color:#fff;cursor:pointer;background:none;border:0}
    .sim-tg:hover{text-decoration:underline}
    .sim-x{padding:4px 10px 4px 6px;font-size:10px;color:#c4b5fd;cursor:pointer;background:none;border:0}
    .sim-x:hover{color:#fda4af}
    .sim-none{font-size:13px;color:#9ca3af}
    .sim-addrow{display:flex;gap:8px;margin-top:10px}
    .sim-inp{flex:1 1 auto;min-width:0;margin:0!important}
    .sim-plus{flex:0 0 auto;width:40px;border-radius:12px;font-size:18px;font-weight:800;color:#fff;cursor:pointer;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16)}
    .sim-plus:hover{background:rgba(255,255,255,.18)}
    .sim-sugg{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .sim-s{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700;color:#9ca3af;cursor:pointer;background:rgba(255,255,255,.04);border:1px dashed rgba(255,255,255,.18)}
    .sim-s:hover{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.7)}
    .sim-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}
    .sim-card{display:flex;align-items:center;gap:12px;padding:8px;border-radius:14px;text-align:left;color:#e5e7eb;cursor:pointer;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);transition:background .15s,border-color .15s,transform .15s}
    .sim-card:hover{background:rgba(255,255,255,.09);border-color:rgba(var(--theme-rgb,139,92,246),.6);transform:translateY(-1px)}
    .sim-cov{flex:0 0 auto;width:48px;height:48px;border-radius:11px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:20px;background:rgba(255,255,255,.07)}
    .sim-cov img{width:100%;height:100%;object-fit:cover;display:block}
    .sim-main{min-width:0;display:flex;flex-direction:column;gap:2px}
    .sim-main b{font-size:13px;font-weight:800;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .sim-main small{font-size:11px;color:#9ca3af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .sim-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:0 0 14px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
    .sim-bar-t{font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#6b7280;margin-right:4px}
    .sim-c{display:inline-flex;align-items:baseline;gap:5px;padding:4px 12px;border-radius:99px;font-weight:700;line-height:1.3;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);transition:background .2s,border-color .2s}
    .sim-c em{font-style:normal;font-size:10px;color:#9ca3af}
    .sim-c:hover{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.6)}
    .sim-c.is-on{color:#fff;background:rgba(var(--theme-rgb,139,92,246),.3);border-color:rgba(var(--theme-rgb,139,92,246),.8)}
    .sim-more,.sim-clear{padding:4px 12px;border-radius:99px;font-size:11px;font-weight:800;color:#e5e7eb;cursor:pointer;background:transparent;border:1px dashed rgba(255,255,255,.25)}
    .sim-clear{color:#fda4af;border-color:rgba(251,113,133,.5)}
    .sim-more:hover,.sim-clear:hover{background:rgba(255,255,255,.1)}
    .sim-sw{display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;font-size:14px;font-weight:700;color:#e5e7eb}
    .sim-sw small{display:block;margin-top:2px;font-size:11px;font-weight:500;color:#9ca3af}
    .sim-sw input{width:20px;height:20px;accent-color:#8b5cf6;flex:0 0 auto}
    `;
    document.head.appendChild(css);
})();
} catch (err) { console.error('[MIRVEL] 86-similar.js', err); }

;/* 87-screenshots.js */
try {
(() => {
    const MAX = 30;
    const $ = id => document.getElementById(id);
    const isOn = () => data.shotsOn !== false;
    const gameById = id => (data.games || []).find(g => g.id === Number(id));
    const arr = v => (Array.isArray(v) ? v : []);
    const srcOf = s => (/^data:image\//i.test(String(s || '')) ? String(s) : safeUrl(String(s || '')));
    const openId = () => (window.mhDetailGameId ? window.mhDetailGameId() : null);

    /* свои снимки + фото с меткой «Скриншот»; key = откуда и что */
    const items = g => [
        ...arr(g?.shots).map(p => ({ p, from: 'shots' })),
        ...arr(g?.photos).filter(p => p.label === 'Скриншот').map(p => ({ p, from: 'photos' }))
    ].map(x => ({ ...x, key: `${x.from}:${x.p.id}` }));

    let removed = null;   // { gameId, from, photo, idx } — для «Вернуть»
    let busy = false;

    const style = document.createElement('style');
    style.textContent = `
    .sh-fav{position:relative;margin:0 0 12px;border-radius:16px;overflow:hidden;border:1px solid rgba(250,204,21,.45);background:#05050a}
    .sh-fav>button{display:block;width:100%;aspect-ratio:16/9;max-height:360px;cursor:zoom-in}
    .sh-fav img{width:100%;height:100%;object-fit:contain}
    .sh-fav figcaption{display:flex;gap:8px;padding:8px 12px;font-size:12px;color:#d1d5db}
    .sh-fav figcaption b{color:#facc15;white-space:nowrap}
    .sh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .sh-item{position:relative;margin:0;min-width:0}
    .sh-open{display:block;width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#05050a;border:1px solid rgba(255,255,255,.08);cursor:zoom-in}
    .sh-open img{width:100%;height:100%;object-fit:cover}
    .sh-item.is-fav .sh-open{border-color:#facc15}
    .sh-star{position:absolute;top:6px;right:6px;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:16px;line-height:1}
    .sh-star[aria-pressed="true"]{color:#facc15}
    .sh-cap{font-size:11px;color:#9ca3af;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .sh-add{aspect-ratio:16/9;border:1px dashed rgba(255,255,255,.2);border-radius:10px;font-size:12px;font-weight:700;color:#9ca3af}
    .sh-add:hover{border-color:rgba(255,255,255,.45);color:#fff}
    #shots-lightbox-modal{position:fixed;inset:0;z-index:75;background:#000;display:flex;flex-direction:column}
    #shots-lightbox-modal.hidden{display:none}
    #shots-lightbox-modal:not(.hidden){align-items:stretch!important;justify-content:flex-start!important;padding:0!important}
    .sh-stage{flex:1;min-height:0;position:relative;touch-action:pan-y}
    .sh-stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
    .sh-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:72px;border-radius:12px;background:rgba(0,0,0,.55);color:#fff;font-size:30px}
    .sh-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:#0b0b12;color:#d1d5db}
    .sh-bar input{flex:1 1 240px;max-width:520px;background:#16161f;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 12px;font-size:13px;color:#fff}
    .sh-sw{display:flex;justify-content:space-between;align-items:center;gap:16px;font-weight:700}
    .sh-sw small{display:block;font-weight:400;color:#9ca3af}
    .sh-sw input{width:22px;height:22px;flex:0 0 auto}`;
    document.head.appendChild(style);

    /* ---------- блок на странице игры ---------- */
    function detailSec(g) {
        if (!isOn()) return '';
        const list = items(g);
        const own = arr(g.shots).length;
        const fav = list.find(x => x.p.fav);
        return `<div class="gd-sec mt-5" id="gd-shots-sec">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">Скриншоты (${list.length})</p>
                ${removed && removed.gameId === g.id ? '<button type="button" class="gd-tool" data-shot="undo">↩ Вернуть снимок</button>' : ''}
            </div>
            ${fav ? `<figure class="sh-fav"><button type="button" data-shot="open" data-key="${esc(fav.key)}" aria-label="Открыть любимый скриншот"><img src="${esc(srcOf(fav.p.src))}" alt="Любимый скриншот"></button>
                <figcaption><b>★ Любимый скриншот</b><span data-no-i18n>${esc(fav.p.note || '')}</span></figcaption></figure>` : ''}
            <div class="sh-grid">
                ${list.map(x => `<figure class="sh-item${x.p.fav ? ' is-fav' : ''}">
                    <button type="button" class="sh-open" data-shot="open" data-key="${esc(x.key)}" aria-label="Открыть скриншот"><img src="${esc(srcOf(x.p.src))}" alt="Скриншот" loading="lazy"></button>
                    <button type="button" class="sh-star" data-shot="fav" data-key="${esc(x.key)}" aria-pressed="${!!x.p.fav}" title="Любимый скриншот" aria-label="Любимый скриншот">${x.p.fav ? '★' : '☆'}</button>
                    <figcaption class="sh-cap" data-no-i18n>${esc(x.p.note || '')}</figcaption></figure>`).join('')}
                ${own < MAX ? '<button type="button" class="sh-add" data-shot="add">📸 Добавить скриншоты</button>' : ''}
            </div>
            ${list.length ? '' : '<p class="text-[11px] text-gray-500 mt-2">Добавьте снимки из игры: можно выбрать сразу несколько, перетащить сюда или вставить через Ctrl+V.</p>'}
        </div>`;
    }

    function redraw() {
        const sec = $('gd-shots-sec'), g = gameById(openId());
        if (sec && g) sec.outerHTML = detailSec(g);
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.multiple = true; fileInput.hidden = true;
    fileInput.id = 'sh-file';
    document.body.appendChild(fileInput);
    let targetId = null;

    async function addShots(files, gameId) {
        const list = [...files].filter(f => f.type.startsWith('image/'));
        if (!list.length || busy) return;
        busy = true;
        let added = 0, full = false, failed = 0;
        for (const file of list) {
            let src;
            try { src = await compressImage(file, 'photo'); } catch (_) { failed++; continue; }
            const g = gameById(gameId);
            if (!g) break;
            const before = arr(g.shots);
            if (before.length >= MAX) { full = true; break; }
            g.shots = [...before, { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), src, ts: Date.now() }];
            if (!persistData()) { g.shots = before; break; }   // память кончилась — о причине скажет хранилище
            added++;
        }
        busy = false;
        redraw();
        if (full) showToast(`Максимум ${MAX} скриншотов на игру`, 'error');
        else if (failed) showToast('Не удалось обработать картинку', 'error');
        else if (added) showToast(`Скриншоты добавлены: ${added}`, 'success');
    }
    fileInput.addEventListener('change', () => { addShots(fileInput.files, targetId); fileInput.value = ''; });

    function toggleFav(g, key) {
        const list = items(g);
        const cur = list.find(x => x.key === key);
        if (!cur) return;
        const on = !cur.p.fav;
        list.forEach(x => delete x.p.fav);
        if (on) cur.p.fav = true;   // любимый — один на игру
        persistData(); redraw();
    }

    function remove(g, key) {
        const x = items(g).find(i => i.key === key);
        if (!x) return;
        const idx = g[x.from].indexOf(x.p);
        removed = { gameId: g.id, from: x.from, photo: x.p, idx };
        g[x.from] = g[x.from].filter(p => p !== x.p);
        persistData(); refreshDetail(x.from);
    }

    function undo(g) {
        if (!removed || removed.gameId !== g.id) return;
        const { from, photo, idx } = removed;
        const list = [...arr(g[from])];
        if (from === 'shots' && list.length >= MAX) { showToast(`Максимум ${MAX} скриншотов на игру`, 'error'); return; }
        list.splice(Math.min(idx, list.length), 0, photo);
        if (photo.fav) items(g).forEach(x => delete x.p.fav);
        g[from] = list; removed = null;
        persistData(); refreshDetail(from);
    }

    // менялись обычные фото — перерисовать всю страницу игры, иначе только свой блок
    function refreshDetail(from) {
        if (from === 'photos' && window.openGameDetail) window.openGameDetail(openId());
        else redraw();
    }

    /* ---------- лайтбокс ---------- */
    const box = document.createElement('div');
    box.id = 'shots-lightbox-modal';
    box.className = 'hidden';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Просмотр скриншота');
    box.innerHTML = `
        <div class="sh-stage"><img id="sh-img" alt="Скриншот">
            <button type="button" class="sh-nav" data-lb="prev" style="left:10px" aria-label="Предыдущее">‹</button>
            <button type="button" class="sh-nav" data-lb="next" style="right:10px" aria-label="Следующее">›</button></div>
        <div class="sh-bar">
            <span id="sh-count" class="text-xs" data-no-i18n></span>
            <input id="sh-note" maxlength="140" placeholder="Подпись к снимку…" autocomplete="off">
            <button type="button" class="gd-tool" data-lb="fav"></button>
            <button type="button" class="gd-tool" data-lb="full">⛶ Весь экран</button>
            <button type="button" class="gd-tool is-danger" data-lb="del">🗑 Удалить</button>
            <button type="button" class="gd-tool" data-lb="close">✕ Закрыть</button>
        </div>`;
    document.body.appendChild(box);

    let gid = null, pos = 0, shown = null;
    const current = () => items(gameById(gid))[pos];

    function saveNote() {
        if (!shown) return;
        const v = $('sh-note').value.trim();
        if ((shown.p.note || '') === v) return;
        if (v) shown.p.note = v; else delete shown.p.note;
        persistData();
        if (openId() === gid) refreshDetail(shown.from);
    }

    function show() {
        const list = items(gameById(gid));
        if (!list.length) { close(); return; }
        pos = (pos + list.length) % list.length;
        shown = list[pos];
        $('sh-img').src = srcOf(shown.p.src);
        $('sh-note').value = shown.p.note || '';
        $('sh-count').textContent = `${pos + 1} / ${list.length}`;
        box.querySelector('[data-lb="fav"]').textContent = shown.p.fav ? '★ Любимый' : '☆ В любимые';
        box.querySelectorAll('.sh-nav').forEach(b => { b.hidden = list.length < 2; });
    }
    const step = d => { saveNote(); pos += d; show(); };
    function close() { box.classList.add('hidden'); }

    new MutationObserver(() => {
        if (!box.classList.contains('hidden') || !shown) return;
        saveNote(); shown = null;
        $('sh-img').removeAttribute('src');
        if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {});
    }).observe(box, { attributes: true, attributeFilter: ['class'] });

    box.addEventListener('click', e => {
        const b = e.target.closest('[data-lb]');
        if (!b) return;
        const act = b.dataset.lb;
        if (act === 'prev') step(-1);
        else if (act === 'next') step(1);
        else if (act === 'close') close();
        else if (act === 'full') {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            else box.requestFullscreen?.().catch(() => {});
        } else if (act === 'fav') { saveNote(); toggleFav(gameById(gid), shown.key); show(); }
        else if (act === 'del') {
            saveNote();
            remove(gameById(gid), shown.key);
            shown = null; show();
            showToast('Снимок удалён. Вернуть можно в блоке «Скриншоты»');
        }
    });
    $('sh-note').addEventListener('change', saveNote);
    $('sh-note').addEventListener('keydown', e => { if (e.key === 'Enter') { saveNote(); e.target.blur(); } });
    document.addEventListener('keydown', e => {
        if (box.classList.contains('hidden') || e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
    });
    let touchX = null;
    const stage = box.querySelector('.sh-stage');
    stage.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => {
        if (touchX == null) return;
        const dx = e.changedTouches[0].clientX - touchX; touchX = null;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    }, { passive: true });

    /* ---------- события блока ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('#gd-shots-sec [data-shot]');
        if (!b) return;
        const g = gameById(openId());
        if (!g) return;
        const act = b.dataset.shot, key = b.dataset.key;
        if (act === 'add') { targetId = g.id; fileInput.click(); }
        else if (act === 'fav') toggleFav(g, key);
        else if (act === 'undo') undo(g);
        else if (act === 'open') {
            gid = g.id; pos = Math.max(0, items(g).findIndex(x => x.key === key));
            show(); box.classList.remove('hidden');
        }
    });
    ['dragover', 'drop'].forEach(type => document.addEventListener(type, e => {
        if (!e.target.closest?.('#gd-shots-sec') || !e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault(); e.stopPropagation();
        if (type === 'drop') addShots(e.dataTransfer.files, openId());
    }, true));

    // Ctrl+V на странице игры: снимок из буфера обмена (только если поверх неё нет других окон)
    document.addEventListener('paste', e => {
        if (!$('gd-shots-sec') || e.target.closest?.('input, textarea, [contenteditable]')) return;
        const top = openModals();
        if (top.length !== 1 || top[0].id !== 'game-detail-modal') return;
        const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
        if (!files.length) return;
        e.preventDefault();
        addShots(files, openId());
    });

    window.mhShots = { on: isOn, detailSec };

    /* ---------- «Настройки → Игры» ---------- */
    function addSettings() {
        if ($('shots-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'shots-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">📸 Скриншоты игр</h3>
            <label class="sh-sw"><span>Галерея на странице игры<small>Если выключить, блок пропадёт, а снимки останутся в данных</small></span><input type="checkbox" id="sh-on" ${isOn() ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('sh-on').addEventListener('change', e => {
            data.shotsOn = e.target.checked; persistData();
            showToast(e.target.checked ? 'Скриншоты включены' : 'Скриншоты выключены');
        });
        return true;
    }
    function boot() {
        if (addSettings()) return;
        const prof = $('profile');
        if (!prof) return;
        const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); });
        mo.observe(prof, { childList: true, subtree: true });
    }
    document.addEventListener('mirvel-ready', () => setTimeout(boot, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 87-screenshots.js', err); }

;/* 88-cards.js */
try {
(() => {
    const SETS = [
        ['vin', 'Виниловая полка', '#7c3aed', [['💿', 'Первый оттиск'], ['🎚️', 'Тёплый звук'], ['🪡', 'Алмазная игла'], ['📀', 'Цветной пресс'], ['👑', 'Тестовый тираж']]],
        ['arc', 'Зал автоматов', '#db2777', [['🪙', 'Счастливый жетон'], ['🕹️', 'Верный джойстик'], ['👾', 'Пиксельный гость'], ['⚡', 'Комбо'], ['🏆', 'Рекорд зала']]],
        ['ret', 'Ретро-вечер', '#ea580c', [['📺', 'Тёплый кинескоп'], ['💾', 'Сохранение'], ['📼', 'Старая кассета'], ['🔌', 'Второй игрок'], ['🌟', 'Запечатанная копия']]],
        ['air', 'Ночной эфир', '#0891b2', [['📻', 'Волна'], ['🎧', 'Наушники'], ['🌙', 'Полночь'], ['🎙️', 'Прямой эфир'], ['🌌', 'Скрытый трек']]],
        ['col', 'Коллекционер', '#16a34a', [['🔍', 'Находка'], ['📦', 'Посылка'], ['🧾', 'Старый чек'], ['🗝️', 'Ключ от полки'], ['💎', 'Грааль']]]
    ].map(([id, name, color, cards]) => ({ id, name, color, cards: cards.map(([ico, t], i) => ({ id: id + i, ico, name: t, rare: i === 4 })) }));
    const ALL = SETS.flatMap(s => s.cards.map(c => ({ ...c, set: s })));
    const $ = id => document.getElementById(id);
    const isOn = () => data.cardsOn !== false;
    const store = () => ({ used: data.cards?.used || [], got: data.cards?.got || {} });

    function earned() {
        const keys = (data.unlockedAchievements || []).map(id => 'a:' + id);
        (data.games || []).forEach(g => (g.achList || []).forEach((a, i) => { if (a.done) keys.push(`g:${g.id}:${a.id || a.api || a.name || a.title || i}`); }));
        return [...new Set(keys)];
    }
    const pending = () => { const used = new Set(store().used); return earned().filter(k => !used.has(k)); };

    // 75% — карточка, которой ещё нет; редкая выпадает втрое реже обычной
    function pick(got) {
        const missing = ALL.filter(c => !got[c.id]);
        const pool = missing.length && Math.random() < .75 ? missing : ALL;
        const bag = pool.flatMap(c => (c.rare ? [c] : [c, c, c]));
        return bag[Math.floor(Math.random() * bag.length)];
    }

    function open(n) {
        const keys = pending().slice(0, n);
        if (!keys.length) return;
        const before = data.cards, s = store(), got = { ...s.got };
        const drop = keys.map(() => { const c = pick(got); const fresh = !got[c.id]; got[c.id] = (got[c.id] || 0) + 1; return { c, fresh }; });
        data.cards = { used: [...s.used, ...keys], got };
        if (!persistData()) { data.cards = before; return; }
        render();
        $('cd-list').innerHTML = drop.map(({ c, fresh }, i) => `<div class="cd-flip" style="--d:${Math.min(i, 12) * .12}s"><div>${face(c, got[c.id])}<span class="cd-back">🃏</span></div><p>${fresh ? '✨ Новая' : 'Повтор'}</p></div>`).join('');
        modal.classList.remove('hidden');
    }

    const face = (c, count) => `<figure class="cd-card${count ? '' : ' is-off'}${c.rare ? ' is-rare' : ''}" style="--c:${c.set.color}">
        <b>${count ? c.ico : '?'}</b><figcaption>${count ? c.name : 'Не выпала'}</figcaption>${count > 1 ? `<i data-no-i18n>×${count}</i>` : ''}</figure>`;

    function render() {
        const box = $('cards-block');
        if (!box) return;
        box.hidden = !isOn();
        if (!isOn()) return;
        const { got } = store(), left = pending().length;
        const badges = SETS.filter(s => s.cards.every(c => got[c.id])).length;
        const html = `<div class="cd-head"><div><h3 class="text-2xl font-bold">🃏 Карточки и значки</h3>
            <p class="text-sm text-gray-500">Каждая ачивка даёт одну карточку. Значков: ${badges} из ${SETS.length}</p></div>
            ${left ? `<div class="cd-btns"><button type="button" class="gd-tool" data-cd="1">Открыть карточку</button>${left > 1 ? `<button type="button" class="gd-tool" data-cd="all">Открыть все (${left})</button>` : ''}</div>` : '<span class="text-sm text-gray-500">Новых карточек пока нет</span>'}</div>
            ${SETS.map(s => {
                const have = s.cards.filter(c => got[c.id]).length, lvl = Math.min(...s.cards.map(c => got[c.id] || 0));
                return `<div class="cd-set${lvl ? ' is-done' : ''}" style="--c:${s.color}"><div class="cd-title"><span class="cd-badge">${lvl ? s.cards[4].ico : '🔒'}</span>
                    <div><b>${s.name}</b><small>${lvl ? `Значок получен, уровень ${lvl}` : `Собрано ${have} из 5`}</small><span class="cd-bar"><i style="width:${have * 20}%"></i></span></div></div>
                    <div class="cd-row">${s.cards.map(c => face({ ...c, set: s }, got[c.id])).join('')}</div></div>`;
            }).join('')}`;
        if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
    }

    const style = document.createElement('style');
    style.textContent = `#cards-block{margin-top:32px}.cd-head,.cd-btns,.cd-title{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.cd-head{justify-content:space-between;margin-bottom:16px}
    .cd-set{border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px;margin-bottom:12px}.cd-set.is-done{border-color:var(--c)}
    .cd-title{margin-bottom:10px;flex-wrap:nowrap}.cd-title small{display:block;color:#9ca3af}.cd-badge{font-size:30px}
    .cd-bar{display:block;width:160px;height:5px;border-radius:5px;background:rgba(255,255,255,.1)}.cd-bar i{display:block;height:100%;border-radius:5px;background:var(--c)}
    .cd-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;max-width:620px}
    .cd-card{position:relative;margin:0;aspect-ratio:3/4;border-radius:12px;border:2px solid var(--c);background:linear-gradient(160deg,var(--c),#111118 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:4px;color:#fff;text-align:center}
    .cd-card b{font-size:clamp(22px,5vw,40px)}.cd-card figcaption{font-size:10px;line-height:1.2;max-width:100%;overflow-wrap:anywhere}.cd-card i{position:absolute;top:3px;right:6px;font-size:11px}
    .cd-card.is-rare{border-color:#facc15;box-shadow:0 0 16px rgba(250,204,21,.4)}.cd-card.is-off{opacity:.3;box-shadow:none}
    #cards-drop-modal{position:fixed;inset:0;z-index:75;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;gap:16px;padding:24px;overflow:auto}#cards-drop-modal.hidden{display:none}#cards-drop-modal:not(.hidden){align-items:center!important;justify-content:flex-start!important;padding:24px!important}
    #cd-list{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin:auto 0}.cd-flip{width:140px;perspective:800px;text-align:center;color:#d1d5db;font-size:12px}
    .cd-flip>div{position:relative;transform-style:preserve-3d;animation:cdFlip .8s var(--d) both}.cd-flip .cd-card,.cd-back{backface-visibility:hidden}
    .cd-back{position:absolute;inset:0;transform:rotateY(180deg);border-radius:12px;background:#1e1b4b;display:flex;align-items:center;justify-content:center;font-size:44px}
    @keyframes cdFlip{from{transform:translateY(-60px) scale(.6) rotateY(180deg)}to{transform:none}}
    @media (prefers-reduced-motion:reduce){.cd-flip>div{animation:none}}`;
    document.head.appendChild(style);

    const modal = document.createElement('div');
    modal.id = 'cards-drop-modal'; modal.className = 'hidden';
    modal.innerHTML = '<div id="cd-list"></div><button type="button" class="gd-tool" data-cd="close">Забрать</button>';
    document.body.appendChild(modal);
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-cd]');
        if (!b) return;
        if (b.dataset.cd === 'close') modal.classList.add('hidden');
        else open(b.dataset.cd === 'all' ? Infinity : 1);
    });

    function addSettings() {
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        if ($('cards-card')) return true;
        const card = document.createElement('div');
        card.id = 'cards-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">🃏 Карточки и значки</h3><label class="sh-sw"><span>Карточки за ачивки<small>Если выключить, блок в «Достижениях» пропадёт, а карточки сохранятся</small></span><input type="checkbox" id="cd-on" ${isOn() ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('cd-on').addEventListener('change', e => { data.cardsOn = e.target.checked; persistData(); known = null; refresh(); });
        return true;
    }

    let known = null;
    function refresh() {
        const n = isOn() ? pending().length : 0;
        if (known !== null && n > known) showToast('🃏 Выпала карточка: откройте в «Достижениях»', 'success');
        known = n;
        if (pageShown('achievements')) render();
    }
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); refresh(); return r; };
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        const page = $('achievements');
        if (page && !$('cards-block')) { const d = document.createElement('div'); d.id = 'cards-block'; page.appendChild(d); }
        if (!addSettings()) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe($('profile'), { childList: true, subtree: true }); }
        refresh();
    }, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 88-cards.js', err); }

;/* 89-hover.js */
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

;/* 90-native.js */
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
