
;/* 41-fav-carousel.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const DEF = { auto: true, rows: false, speed: 1, order: 'default', kind: 'all' };
    let currentView;
    function view() {
        if (!currentView || currentView !== data.favView) currentView = data.favView = { ...DEF, ...(data.favView || {}) };
        return currentView;
    }
    const SPEED = [['🐢', 24], ['🚶', 45], ['🐇', 85]];
    const ORDERS = [['default', 'Как добавлено'], ['random', '🎲 Случайно'], ['title', 'А–Я'], ['type', 'По разделам'], ['recent', 'Новые сверху']];
    const KINDS = [['all', 'Всё', null], ['music', '🎵 Музыка', ['cds', 'vinyls']], ['games', '🎮 Игры', ['games']], ['stuff', '🛍️ Вещи', ['stuff']]];
    let seed = Math.random();
    let box = null, obs = null, raf = 0;
    let pos = 0, holdUntil = 0, lastSet = 0, last = 0, curSc = null;

    const css = document.createElement('style');
    css.textContent = `
    .fv-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:-4px 0 10px}
    .fv-sep{width:1px;height:18px;background:rgba(255,255,255,.12);margin:0 4px}
    .fv-b{padding:5px 11px;border-radius:999px;font-size:11px;font-weight:800;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .fv-b:hover{color:#fff}.fv-b.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:rgba(139,92,246,.2)}
    .fv-sel{padding:5px 8px;border-radius:999px;font-size:11px;font-weight:800;color:#d1d5db;background:#0d0d14;border:1px solid rgba(255,255,255,.1)}
    #mh-fav-row.fv-rows .mh-fav-scroll{flex-wrap:wrap;overflow:visible;justify-content:flex-start}
    #mh-fav-row[data-auto="1"]:not(.fv-rows) .mh-fav-scroll{scrollbar-width:none;mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent)}
    #mh-fav-row[data-auto="1"]:not(.fv-rows) .mh-fav-scroll::-webkit-scrollbar{display:none}
    #mh-fav-row[data-auto="0"]:not(.fv-rows) .mh-fav-scroll{scrollbar-width:thin;padding-bottom:.9rem}
    .mh-fav-tile .fv-ver{display:block;font-size:.62rem;color:var(--theme-btn,#a78bfa);font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    `;
    document.head.appendChild(css);

    const save2 = () => { try { persistData(); } catch (_) {} };
    const quiet = fn => { if (obs) obs.disconnect(); try { fn(); } finally { if (obs && box) obs.observe(box, { childList: true }); } };
    function rnd(n) { const x = Math.sin(n * 9301 + seed * 49297) * 233280; return x - Math.floor(x); }

    /* ---------- версии одной игры → одна карточка ---------- */
    function mergeVersions(sc) {
        const tiles = [...sc.querySelectorAll('.mh-fav-tile[data-fk="games"]:not(.fv-clone)')];
        if (tiles.length < 1 || !window.mhGameSiblings) return;
        const byId = new Map(tiles.map(t => [Number(t.dataset.fid), t]));
        const seen = new Set(), versions = window.mhGameVersionIndex?.();
        tiles.forEach(t => {
            const id = Number(t.dataset.fid);
            if (seen.has(id)) return;
            let group, prim;
            if (versions) {
                const result = versions(id); if (!result) return;
                group = result.group; prim = result.primary;
            } else {
                const g = (data.games || []).find(x => x.id === id); if (!g) return;
                group = [g, ...window.mhGameSiblings(g)]; prim = window.mhGamePrimary?.(g);
            }
            const members = group.filter(x => byId.has(x.id));
            members.forEach(m => seen.add(m.id));
            const rep = members.find(m => prim && m.id === prim.id) || members[0];
            const plats = [...new Set(members.map(m => m.platform).filter(Boolean))];
            const repTile = byId.get(rep.id);
            const small = repTile.querySelector('small');
            if (small && plats.length) small.innerHTML = plats.length > 1 ? `<span class="fv-ver">${plats.map(esc).join(' · ')}</span>` : esc(plats[0]);
            members.forEach(m => { if (m.id !== rep.id) byId.get(m.id).remove(); });
        });
    }
    function sortTiles(sc) {
        const o = view().order;
        if (o === 'default') return;
        const titles = new Map();
        const arr = [...sc.querySelectorAll('.mh-fav-tile:not(.fv-clone)')].map((t, idx) => {
            const k = t.dataset.fk, id = Number(t.dataset.fid);
            if ((o === 'title' || o === 'type') && !titles.has(k)) {
                titles.set(k, new Map((data[k] || []).map(it => [it.id, String(it.title || '')])));
            }
            return { t, idx, k, id, title: titles.get(k)?.get(id) || '' };
        });
        if (o === 'random') arr.sort((a, b) => rnd(a.id + a.idx) - rnd(b.id + b.idx));
        else if (o === 'title') arr.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
        else if (o === 'type') arr.sort((a, b) => a.k.localeCompare(b.k) || a.title.localeCompare(b.title, 'ru'));
        else if (o === 'recent') arr.sort((a, b) => b.id - a.id);
        else return;
        arr.forEach(x => sc.appendChild(x.t));
    }
    function applyKind(sc) {
        const k = KINDS.find(x => x[0] === view().kind) || KINDS[0];
        sc.querySelectorAll('.mh-fav-tile:not(.fv-clone)').forEach(t => { t.style.display = !k[2] || k[2].includes(t.dataset.fk) ? '' : 'none'; });
    }
    const realTiles = sc => [...sc.querySelectorAll('.mh-fav-tile:not(.fv-clone)')].filter(t => t.style.display !== 'none');

    /* ---------- зацикливание: копии карточек в конце ленты ---------- */
    function dropClones(sc) { sc.querySelectorAll('.fv-clone').forEach(c => c.remove()); sc._fvc = false; sc._fvp = 0; }
    function ensureClones(sc) {
        if (sc._fvc && (sc._fvp === 0 || sc.querySelector('.fv-clone'))) return true;
        const v = view();
        if (!v.auto || v.rows || !sc.clientWidth) return false;
        const tiles = realTiles(sc);
        if (!tiles.length) return false;
        const lastT = tiles[tiles.length - 1];
        const content = lastT.offsetLeft + lastT.offsetWidth - tiles[0].offsetLeft;
        if (content <= sc.clientWidth + 8) {
            // Окно могло расшириться после запуска прокрутки.
            dropClones(sc); sc._fvc = true;
            return true;
        }
        // Содержимое длиннее окна. Для перехода через границу ленты хватает одного повтора.
        quiet(() => {
            sc.querySelectorAll('.fv-clone').forEach(c => c.remove());
            tiles.forEach(t => { const n = t.cloneNode(true); n.classList.add('fv-clone'); n.setAttribute('aria-hidden', 'true'); n.tabIndex = -1; sc.appendChild(n); });
        });
        const first = sc.querySelector('.fv-clone');
        sc._fvp = first ? first.offsetLeft - tiles[0].offsetLeft : 0;
        sc._fvc = true;
        return true;
    }

    /* ---------- панель ---------- */
    function counts() {
        const all = [...box.querySelectorAll('.mh-fav-tile:not(.fv-clone)')];
        return k => !k[2] ? all.length : all.filter(t => k[2].includes(t.dataset.fk)).length;
    }
    function buildBar(sc) {
        if (box.querySelector('.fv-bar')) return;
        const bar = document.createElement('div');
        bar.className = 'fv-bar';
        bar.innerHTML = `<span data-fv-kinds class="contents"></span><span class="fv-sep"></span>
            <button type="button" class="fv-b" data-fv="auto" title="Бесконечная автопрокрутка"></button>
            <button type="button" class="fv-b" data-fv="speed" title="Скорость"></button>
            <button type="button" class="fv-b" data-fv="prev" title="Назад">◀</button>
            <button type="button" class="fv-b" data-fv="next" title="Вперёд">▶</button>
            <button type="button" class="fv-b" data-fv="rows"></button>
            <select class="fv-sel" data-fv="order" aria-label="Порядок">${ORDERS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
            <button type="button" class="fv-b" data-fv="shuffle" title="Перемешать">🎲</button>`;
        sc.insertAdjacentElement('beforebegin', bar);
    }
    function paintBar() {
        const v = view(), bar = box.querySelector('.fv-bar'); if (!bar) return;
        const q = k => bar.querySelector(`[data-fv="${k}"]`);
        const cnt = counts();
        bar.querySelector('[data-fv-kinds]').innerHTML = KINDS.filter(k => k[0] === 'all' || cnt(k) > 0).map(k => `<button type="button" class="fv-b${v.kind === k[0] ? ' is-on' : ''}" data-fv="kind" data-v="${k[0]}">${k[1]} <small>${cnt(k)}</small></button>`).join('');
        q('auto').textContent = v.auto ? '⏸ Автопрокрутка' : '▶ Автопрокрутка';
        q('auto').classList.toggle('is-on', v.auto);
        q('auto').style.display = v.rows ? 'none' : '';
        q('speed').style.display = v.auto && !v.rows ? '' : 'none';
        q('speed').textContent = SPEED[v.speed][0];
        q('prev').style.display = q('next').style.display = !v.auto && !v.rows ? '' : 'none';
        q('rows').textContent = v.rows ? '↔ Лентой' : '▦ Рядами';
        q('order').value = v.order;
        q('shuffle').style.display = v.order === 'random' ? '' : 'none';
        box.dataset.auto = v.auto ? '1' : '0';
        box.classList.toggle('fv-rows', v.rows);
    }
    function decorate() {
        if (!box || box.hidden) { syncAnimation(); return; }
        const sc = box.querySelector('.mh-fav-scroll'); if (!sc) { syncAnimation(); return; }
        quiet(() => {
            sc._fvc = false; sc._fvp = 0;
            mergeVersions(sc);
            sortTiles(sc);
            applyKind(sc);
            buildBar(sc);
            paintBar();
        });
        if (view().rows) sc.scrollLeft = 0;
        syncAnimation();
    }
    function redo() {                   // после смены настройки
        const sc = box.querySelector('.mh-fav-scroll'); if (!sc) return;
        quiet(() => { dropClones(sc); sortTiles(sc); applyKind(sc); paintBar(); });
        syncAnimation();
        pos = 0; sc.scrollLeft = 0; lastSet = 0; holdUntil = 0; curSc = sc;   // тумблер действует сразу: без паузы и без ожидания прокрутки
    }

    function onClick(e) {
        const b = e.target.closest('[data-fv]'); if (!b || b.tagName === 'SELECT') return;
        const v = view(), sc = box.querySelector('.mh-fav-scroll');
        e.stopPropagation();
        switch (b.dataset.fv) {
            case 'kind': v.kind = b.dataset.v; break;
            case 'auto': v.auto = !v.auto; break;
            case 'speed': v.speed = (v.speed + 1) % SPEED.length; break;
            case 'rows': v.rows = !v.rows; break;
            case 'shuffle': seed = Math.random(); break;
            case 'prev': sc.scrollBy({ left: -sc.clientWidth * .8, behavior: 'smooth' }); return;
            case 'next': sc.scrollBy({ left: sc.clientWidth * .8, behavior: 'smooth' }); return;
        }
        save2(); redo();
    }

    /* ---------- движение ---------- */
    let inView = !window.IntersectionObserver;
    function syncAnimation() {
        const sc = box?.querySelector('.mh-fav-scroll');
        if (sc && !box.hidden && inView && !document.hidden && view().auto && !view().rows) {
            if (!raf) raf = requestAnimationFrame(tick);
        } else {
            if (raf) cancelAnimationFrame(raf);
            raf = last = 0;
            if (!sc || box.hidden) curSc = null;
        }
    }
    function resized() {
        const sc = box?.querySelector('.mh-fav-scroll');
        if (sc) { sc._fvc = false; sc._fvp = 0; }
        syncAnimation();
    }
    function tick(ts) {
        raf = 0;
        const v = view();
        const sc = box && box.querySelector('.mh-fav-scroll');
        if (!sc || box.hidden || !inView || !v.auto || v.rows || document.hidden) { last = 0; return; }
        if (!box.offsetParent || !ensureClones(sc) || !sc._fvp) {
            last = 0;
            // При изменении ширины, видимости или состава ленты цикл запускается снова.
            if (!window.ResizeObserver && !box.offsetParent) raf = requestAnimationFrame(tick);
            return;
        }
        raf = requestAnimationFrame(tick);
        const dt = Math.min(0.1, Math.max(0, (ts - (last || ts)) / 1000)); last = ts;
        if (sc !== curSc) { curSc = sc; lastSet = -1; }        // блок перерисовался — возвращаем ленту туда, где она была
        const period = sc._fvp;
        if (lastSet < 0) { pos %= period; sc.scrollLeft = pos; lastSet = sc.scrollLeft; }
        if (Math.abs(sc.scrollLeft - lastSet) > 3) { pos = sc.scrollLeft; holdUntil = ts + 2500; }   // листаешь сам — не мешаем
        if (ts < holdUntil || sc.matches(':hover')) return;
        pos += SPEED[v.speed][1] * dt;
        if (pos >= period) pos %= period;
        sc.scrollLeft = pos;
        lastSet = sc.scrollLeft;
        if (Math.abs(lastSet - pos) > 2) pos = lastSet;   // браузер не принял значение — синхронизируемся
    }

    function attach() {
        box = $('mh-fav-row');
        if (!box) return false;
        if (box._fv) return true;
        box._fv = true;
        box.addEventListener('click', onClick, true);
        box.addEventListener('change', e => { const s = e.target.closest('select[data-fv="order"]'); if (!s) return; view().order = s.value; save2(); redo(); });
        const hold = ms => e => { if (e.target.closest && e.target.closest('.fv-bar')) return; holdUntil = performance.now() + ms; };
        box.addEventListener('touchstart', hold(3500), { passive: true });
        box.addEventListener('wheel', hold(2500), { passive: true });
        box.addEventListener('pointerdown', e => { if (!e.target.closest('.fv-bar')) holdUntil = performance.now() + 2500; }, { passive: true });
        document.addEventListener('visibilitychange', () => { last = 0; holdUntil = performance.now() + 300; lastSet = -1; syncAnimation(); });
        if (window.IntersectionObserver) {
            new IntersectionObserver(entries => {
                inView = entries[entries.length - 1].isIntersecting;
                syncAnimation();
            }).observe(box);
        }
        if (window.ResizeObserver) new ResizeObserver(resized).observe(box);
        else window.addEventListener('resize', resized);
        obs = new MutationObserver(() => decorate());
        obs.observe(box, { childList: true });
        decorate();
        return true;
    }
    function init() {
        if (attach()) return;
        let tries = 0;
        const iv = setInterval(() => { if (attach() || ++tries > 60) clearInterval(iv); }, 500);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 41-fav-carousel.js', err); }

;/* 42-platform-settings.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const prefs = () => {
        const p = data.platPrefs && typeof data.platPrefs === 'object' ? data.platPrefs : (data.platPrefs = {});
        if (!Array.isArray(p.hiddenPlats)) p.hiddenPlats = [];
        if (!Array.isArray(p.hiddenFams)) p.hiddenFams = [];
        if (!p.logos || typeof p.logos !== 'object') p.logos = {};
        return p;
    };
    const commit = () => { try { persistData(); } catch (_) {} try { updateUI(); } catch (_) {} };
    const TABS = [['profile', '👤', 'Профиль'], ['look', '🎨', 'Внешний вид'], ['games', '🎮', 'Игры'], ['sound', '🔊', 'Атмосфера'], ['prompts', '📝', 'Промпты'], ['data', '💾', 'Данные']];
    let tab = 'profile';
    try { const t = sessionStorage.getItem('mh-set-tab'); if (TABS.some(x => x[0] === t)) tab = t; } catch (_) {}

    const css = document.createElement('style');
    css.textContent = `
    .plat-ico:has(> svg),.plat-ico:has(> img){background:transparent!important}
    .plat-ico > svg,.plat-ico > img{width:100%;height:100%;display:block}
    #mh-set-tabs{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:-14px 0 22px;padding:2px 0 6px;-webkit-overflow-scrolling:touch}
    #mh-set-tabs::-webkit-scrollbar{display:none}
    .mhst{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:999px;font-size:13px;font-weight:800;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:color .2s,background .2s,border-color .2s,transform .2s}
    .mhst:hover{color:#fff;transform:translateY(-1px)}
    .mhst.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:linear-gradient(135deg,rgba(139,92,246,.35),rgba(34,211,238,.14));box-shadow:0 4px 16px rgba(139,92,246,.22)}
    #profile[data-stab] [data-stab]{display:none!important}
    ${TABS.map(t => `#profile[data-stab="${t[0]}"] [data-stab="${t[0]}"]{display:block!important}`).join('\n    ')}
    #profile:not([data-stab="profile"]) > .grid{grid-template-columns:minmax(0,1fr)!important;max-width:980px}
    #profile .glass.p-8{padding:1.4rem 1.6rem!important}
    @keyframes mhstIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    #profile [data-stab]{animation:mhstIn .28s ease both}
    /* платформы */
    .ps-intro{font-size:12.5px;color:#9ca3af;line-height:1.55}
    .ps-fam{border-radius:16px;padding:12px 14px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);transition:opacity .2s}
    .ps-fam-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;font-size:13px;font-weight:900;color:#e5e7eb}
    .ps-fam.is-off .ps-fam-h{color:#6b7280}
    .ps-list{display:flex;flex-wrap:wrap;gap:8px}
    .ps-plat{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 4px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);transition:opacity .2s,background .2s}
    .ps-plat.is-off{opacity:.42;background:transparent;border-style:dashed}
    .ps-plat.is-off .ps-name{text-decoration:line-through}
    .ps-logo{width:30px;height:30px;border-radius:50%;padding:0;overflow:hidden;position:relative;flex:0 0 auto;border:0;background:transparent;cursor:pointer}
    .ps-logo:hover::after{content:'⬆';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);color:#fff;font-size:13px}
    .ps-name{font-size:12px;font-weight:800;color:#e5e7eb;padding:2px 4px;background:none;border:0;cursor:pointer}
    .ps-x{width:20px;height:20px;border-radius:50%;font-size:10px;color:#fca5a5;background:rgba(239,68,68,.15);border:0;cursor:pointer}
    .ps-sw{position:relative;display:inline-block;width:38px;height:22px;flex:0 0 auto}
    .ps-sw input{position:absolute;inset:0;opacity:0;cursor:pointer;margin:0}
    .ps-sw i{position:absolute;inset:0;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);transition:background .2s;pointer-events:none}
    .ps-sw i::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#e5e7eb;transition:transform .2s}
    .ps-sw input:checked + i{background:linear-gradient(135deg,#8b5cf6,#22d3ee);border-color:transparent}
    .ps-sw input:checked + i::after{transform:translateX(16px);background:#fff}
    .ps-reset{align-self:flex-start;padding:8px 16px;border-radius:12px;font-size:12px;font-weight:800;color:#e5e7eb;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);cursor:pointer}
    `;
    document.head.appendChild(css);

    /* ---------- блок «Платформы» ---------- */
    function renderCard() {
        const card = $('plat-settings-card'); const G = window.mhGamePlat;
        if (!card || !G) return;
        const p = prefs(), L = window.mhPlatLogo;
        const famOff = f => f !== 'other' && p.hiddenFams.includes(f);
        card.querySelector('#ps-body').innerHTML = G.FAMILY_KEYS.map(f => {
            const fam = G.FAMILIES[f], list = G.PLATFORMS.filter(x => x[2] === f);
            const off = famOff(f);
            return `<div class="ps-fam${off ? ' is-off' : ''}">
                <div class="ps-fam-h"><span>${esc(fam.glyph)} ${esc(fam.name)}</span>
                    ${f === 'other' ? '<span class="text-[11px] text-gray-500 font-semibold">всегда доступно</span>' : `<label class="ps-sw" title="Показывать семейство при добавлении игры"><input type="checkbox" data-pf="${f}" ${off ? '' : 'checked'}><i></i></label>`}</div>
                <div class="ps-list">${list.map(([name]) => {
                    const pOff = off || p.hiddenPlats.includes(name);
                    const has = L && L.hasCustom(name);
                    return `<div class="ps-plat${pOff ? ' is-off' : ''}">
                        <button type="button" class="ps-logo" data-up="${esc(name)}" title="Загрузить свой логотип">${L ? L.svg(name, 30) : ''}</button>
                        <button type="button" class="ps-name" data-tg="${esc(name)}" title="${pOff ? 'Показывать при добавлении' : 'Скрыть при добавлении'}">${esc(name)}</button>
                        ${has ? `<button type="button" class="ps-x" data-rs="${esc(name)}" title="Вернуть встроенный логотип">✕</button>` : ''}</div>`;
                }).join('')}</div></div>`;
        }).join('');
    }
    function toCircle(file) {
        return new Promise((res, rej) => {
            const fr = new FileReader();
            fr.onerror = () => rej(new Error('read'));
            fr.onload = () => {
                const im = new Image();
                im.onerror = () => rej(new Error('img'));
                im.onload = () => {
                    const S = 160, c = document.createElement('canvas'); c.width = c.height = S;
                    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
                    const k = Math.max(S / im.width, S / im.height), w = im.width * k, h = im.height * k;
                    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.clip();
                    g.drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
                    res(c.toDataURL('image/png'));
                };
                im.src = fr.result;
            };
            fr.readAsDataURL(file);
        });
    }
    function buildCard() {
        if ($('plat-settings-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host || !window.mhGamePlat) return false;
        const card = document.createElement('div');
        card.id = 'plat-settings-card';
        card.className = 'glass p-8 rounded-3xl space-y-4';
        card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">🎮 Платформы</h3>
            <p class="ps-intro">Нажми на <b>кружок</b>, чтобы загрузить свой логотип — картинка сама станет круглой. Нажми на <b>название</b> или выключи семейство, чтобы убрать платформу из выбора при добавлении игры. Уже добавленные игры остаются на месте.</p>
            <div id="ps-body" class="space-y-3"></div>
            <button type="button" class="ps-reset" id="ps-reset">↺ Показать все платформы</button>
            <input type="file" id="ps-file" accept="image/*" class="hidden">`;
        host.appendChild(card);
        let target = '';
        card.addEventListener('click', e => {
            const up = e.target.closest('[data-up]'), tg = e.target.closest('[data-tg]'), rs = e.target.closest('[data-rs]');
            const p = prefs();
            if (up) { target = up.dataset.up; $('ps-file').value = ''; $('ps-file').click(); return; }
            if (tg) { const n = tg.dataset.tg, i = p.hiddenPlats.indexOf(n); i < 0 ? p.hiddenPlats.push(n) : p.hiddenPlats.splice(i, 1); commit(); renderCard(); return; }
            if (rs) { delete p.logos[rs.dataset.rs]; commit(); renderCard(); return; }
            if (e.target.closest('#ps-reset')) { p.hiddenPlats = []; p.hiddenFams = []; commit(); renderCard(); try { showToast('Все платформы снова доступны ✅', 'success'); } catch (_) {} }
        });
        card.addEventListener('change', async e => {
            const f = e.target.closest('[data-pf]');
            if (f) {
                const p = prefs(), k = f.dataset.pf, i = p.hiddenFams.indexOf(k);
                if (f.checked) { if (i >= 0) p.hiddenFams.splice(i, 1); } else if (i < 0) p.hiddenFams.push(k);
                commit(); renderCard(); return;
            }
            if (e.target.id === 'ps-file') {
                const file = e.target.files && e.target.files[0];
                if (!file || !target) return;
                if (!/^image\//.test(file.type) || file.size > 8 * 1024 * 1024) { try { showToast('Нужна картинка до 8 МБ', 'error'); } catch (_) {} return; }
                try { prefs().logos[target] = await toCircle(file); commit(); renderCard(); try { showToast('Логотип сохранён ✨', 'success'); } catch (_) {} }
                catch (_) { try { showToast('Не удалось прочитать картинку', 'error'); } catch (__) {} }
            }
        });
        renderCard();
        return true;
    }

    /* ---------- вкладки ---------- */
    function tabOf(b) {
        if (b.id === 'plat-settings-card') return 'games';
        if (b.id === 'prompts-card') return 'prompts';
        if (b.id === 'friends-card' || b.id === 'account-card') return 'profile';
        if (b.id === 'magnet-card') return 'look';
        if (b.id === 'audit-card') return 'data';
        if (b.id === 'appearance-card' || b.id === 'ui-custom-card') return 'look';
        const t = ((b.querySelector('h3, h2')?.textContent) || '') + ' ' + b.id;
        if (/Артист месяца|Альбом месяца/i.test(t)) return 'none';   // блоки больше не нужны — скрыты (поля остаются в DOM)
        if (/Аккаунт/i.test(t)) return 'profile';
        if (/Внешний вид|Оформление|Тема/i.test(t)) return 'look';
        if (/атмосфер|проигрыв/i.test(t)) return 'sound';
        if (/Платформ|Копировать|Steam|игр/i.test(t)) return 'games';
        return 'data';
    }
    function organize() {
        const prof = $('profile'); if (!prof) return;
        buildCard();
        const grid = prof.querySelector(':scope > .grid'); if (!grid) return;
        const blocks = [...grid.querySelectorAll(':scope > .glass, :scope > div:not(.glass) > *')].filter(b => b.querySelector('h2,h3') || b.id);
        const count = {};
        blocks.forEach(b => { const t = tabOf(b); b.dataset.stab = t; count[t] = (count[t] || 0) + 1; });
        let nav = $('mh-set-tabs');
        if (!nav) {
            nav = document.createElement('nav'); nav.id = 'mh-set-tabs'; nav.setAttribute('role', 'tablist');
            prof.querySelector(':scope > h2')?.insertAdjacentElement('afterend', nav);
            nav.addEventListener('click', e => {
                const b = e.target.closest('[data-t]'); if (!b) return;
                tab = b.dataset.t; try { sessionStorage.setItem('mh-set-tab', tab); } catch (_) {}
                organize();
            });
        }
        const shown = TABS.filter(t => count[t[0]]);
        if (!shown.some(t => t[0] === tab)) tab = shown[0] ? shown[0][0] : 'profile';
        const sig = shown.map(t => t[0]).join();
        if (nav.dataset.sig !== sig) {
            nav.dataset.sig = sig;
            nav.innerHTML = shown.map(t => `<button type="button" class="mhst" role="tab" data-t="${t[0]}">${t[1]} ${t[2]}</button>`).join('');
        }
        nav.querySelectorAll('[data-t]').forEach(b => { const on = b.dataset.t === tab; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
        if (prof.dataset.stab !== tab) prof.dataset.stab = tab;
    }

    let q = 0;
    const schedule = () => { if (q) return; q = requestAnimationFrame(() => { q = 0; organize(); }); };
    function init() {
        const prof = $('profile'); if (!prof) return;
        organize();
        new MutationObserver(schedule).observe(prof, { childList: true, subtree: true });
        let n = 0; const iv = setInterval(() => { organize(); if (++n > 10) clearInterval(iv); }, 800);   // блоки, которые другие скрипты добавляют позже
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(() => { organize(); try { updateUI(); } catch (_) {} }, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 42-platform-settings.js', err); }

;/* 43-ui-custom.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const DEF = { radius: 0, dense: false, scale: 100, noAnim: false };      // radius 0 = как задумано дизайном
    const prefs = () => {
        const p = data.uiPrefs && typeof data.uiPrefs === 'object' ? data.uiPrefs : (data.uiPrefs = {});
        Object.keys(DEF).forEach(k => { if (typeof p[k] !== typeof DEF[k]) p[k] = DEF[k]; });
        return p;
    };
    const commit = () => { try { persistData(); } catch (_) {} };

    const css = document.createElement('style');
    css.textContent = `
    /* --- анимация открытия панелей «Настроить» --- */
    #mh-games-panel:not(.hidden),.mh-cfg-panel:not(.hidden){transform-origin:top center;animation:mh-panel-in .32s cubic-bezier(.2,.8,.2,1)}
    @keyframes mh-panel-in{from{opacity:0;transform:translateY(-10px) scale(.985)}to{opacity:1;transform:none}}
    #mh-games-panel:not(.hidden) .mgp-row,.mh-cfg-panel:not(.hidden) .mgp-row{animation:mh-row-in .3s ease-out both}
    ${Array.from({ length: 10 }, (_, i) => `#mh-games-panel:not(.hidden) .mgp-row:nth-child(${i + 2}),.mh-cfg-panel:not(.hidden) .mgp-row:nth-child(${i + 2}){animation-delay:${(i * 0.025).toFixed(3)}s}`).join('\n    ')}
    @keyframes mh-row-in{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}
    @media(prefers-reduced-motion:reduce){#mh-games-panel,.mh-cfg-panel,.mgp-row{animation:none!important}}

    /* --- страница настроек: аккуратнее и живее --- */
    #profile .glass.rounded-3xl{position:relative;border:1px solid rgba(255,255,255,.08);transition:border-color .25s,transform .25s}
    #profile .glass.rounded-3xl:hover{border-color:rgba(var(--theme-rgb,139,92,246),.35)}
    #profile .glass.rounded-3xl > h3.font-bold{display:flex;align-items:center;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.07);margin-bottom:2px}
    #profile .glass.rounded-3xl > h3.font-bold::after{content:"";flex:1}
    #profile[data-stab] [data-stab]{animation:mh-tab-in .3s ease-out}
    @keyframes mh-tab-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    #mh-set-tabs{position:sticky;top:0;z-index:5;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding-top:8px;margin-top:-18px}

    /* --- блок «Интерфейс» --- */
    #ui-custom-card .uc-row{display:flex;flex-direction:column;gap:6px}
    #ui-custom-card .uc-lbl{display:flex;justify-content:space-between;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#9ca3af}
    #ui-custom-card .uc-lbl output{color:#fff;letter-spacing:0;text-transform:none}
    #ui-custom-card input[type=range]{width:100%;accent-color:var(--theme-btn,#8b5cf6)}
    #ui-custom-card .uc-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:14px;color:#d1d5db;cursor:pointer;padding:6px 0}
    #ui-custom-card .uc-sw small{display:block;color:#6b7280;font-size:12px}
    #ui-custom-card .uc-sw input{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:42px;height:24px;border-radius:999px;background:rgba(255,255,255,.12);position:relative;cursor:pointer;transition:background .2s}
    #ui-custom-card .uc-sw input::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
    #ui-custom-card .uc-sw input:checked{background:var(--theme-btn,#8b5cf6)}
    #ui-custom-card .uc-sw input:checked::after{transform:translateX(18px)}
    #ui-custom-card .uc-reset{align-self:flex-start;font-size:12px;font-weight:700;color:#9ca3af;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);cursor:pointer}
    #ui-custom-card .uc-reset:hover{color:#fff}

    /* --- применение настроек --- */
    body.mh-uc-radius .glass{border-radius:var(--mh-uc-r)!important}
    body.mh-uc-dense #profile .glass.p-8,body.mh-uc-dense .glass.p-8{padding:1rem 1.1rem!important}
    body.mh-uc-dense .space-y-6 > :not([hidden]) ~ :not([hidden]){margin-top:.9rem!important}
    body.mh-uc-noanim *,body.mh-uc-noanim *::before,body.mh-uc-noanim *::after{animation-duration:.001s!important;animation-iteration-count:1!important;transition-duration:.001s!important}
    `;
    document.head.appendChild(css);

    function apply() {
        const p = prefs(), b = document.body;
        b.classList.toggle('mh-uc-radius', p.radius > 0);
        if (p.radius > 0) b.style.setProperty('--mh-uc-r', p.radius + 'px'); else b.style.removeProperty('--mh-uc-r');
        b.classList.toggle('mh-uc-dense', !!p.dense);
        b.classList.toggle('mh-uc-noanim', !!p.noAnim);
        document.documentElement.style.fontSize = p.scale === 100 ? '' : (16 * p.scale / 100) + 'px';
    }

    function build() {
        if ($('ui-custom-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'ui-custom-card';
        card.className = 'glass p-8 rounded-3xl space-y-4';
        card.dataset.stab = 'look';
        card.innerHTML = `<h3 class="font-bold text-xl">🧩 Интерфейс</h3>
            <div class="uc-row"><div class="uc-lbl"><span>Скругление карточек</span><output id="uc-r-out"></output></div>
                <input type="range" id="uc-radius" min="0" max="40" step="2" aria-label="Скругление карточек"></div>
            <div class="uc-row"><div class="uc-lbl"><span>Размер текста</span><output id="uc-s-out"></output></div>
                <input type="range" id="uc-scale" min="85" max="120" step="5" aria-label="Размер текста"></div>
            <label class="uc-sw"><span>Компактные блоки<small>Меньше отступов — больше помещается на экран</small></span><input type="checkbox" id="uc-dense"></label>
            <label class="uc-sw"><span>Без анимаций<small>Мгновенные переходы, меньше нагрузки на телефон</small></span><input type="checkbox" id="uc-noanim"></label>
            <button type="button" class="uc-reset" id="uc-reset">↺ Сбросить интерфейс</button>`;
        host.appendChild(card);
        const sync = () => {
            const p = prefs();
            $('uc-radius').value = p.radius; $('uc-r-out').textContent = p.radius ? p.radius + ' px' : 'по умолчанию';
            $('uc-scale').value = p.scale; $('uc-s-out').textContent = p.scale + '%';
            $('uc-dense').checked = !!p.dense; $('uc-noanim').checked = !!p.noAnim;
        };
        card.addEventListener('input', e => {
            const p = prefs();
            if (e.target.id === 'uc-radius') p.radius = Number(e.target.value) || 0;
            else if (e.target.id === 'uc-scale') p.scale = Number(e.target.value) || 100;
            else return;
            apply(); sync(); commit();
        });
        card.addEventListener('change', e => {
            const p = prefs();
            if (e.target.id === 'uc-dense') p.dense = e.target.checked;
            else if (e.target.id === 'uc-noanim') p.noAnim = e.target.checked;
            else return;
            apply(); commit();
        });
        card.addEventListener('click', e => {
            if (!e.target.closest('#uc-reset')) return;
            Object.assign(prefs(), DEF); apply(); sync(); commit();
            try { showToast('Интерфейс сброшен', 'success'); } catch (_) {}
        });
        sync();
        return true;
    }

    function init() {
        apply();
        if (!build()) { const prof = $('profile'); if (prof) { const mo = new MutationObserver(() => { if (build()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); } }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => { apply(); build(); }, { once: true });   // данные могли загрузиться позже файла
})();
} catch (err) { console.error('[MIRVEL] 43-ui-custom.js', err); }

;/* 44-steam-page.js */
try {
(() => {
    'use strict';
    const KEY = 'mh_steam_view';           // '0' = классический вид
    const $ = id => document.getElementById(id);
    const on = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (_) { return true; } };

    const css = document.createElement('style');
    css.textContent = `
    #game-detail-modal .stm-hero{display:none}
    #game-detail-modal .stm-tools{position:absolute;left:14px;top:12px;z-index:5;display:flex;gap:6px;flex-wrap:nowrap}
    @media(max-width:640px){#game-detail-modal .stm-ban-btn .lbl{display:none}}
    #game-detail-modal .stm-ban-btn{display:none}
    #game-detail-modal.mh-steam .stm-ban-btn{display:block}
    #game-detail-modal .stm-switch,#game-detail-modal .stm-ban-btn{position:static;padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#d1d5db;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);cursor:pointer;transition:background .2s,color .2s}
    #game-detail-modal .stm-ban-btn:hover{background:rgba(0,0,0,.75);color:#fff}
    #game-detail-modal .stm-switch{padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#d1d5db;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);cursor:pointer;transition:background .2s,color .2s}
    #game-detail-modal .stm-switch:hover{background:rgba(0,0,0,.75);color:#fff}
    #game-detail-modal.mh-steam{--stm-rgb:139,92,246;--stm-acc:color-mix(in srgb,rgb(var(--stm-rgb)) 62%,#fff)}
    #game-detail-modal.mh-steam .gd-panel{position:relative;padding:0!important;overflow-x:hidden;background:#0b0b12!important}

    /* ---------- баннер: высота подгоняется под шапку (см. fit() в JS), обложка всегда целиком внутри ---------- */
    #game-detail-modal.mh-steam .stm-hero{display:block;position:absolute;left:0;right:0;top:0;height:340px;overflow:hidden;pointer-events:none;z-index:0}
    .stm-bg{width:100%;height:100%;object-fit:cover;filter:blur(30px) saturate(1.5) brightness(.8);transform:scale(1.35)}
    .stm-glow{position:absolute;inset:0;background:radial-gradient(90% 120% at 12% 0%,rgba(var(--stm-rgb),.55),transparent 62%),radial-gradient(60% 80% at 100% 0%,rgba(var(--stm-rgb),.22),transparent 70%)}
    .stm-fade{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(8,8,14,.25) 0%,rgba(8,8,14,.15) 40%,rgba(11,11,18,.82) 82%,#0b0b12 100%)}
    .stm-line{position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,rgba(var(--stm-rgb),.8) 25%,rgba(var(--stm-rgb),.8) 75%,transparent);opacity:.7}

    #game-detail-modal.mh-steam #gd-body{position:relative;z-index:1;padding:58px 30px 30px}
    @media(max-width:640px){#game-detail-modal.mh-steam #gd-body{padding:58px 14px 20px}}
    #game-detail-modal.mh-steam #gd-body > .flex:first-child{position:relative;align-items:stretch;gap:26px}

    /* обложка */
    #game-detail-modal.mh-steam #gd-body .gd-cover{width:220px;height:220px;flex:0 0 auto;border-radius:16px;overflow:hidden;
        box-shadow:0 22px 50px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.16),0 0 46px rgba(var(--stm-rgb),.38);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s}
    #game-detail-modal.mh-steam #gd-body .gd-cover:hover{transform:translateY(-3px) scale(1.015);box-shadow:0 28px 60px rgba(0,0,0,.75),0 0 0 1px rgba(255,255,255,.22),0 0 60px rgba(var(--stm-rgb),.55)}
    #game-detail-modal.mh-steam #gd-body .gd-cover img{width:100%;height:100%;object-fit:cover;display:block}
    @media(max-width:640px){#game-detail-modal.mh-steam #gd-body .gd-cover{width:100%;height:auto;aspect-ratio:1/1;max-width:240px;margin:0 auto}}

    /* инфо справа от обложки — по центру её высоты */
    #game-detail-modal.mh-steam #gd-body > .flex:first-child > .min-w-0{align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:10px;padding-right:0}
    #game-detail-modal.mh-steam #gd-body > .flex:first-child > .min-w-0 > *{margin:0!important}
    #game-detail-modal.mh-steam #gd-body h3{font-size:clamp(1.9rem,4vw,2.9rem)!important;line-height:1.04;letter-spacing:-.025em;text-shadow:0 3px 22px rgba(0,0,0,.8)}
    #game-detail-modal.mh-steam #gd-body h3::after{content:'';display:block;width:54px;height:4px;margin-top:12px;border-radius:999px;background:linear-gradient(90deg,rgb(var(--stm-rgb)),transparent);box-shadow:0 0 16px rgba(var(--stm-rgb),.6)}
    #game-detail-modal.mh-steam #gd-body .text-purple-300.font-bold{font-size:1.15rem!important;color:var(--stm-acc)!important;font-weight:900;letter-spacing:.01em;text-shadow:0 2px 12px rgba(0,0,0,.6)}
    #game-detail-modal.mh-steam .gd-chip{background:rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(8px)}

    /* кнопки действий — в правом верхнем углу, на одной линии с переключателем вида */
    #game-detail-modal.mh-steam #gd-body > .flex:first-child > .flex.shrink-0{position:absolute;top:-48px;right:0;flex-direction:row!important;flex-wrap:wrap;justify-content:flex-end;max-width:72%;align-self:auto}
    @media(max-width:640px){#game-detail-modal.mh-steam #gd-body > .flex:first-child > .flex.shrink-0{top:-50px;max-width:100%}}
    #game-detail-modal.mh-steam .gd-tool{background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);padding:6px 12px;font-size:12px}
    #game-detail-modal.mh-steam .gd-tool:hover{background:rgba(var(--stm-rgb),.45);border-color:rgba(var(--stm-rgb),.75)}

    /* статус — как кнопка «ИГРАТЬ» */
    .stm-pill{pointer-events:none;align-self:flex-start;display:inline-flex;align-items:center;gap:9px;padding:12px 28px!important;border-radius:10px!important;font-size:15px!important;font-weight:900!important;letter-spacing:.07em;text-transform:uppercase;
        box-shadow:0 10px 28px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.2),inset 0 -2px 0 rgba(0,0,0,.18)}

    /* плитки статистики — одной полосой под баннером */
    #game-detail-modal.mh-steam .gdx-tiles{display:flex;flex-wrap:wrap;gap:0;margin-top:30px;padding:16px 8px;border-radius:16px;background:linear-gradient(180deg,rgba(255,255,255,.045),rgba(0,0,0,.35));border:1px solid rgba(255,255,255,.09);box-shadow:0 14px 40px rgba(0,0,0,.35)}
    #game-detail-modal.mh-steam .gdx-tile{flex:1 1 130px;background:none;border:0;border-left:1px solid rgba(255,255,255,.09);border-radius:0;padding:2px 20px;backdrop-filter:none}
    #game-detail-modal.mh-steam .gdx-tile:first-child{border-left:0}
    #game-detail-modal.mh-steam .gdx-tile small{color:color-mix(in srgb,rgb(var(--stm-rgb)) 55%,#9ca3af)}
    #game-detail-modal.mh-steam .gdx-tile b{font-size:1.55rem}
    @media(max-width:640px){#game-detail-modal.mh-steam .gdx-tile{flex-basis:45%;border-left:0;padding:8px 12px}}
    .stm-bar{height:4px;border-radius:4px;background:rgba(255,255,255,.12);margin-top:8px;overflow:hidden}
    .stm-bar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#fbbf24,#f59e0b)}

    /* секции */
    #game-detail-modal.mh-steam .gd-sec{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:18px;padding:18px 20px}
    #game-detail-modal.mh-steam .gd-sec-title{display:flex;align-items:center;gap:10px}
    #game-detail-modal.mh-steam .gd-sec-title::before{content:'';width:4px;height:16px;border-radius:3px;background:linear-gradient(180deg,rgb(var(--stm-rgb)),transparent);flex:0 0 auto}

    /* ---------- настройка баннера ---------- */
    .stm-pop{position:absolute;left:14px;top:50px;z-index:8;width:min(340px,calc(100% - 28px));max-height:calc(100% - 70px);overflow:auto;padding:14px;border-radius:18px;background:rgba(12,12,20,.94);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(18px);box-shadow:0 20px 60px rgba(0,0,0,.7);display:none;font-size:12px;color:#d1d5db}
    .stm-pop.is-open{display:block}
    .stm-pop h4{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9ca3af;font-weight:800;margin:12px 0 6px}
    .stm-pop h4:first-child{margin-top:0}
    .stm-pop .sp-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .stm-pop .sp-b{padding:6px 11px;border-radius:999px;font-weight:700;font-size:12px;color:#d1d5db;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);cursor:pointer}
    .stm-pop .sp-b.is-on{color:#fff;border-color:rgb(var(--stm-rgb));background:rgba(var(--stm-rgb),.3)}
    .stm-pop .sp-b:disabled{opacity:.4;cursor:default}
    .stm-pop .sp-sl{display:grid;grid-template-columns:92px 1fr 34px;gap:8px;align-items:center;margin:6px 0}
    .stm-pop .sp-sl.is-off{opacity:.35;pointer-events:none}
    .stm-pop input[type=range]{width:100%;accent-color:rgb(var(--stm-rgb))}
    .stm-pop input[type=color]{width:38px;height:28px;padding:0;border:0;background:none;cursor:pointer}
    .stm-pop .sp-note{color:#6b7280;font-size:11px;margin-top:6px;line-height:1.35}
    .stm-pop .sp-x{position:absolute;right:10px;top:8px;background:none;border:0;color:#9ca3af;font-size:16px;cursor:pointer}
    `;
    document.head.appendChild(css);

    let hero, bg, sw, pop;

    function build() {
        const m = $('game-detail-modal');
        const panel = m && m.querySelector('.gd-panel');
        if (!panel) return false;
        if (m.dataset.stm === '1') return true;
        m.dataset.stm = '1';
        hero = document.createElement('div'); hero.className = 'stm-hero'; hero.setAttribute('aria-hidden', 'true');
        hero.innerHTML = '<img class="stm-bg" alt=""><div class="stm-glow"></div><div class="stm-fade"></div><div class="stm-line"></div>';
        bg = hero.firstElementChild;
        sw = document.createElement('button'); sw.type = 'button'; sw.className = 'stm-switch';
        sw.addEventListener('click', () => { try { localStorage.setItem(KEY, on() ? '0' : '1'); } catch (_) {} apply(); });
        const tools = document.createElement('div'); tools.className = 'stm-tools';
        const bb = document.createElement('button'); bb.type = 'button'; bb.className = 'stm-ban-btn'; bb.innerHTML = '🖼️<span class="lbl"> Баннер</span>'; bb.setAttribute('aria-label', 'Настроить баннер'); bb.title = 'Настроить баннер';
        bb.addEventListener('click', e => { e.stopPropagation(); togglePop(); });
        tools.append(sw, bb);
        pop = document.createElement('div'); pop.className = 'stm-pop'; pop.addEventListener('click', e => e.stopPropagation());
        panel.prepend(pop); panel.prepend(tools); panel.prepend(hero);
        wirePop();
        panel.addEventListener('click', e => { if (pop.classList.contains('is-open') && !pop.contains(e.target)) pop.classList.remove('is-open'); });
        apply();
        return true;
    }

    // высота баннера = низ шапки (обложка + инфо) + запас: обложка всегда лежит целиком внутри баннера
    function fit() {
        const m = $('game-detail-modal'), body = $('gd-body');
        if (!m || !body || !hero || !m.classList.contains('mh-steam')) return;
        const hdr = body.firstElementChild;
        if (!hdr) return;
        const extra = [0, 90, 200][(curItem() || {}).bannerH | 0] || 0;   // «выше» / «максимум» из настроек баннера
        hero.style.height = Math.min(560 + extra, Math.max(250, hdr.offsetTop + hdr.offsetHeight + 36 + extra)) + 'px';
    }

    function apply() {
        const m = $('game-detail-modal'); if (!m) return;
        m.classList.toggle('mh-steam', on());
        if (sw) sw.textContent = on() ? '🎨 Классический вид' : '🎨 Steam-вид';
        fit();
    }

    // средний насыщенный цвет обложки → акцент страницы
    const hexToRgb = h => { const x = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!x) return ''; const n = parseInt(x[1], 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };
    function tint(src) {
        const m = $('game-detail-modal'); if (!m) return;
        const own = hexToRgb((curItem() || {}).accent);
        if (own) { m.style.setProperty('--stm-rgb', own); return; }      // свой цвет акцента перебивает авто-цвет обложки
        m.style.removeProperty('--stm-rgb');
        const im = new Image();
        if (/^https?:/i.test(src)) im.crossOrigin = 'anonymous';
        im.onload = () => {
            try {
                const c = document.createElement('canvas'); c.width = c.height = 16;
                const x = c.getContext('2d'); x.drawImage(im, 0, 0, 16, 16);
                const d = x.getImageData(0, 0, 16, 16).data;
                let r = 0, g = 0, b = 0, w = 0;
                for (let i = 0; i < d.length; i += 4) {
                    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
                    const sat = mx ? (mx - mn) / mx : 0, wt = sat * sat * (mx / 255) + 0.02;
                    r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
                }
                if (!w) return;
                let R = r / w, G = g / w, B = b / w;
                const k = 150 / Math.max(R, G, B, 1);            // подтягиваем яркость, чтобы тёмные обложки тоже давали заметный цвет
                if (k > 1) { R *= k; G *= k; B *= k; }
                m.style.setProperty('--stm-rgb', `${Math.round(R)},${Math.round(G)},${Math.round(B)}`);
            } catch (_) { /* картинка с чужого домена — остаётся фиолетовый */ }
        };
        im.src = src;
    }

    function sync() {
        if (!build()) return;
        if (!$('gd-body')) return;
        paintBanner();
        // остальные скрипты достраивают страницу чуть позже — ждём
        setTimeout(decorate, 80);
    }

    /* =====================================================
       Свой баннер: режим (обложка / своя размытая / своя чёткая), размытие, затемнение, позиция, высота, цвет акцента.
       Всё хранится в самой игре (banner, bannerMode, bannerBlur, bannerDim, bannerPos, bannerH, accent) и уходит в бэкап вместе с ней.
       ===================================================== */
    const curItem = () => { try { const id = window.mhDetailGameId && window.mhDetailGameId(); return ((typeof data !== 'undefined' && data && data.games) || []).find(g => g.id === id) || null; } catch (_) { return null; } };
    const persist = () => { try { if (typeof save === 'function') save(); } catch (_) {} };
    let lastKey = '';
    function paintBanner() {
        const body = $('gd-body'), m = $('game-detail-modal'); if (!body || !bg) return;
        const it = curItem() || {};
        const img = body.querySelector('.gd-cover img');
        const cover = img && img.getAttribute('src') || '';
        const mode = it.bannerMode === 'blur' || it.bannerMode === 'sharp' ? it.bannerMode : 'auto';
        const custom = mode !== 'auto' && it.banner;
        const src = custom ? it.banner : cover;
        const dim = Math.min(80, Math.max(0, Number(it.bannerDim) || 0)) / 100;
        const st = bg.style;
        if (src) {
            if (bg.getAttribute('src') !== src) bg.src = src;
            bg.style.display = '';
            if (custom && mode === 'sharp') {
                st.filter = dim ? `brightness(${(1 - dim).toFixed(2)})` : 'none';
                st.transform = 'none';
                st.objectPosition = `50% ${Math.min(100, Math.max(0, it.bannerPos == null ? 50 : Number(it.bannerPos)))}%`;
            } else if (custom) {
                const b = Math.min(60, Math.max(0, it.bannerBlur == null ? 18 : Number(it.bannerBlur)));
                st.filter = `blur(${b}px) saturate(1.3) brightness(${(.85 * (1 - dim)).toFixed(2)})`;
                st.transform = `scale(${(1 + Math.max(.04, b / 90)).toFixed(2)})`;
                st.objectPosition = `50% ${Math.min(100, Math.max(0, it.bannerPos == null ? 50 : Number(it.bannerPos)))}%`;
            } else {   // прежний вид: размытая обложка
                st.filter = dim ? `blur(30px) saturate(1.5) brightness(${(.8 * (1 - dim)).toFixed(2)})` : '';
                st.transform = ''; st.objectPosition = '';
            }
        } else { bg.removeAttribute('src'); bg.style.display = 'none'; }
        const key = (it.id || '') + '|' + (cover.length) + '|' + (it.accent || '');
        if (key !== lastKey) { lastKey = key; if (cover || it.accent) tint(cover); else m.style.removeProperty('--stm-rgb'); }
        fit();
        if (pop && pop.classList.contains('is-open')) fillPop();
    }

    function togglePop() {
        if (!pop) return;
        const open = !pop.classList.contains('is-open');
        pop.classList.toggle('is-open', open);
        if (open) fillPop();
    }
    function fileToBanner(file) {
        return new Promise((res, rej) => {
            const url = URL.createObjectURL(file), im = new Image();
            im.onload = () => {
                try {
                    const sc = Math.min(1, 1800 / im.width), c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc));
                    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                    res(c.toDataURL('image/jpeg', 0.82));
                } catch (e) { rej(e); } finally { URL.revokeObjectURL(url); }
            };
            im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
            im.src = url;
        });
    }
    function fillPop() {
        const it = curItem(); if (!it) { pop.innerHTML = ''; return; }
        const mode = it.bannerMode === 'blur' || it.bannerMode === 'sharp' ? it.bannerMode : 'auto';
        const has = !!it.banner, num = (v, d) => (v == null || v === '' ? d : Number(v));
        const dim = num(it.bannerDim, 0), blur = num(it.bannerBlur, 18), pos = num(it.bannerPos, 50), bh = it.bannerH | 0;
        const accHex = /^#[0-9a-f]{6}$/i.test(it.accent || '') ? it.accent : '#8b5cf6';
        const modeBtn = (k, label, dis) => `<button type="button" class="sp-b${mode === k ? ' is-on' : ''}" data-m="${k}"${dis ? ' disabled' : ''}>${label}</button>`;
        const slider = (k, label, v, min, max, off) => `<label class="sp-sl${off ? ' is-off' : ''}"><span>${label}</span><input type="range" data-s="${k}" min="${min}" max="${max}" value="${v}"><b data-v="${k}">${v}</b></label>`;
        pop.innerHTML = `<button type="button" class="sp-x" data-a="close" aria-label="Закрыть">×</button>
            <h4>Баннер</h4>
            <div class="sp-row">${modeBtn('auto', '🌫 Обложка, размыта')}${modeBtn('blur', '🖼️ Своя, размытая', !has)}${modeBtn('sharp', '🏞 Своя, чёткая', !has)}</div>
            <div class="sp-row" style="margin-top:8px"><button type="button" class="sp-b" data-a="upload">${has ? '📤 Заменить картинку' : '📤 Загрузить свою картинку'}</button>${has ? '<button type="button" class="sp-b" data-a="remove">🗑 Убрать</button>' : ''}<input type="file" accept="image/*" hidden data-a="file"></div>
            <div class="sp-row" style="margin-top:8px"><button type="button" class="sp-b" data-a="banner-url">🔗 По ссылке</button>${it.steamAppId ? '<button type="button" class="sp-b" data-a="banner-steam">🎮 Из Steam (широкий)</button>' : ''}</div>
            ${has ? '' : '<div class="sp-note">Загрузи картинку — режимы «своя» станут доступны.</div>'}
            <h4>Обложка игры (картинка в списке)</h4>
            <div class="sp-row"><button type="button" class="sp-b" data-a="cover-up">📤 Заменить обложку</button><button type="button" class="sp-b" data-a="cover-url">🔗 По ссылке</button>${it.steamAppId ? '<button type="button" class="sp-b" data-a="cover-steam">🎮 Из Steam</button>' : ''}<input type="file" accept="image/*" hidden data-a="cover-file"></div>
            <div class="sp-note">Плохое качество или не та картинка — подставь свою.</div>
            <h4>Вид</h4>
            ${slider('bannerBlur', 'Размытие', blur, 0, 60, mode !== 'blur')}
            ${slider('bannerDim', 'Затемнение', dim, 0, 80, false)}
            ${slider('bannerPos', 'Позиция', pos, 0, 100, mode === 'auto')}
            <div class="sp-row" style="margin-top:6px"><span style="width:92px">Высота</span>${['Авто', 'Выше', 'Максимум'].map((l, i) => `<button type="button" class="sp-b${bh === i ? ' is-on' : ''}" data-h="${i}">${l}</button>`).join('')}</div>
            <h4>Цвет акцента</h4>
            <div class="sp-row"><input type="color" value="${accHex}" data-a="accent"><button type="button" class="sp-b${it.accent ? '' : ' is-on'}" data-a="accent-auto">Авто (по обложке)</button></div>
            <div class="sp-row" style="margin-top:12px"><button type="button" class="sp-b" data-a="reset">↺ Сбросить всё</button></div>`;
    }
    async function askUrl(msg) {
        try { if (window.mhPrompt) { const v = await window.mhPrompt(msg, { title: 'Картинка по ссылке', placeholder: 'https://…', okText: 'Применить' }); return v && /^https?:\/\//i.test(v.trim()) ? v.trim() : null; } } catch (_) {}
        const v = window.prompt(msg + ' (https://…)'); return v && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;
    }
    // после смены обложки перерисовываем страницу игры, а окно настроек баннера оставляем открытым
    function reopen(it) { try { window.openGameDetail(it.id); setTimeout(() => { try { paintBanner(); pop.classList.add('is-open'); fillPop(); } catch (_) {} }, 120); } catch (_) {} try { showToast('Обложка обновлена 🖼️', 'success'); } catch (_) {} }
    function wirePop() {
        let t = null;
        const later = () => { clearTimeout(t); t = setTimeout(persist, 400); };
        pop.addEventListener('click', async e => {
            const it = curItem(); if (!it) return;
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.m) { it.bannerMode = b.dataset.m; persist(); paintBanner(); fillPop(); }
            else if (b.dataset.h != null) { it.bannerH = Number(b.dataset.h); persist(); paintBanner(); fillPop(); }
            else if (b.dataset.a === 'close') pop.classList.remove('is-open');
            else if (b.dataset.a === 'upload') pop.querySelector('input[data-a=file]').click();
            else if (b.dataset.a === 'cover-up') pop.querySelector('input[data-a=cover-file]').click();
            else if (b.dataset.a === 'banner-url' || b.dataset.a === 'cover-url') {
                const isCover = b.dataset.a === 'cover-url';
                const u = await askUrl(isCover ? 'Ссылка на картинку для обложки' : 'Ссылка на картинку для баннера');
                if (!u) return;
                if (isCover) { it.img = u; persist(); reopen(it); }
                else { it.banner = u; it.bannerMode = 'sharp'; persist(); paintBanner(); fillPop(); }
            }
            else if (b.dataset.a === 'banner-steam' && it.steamAppId) { it.banner = `https://cdn.cloudflare.steamstatic.com/steam/apps/${it.steamAppId}/library_hero.jpg`; it.bannerMode = 'sharp'; persist(); paintBanner(); fillPop(); }
            else if (b.dataset.a === 'cover-steam' && it.steamAppId) { it.img = `https://cdn.cloudflare.steamstatic.com/steam/apps/${it.steamAppId}/library_600x900_2x.jpg`; persist(); reopen(it); }
            else if (b.dataset.a === 'remove') { delete it.banner; it.bannerMode = 'auto'; persist(); paintBanner(); fillPop(); }
            else if (b.dataset.a === 'accent-auto') { delete it.accent; lastKey = ''; persist(); paintBanner(); fillPop(); }
            else if (b.dataset.a === 'reset') { ['banner', 'bannerMode', 'bannerBlur', 'bannerDim', 'bannerPos', 'bannerH', 'accent'].forEach(k => delete it[k]); lastKey = ''; persist(); paintBanner(); fillPop(); }
        });
        pop.addEventListener('input', e => {
            const it = curItem(); if (!it) return;
            const r = e.target;
            if (r.dataset.s) { it[r.dataset.s] = Number(r.value); const o = pop.querySelector(`[data-v="${r.dataset.s}"]`); if (o) o.textContent = r.value; paintBannerLight(); later(); }
            else if (r.dataset.a === 'accent') { it.accent = r.value; lastKey = ''; paintBannerLight(); later(); }
        });
        pop.addEventListener('change', async e => {
            const f = e.target;
            if (f.dataset.a === 'cover-file' && f.files && f.files[0]) {
                const it = curItem(); if (!it) return;
                try { it.img = await compressImage(f.files[0], { max: 900, quality: 0.86 }); persist(); reopen(it); }
                catch (_) { try { showToast('Не удалось прочитать картинку', 'error'); } catch (__) {} }
                f.value = ''; return;
            }
            if (f.dataset.a !== 'file' || !f.files || !f.files[0]) return;
            const it = curItem(); if (!it) return;
            try {
                it.banner = await fileToBanner(f.files[0]);
                it.bannerMode = it.bannerMode === 'sharp' ? 'sharp' : 'blur';
                persist(); paintBanner(); fillPop();
            } catch (_) { alert('Не удалось прочитать картинку'); }
            f.value = '';
        });
    }
    // во время перетаскивания ползунка popover не перерисовываем (иначе ползунок «слетает»)
    function paintBannerLight() { const open = pop.classList.contains('is-open'); pop.classList.remove('is-open'); paintBanner(); if (open) pop.classList.add('is-open'); }

    function decorate() {
        const body = $('gd-body'); if (!body || !body.firstElementChild) return;
        fit();
        const ci = body.querySelector('.gd-cover img');
        if (ci && !ci.complete) ci.addEventListener('load', fit, { once: true });
        // большая пилюля статуса под ценой
        if (!body.querySelector('.stm-pill')) {
            const st = body.querySelector('.gx-status.is-on');
            const price = body.querySelector(':scope > .flex .text-purple-300.font-bold');
            if (st && price) {
                const p = document.createElement('div');
                p.className = (st.className.replace(/\bgv-st\b/, '') + ' stm-pill').trim();
                p.textContent = st.textContent.trim();
                price.insertAdjacentElement('afterend', p);
            }
        }
        // прогресс-бар у плитки ачивок
        body.querySelectorAll('.gdx-tile').forEach(t => {
            if (t.querySelector('.stm-bar') || !/🏆/.test(t.textContent)) return;
            const pct = parseInt(t.querySelector('b')?.textContent, 10);
            if (pct >= 0) t.insertAdjacentHTML('beforeend', `<div class="stm-bar"><i style="width:${Math.min(100, pct)}%"></i></div>`);
        });
    }

    function init() {
        const body = $('gd-body'); if (!body) return;
        build();
        new MutationObserver(sync).observe(body, { childList: true });
        window.addEventListener('resize', fit);
        if (window.ResizeObserver) new ResizeObserver(fit).observe(body);
    }
    if ($('gd-body')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 44-steam-page.js', err); }

;/* 45-wishlist-games.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = v => Number(v) || 0;
    const wl = () => (data.wishlists || []);
    const isG = i => !!i && i.category === 'games';
    const gp = () => window.mhGamePlat || { PLATFORMS: [], FAMILIES: {}, FAMILY_KEYS: [], DIGITAL_STORES: new Set() };
    const famOf = n => ((gp().PLATFORMS.find(p => p[0] === n)) || [])[2] || 'other';
    const logo = (n, px) => { try { return window.mhPlatLogo ? window.mhPlatLogo.svg(n, px) : ''; } catch (_) { return ''; } };
    const pill = n => { try { return window.mhPlatLogo && window.mhPlatLogo.pill ? window.mhPlatLogo.pill(n) : E(n); } catch (_) { return E(n); } };
    const fmtD = d => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

    let fOn = false;          // включён фильтр «🎮 Игры»
    let fPlat = '';           // фильтр по платформе внутри игр
    let sortM = '';           // '' = как в общей сортировке | release | deal | cheap | prio

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #wishlists > div:first-child{flex-wrap:wrap}
    #wishlists > div:first-child h2{white-space:nowrap}
    .wg-in{width:100%;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:13px 14px;color:#fff;font-size:14px;outline:none;color-scheme:dark;transition:border-color .2s}
    .wg-in:focus{border-color:rgba(139,92,246,.6)}
    select.wg-in{background:#0d0d14;color:#d1d5db}
    .wg-lbl{display:block;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#9ca3af;margin:0 0 5px}
    #wg-fields{display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:16px;background:rgba(139,92,246,.07);border:1px dashed rgba(139,92,246,.35)}
    #wg-fields.hidden{display:none}
    .wg-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .wg-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08)}
    .wg-seg button{padding:10px;border-radius:9px;font-size:13px;font-weight:800;color:#9ca3af;cursor:pointer;transition:all .2s}
    .wg-seg button.is-on{color:#fff;background:linear-gradient(135deg,rgba(139,92,246,.7),rgba(34,211,238,.4));box-shadow:0 4px 14px rgba(139,92,246,.3)}

    #wg-panel{margin:0 0 22px;padding:16px 18px;border-radius:24px;background:linear-gradient(160deg,rgba(139,92,246,.1),rgba(34,211,238,.04));border:1px solid rgba(255,255,255,.08)}
    #wg-panel.hidden{display:none}
    .wg-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
    .wg-stat{padding:11px 14px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07)}
    .wg-stat small{display:block;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#6b7280}
    .wg-stat b{display:block;margin-top:3px;font-size:1.2rem;font-weight:900;color:#fff;font-family:var(--font-display,inherit);line-height:1.15}
    .wg-stat b.is-hot{color:#6ee7b7}
    .wg-stat em{display:block;font-style:normal;font-size:10px;color:#9ca3af;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .wg-line{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin-top:12px}
    .wg-line > span.t{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280;min-width:78px}
    .wg-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .wg-chip:hover{color:#fff;background:rgba(255,255,255,.1)}
    .wg-chip.is-on{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.85);background:rgba(var(--theme-rgb,139,92,246),.28)}
    .wg-chip svg{display:block;flex:0 0 auto}
    .wg-chip i{font-style:normal;font-size:10px;opacity:.7}
    .wg-empty{margin-top:12px;padding:18px;border-radius:16px;text-align:center;font-size:13px;color:#9ca3af;background:rgba(0,0,0,.25);border:1px dashed rgba(255,255,255,.12)}
    .wg-empty button{margin-top:10px;padding:9px 18px;border-radius:12px;font-weight:800;font-size:13px;color:#fff;background:linear-gradient(135deg,var(--theme-btn,#8b5cf6),#06b6d4);cursor:pointer}

    #wishlist-grid .release-container.wg-game .media-disc{display:none}
    #wishlist-grid .wg-game .release-card{background-image:linear-gradient(160deg,rgba(139,92,246,.12),transparent 55%)}
    #wishlist-grid .wg-game.is-hot .release-card{border-color:rgba(52,211,153,.5);box-shadow:0 0 0 1px rgba(52,211,153,.25),0 12px 34px rgba(16,185,129,.14)}
    .wg-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}
    .wg-tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;color:#d1d5db;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);white-space:nowrap}
    .wg-tag.is-soon{color:#fcd34d;background:rgba(245,158,11,.14);border-color:rgba(245,158,11,.4)}
    .wg-tag.is-out{color:#a5b4fc;background:rgba(99,102,241,.14);border-color:rgba(99,102,241,.4)}
    .wg-tag.is-hot{color:#6ee7b7;background:rgba(16,185,129,.16);border-color:rgba(52,211,153,.5)}
    .wg-goal{margin-top:10px}
    .wg-goal > div{display:flex;justify-content:space-between;gap:8px;font-size:10px;color:#9ca3af}
    .wg-goal b{color:#fff;font-family:var(--font-display,inherit)}
    .wg-bar{height:5px;border-radius:5px;background:rgba(255,255,255,.1);margin-top:5px;overflow:hidden}
    .wg-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#8b5cf6,#22d3ee);transition:width .4s}
    .wg-bar.is-hot i{background:linear-gradient(90deg,#10b981,#34d399)}

    #wg-buy{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6);backdrop-filter:blur(10px)}
    #wg-buy.hidden{display:none}
    #wg-buy .wg-box{width:100%;max-width:440px;max-height:92vh;overflow-y:auto;padding:26px;border-radius:26px;display:flex;flex-direction:column;gap:13px;border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 80px rgba(0,0,0,.6)}
    #wg-buy .wg-head{display:flex;gap:14px;align-items:center}
    #wg-buy .wg-head .pic{width:64px;height:64px;border-radius:14px;overflow:hidden;flex:0 0 auto;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:28px;border:1px solid rgba(255,255,255,.1)}
    #wg-buy .wg-head .pic img{width:100%;height:100%;object-fit:cover}
    #wg-buy .wg-head h3{font-weight:900;font-size:1.15rem;line-height:1.2;overflow-wrap:anywhere}
    #wg-buy .wg-head p{font-size:11px;color:#9ca3af;margin-top:2px}
    #wg-buy .wg-acts{display:flex;gap:10px;margin-top:4px}
    #wg-buy .wg-acts button{flex:1;padding:13px;border-radius:14px;font-weight:800;font-size:14px;color:#fff;background:rgba(255,255,255,.1);cursor:pointer}
    #wg-buy .wg-acts button.go{flex:1.6;background:linear-gradient(135deg,#10b981,#06b6d4)}
    `;
    document.head.appendChild(css);

    /* ---------- платформы ---------- */
    function platOptions(sel) {
        const { PLATFORMS, FAMILIES, FAMILY_KEYS } = gp();
        const pr = data.platPrefs || {};
        const hid = n => (pr.hiddenPlats || []).includes(n) || (famOf(n) !== 'other' && (pr.hiddenFams || []).includes(famOf(n)));
        return FAMILY_KEYS.map(f => {
            const rows = PLATFORMS.filter(p => p[2] === f && (!hid(p[0]) || p[0] === sel));
            if (!rows.length) return '';
            return `<optgroup label="${E((FAMILIES[f] || {}).name || f)}">${rows.map(p => `<option value="${E(p[0])}"${p[0] === sel ? ' selected' : ''}>${E(p[0])}</option>`).join('')}</optgroup>`;
        }).join('');
    }

    /* ---------- форма добавления / редактирования ---------- */
    function ensureModal() {
        if ($('wg-fields') || !$('gear-fields-container')) return;
        const sel = $('item-category');
        if (sel && !sel.querySelector('option[value="games"]')) {
            const o = document.createElement('option'); o.value = 'games'; o.textContent = '🎮 Игры';
            sel.insertBefore(o, sel.firstChild);
        }
        const box = document.createElement('div');
        box.id = 'wg-fields'; box.className = 'hidden';
        box.innerHTML = `
            <div><label class="wg-lbl" for="wg-platform">Платформа</label><select id="wg-platform" class="wg-in"></select></div>
            <div><span class="wg-lbl">Формат</span>
                <div class="wg-seg" id="wg-format" data-v="digital"><button type="button" data-v="digital">☁️ Цифровая</button><button type="button" data-v="disc">💿 Диск</button></div></div>
            <div class="wg-row">
                <div><label class="wg-lbl" for="wg-release">Дата выхода</label><input id="wg-release" type="date" class="wg-in"></div>
                <div><label class="wg-lbl" for="wg-target">Куплю при цене ≤ (₴)</label><input id="wg-target" type="number" min="0" placeholder="например, 300" class="wg-in"></div>
            </div>
            <div><label class="wg-lbl" for="wg-edition">Издание</label><input id="wg-edition" maxlength="60" placeholder="Deluxe, GOTY, Collector's…" class="wg-in"></div>`;
        $('gear-fields-container').insertAdjacentElement('afterend', box);
        $('wg-format').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) setFmt(b.dataset.v); });
        $('wg-platform').addEventListener('change', () => { if (gp().DIGITAL_STORES.has($('wg-platform').value)) setFmt('digital'); });
    }
    function setFmt(v) {
        const seg = $('wg-format'); if (!seg) return;
        seg.dataset.v = v;
        seg.querySelectorAll('button').forEach(b => b.classList.toggle('is-on', b.dataset.v === v));
    }
    function syncModal() {
        ensureModal();
        const sel = $('item-category'); if (!sel) return;
        const g = sel.value === 'games';
        $('wg-fields')?.classList.toggle('hidden', !g);
        $('item-artist')?.classList.toggle('hidden', g);
        const t = $('item-title'); if (t) t.placeholder = g ? 'Название игры' : 'Название альбома / Товара';
        const w = $('item-where-bought'); if (w) w.placeholder = g ? 'Магазин (Steam, PS Store…)' : 'Магазин / Покупка';
        const pr = $('item-price'); if (pr) pr.placeholder = g ? 'Цена сейчас (₴)' : 'Цена (₴)';
        const aa = $('aa-row'); if (aa) aa.style.display = g ? 'none' : '';
        if (g) ['music-fields-container', 'clothing-fields-container', 'gear-fields-container', 'rating-stars-wrapper'].forEach(id => $(id)?.classList.add('hidden'));
    }
    function fillModal(type, id) {
        ensureModal();
        const sel = $('item-category');
        const opt = sel && sel.querySelector('option[value="games"]');
        if (opt) { opt.disabled = type !== 'wishlists'; opt.hidden = type !== 'wishlists'; }
        if (type === 'wishlists' && sel) {
            const item = id ? wl().find(x => x.id === parseInt(id)) : null;
            const preset = !id && (window.__wgPreset || fOn);
            window.__wgPreset = false;
            if (isG(item) || preset) {
                sel.value = 'games';
                const plat = (item && item.platform) || data.wgLastPlat || 'Steam';
                $('wg-platform').innerHTML = platOptions(plat);
                $('wg-platform').value = plat;
                setFmt(item ? (item.digital ? 'digital' : 'disc') : (gp().DIGITAL_STORES.has(plat) ? 'digital' : 'disc'));
                $('wg-release').value = (item && item.releaseDate) || '';
                $('wg-target').value = (item && item.targetPrice) || '';
                $('wg-edition').value = (item && item.edition) || '';
            }
        }
        syncModal();
    }
    function readFields() {
        return {
            platform: $('wg-platform').value,
            digital: $('wg-format').dataset.v === 'digital',
            releaseDate: $('wg-release').value || '',
            targetPrice: Math.max(0, parseFloat($('wg-target').value) || 0),
            edition: $('wg-edition').value.trim()
        };
    }

    /* ---------- обёртки над старыми функциями ---------- */
    const origToggle = window.toggleCategoryFields;
    if (typeof origToggle === 'function') window.toggleCategoryFields = function () { const r = origToggle.apply(this, arguments); try { syncModal(); } catch (_) {} return r; };

    const origOpen = window.openModal;
    if (typeof origOpen === 'function') window.openModal = function (type, id) {
        const r = origOpen.apply(this, arguments);
        try { fillModal(type, id); } catch (e) { console.warn('[wishlist-games]', e); }
        return r;
    };

    const origSave = window.saveItem;
    if (typeof origSave === 'function') window.saveItem = async function () {
        let f = null, idStr = '', before = null;
        try {
            if ($('edit-type').value === 'wishlists' && $('item-category').value === 'games') {
                f = readFields(); idStr = $('edit-id').value;
                before = new Set(wl().map(x => x.id));
            }
        } catch (_) {}
        const r = await origSave.apply(this, arguments);
        if (f) {
            const item = idStr ? wl().find(x => x.id === parseInt(idStr)) : wl().find(x => !before.has(x.id));
            if (item) {
                Object.assign(item, f, { artist: '' });
                if (f.releaseDate) item.year = parseInt(f.releaseDate) || item.year;
                data.wgLastPlat = f.platform;
                try { persistData(); updateUI(); } catch (_) {}
            }
        }
        return r;
    };

    const origFilter = window.setFilter;
    if (typeof origFilter === 'function') window.setFilter = function (t) {
        if (t === 'games') { fOn = true; return origFilter.call(this, null); }
        fOn = false; fPlat = ''; sortM = '';
        return origFilter.apply(this, arguments);
    };

    const origBuy = window.openPurchaseMoveModal;
    if (typeof origBuy === 'function') window.openPurchaseMoveModal = function (id) {
        const item = wl().find(w => w.id === id);
        if (isG(item)) return openBuy(item);
        return origBuy.apply(this, arguments);
    };

    const origBudget = window.updateHobbyBudgetPlanner;
    if (typeof origBudget === 'function') window.updateHobbyBudgetPlanner = function () {
        const r = origBudget.apply(this, arguments);
        try {
            const el = $('category-budget-breakdown');
            const gs = wl().filter(isG);
            if (!el || !gs.length) return r;
            const budget = data.hobbyBudget || 2500;
            const total = wl().reduce((s, i) => s + num(i.price), 0);
            const sum = gs.reduce((s, i) => s + num(i.price), 0);
            const share = total ? Math.round(sum / total * 100) : 0;
            const div = document.createElement('div');
            div.className = 'glass p-3 rounded-2xl border border-white/5 flex flex-col justify-between hover:border-white/10 transition-colors';
            div.dataset.cat = 'games';
            div.innerHTML = `
                <div><div class="flex justify-between items-center text-[10px] font-black uppercase tracking-wider mb-1"><span style="color:#a78bfa">🎮 Игры</span><span class="text-gray-500">${gs.length} шт.</span></div>
                <p class="font-mono text-xs font-bold text-white">${Math.round(sum)} ₴</p></div>
                <div class="mt-3 pt-2 border-t border-white/5 space-y-1">
                    <div class="flex justify-between text-[9px] text-gray-500"><span>Доля в списке:</span><span class="font-bold text-gray-300">${share}%</span></div>
                    <div class="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mb-1"><div class="h-full" style="width:${share}%;background:#8b5cf6"></div></div>
                    <div class="text-[9px] text-gray-400 leading-tight">⏱️ Копить соло: <span class="text-white font-mono font-bold">${sum > 0 ? (sum / budget).toFixed(1) : 0} мес.</span></div>
                </div>`;
            el.appendChild(div);
        } catch (_) {}
        return r;
    };

    /* ---------- перенос в «Игры» ---------- */
    function ensureBuy() {
        if ($('wg-buy')) return;
        const m = document.createElement('div');
        m.id = 'wg-buy'; m.className = 'hidden'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="glass no-hover wg-box">
            <div class="wg-head"><div class="pic" id="wg-b-pic"></div><div><h3 id="wg-b-title"></h3><p>Куплено — переносим в «Игры»</p></div></div>
            <div><label class="wg-lbl" for="wg-b-plat">Платформа</label><select id="wg-b-plat" class="wg-in"></select></div>
            <div><span class="wg-lbl">Формат</span><div class="wg-seg" id="wg-b-fmt" data-v="digital"><button type="button" data-v="digital">☁️ Цифровая</button><button type="button" data-v="disc">💿 Диск</button></div></div>
            <div class="wg-row">
                <div><label class="wg-lbl" for="wg-b-price">Заплатил, ₴</label><input id="wg-b-price" type="number" min="0" class="wg-in"></div>
                <div><label class="wg-lbl" for="wg-b-where">Где купил</label><input id="wg-b-where" class="wg-in" placeholder="магазин"></div>
            </div>
            <div><label class="wg-lbl" for="wg-b-status">Статус в коллекции</label>
                <select id="wg-b-status" class="wg-in"><option value="backlog">🗓️ В планах</option><option value="playing">▶ В процессе</option><option value="">Без статуса</option></select></div>
            <input type="hidden" id="wg-b-id">
            <div class="wg-acts"><button type="button" id="wg-b-cancel">Отмена</button><button type="button" class="go" id="wg-b-go">📥 В коллекцию</button></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('click', e => { if (e.target === m) m.classList.add('hidden'); });
        $('wg-b-cancel').onclick = () => m.classList.add('hidden');
        $('wg-b-fmt').addEventListener('click', e => {
            const b = e.target.closest('button[data-v]'); if (!b) return;
            $('wg-b-fmt').dataset.v = b.dataset.v;
            $('wg-b-fmt').querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x === b));
        });
        $('wg-b-plat').addEventListener('change', () => {
            if (gp().DIGITAL_STORES.has($('wg-b-plat').value)) {
                $('wg-b-fmt').dataset.v = 'digital';
                $('wg-b-fmt').querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x.dataset.v === 'digital'));
            }
        });
        $('wg-b-go').onclick = confirmBuy;
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) m.classList.add('hidden'); });
    }
    function openBuy(item) {
        ensureBuy();
        $('wg-b-id').value = item.id;
        $('wg-b-title').textContent = item.title;
        $('wg-b-pic').innerHTML = item.img ? `<img src="${E(item.img)}" alt="">` : '🎮';
        const plat = item.platform || 'Steam';
        $('wg-b-plat').innerHTML = platOptions(plat);
        $('wg-b-plat').value = plat;
        const dg = item.digital != null ? !!item.digital : gp().DIGITAL_STORES.has(plat);
        $('wg-b-fmt').dataset.v = dg ? 'digital' : 'disc';
        $('wg-b-fmt').querySelectorAll('button').forEach(x => x.classList.toggle('is-on', x.dataset.v === (dg ? 'digital' : 'disc')));
        $('wg-b-price').value = num(item.price) || '';
        $('wg-b-where').value = item.whereBought || '';
        $('wg-b-status').value = 'backlog';
        $('wg-buy').classList.remove('hidden');
    }
    function confirmBuy() {
        const id = parseInt($('wg-b-id').value);
        const idx = wl().findIndex(w => w.id === id);
        if (idx < 0) { $('wg-buy').classList.add('hidden'); return; }
        const w = data.wishlists[idx];
        if (!Array.isArray(data.games)) data.games = [];
        let gid = Date.now(); while (data.games.some(x => x.id === gid)) gid++;
        const game = {
            id: gid, platform: $('wg-b-plat').value, title: w.title,
            developer: '', publisher: '', year: w.year || '', price: Math.max(0, parseFloat($('wg-b-price').value) || 0),
            condition: '', edition: w.edition || '', region: '', url: w.url || '', rating: 0,
            digital: $('wg-b-fmt').dataset.v === 'digital', img: w.img || '', note: w.note || '', fromWish: true
        };
        const where = $('wg-b-where').value.trim(); if (where) game.whereBought = where;
        const st = $('wg-b-status').value; if (st) game.status = st;
        data.games.push(game);
        data.wishlists.splice(idx, 1);
        $('wg-buy').classList.add('hidden');
        try { addXP(150, 'покупка из желаемого 📥'); } catch (_) {}
        try { save(); } catch (_) { try { persistData(); updateUI(); } catch (__) {} }
        try { showToast(`🎮 «${E(w.title)}» теперь в коллекции игр`); } catch (_) {}
    }

    /* ---------- данные карточки ---------- */
    function release(i) {
        if (!i.releaseDate) return null;
        const d = new Date(i.releaseDate + 'T00:00:00'); if (isNaN(d)) return null;
        const t = new Date(); t.setHours(0, 0, 0, 0);
        return { days: Math.round((d - t) / 864e5), d };
    }
    const hit = i => num(i.targetPrice) > 0 && num(i.price) > 0 && num(i.price) <= num(i.targetPrice);

    function decorate() {
        const grid = $('wishlist-grid'); if (!grid) return;
        const byId = new Map(wl().map(x => [String(x.id), x]));
        grid.querySelectorAll('.release-container').forEach(wrap => {
            const item = byId.get(wrap.dataset.mid);
            wrap.classList.remove('wg-game', 'is-hot');
            wrap.style.display = ''; wrap.style.order = '';
            if (!isG(item)) { if (fOn) wrap.style.display = 'none'; return; }
            // фильтры
            if (fOn && fPlat && item.platform !== fPlat) { wrap.style.display = 'none'; return; }
            wrap.classList.add('wg-game');
            const card = wrap.querySelector('.release-card'); if (!card) return;
            if (hit(item)) wrap.classList.add('is-hot');
            if (!card.querySelector('.wg-meta')) {
                // бейдж категории → «Игра»
                const cb = card.querySelector('.uppercase.tracking-wider');
                if (cb) { cb.textContent = '🎮 Игра'; cb.className = 'px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-violet-500/20 text-violet-300 border border-violet-500/20'; }
                const r = release(item);
                const tags = [];
                if (item.platform) tags.push(`<span style="--pc:${E((gp().FAMILIES[famOf(item.platform)] || {}).color || '#a78bfa')}">${pill(item.platform)}</span>`);
                tags.push(`<span class="wg-tag">${item.digital ? '☁️ Цифра' : '💿 Диск'}</span>`);
                if (item.edition) tags.push(`<span class="wg-tag">✨ ${E(item.edition)}</span>`);
                if (r) {
                    if (r.days > 1) tags.push(`<span class="wg-tag is-soon" title="${E(fmtD(r.d))}">⏳ Выход через ${r.days} дн.</span>`);
                    else if (r.days === 1) tags.push(`<span class="wg-tag is-soon">⏳ Выходит завтра</span>`);
                    else if (r.days === 0) tags.push(`<span class="wg-tag is-soon">🎉 Выходит сегодня</span>`);
                    else tags.push(`<span class="wg-tag is-out" title="${E(fmtD(r.d))}">✅ Уже вышла</span>`);
                }
                if (hit(item)) tags.push(`<span class="wg-tag is-hot">🔥 Цена в цель!</span>`);
                const meta = document.createElement('div');
                meta.className = 'wg-meta'; meta.innerHTML = tags.join('');
                card.firstElementChild.insertAdjacentElement('afterend', meta);
                // «сколько осталось до целевой цены»
                if (num(item.targetPrice) > 0 && num(item.price) > 0) {
                    const hot = hit(item), pct = hot ? 100 : Math.max(4, Math.round(num(item.targetPrice) / num(item.price) * 100));
                    const goal = document.createElement('div');
                    goal.className = 'wg-goal';
                    goal.innerHTML = `<div><span>Цель: <b>${num(item.targetPrice)} ₴</b></span><span>${hot ? 'можно брать 👍' : `ещё −${Math.round(num(item.price) - num(item.targetPrice))} ₴`}</span></div><div class="wg-bar${hot ? ' is-hot' : ''}"><i style="width:${pct}%"></i></div>`;
                    meta.insertAdjacentElement('afterend', goal);
                }
            }
            // порядок
            if (fOn && sortM) wrap.style.order = String(order(item));
        });
    }
    function order(i) {
        const r = release(i);
        if (sortM === 'release') return r ? (r.days >= 0 ? r.days : 5000 - r.days) : 99999;
        if (sortM === 'deal') return hit(i) ? -100000 + num(i.price) : (num(i.targetPrice) > 0 && num(i.price) > 0 ? Math.round(num(i.price) - num(i.targetPrice)) : 99999);
        if (sortM === 'cheap') return num(i.price) || 99999;
        if (sortM === 'prio') return wishPrioRank(i) * 1000 + (r && r.days >= 0 ? Math.min(r.days, 999) : 999);
        return 0;
    }

    /* ---------- панель над списком ---------- */
    function panel() {
        let p = $('wg-panel');
        const grid = $('wishlist-grid'); if (!grid) return null;
        if (!p) {
            p = document.createElement('div'); p.id = 'wg-panel'; p.className = 'hidden';
            grid.insertAdjacentElement('beforebegin', p);
            p.addEventListener('click', e => {
                const c = e.target.closest('[data-wp],[data-ws],[data-wadd]'); if (!c) return;
                if (c.dataset.wadd) { window.mhWishAddGame(); return; }
                if (c.hasAttribute('data-wp')) fPlat = c.dataset.wp;
                if (c.hasAttribute('data-ws')) sortM = c.dataset.ws;
                refresh();
            });
        }
        return p;
    }
    function paintPanel() {
        const p = panel(); if (!p) return;
        const allBtn = $('filter-cat-all'), gBtn = $('filter-cat-games');
        const ON = 'px-3 py-1 rounded-full border border-purple-500 text-xs bg-purple-500/20 text-white transition-all ring-1 ring-purple-500/50';
        const OFF = 'px-3 py-1 rounded-full border border-white/10 text-xs bg-white/5 hover:bg-white/10 text-gray-300 transition-all';
        if (gBtn) gBtn.className = fOn ? ON : OFF;
        if (fOn && allBtn) allBtn.className = OFF;
        if (!fOn) { p.classList.add('hidden'); return; }
        const gs = wl().filter(isG);
        p.classList.remove('hidden');
        const sum = gs.reduce((s, i) => s + num(i.price), 0);
        const hot = gs.filter(hit);
        const next = gs.map(i => ({ i, r: release(i) })).filter(x => x.r && x.r.days >= 0).sort((a, b) => a.r.days - b.r.days)[0];
        const plats = {}; gs.forEach(i => { const n = i.platform || 'Другое'; plats[n] = (plats[n] || 0) + 1; });
        const pk = Object.keys(plats).sort((a, b) => plats[b] - plats[a]);
        if (fPlat && !plats[fPlat]) fPlat = '';
        const sorts = [['', '🔀', 'Как обычно'], ['prio', '⭐', 'Приоритет'], ['release', '📅', 'Скоро выход'], ['deal', '🔥', 'Цена в цель'], ['cheap', '🪙', 'Дешевле']];
        const shown = gs.filter(i => !fPlat || i.platform === fPlat).length;
        p.innerHTML = `
            <div class="wg-stats">
                <div class="wg-stat"><small>Игр в списке</small><b>${gs.length}</b></div>
                <div class="wg-stat"><small>Нужно накопить</small><b>${Math.round(sum)} ₴</b></div>
                <div class="wg-stat"><small>Цена в цель</small><b class="${hot.length ? 'is-hot' : ''}">${hot.length}</b>${hot.length ? `<em>${E(hot[0].title)}${hot.length > 1 ? ` +${hot.length - 1}` : ''}</em>` : ''}</div>
                <div class="wg-stat"><small>Ближайший выход</small><b>${next ? (next.r.days === 0 ? 'Сегодня' : `${next.r.days} дн.`) : '—'}</b>${next ? `<em>${E(next.i.title)}</em>` : ''}</div>
            </div>
            ${pk.length > 1 ? `<div class="wg-line"><span class="t">Платформа:</span>
                <button type="button" class="wg-chip${fPlat ? '' : ' is-on'}" data-wp="">Все</button>
                ${pk.map(n => `<button type="button" class="wg-chip${fPlat === n ? ' is-on' : ''}" data-wp="${E(n)}">${logo(n, 16)}${E(n)} <i>${plats[n]}</i></button>`).join('')}</div>` : ''}
            <div class="wg-line"><span class="t">Для игр:</span>
                ${sorts.map(s => `<button type="button" class="wg-chip${sortM === s[0] ? ' is-on' : ''}" data-ws="${s[0]}">${s[1]} ${s[2]}</button>`).join('')}</div>
            ${shown ? '' : `<div class="wg-empty">${gs.length ? 'На этой платформе пока ничего.' : 'Список игр пуст — добавь первую хотелку.'}<br><button type="button" data-wadd="1">🎮 + Игра</button></div>`}`;
    }

    let busy = false;
    function refresh() { if (busy) return; busy = true; try { decorate(); paintPanel(); } finally { busy = false; } }

    /* ---------- кнопка «🎮 Игры» в фильтре (mhWishAddGame используется кнопкой в пустом списке) ---------- */
    window.mhWishAddGame = () => { window.__wgPreset = true; if (typeof window.openModal === 'function') window.openModal('wishlists'); };

    function mount() {
        const fb = $('filter-bar');
        if (fb && !$('filter-cat-games')) {
            const other = $('filter-cat-other');
            const b = document.createElement('button');
            b.id = 'filter-cat-games'; b.type = 'button';
            b.className = 'px-3 py-1 rounded-full border border-white/10 text-xs bg-white/5 text-gray-300';
            b.textContent = '🎮 Игры';
            b.onclick = () => window.setFilter('games');
            if (other) other.insertAdjacentElement('beforebegin', b); else fb.firstElementChild?.appendChild(b);
        }
    }

    function init() {
        mount(); ensureModal(); panel();
        const grid = $('wishlist-grid');
        if (grid) new MutationObserver(refresh).observe(grid, { childList: true });
        refresh();
    }
    if ($('wishlist-grid')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 45-wishlist-games.js', err); }

;/* 46-game-achievements.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const MAX_LIST = 1000;

    /* Промпт для нейросети: скриншоты ачивок → готовый текст для импорта (лежит и в Настройки → Промпты) */
    /* Предыдущий встроенный текст — нужен только чтобы понять, правил ли ты сохранённую копию в «Промптах» */
    window.MH_ACH_PROMPT_OLD = `Ты помогаешь перенести ачивки игры в мою коллекцию. Я пришлю скриншоты со списком ачивок. Перепиши КАЖДУЮ ачивку отдельной строкой строго в таком формате:

Название — Описание — ДД.ММ.ГГГГ

Правила:
1. Одна ачивка = одна строка. Без нумерации, маркеров, заголовков и комментариев.
2. Дата — когда ачивка получена, в формате ДД.ММ.ГГГГ. Если на скриншоте дата в другом виде (например «12 мар. 2024»), переведи её в этот формат.
3. Если ачивка не получена (серая, закрытая, без даты) — дату не пиши, оставь только «Название — Описание».
4. Если описание скрыто или его нет — оставь только «Название» (и дату, если она есть).
5. Тексты оставляй такими, как на скриншоте, на языке оригинала. Ничего не придумывай и не пропускай. Проценты редкости («12.3% игроков») не пиши.
6. Между скриншотами не должно быть повторов: если ачивка попала на два скрина, оставь её один раз.
7. Весь ответ дай одним блоком кода, чтобы я мог скопировать его целиком.`;
    window.MH_ACH_PROMPT = `Ты переносишь ачивки игры в мою коллекцию. Я пришлю скриншоты со списком ачивок. Твоя задача — переписать их в текст СТРОГО по правилам ниже. Время не ограничено: работай внимательно, лучше медленно, но точно.

ШАГ 0 — ПРОВЕРКА В ИНТЕРНЕТЕ (ОБЯЗАТЕЛЬНО, если у тебя есть доступ к поиску):
На скриншотах часто НЕ написано, что ачивка относится к DLC (например, «Завершить оба пути» может быть из дополнения). Поэтому:
1. Определи игру по скриншотам и найди в интернете полный список её ачивок с разбивкой на основную игру и DLC (Steam: страница ачивок игры, PSNProfiles, TrueAchievements, Exophase, Steam Community Guides, wiki игры).
2. Узнай, какие у игры есть DLC и сколько в них ачивок.
3. Сверь КАЖДУЮ ачивку со скриншотов с этим списком по названию и описанию и определи, к какой группе она принадлежит. Не полагайся на то, что на скриншоте нет пометки «DLC».
4. Если игра на PlayStation, заодно уточни тип каждого трофея (бронза / серебро / золото / платина) по PSNProfiles или похожему сайту.
5. Если интернета нет или данные не нашлись — действуй по правилам ниже и в конце ответа (ВНЕ блока кода) одной строкой напиши, что группы или типы трофеев не удалось проверить.

ФОРМАТ ОДНОЙ АЧИВКИ (одна строка):
Название — Описание — ДД.ММ.ГГГГ [тип]

ТИП ТРОФЕЯ (только для PlayStation, необязательно):
- Тип пиши в КОНЦЕ строки, после даты, в квадратных скобках: [bronze], [silver], [gold] или [platinum] (на английском, строчными буквами).
- Если тип виден на скриншоте (значок кубка) или найден в интернете — добавь тег. Если не знаешь точно — тег НЕ пиши, ничего не угадывай.
- Для игр не на PlayStation (Steam, Xbox, Nintendo и т. д.) теги не пиши вообще.
- У полученной: «Название — Описание — 12.03.2024 [gold]». У неполученной (даты нет): «Название — Описание [gold]». Если нет описания и даты: «Название [gold]».

ГРУППЫ (ОСНОВНАЯ ИГРА И DLC) — ОБЯЗАТЕЛЬНО:
Перед каждой группой ачивок пиши строку-заголовок, начинающуюся с символа # и пробела:
# Основная игра
# DLC: <название дополнения>
Правила для групп:
- Ачивки DLC НЕ смешивай с основной игрой: на каждое дополнение свой заголовок «# DLC: …» и его ачивки под ним — даже если на скриншоте нет никакой пометки, но проверка в интернете показала, что ачивка из DLC.
- Платиновый трофей / ачивку «получить все» относи к той группе, к которой она принадлежит (платина DLC — к DLC, платина игры — к основной игре).
- Если ты не смог определить группу — отнеси к «# Основная игра».
- Если у игры нет DLC, всё равно начни ответ со строки «# Основная игра».
- Заголовки с # пиши всегда.

ДРУГИЕ ПРАВИЛА:
1. Одна ачивка = одна строка, без нумерации и маркеров.
2. Дата — когда ачивка получена, формат ДД.ММ.ГГГГ. Если на скриншоте дата в другом виде («12 мар. 2024», «March 12, 2024»), переведи её.
3. Не получена (серая, закрытая, без даты) — дату не пиши: «Название — Описание».
4. Описание скрыто или отсутствует — оставь «Название» (в интернете можно уточнить описание, но не выдумывай).
5. Тексты оставляй как на скриншоте, на языке оригинала. Не пропускай ачивки со скриншотов. Проценты редкости («12.3% игроков») не пиши.
6. Если ачивка попала на два скриншота, оставь её один раз.
7. Не добавляй пояснений, приветствий и итогов (кроме строки из шага 0, если группы или типы не удалось проверить).
8. Основной ответ дай ОДНИМ блоком кода (тройные обратные кавычки), чтобы символы # не превратились в заголовки.`;
    /* Мета-промпт: «обнови мой промпт под формат сайта» (встроенный шаблон 'ach-update' в «Промптах») */
    window.MH_ACH_UPDATE = `Я веду коллекцию игр на своём сайте, у него есть импорт списка ачивок текстом. Ниже — ФОРМАТ, который понимает сайт, а после него — МОЙ ПРОМПТ для нейросети. Перепиши мой промпт так, чтобы результат нейросети по нему подходил под формат сайта. Мои идеи, порядок действий и особенности (откуда брать данные, что искать, как проверять) СОХРАНИ, меняй только то, что относится к формату вывода.

ФОРМАТ СТРОКИ (одна ачивка = одна строка):
Название — Описание — ДД.ММ.ГГГГ [тип]
- Описание, дата и тип необязательны. Дата = когда ачивка получена (ачивка сразу отметится полученной). Не получена — даты нет.
- [тип] — только для PlayStation, в КОНЦЕ строки после даты: [bronze], [silver], [gold] или [platinum]. Если не уверен — не писать. Для остальных платформ не писать вообще.
- Примеры: «Первая кровь — Победить первого врага — 12.03.2024 [gold]», «Коллекционер — Найти все сокровища [silver]», «Платина [platinum]».

ГРУППЫ — перед каждой группой строка-заголовок с # и пробелом:
# Основная игра
# DLC: <название дополнения>
- Ачивки DLC не смешивать с основной игрой, платину DLC относить к DLC. Группа неизвестна → «# Основная игра». Если DLC нет — всё равно начать со строки «# Основная игра».

ОБЩИЕ ТРЕБОВАНИЯ К ОТВЕТУ: без нумерации, маркеров, приветствий и пояснений; тексты на языке оригинала; проценты редкости не писать; повторы не дублировать; весь ответ одним блоком кода (чтобы # не превратились в заголовки).

В ответе дай ТОЛЬКО готовый переписанный промпт одним блоком кода и после него 2–3 коротких строки: что именно ты изменил.

МОЙ ПРОМПТ:
(вставь сюда свой текст промпта)`;
    /* Шаблон «Гайд по оставшимся ачивкам»: {игра} {платформа} {памятка} {список} подставляет кнопка «Скопировать оставшиеся для гайда» (этап F2) */
    window.MH_ACH_GUIDE = `Помоги мне добить платину в игре {игра} ({платформа}).

Моя памятка: {памятка или «нет»}

Оставшиеся ачивки (группа — название — описание, счётчик если есть):
{список}

Что нужно:
1. Проверь в интернете (гайды, Steam/PSNProfiles/TrueAchievements, wiki), какие из этих ачивок можно ПРОПУСТИТЬ БЕЗ ВОЗВРАТА (привязаны к главе, выбору, одноразовому событию) и отметь их ⚠️.
2. Составь короткий маршрут добивания: что и в каком порядке выгоднее делать (что можно совместить, что отдельным прохождением, что сначала).
3. Для сложных ачивок дай конкретные советы (как получить, где искать), без воды.
4. Если часть ачивок относится к DLC, которое у меня не куплено («DLC не куплено»), вынеси их в отдельный блок в конце.
5. Ответь по шагам, коротко, без вступлений.`;
    const norm = s => String(s || '').toLowerCase().replace(/[™®©’'"“”«»\s]+/g, ' ').trim();
    const uid = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const dateVal = ts => { try { const d = new Date(ts); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; } catch (_) { return ''; } };
    const fmt = ts => { try { return new Date(ts).toLocaleDateString('ru-RU'); } catch (_) { return ''; } };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };

    const listOf = g => (g && Array.isArray(g.achList)) ? g.achList : [];
    const nk = x => norm(x).replace(/[^a-z0-9а-яёіїєґ]+/gi, '');            // сравнение названий без знаков и регистра
    const dlcList = g => (g && Array.isArray(g.dlcs)) ? g.dlcs : [];
    const BASE = 'base', BASE_TITLE = 'Основная игра';
    const keyOf = a => (a && a.g) || BASE;

    /* ---------- группы ---------- */
    const storedGroups = g => (g && Array.isArray(g.achGroups)) ? g.achGroups : [];
    /** Все группы игры: «Основная игра» первой, дальше сохранённые (и «осиротевшие» ключи из самих ачивок) */
    function groupsOf(g) {
        const out = [{ key: BASE, title: BASE_TITLE, dlcId: null }];
        const seen = new Set([BASE]);
        storedGroups(g).forEach(x => { if (x && x.key && !seen.has(x.key)) { seen.add(x.key); out.push({ key: x.key, title: x.title || 'Группа', dlcId: x.dlcId || null }); } });
        listOf(g).forEach(a => { const k = keyOf(a); if (!seen.has(k)) { seen.add(k); out.push({ key: k, title: 'Группа', dlcId: null }); } });
        return out;
    }
    /** Привязанное дополнение группы (если оно есть в game.dlcs) */
    const dlcOfGroup = (g, grp) => (grp && grp.dlcId) ? (dlcList(g).find(d => d.id === grp.dlcId) || null) : null;
    /** 🔒 Группа привязана к дополнению, которое не куплено. Если дополнение удалено — группа считается обычной. */
    const isLocked = (g, grp) => { const d = dlcOfGroup(g, grp); return !!d && d.owned !== true; };
    const lockedKey = (g, key) => { const grp = groupsOf(g).find(x => x.key === key); return !!grp && isLocked(g, grp); };

    function groupStats(g, grp) {
        const l = listOf(g).filter(a => keyOf(a) === grp.key);
        const done = l.filter(a => a.done).length;
        return { total: l.length, done, left: l.length - done, pct: l.length ? Math.round(done / l.length * 100) : 0,
                 full: l.length > 0 && done >= l.length, locked: isLocked(g, grp) };
    }
    /** Общий прогресс: только учитываемые группы (основная игра + купленные DLC + группы без привязки) */
    const stats = g => {
        let total = 0, done = 0, lockedN = 0;
        groupsOf(g).forEach(grp => {
            const s = groupStats(g, grp);
            if (s.locked) { lockedN += s.total; return; }
            total += s.total; done += s.done;
        });
        return { total, done, left: total - done, pct: total ? Math.round(done / total * 100) : 0, locked: lockedN };
    };

    /* Приводит прежние поля (trophy / done / total) в соответствие со списком */
    function sync(g) {
        const s = stats(g);
        if (!s.total) return s;
        g.trophyTotal = s.total;
        g.trophyDone = s.done;
        g.trophy = s.done >= s.total ? 'full' : 'some';
        syncPlat(g, s);
        return s;
    }
    /** F3: дата платины игры (game.platAt) и закрытых DLC-групп (achGroups[].platAt): ставится, когда закрыто, и сбрасывается, если ачивку сняли.
        Дата = последняя полученная ачивка (так задним числом правильно и для старых списков); если дат нет — сегодня. */
    function syncPlat(g, s) {
        const lastTs = items => items.reduce((m, a) => Math.max(m, a.done && a.ts ? a.ts : 0), 0) || Date.now();
        if (s.total > 0 && s.done >= s.total) { if (!g.platAt) g.platAt = lastTs(listOf(g).filter(a => a.done && !lockedKey(g, keyOf(a)))); }
        else if (g.platAt) delete g.platAt;
        groupsOf(g).forEach(grp => {
            if (grp.key === BASE) return;
            const gs = groupStats(g, grp), full = gs.full && !gs.locked;
            const stored = (g.achGroups || []).find(x => x.key === grp.key);
            if (full) { storedGroup(g, grp.key).platAt = stored && stored.platAt ? stored.platAt : lastTs(listOf(g).filter(a => keyOf(a) === grp.key)); }
            else if (stored && stored.platAt) delete stored.platAt;
        });
    }
    /** Пересчёт счётчиков для всех игр со списками: вызывается, когда меняется «куплено» у DLC (37-game-dlc.js, 38-game-sync.js). */
    function syncAll() {
        let ch = false;
        (data.games || []).forEach(g => {
            if (!listOf(g).length) return;
            const sig = () => g.trophyDone + '/' + g.trophyTotal + g.trophy + (g.platAt || '') + (g.achGroups || []).map(x => x.platAt || '').join(',');
            const before = sig();
            sync(g);
            if (before !== sig()) ch = true;
        });
        return ch;
    }
    window.mhAchSync = g => (g ? sync(g) : syncAll());
    window.mhAchSyncAll = syncAll;

    /** Создаёт дополнение «в планах» (не куплено); поля как у формы в 37-game-dlc.js */
    function newDlc(g, title) {
        const d = { id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: String(title).slice(0, 120), type: 'dlc', price: 0, approx: false,
                    date: '', owned: false, img: '', from: [], free: '', giftFrom: '', rating: 0, url: '', note: '', status: '', done: false };
        if (!Array.isArray(g.dlcs)) g.dlcs = [];
        g.dlcs.push(d);
        return d;
    }
    /** Запись группы в g.achGroups (создаётся, если группа пока «осиротевшая»); для «Основной игры» не нужна */
    function storedGroup(g, key) {
        if (!Array.isArray(g.achGroups)) g.achGroups = [];
        let x = g.achGroups.find(y => y.key === key);
        if (!x) {
            const src = groupsOf(g).find(y => y.key === key);
            x = { key, title: src ? src.title : 'Группа', dlcId: null };
            g.achGroups.push(x);
        }
        return x;
    }

    /* Находит (или создаёт) группу по названию и возвращает её ключ; для DLC-группы ещё привязывает/создаёт дополнение */
    function ensureGroup(g, grp, stat) {
        if (!grp || grp.base) return BASE;
        if (!Array.isArray(g.achGroups)) g.achGroups = [];
        const k = nk(grp.title);
        let ex = g.achGroups.find(x => nk(x.title) === k);
        if (!ex) {
            let key = 'x-' + (norm(grp.title).replace(/[^a-z0-9а-яёіїєґ]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'g');
            while (g.achGroups.some(x => x.key === key) || key === BASE) key += '_';
            ex = { key, title: grp.title.slice(0, 80), dlcId: null };
            g.achGroups.push(ex);
            stat.groups++;
        }
        if (grp.dlc && !(ex.dlcId && dlcList(g).some(d => d.id === ex.dlcId))) {
            let d = dlcList(g).find(x => nk(x.title) === k);
            if (!d) {
                d = newDlc(g, grp.title);   // дополнения ещё нет — создаём «в планах»
                stat.dlcs++;
            }
            ex.dlcId = d.id;
        }
        return ex.key;
    }

    function commit(g, wasFull) {
        const s = sync(g);
        try { checkAchievements(); } catch (_) {}
        persistData();
        try { updateUI(); } catch (_) {}
        if (s.total && s.done >= s.total && !wasFull) toast(`🏆 <b>${esc(g.title)}</b> — все ${s.total} ачивок получены! Платина!`, 'success');
        return s;
    }

    /* ================= F1: тип трофея, очки, уровень ================= */
    const TT = { bronze: { pts: 15, ico: '🥉', name: 'Бронза' }, silver: { pts: 30, ico: '🥈', name: 'Серебро' }, gold: { pts: 90, ico: '🥇', name: 'Золото' }, platinum: { pts: 300, ico: '💎', name: 'Платина' } };
    const TT_ALIAS = { bronze: 'bronze', bronz: 'bronze', 'бронза': 'bronze', silver: 'silver', 'серебро': 'silver', gold: 'gold', 'золото': 'gold', platinum: 'platinum', plat: 'platinum', 'платина': 'platinum' };
    const ttOf = a => (a && TT[a.tt] ? a.tt : '');
    const lvlCum = L => Math.round(100 * Math.pow(Math.max(0, L - 1), 1.6));        // сколько очков нужно, чтобы достичь уровня L
    /** Очки считаются каждый раз из текущего состояния: сумма по полученным ачивкам с типом (группы некупленных DLC не считаются) */
    function trophyPoints(g) {
        let pts = 0, max = 0;
        const by = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
        (g ? [g] : (data.games || [])).forEach(x => listOf(x).forEach(a => {
            const t = ttOf(a); if (!t || lockedKey(x, keyOf(a))) return;
            max += TT[t].pts;
            if (a.done) { pts += TT[t].pts; by[t]++; }
        }));
        let L = Math.min(999, Math.floor(Math.pow(pts / 100, 1 / 1.6)) + 1);
        const lo = lvlCum(L), hi = lvlCum(L + 1);
        return { pts, max, by, level: L, pct: hi > lo ? Math.max(0, Math.min(100, Math.round((pts - lo) / (hi - lo) * 100))) : 100, next: hi - pts, any: max > 0 };
    }
    window.mhTrophyPoints = trophyPoints;
    const ttTagRe = /\s*[\[(]\s*(bronze|bronz|silver|gold|platinum|plat|бронза|серебро|золото|платина)\s*[\])]\s*$/i;

    /* ================= Разбор импорта ================= */
    const SEP = /\s+[—–-]\s+|\s*\|\s*|\t+|\s*;\s+/;

    /* Дата в конце строки: 12.03.2024, 12/03/2024, 2024-03-12 (можно со временем) → timestamp или 0 */
    function parseDate(str) {
        const t = String(str || '').trim();
        let m = t.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2}))?$/);
        let y, mo, d, h = 0, mi = 0;
        if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; h = +(m[4] || 0); mi = +(m[5] || 0); }
        else if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/))) { y = +m[1]; mo = +m[2]; d = +m[3]; h = +(m[4] || 0); mi = +(m[5] || 0); }
        else return 0;
        if (mo < 1 || mo > 12 || d < 1 || d > 31) return 0;
        const ts = new Date(y, mo - 1, d, h, mi).getTime();
        return isFinite(ts) && ts <= Date.now() + 864e5 ? ts : 0;
    }

    /* Строка-заголовок группы: «# …», «## …», «=== … ===», «[DLC: …]».
       «Основная игра» / «Base game» → base; «DLC: Название» → группа дополнения; любой другой заголовок → обычная группа без привязки. */
    function parseHeader(line) {
        let m, t = null;
        if ((m = line.match(/^#{1,6}\s+(\S.*)$/))) t = m[1];
        else if ((m = line.match(/^={2,}\s*(\S.*?)\s*=*$/))) t = m[1];
        else if ((m = line.match(/^\[\s*(DLC\s*[:：].+?)\s*\]$/i))) t = m[1];
        if (t == null) return null;
        t = t.replace(/\s*#+\s*$/, '').trim();
        if (!t) return null;
        if (/^(основн[а-яёa-z]*(\s+игра)?|base(\s+game)?|main(\s+game)?|игра)$/i.test(t)) return { base: true };
        const d = t.match(/^(?:dlc|дополнени[ея]|доп\.?)\s*[:：\-–—]\s*(.+)$/i);
        if (d && d[1].trim()) return { title: d[1].trim().slice(0, 80), dlc: true };
        return { title: t.slice(0, 80), dlc: false };
    }

    function parseText(text, pairs) {
        let lines = String(text || '').replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean)
            .filter(s => !/^\d+([.,]\d+)?\s*%$/.test(s))            // «12.3%» — процент получивших (Steam)
            .filter(s => !/^(unlocked|получено|locked|не получено)\b/i.test(s));
        // делим на блоки по заголовкам групп; до первого заголовка — «Основная игра»
        const segs = [{ grp: { base: true }, lines: [] }];
        lines.forEach(line => {
            const h = parseHeader(line);
            if (h) segs.push({ grp: h, lines: [] }); else segs[segs.length - 1].lines.push(line);
        });
        const out = [];
        segs.forEach(seg => {
            const push = it => { if (it.n) out.push({ ...it, grp: seg.grp }); };
            if (pairs) {
                for (let i = 0; i < seg.lines.length; i += 2) push({ n: seg.lines[i], d: seg.lines[i + 1] || '' });
            } else {
                seg.lines.forEach(line => {
                    line = line.replace(/^\s*(?:\d{1,3}[.)]|[-•*▪●○☐☑✔✓])\s+/, '');   // «1.» «- » «☐ »
                    let tt = '';
                    line = line.replace(ttTagRe, (_, w) => { tt = TT_ALIAS[w.toLowerCase()] || ''; return ''; });   // «… — 12.03.2024 [gold]»
                    const parts = line.split(SEP);
                    const n = (parts.shift() || '').trim();
                    let ts = 0;
                    if (parts.length && (ts = parseDate(parts[parts.length - 1]))) parts.pop();
                    push({ n, d: parts.join(' — ').trim(), ts, ...(tt ? { tt } : {}) });
                });
            }
        });
        return out;
    }

    function parseJson(json) {
        // Steam GetSchemaForGame: game.availableGameStats.achievements[{displayName, description}]
        const steam = json?.game?.availableGameStats?.achievements;
        let arr = Array.isArray(steam) ? steam : Array.isArray(json) ? json : (Array.isArray(json?.achievements) ? json.achievements : null);
        if (!arr) return [];
        return arr.map(x => typeof x === 'string' ? { n: x, d: '' } : ({
            n: String(x.displayName || x.name || x.title || '').trim(),
            d: String(x.description || x.desc || x.d || '').trim()
        })).filter(a => a.n);
    }

    function addMany(g, items, replace) {
        const had = listOf(g);
        let list = replace ? [] : had.slice();
        if (replace) g.achGroups = [];
        const gk = a => keyOf(a) + '|' + norm(a.n);                  // одинаковые названия в разных группах — не повторы
        const keep = new Map(had.map(a => [gk(a), a]));
        const seen = new Set(list.map(gk));
        const st = { added: 0, dup: 0, dated: 0, groups: 0, dlcs: 0 };
        items.forEach(it => {
            const key = ensureGroup(g, it.grp, st);
            const k = key + '|' + norm(it.n);
            if (seen.has(k)) { st.dup++; return; }
            if (list.length >= MAX_LIST) return;
            seen.add(k);
            const old = replace ? keep.get(k) : null;     // при замене сохраняем уже отмеченные
            const ts = old?.ts || it.ts || 0;
            list.push({ id: old?.id || uid(), n: it.n.slice(0, 120), d: (it.d || '').slice(0, 300), done: !!(old?.done || ts), ts,
                        ...(key !== BASE ? { g: key } : {}), ...((old?.img || it.img) ? { img: old?.img || it.img } : {}),
                        ...((old?.tt || it.tt) && TT[old?.tt || it.tt] ? { tt: old?.tt || it.tt } : {}),
                        ...((old?.pm || it.pm) ? { pm: old?.pm || it.pm, p: old?.p || 0 } : {}) });
            st.added++;
            if (ts) st.dated++;
        });
        g.achList = list;
        return st;
    }

    /* ================= Окно со списком ================= */
    let gid = null, filter = 'all', query = '', editId = null, view = 'list';
    let tab = 'all', sort = 'list', editMode = false, menuOpen = false;   // вкладка группы, сортировка, режим правки, меню «⋯»
    const collapsed = new Set();      // ключи свёрнутых групп (только на время, пока окно открыто)
    let linkOv = null;                // окно «Привязать к DLC»
    const modal = document.createElement('div');
    modal.id = 'game-ach-modal';
    modal.className = 'hidden fixed inset-0 bg-black/75 backdrop-blur-md flex items-start sm:items-center justify-center z-[58] p-3 sm:p-4';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Список ачивок игры');
    modal.innerHTML = '<div class="glass no-hover ga-panel w-full border border-white/10 shadow-2xl"><div id="ga-body"></div></div>';
    document.body.appendChild(modal);
    const body = modal.querySelector('#ga-body');

    const fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = '.txt,.csv,.json,text/plain,application/json'; fileInput.className = 'hidden';
    document.body.appendChild(fileInput);

    function open(id, v) {
        const g = gameById(id);
        if (!g) return;
        gid = g.id; filter = 'all'; query = ''; editId = null; collapsed.clear(); closeLink(); tab = 'all'; sort = 'list'; editMode = false; menuOpen = false;
        try { if (listOf(g).length && syncAll()) persistData(); } catch (_) {}   // «куплено» у DLC могли поменять после прошлого открытия
        view = v || (listOf(g).length ? 'list' : 'import');
        paint();
        modal.classList.remove('hidden');
    }

    function close() {
        closeLink();
        modal.classList.add('hidden');
        try { renderGamesBlock(); renderHomeAch(); renderGoal(); } catch (_) {}
        const g = gameById(gid);
        gid = null;
        if (g) { try { const d = $('game-detail-modal'); if (d && !d.classList.contains('hidden')) window.openGameDetail?.(g.id); } catch (_) {} }
    }

    function importHTML() {
        return `
        <p class="text-sm text-gray-300 mb-2">Вставь список ачивок — по одной на строку. Формат строки: <b>Название — описание — дата получения</b> (описание и дату можно не писать; если дата есть, ачивка сразу отметится как полученная).</p>
        <textarea id="ga-text" class="gd-input ga-textarea" rows="9" placeholder="Первая кровь — Победить первого врага — 12.03.2024&#10;Коллекционер — Найти все сокровища&#10;Платина — Получить все ачивки"></textarea>
        <label class="ga-check"><input type="checkbox" id="ga-pairs"> Каждые две строки = название и описание (так копируется со страницы Steam)</label>
        <div class="flex flex-wrap items-center gap-2 mt-3">
            <button type="button" class="gx-status st-completed is-on" data-ga="do-import">Добавить в список</button>
            <button type="button" class="gx-status st-none" data-ga="pick-file">📄 Из файла (.txt / .csv / .json)</button>
            ${copyCands(gameById(gid)).length ? '<button type="button" class="gx-status st-none" data-ga="copy-from">📑 Скопировать с другой версии</button>' : ''}
            <button type="button" class="gx-status st-none" data-ga="copy-prompt">📝 Скопировать промпт для скриншотов</button>
            ${listOf(gameById(gid)).length ? '<button type="button" class="gx-status st-none" data-ga="back">← К списку</button>' : ''}
        </div>
        <details class="ga-help mt-4"><summary>Где взять список ачивок игры?</summary>
            <ul>
                <li><b>Steam:</b> открой страницу ачивок игры (steamcommunity.com/stats/<i>ID игры</i>/achievements), выдели всё, скопируй и вставь сюда с галочкой «каждые две строки».</li>
                <li><b>PlayStation / Xbox:</b> PSNProfiles, TrueAchievements, Exophase — скопируй таблицу трофеев и вставь. Лишние строки с процентами отбрасываются сами.</li>
                <li><b>JSON из Steam API</b> (<i>ISteamUserStats/GetSchemaForGame</i>) — загрузи файлом, названия и описания подтянутся сами.</li>
                <li><b>Скриншоты:</b> скопируй промпт (кнопка выше), отправь его нейросети вместе со скринами ачивок, а ответ вставь сюда. Все промпты лежат в Настройки → 📝 Промпты.</li>
                <li>Если часть строк не подошла — просто удали их в списке 🗑 или поправь ✏️.</li>
            </ul>
        </details>`;
    }

    /* ---------- F2: «что взять следующим», закрепление, памятка, гайд ---------- */
    const nextFold = { get() { try { return localStorage.getItem('mh_ga_nextfold') === '1'; } catch (_) { return false; } }, set(v) { try { localStorage.setItem('mh_ga_nextfold', v ? '1' : '0'); } catch (_) {} } };
    /** 3–5 ближайших невыполненных: закреплённые ⭐ → у кого счётчик почти выполнен → по порядку списка */
    function nextGoals(g, onlyKey) {
        const cand = listOf(g).map((a, i) => ({ a, i })).filter(x => !x.a.done && !lockedKey(g, keyOf(x.a)) && (!onlyKey || keyOf(x.a) === onlyKey));
        const rank = x => x.a.pin ? 0 : (x.a.pm > 0 && (x.a.p || 0) > 0 ? 1 : 2);
        cand.sort((x, y) => rank(x) - rank(y) || (rank(x) === 1 ? ((y.a.p || 0) / y.a.pm) - ((x.a.p || 0) / x.a.pm) : 0) || x.i - y.i);
        return cand.slice(0, 5).map(x => x.a);
    }
    const nextHTML = (g, onlyKey) => {
        const items = nextGoals(g, onlyKey);
        if (!items.length) return '';
        const fold = nextFold.get();
        return `<div class="ga-next"><button type="button" class="ga-next-h" data-ga="next-fold" aria-expanded="${!fold}"><span>${fold ? '▸' : '▾'}</span> 🎯 Что взять следующим <em>${items.length}</em></button>${fold ? '' : `<ul class="ga-next-l">${items.map(a => `<li class="ga-nx" data-aid="${esc(a.id)}"><button type="button" class="ga-tick" data-ga="toggle" role="checkbox" aria-checked="false" aria-label="Получено: ${esc(a.n)}"></button><div class="min-w-0 flex-1"><p class="ga-name">${a.pin ? '⭐ ' : ''}${ttOf(a) ? TT[a.tt].ico + ' ' : ''}${esc(a.n)}</p>${a.d ? `<p class="ga-desc">${esc(a.d)}</p>` : ''}${a.pm > 0 ? `<div class="ga-cnt"><span class="ga-cbar"><i style="width:${Math.min(100, Math.round((a.p || 0) / a.pm * 100))}%"></i></span><b>${a.p || 0} / ${a.pm}</b></div>` : ''}</div></li>`).join('')}</ul>`}</div>`;
    };
    /** Текст «оставшиеся ачивки для гайда» по шаблону 'ach-guide' (твоя правка шаблона в «Промптах» учитывается) */
    function guideText(g) {
        const tpl = ((data.prompts || []).find(p => p.id === 'ach-guide') || {}).text || window.MH_ACH_GUIDE || '';
        const out = [];
        groupsOf(g).forEach(grp => {
            const left = listOf(g).filter(a => keyOf(a) === grp.key && !a.done);
            if (!left.length) return;
            const lk = isLocked(g, grp);
            out.push((grp.key === BASE ? '# Основная игра' : (dlcOfGroup(g, grp) ? '# DLC: ' : '# ') + grp.title) + (lk ? ' (DLC не куплено)' : ''));
            left.forEach(a => out.push('- ' + a.n + (a.d ? ' — ' + String(a.d).replace(/\s*\n+\s*/g, ' ') : '') + (a.pm > 0 ? ` (${a.p || 0}/${a.pm})` : '') + (ttOf(a) ? ` [${a.tt}]` : '')));
        });
        if (!out.length) return '';
        return tpl.split('{игра}').join(g.title).split('{платформа}').join(g.platform || 'платформа не указана')
            .split('{памятка или «нет»}').join((g.achNote || '').trim() || 'нет').split('{памятка}').join((g.achNote || '').trim() || 'нет').split('{список}').join(out.join('\n'));
    }

    function listHTML(g) {
        const s = stats(g);
        const l = listOf(g);
        const q = norm(query);
        const rows = l.filter(a => (filter === 'all' || (filter === 'done' ? a.done : !a.done)) && (!q || norm(a.n + ' ' + a.d).includes(q)));
        const chip = (v, label, n) => `<button type="button" class="ach-chip${filter === v ? ' is-on' : ''}" data-ga="filter" data-v="${v}">${label} <em>${n}</em></button>`;
        const row = a => a.id === editId ? `
            <li class="ga-row is-edit" data-aid="${esc(a.id)}">
                <div class="flex-1 min-w-0 space-y-2">
                    <input class="gd-input" id="ga-en" value="${esc(a.n)}" maxlength="120" placeholder="Название">
                    <input class="gd-input" id="ga-ed" value="${esc(a.d)}" maxlength="300" placeholder="Описание">
                    <label class="ga-edit-date">Группа <select id="ga-eg" class="gd-input">${groupsOf(g).map(x => `<option value="${esc(x.key)}"${x.key === keyOf(a) ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}<option value="__new">➕ Новая группа…</option></select></label>
                    <label class="ga-edit-date">Тип трофея <select id="ga-ett" class="gd-input"><option value="">— не задан —</option>${Object.keys(TT).map(k => `<option value="${k}"${a.tt === k ? ' selected' : ''}>${TT[k].ico} ${TT[k].name} · ${TT[k].pts}</option>`).join('')}</select></label>
                    <label class="ga-edit-date">Счётчик (необязательно) <span class="ga-cin"><input type="number" min="0" max="999999" id="ga-ep" class="gd-input" value="${a.pm ? (a.p || 0) : ''}" placeholder="сейчас"> / <input type="number" min="0" max="999999" id="ga-epm" class="gd-input" value="${a.pm || ''}" placeholder="нужно"></span></label>
                    ${a.done ? `<label class="ga-edit-date">Получено <input type="date" id="ga-edt" class="gd-input" value="${a.ts ? dateVal(a.ts) : ''}"></label>` : ''}
                    <div class="ga-edit-img">${a.img ? `<img src="${esc(a.img)}" alt="">` : ''}<button type="button" class="gd-tool" data-ga="pick-img">🖼️ ${a.img ? 'Заменить' : 'Добавить'} картинку</button>${a.img ? '<button type="button" class="gd-tool" data-ga="rm-img">Убрать</button>' : ''}</div>
                </div>
                <div class="ga-actions"><button type="button" class="gd-tool" data-ga="save-edit">Сохранить</button><button type="button" class="gd-tool" data-ga="cancel-edit">Отмена</button></div>
            </li>` : `
            <li class="ga-row${a.done ? ' is-done' : ''}${lockedKey(g, keyOf(a)) ? ' is-locked' : ''}${ttOf(a) ? ' tt-' + a.tt : ''}" data-aid="${esc(a.id)}">
                <button type="button" class="ga-tick" data-ga="toggle" role="checkbox" aria-checked="${!!a.done}" aria-label="Получено: ${esc(a.n)}"${lockedKey(g, keyOf(a)) ? ' aria-disabled="true" title="Сначала отметь DLC купленным"' : ''}>${a.done ? '✓' : (lockedKey(g, keyOf(a)) ? '🔒' : '')}</button>
                ${a.img ? `<img class="ga-thumb" src="${esc(a.img)}" alt="" loading="lazy">` : ''}
                <div class="flex-1 min-w-0">
                    <p class="ga-name">${ttOf(a) ? `<span class="ga-tt" title="${TT[a.tt].name} · ${TT[a.tt].pts} очков">${TT[a.tt].ico}</span> ` : ''}${a.pin ? '<span class="ga-pin" title="Закреплено">⭐</span> ' : ''}${esc(a.n)}</p>
                    ${a.d ? `<p class="ga-desc">${esc(a.d)}</p>` : ''}
                    ${a.pm > 0 ? `<div class="ga-cnt"><span class="ga-cbar"><i style="width:${Math.min(100, Math.round((a.p || 0) / a.pm * 100))}%"></i></span><b>${a.p || 0} / ${a.pm}</b>${editMode && !a.done ? '<button type="button" class="ga-cb" data-ga="p-dec" aria-label="Минус">−</button><button type="button" class="ga-cb" data-ga="p-inc" aria-label="Плюс">+</button>' : ''}</div>` : ''}
                    ${a.done && a.ts ? `<p class="ga-date">Получено ${fmt(a.ts)}</p>` : ''}
                </div>
                ${editMode ? `<div class="ga-actions"><button type="button" class="ga-ico${a.pin ? ' is-pin' : ''}" data-ga="pin" title="${a.pin ? 'Открепить' : 'Закрепить'}" aria-label="Закрепить">${a.pin ? '⭐' : '☆'}</button><button type="button" class="ga-ico" data-ga="edit" title="Изменить" aria-label="Изменить">✏️</button><button type="button" class="ga-ico" data-ga="del" title="Удалить" aria-label="Удалить">🗑</button></div>` : ''}
            </li>`;
        const grps = groupsOf(g);
        const multi = grps.length > 1;
        if (tab !== 'all' && !grps.some(x => x.key === tab)) tab = 'all';
        const solo = multi && tab !== 'all' ? grps.find(x => x.key === tab) : null;
        const ordered = arr => sort === 'date' ? [...arr].sort((a, b) => (b.done ? (b.ts || 1) : 0) - (a.done ? (a.ts || 1) : 0)) : arr;
        const groupBlock = (grp, single) => {
            const inGroup = ordered(rows.filter(a => keyOf(a) === grp.key));
            if (!inGroup.length) return '';
            if (!multi) return inGroup.map(row).join('');
            const gs = groupStats(g, grp), dlc = dlcOfGroup(g, grp);
            const hide = !single && collapsed.has(grp.key) && !q;      // при поиске группы раскрываются сами
            const badge = dlc ? `<span class="ga-gtag ${gs.locked ? 'is-lock' : 'is-own'}">${gs.locked ? '🔒' : '🧩'} ${esc(dlc.title)} · ${dlc.owned === true ? 'куплено' : 'в планах'}</span>` : '';
            const link = grp.key === BASE ? '' : `<button type="button" class="ga-glink" data-ga="glink" data-gk="${esc(grp.key)}">🔗 ${grp.dlcId ? 'Сменить DLC' : 'Привязать к DLC'}</button>`;
            const note = gs.locked && !hide ? `<p class="ga-gnote">В общий зачёт не входит. Чтобы отмечать ачивки, отметь дополнение «${esc(dlc.title)}» купленным в блоке «Дополнения» на странице игры.</p>` : '';
            const ttl = single ? `<span class="ga-gtitle">${esc(grp.title)}</span>`
                : `<button type="button" class="ga-gtoggle" data-ga="gtoggle" data-gk="${esc(grp.key)}" aria-expanded="${!hide}" title="${hide ? 'Развернуть' : 'Свернуть'}"><span class="ga-garrow">${hide ? '▸' : '▾'}</span><span class="ga-gtitle">${esc(grp.title)}</span></button>`;
            return `<li class="ga-group${gs.locked ? ' is-locked' : ''}${gs.full ? ' is-full' : ''}"><div class="ga-ghead">${ttl}${badge}${link}<span class="ga-gcount">${gs.full ? '🏆 ' : ''}${gs.done} / ${gs.total}</span></div>${note}</li>`
                + (hide ? '' : inGroup.map(row).join(''));
        };
        const full = s.total > 0 && s.done >= s.total;
        const sc = solo ? groupStats(g, solo) : s;
        const lockedLine = s.locked ? ` · 🔒 ещё ${s.locked} в некупленных DLC (не в зачёте)` : '';
        const tabBtn = (k, label, gs) => `<button type="button" class="ga-tab${tab === k ? ' is-on' : ''}" data-ga="tab" data-gk="${esc(k)}">${gs && gs.locked ? '🔒 ' : ''}${gs && gs.full ? '🏆 ' : ''}${esc(label)}${gs ? ` <em>${gs.done}/${gs.total}</em>` : ''}</button>`;
        const tabs = multi ? `<div class="ga-tabs" role="tablist">${tabBtn('all', 'Все', null)}${grps.filter(x => groupStats(g, x).total).map(x => tabBtn(x.key, x.title, groupStats(g, x))).join('')}</div>` : '';
        const menu = menuOpen ? `<div class="ga-menu" role="menu">
            <button type="button" role="menuitem" data-ga="to-import">📥 Добавить списком</button>
            <button type="button" role="menuitem" data-ga="add-one">➕ Добавить одну</button>
            <button type="button" role="menuitem" data-ga="copy-from">📑 Скопировать с другой версии</button>
            <button type="button" role="menuitem" data-ga="copy-text">📋 Скопировать список текстом</button>
            <button type="button" role="menuitem" data-ga="guide">📋 Скопировать оставшиеся для гайда</button>
            <button type="button" role="menuitem" data-ga="note">📝 ${g.achNote ? 'Изменить памятку' : 'Памятка для возвращения'}</button>
            <button type="button" role="menuitem" data-ga="mark-all">✓ Отметить все</button>
            <button type="button" role="menuitem" data-ga="reset">↺ Сбросить отметки</button>
            <button type="button" role="menuitem" class="is-danger" data-ga="clear">🗑 Удалить список</button></div>` : '';
        const list = solo ? groupBlock(solo, true) : grps.map(x => groupBlock(x, false)).join('');
        return `
        <div class="ga-top">
            <div class="min-w-0"><p class="gd-sec-title !mb-1">Список ачивок</p><h3 class="ga-h">${esc(g.title)}</h3></div>
            <div class="ga-topbtns">
                <button type="button" class="ga-pill${editMode ? ' is-on' : ''}" data-ga="edit-mode">${editMode ? '✓ Готово' : '✏️ Редактировать'}</button>
                <div class="ga-menuwrap"><button type="button" class="ga-pill" data-ga="menu" aria-haspopup="true" aria-expanded="${menuOpen}" aria-label="Ещё действия">⋯</button>${menu}</div>
                <button type="button" class="ga-ico" data-ga="close" aria-label="Закрыть">✕</button>
            </div>
        </div>
        <div class="ga-hero${full ? ' is-plat' : ''}">
            <div class="ga-big"><b>${s.done}</b><span> / ${s.total}</span></div>
            <div class="ga-hero-r">
                <div class="gs-bar" role="img" aria-label="Ачивки: ${s.pct}%"><span class="gs-seg" style="width:${s.pct}%;--sc:${full ? '#facc15' : '#fbbf24'}"></span></div>
                <p class="text-xs text-gray-400 mt-1.5">${full ? `🏆 Платина! Все ачивки получены${g.platAt ? ' · ' + fmt(g.platAt) : ''}` : `${s.pct}% · осталось ${s.left}`}${lockedLine}</p>
            </div>
            ${full ? '<span class="ga-plat">🏆 Платина</span>' : ''}
        </div>
        ${g.achNote ? `<p class="ga-note" title="Памятка для возвращения">📝 ${esc(g.achNote)}</p>` : ''}
        ${tabs}
        <div class="ga-tools">
            ${chip('all', 'Все', sc.total)}${chip('left', 'Осталось', sc.left)}${chip('done', 'Получено', sc.done)}
            <input id="ga-search" class="gd-input ga-search" type="search" placeholder="Поиск…" value="${esc(query)}" aria-label="Поиск по ачивкам">
            <select id="ga-sort" class="gd-input ga-sort" aria-label="Сортировка"><option value="list"${sort === 'list' ? ' selected' : ''}>По списку</option><option value="date"${sort === 'date' ? ' selected' : ''}>По дате получения</option></select>
        </div>
        <div class="ga-scroll">${!q && filter !== 'done' ? nextHTML(g, solo ? solo.key : null) : ''}<ul class="ga-list">${rows.length && list ? list : `<li class="text-sm text-gray-500 py-6 text-center">${l.length ? 'Ничего не найдено' : 'Список пуст'}</li>`}</ul></div>`;
    }

    function paint() {
        const g = gameById(gid);
        if (!g) { modal.classList.add('hidden'); return; }
        const keepSearch = document.activeElement?.id === 'ga-search';
        const sc = body.querySelector('.ga-scroll'), top = sc ? sc.scrollTop : 0;
        body.innerHTML = view === 'import' ? `
        <div class="ga-top"><div class="min-w-0"><p class="gd-sec-title !mb-1">Список ачивок</p><h3 class="ga-h">${esc(g.title)}</h3></div>
            <div class="ga-topbtns"><button type="button" class="ga-ico" data-ga="close" aria-label="Закрыть">✕</button></div></div>
        <div class="ga-scroll">${importHTML()}</div>` : listHTML(g);
        const sc2 = body.querySelector('.ga-scroll'); if (sc2 && view !== 'import') sc2.scrollTop = top;
        if (keepSearch) { const el = $('ga-search'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
    }

    function doImport(items, replace) {
        const g = gameById(gid);
        if (!g) return;
        if (!items.length) { toast('Не нашёл ни одной ачивки в тексте', 'error'); return; }
        const wasFull = g.trophy === 'full';
        const r = addMany(g, items, replace);
        commit(g, wasFull);
        toast(`Добавлено ачивок: <b>${r.added}</b>${r.dated ? `, из них отмечено получено: ${r.dated}` : ''}${r.dup ? `, повторов пропущено: ${r.dup}` : ''}${r.groups ? `<br>Групп: ${r.groups}` : ''}${r.dlcs ? `<br>🧩 Создано дополнений «в планах»: ${r.dlcs} — отметь купленными в блоке «Дополнения», и группа войдёт в зачёт` : ''}`, 'success');
        view = 'list'; paint();
    }

    modal.addEventListener('click', async e => {
        if (e.target === modal) { close(); return; }
        const b = e.target.closest('[data-ga]');
        if (!b) { if (menuOpen) { menuOpen = false; paint(); } return; }
        const act = b.dataset.ga;
        if (menuOpen && act !== 'menu') { menuOpen = false; paint(); }
        const g = gameById(gid);
        if (!g) return;
        const aid = b.closest('[data-aid]')?.dataset.aid;
        const item = aid ? listOf(g).find(a => a.id === aid) : null;
        const wasFull = g.trophy === 'full';
        switch (act) {
            case 'close': close(); break;
            case 'back': view = 'list'; paint(); break;
            case 'to-import': view = 'import'; paint(); break;
            case 'pick-file': fileInput.value = ''; fileInput.click(); break;
            case 'do-import': doImport(parseText($('ga-text')?.value, $('ga-pairs')?.checked), false); break;
            case 'filter': filter = b.dataset.v; paint(); break;
            case 'copy-text': {
                const t = exportText(g);
                if (!t) { toast('Список пуст — копировать нечего', 'info'); break; }
                copyText(t).then(ok => toast(ok ? `Список скопирован 📋 (${listOf(g).length} ачивок) — формат как у импорта, его можно вставить обратно` : 'Не удалось скопировать', ok ? 'success' : 'error'));
                break;
            }
            case 'copy-from': await copyFrom(g); break;
            case 'tab': tab = b.dataset.gk; paint(); break;
            case 'menu': menuOpen = !menuOpen; paint(); break;
            case 'edit-mode': editMode = !editMode; if (!editMode) editId = null; paint(); break;
            case 'gtoggle': { const k = b.dataset.gk; if (collapsed.has(k)) collapsed.delete(k); else collapsed.add(k); paint(); break; }
            case 'glink': openLink(b.dataset.gk); break;
            case 'toggle':
                if (!item) break;
                if (lockedKey(g, keyOf(item))) { toast('🔒 Сначала отметь DLC купленным (блок «Дополнения» на странице игры)', 'info'); break; }
                item.done = !item.done; item.ts = item.done ? Date.now() : 0;
                commit(g, wasFull); paint(); break;
            case 'edit': editId = aid; if (item) collapsed.delete(keyOf(item)); paint(); $('ga-en')?.focus(); break;
            case 'pick-img': keepEdit(item); imgInput.value = ''; imgInput.click(); break;
            case 'rm-img': keepEdit(item); delete item.img; persistData(); paint(); break;
            case 'copy-prompt': copyText(window.MH_ACH_PROMPT || '').then(ok => toast(ok ? 'Промпт скопирован 📋 — вставь его в нейросеть вместе со скриншотами' : 'Не удалось скопировать — открой Настройки → Промпты', ok ? 'success' : 'error')); break;
            case 'cancel-edit': editId = null; paint(); break;
            case 'save-edit': {
                const n = ($('ga-en')?.value || '').trim();
                if (!item || !n) { toast('Название не может быть пустым', 'error'); break; }
                const dsc = ($('ga-ed')?.value || '').trim().slice(0, 300), dv = $('ga-edt')?.value, gv = $('ga-eg')?.value;
                let nkey = keyOf(item);
                if (gv === '__new') {
                    const t = ((await mhPrompt('Название новой группы', { title: 'Новая группа', placeholder: 'Например: Season Pass', required: true, maxLength: 80 })) || '').trim();
                    if (!t) break;                                  // отменили — остаёмся в правке, ничего не меняется
                    nkey = nk(t) === nk(BASE_TITLE) ? BASE : ensureGroup(g, { title: t, dlc: false }, { groups: 0, dlcs: 0 });
                } else if (gv && groupsOf(g).some(x => x.key === gv)) nkey = gv;
                item.n = n.slice(0, 120); item.d = dsc;
                const ttv = $('ga-ett')?.value;
                if (TT[ttv]) item.tt = ttv; else delete item.tt;
                const pmv = Math.max(0, Math.min(999999, parseInt($('ga-epm')?.value, 10) || 0)), pv = Math.max(0, Math.min(999999, parseInt($('ga-ep')?.value, 10) || 0));
                if (pmv > 0) { item.pm = pmv; item.p = pv; } else { delete item.pm; delete item.p; }
                if (item.done && dv) { const t = new Date(dv + 'T12:00:00').getTime(); if (isFinite(t)) item.ts = t; }
                const moved = nkey !== keyOf(item);
                if (moved) { if (nkey === BASE) delete item.g; else item.g = nkey; collapsed.delete(nkey); }
                editId = null;
                if (moved) commit(g, wasFull); else persistData();
                paint();
                await offerDone(g, item);
                break;
            }
            case 'next-fold': nextFold.set(!nextFold.get()); paint(); break;
            case 'pin': if (!item) break; if (item.pin) delete item.pin; else item.pin = true; persistData(); paint(); break;
            case 'note': {
                const t = await mhPrompt('Коротко: на чём остановился, что осталось, как проходил', { title: 'Памятка для возвращения', value: g.achNote || '', multiline: true, maxLength: 500, okText: 'Сохранить' });
                if (t === null) break;
                if (t.trim()) g.achNote = t.trim().slice(0, 500); else delete g.achNote;
                persistData(); paint(); break;
            }
            case 'guide': {
                const t = guideText(g);
                if (!t) { toast('Все ачивки получены — для гайда ничего не осталось 🏆', 'info'); break; }
                copyText(t).then(ok => toast(ok ? 'Скопировано 📋 — вставь в нейросеть' : 'Не удалось скопировать', ok ? 'success' : 'error'));
                break;
            }
            case 'p-inc': case 'p-dec':
                if (!item || !(item.pm > 0)) break;
                item.p = Math.max(0, Math.min(item.pm, (item.p || 0) + (act === 'p-inc' ? 1 : -1)));
                persistData(); paint();
                if (act === 'p-inc') await offerDone(g, item);
                break;
            case 'del':
                if (!item) break;
                g.achList = listOf(g).filter(a => a !== item);
                if (g.achList.length) commit(g, wasFull); else { persistData(); }
                paint(); break;
            case 'add-one': {
                const n = ((await mhPrompt('Название ачивки', { title: 'Новая ачивка', placeholder: 'Например: Первая кровь', required: true, maxLength: 120 })) || '').trim();
                if (!n) break;
                const d = ((await mhPrompt('Описание (можно оставить пустым)', { title: 'Описание ачивки', multiline: true, maxLength: 300, okText: 'Добавить' })) || '').trim();
                if (!Array.isArray(g.achList)) g.achList = [];
                g.achList.push({ id: uid(), n: n.slice(0, 120), d: d.slice(0, 300), done: false, ts: 0 });
                commit(g, wasFull); paint(); break;
            }
            case 'mark-all':
                listOf(g).forEach(a => { if (!a.done && !lockedKey(g, keyOf(a))) { a.done = true; a.ts = Date.now(); } });
                commit(g, wasFull); paint(); break;
            case 'reset':
                if (!(await mhConfirm('Снять отметки со всех ачивок этой игры?', { title: 'Сбросить отметки?', okText: 'Сбросить', danger: true }))) break;
                listOf(g).forEach(a => { a.done = false; a.ts = 0; });
                commit(g, wasFull); paint(); break;
            case 'clear':
                if (!(await mhConfirm('Удалить весь список ачивок этой игры? Счётчик «получено / всего» останется как есть.', { title: 'Удалить список?', okText: 'Удалить', danger: true }))) break;
                g.achList = []; g.achGroups = []; persistData(); try { updateUI(); } catch (_) {}
                view = 'import'; paint(); break;
        }
    });

    body.addEventListener('change', e => { if (e.target.id === 'ga-sort') { sort = e.target.value; paint(); } });
    body.addEventListener('input', e => {
        if (e.target.id === 'ga-search') { query = e.target.value; paint(); }
    });
    body.addEventListener('keydown', e => {
        if (e.key === 'Enter' && (e.target.id === 'ga-en' || e.target.id === 'ga-ed')) { e.preventDefault(); body.querySelector('[data-ga="save-edit"]')?.click(); }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) { e.stopPropagation(); if (linkOv) closeLink(); else if (menuOpen) { menuOpen = false; paint(); } else close(); } }, true);

    /* ---------- картинки ачивок (необязательно) ---------- */
    const imgInput = document.createElement('input');
    imgInput.type = 'file'; imgInput.accept = 'image/*'; imgInput.className = 'hidden';
    document.body.appendChild(imgInput);

    function keepEdit(item) {      // не теряем несохранённый текст при выборе картинки
        if (!item) return;
        const n = ($('ga-en')?.value || '').trim(), d = $('ga-ed')?.value;
        if (n) item.n = n.slice(0, 120);
        if (typeof d === 'string') item.d = d.trim().slice(0, 300);
        const tv = $('ga-ett')?.value; if (tv !== undefined) { if (TT[tv]) item.tt = tv; else delete item.tt; }
        const pmv = parseInt($('ga-epm')?.value, 10) || 0; if ($('ga-epm')) { if (pmv > 0) { item.pm = pmv; item.p = parseInt($('ga-ep')?.value, 10) || 0; } else { delete item.pm; delete item.p; } }
        const gv = $('ga-eg')?.value, g = gameById(gid);
        if (g && gv && gv !== '__new' && gv !== keyOf(item) && groupsOf(g).some(x => x.key === gv)) { if (gv === BASE) delete item.g; else item.g = gv; sync(g); }
    }

    /* ---------- C2: экспорт текстом и копирование списка с другой версии ---------- */
    const dmy = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`; };
    /** Список в том же формате, что и импорт: «# группа» + «Название — Описание — ДД.ММ.ГГГГ» */
    function exportText(g) {
        const out = [];
        groupsOf(g).forEach(grp => {
            const items = listOf(g).filter(a => keyOf(a) === grp.key);
            if (!items.length) return;
            out.push(grp.key === BASE ? '# ' + BASE_TITLE : (dlcOfGroup(g, grp) ? '# DLC: ' : '# ') + grp.title);
            items.forEach(a => {
                const n = String(a.n).replace(/^#+\s*/, '').replace(/\s+[—–-]\s+/g, ', '), d = String(a.d || '').replace(/\s*\n+\s*/g, ' ').trim();
                out.push([n, d, a.done && a.ts ? dmy(a.ts) : ''].filter((x, i) => i === 0 || x).join(' — ') + (ttOf(a) ? ' [' + a.tt + ']' : ''));
            });
        });
        return out.join('\n');
    }
    /** Структура списка источника для addMany: без отметок и дат; DLC-группы перепривязываются по названию */
    const copyItems = src => groupsOf(src).flatMap(grp => {
        const gp = grp.key === BASE ? { base: true } : { title: grp.title, dlc: !!dlcOfGroup(src, grp) };
        return listOf(src).filter(a => keyOf(a) === grp.key).map(a => ({ n: a.n, d: a.d || '', ts: 0, img: a.img, ...(ttOf(a) ? { tt: a.tt } : {}), ...(a.pm ? { pm: a.pm } : {}), grp: gp }));
    });
    /** Небольшое окно выбора из нескольких вариантов → id или null (Esc / клик по фону) */
    function pickOverlay(title, sub, rowsArr) {
        return new Promise(resolve => {
            closeLink();
            const ov = document.createElement('div');
            ov.className = 'gl-ov';
            ov.innerHTML = `<div class="gl-box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><p class="gl-title">${esc(title)}</p><p class="gl-sub">${esc(sub)}</p>
                <div class="gl-list">${rowsArr.map(r => `<button type="button" class="gl-item" data-gl="pick" data-id="${esc(r.id)}"><span>${esc(r.label)}</span><em>${esc(r.hint)}</em></button>`).join('')}</div>
                <div class="gl-row"><button type="button" class="gl-btn" data-gl="cancel">Отмена</button></div></div>`;
            ov._done = resolve;
            ov.addEventListener('click', e => {
                const b = e.target.closest('[data-gl]');
                if (e.target !== ov && !b) return;
                const id = b && b.dataset.gl === 'pick' ? b.dataset.id : null;
                const cb = ov._done; ov._done = null; closeLink(); cb(id);
            });
            document.body.appendChild(ov); linkOv = ov;
            ov.querySelector('.gl-item')?.focus();
        });
    }
    const copyCands = g => g ? (data.games || []).filter(x => x.id !== g.id && listOf(x).length && nk(x.title) === nk(g.title)) : [];
    async function copyFrom(g) {
        const cands = copyCands(g);
        if (!cands.length) { toast('Не нашёл другую версию этой игры со списком ачивок (ищу игры с тем же названием)', 'info'); return; }
        const lbl = x => `${x.platform || x.platforms || 'без платформы'}`;
        let src = cands[0];
        if (cands.length > 1) {
            const id = await pickOverlay('Откуда скопировать?', 'Отметки и даты не переносятся', cands.map(x => ({ id: String(x.id), label: `${x.title} · ${lbl(x)}`, hint: `${listOf(x).length} ачивок` })));
            src = id && cands.find(x => String(x.id) === id);
            if (!src) return;
        } else if (!(await mhConfirm(`Скопировать список с версии «${src.title}» (${lbl(src)}): ${listOf(src).length} ачивок?\nОтметки и даты не переносятся, DLC-группы привяжутся к дополнениям этой версии по названию.`, { title: 'Скопировать список?', okText: 'Скопировать' }))) return;
        const wasFull = g.trophy === 'full';
        const r = addMany(g, copyItems(src), false);
        commit(g, wasFull);
        toast(`Скопировано ачивок: <b>${r.added}</b>${r.dup ? `, уже были: ${r.dup}` : ''}${r.dlcs ? `<br>🧩 Создано дополнений «в планах»: ${r.dlcs}` : ''}`, 'success');
        view = 'list'; tab = 'all'; paint();
    }

    /* ---------- окно «Привязать группу к DLC» ---------- */
    function closeLink() { if (linkOv) { const cb = linkOv._done; linkOv.remove(); linkOv = null; if (cb) cb(null); } }
    function openLink(key) {
        const g = gameById(gid);
        const grp = g && key !== BASE ? groupsOf(g).find(x => x.key === key) : null;
        if (!grp) return;
        closeLink();
        const cur = dlcOfGroup(g, grp), dl = dlcList(g);
        const hasSame = dl.some(d => nk(d.title) === nk(grp.title));
        const ov = document.createElement('div');
        ov.className = 'gl-ov';
        ov.innerHTML = `<div class="gl-box" role="dialog" aria-modal="true" aria-label="Привязать группу к DLC">
            <p class="gl-title">🔗 Привязать к DLC</p>
            <p class="gl-sub">Группа «${esc(grp.title)}»${cur ? ` · сейчас: ${esc(cur.title)}` : ''}</p>
            <div class="gl-list">
                ${dl.map(d => `<button type="button" class="gl-item${cur && cur.id === d.id ? ' is-cur' : ''}" data-gl="pick" data-id="${esc(d.id)}"><span>🧩 ${esc(d.title)}</span><em>${cur && cur.id === d.id ? '✓ ' : ''}${d.owned === true ? 'куплено' : 'в планах'}</em></button>`).join('') || '<p class="gl-empty">В этой игре пока нет дополнений</p>'}
                ${hasSame ? '' : `<button type="button" class="gl-item gl-new" data-gl="new"><span>➕ Создать DLC «${esc(grp.title)}»</span><em>в планах</em></button>`}
            </div>
            <div class="gl-row">${grp.dlcId ? '<button type="button" class="gl-btn gl-danger" data-gl="unlink">Отвязать</button>' : ''}<button type="button" class="gl-btn" data-gl="cancel">Отмена</button></div></div>`;
        ov.addEventListener('click', e => {
            if (e.target === ov) { closeLink(); return; }
            const b = e.target.closest('[data-gl]');
            if (!b) return;
            const gg = gameById(gid);
            if (!gg) { closeLink(); return; }
            const act = b.dataset.gl, wasFull = gg.trophy === 'full', sg = storedGroup(gg, key);
            if (act === 'cancel') { closeLink(); return; }
            let msg = '';
            if (act === 'pick') { sg.dlcId = b.dataset.id; msg = 'Группа привязана к дополнению'; }
            else if (act === 'new') { sg.dlcId = newDlc(gg, sg.title).id; msg = `🧩 Создано дополнение «${esc(sg.title)}» в планах — отметь его купленным в блоке «Дополнения»`; }
            else if (act === 'unlink') { sg.dlcId = null; msg = 'Группа отвязана от DLC и снова входит в зачёт'; }
            else return;
            closeLink();
            commit(gg, wasFull);
            toast(msg, 'success');
            paint();
        });
        document.body.appendChild(ov);
        linkOv = ov;
        (ov.querySelector('.gl-item.is-cur') || ov.querySelector('.gl-item') || ov.querySelector('.gl-btn'))?.focus();
    }

    async function smallImage(file) {
        const url = URL.createObjectURL(file);
        try {
            const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
            const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
            const side = Math.min(img.width, img.height), sx = (img.width - side) / 2, sy = (img.height - side) / 2;
            c.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, S, S);
            let out = c.toDataURL('image/webp', 0.8);
            if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.8);
            return out;
        } finally { URL.revokeObjectURL(url); }
    }

    imgInput.addEventListener('change', async () => {
        const f = imgInput.files && imgInput.files[0];
        const g = gameById(gid), item = listOf(g).find(a => a.id === editId);
        if (!f || !item) return;
        if (!/^image\//.test(f.type) || f.size > 8 * 1024 * 1024) { toast('Нужна картинка до 8 МБ', 'error'); return; }
        try { item.img = await smallImage(f); persistData(); paint(); }
        catch (_) { toast('Не удалось прочитать картинку', 'error'); }
    });

    /** Счётчик дошёл до нужного — предлагаем отметить полученной (не молча) */
    async function offerDone(g, item) {
        if (!item || item.done || !(item.pm > 0) || (item.p || 0) < item.pm || lockedKey(g, keyOf(item))) return;
        if (!(await mhConfirm(`Счётчик «${item.n}» дошёл до ${item.p} / ${item.pm}. Отметить ачивку полученной?`, { title: 'Ачивка выполнена?', okText: 'Отметить', cancelText: 'Пока нет' }))) return;
        const wasFull = g.trophy === 'full';
        item.done = true; item.ts = Date.now();
        commit(g, wasFull); paint();
    }

    async function copyText(t) {
        try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
        try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
    }

    fileInput.addEventListener('change', async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try {
            const text = await f.text();
            let items;
            if (/\.json$/i.test(f.name) || /^\s*[\[{]/.test(text)) { try { items = parseJson(JSON.parse(text)); } catch (_) { items = parseText(text, false); } }
            else items = parseText(text, false);
            doImport(items, false);
        } catch (_) { toast('Не удалось прочитать файл', 'error'); }
    });

    /* ================= Блок на странице игры ================= */
    const detailBody = $('gd-body');
    const currentId = () => {
        const el = detailBody?.querySelector('[data-act="hidegame"][data-id], [data-act="share"][data-id]');
        return el ? Number(el.dataset.id) : null;
    };

    function secEl(g) {
        const s = stats(g), full = s.total > 0 && s.done >= s.total;
        const plats = (full ? ['🏆 Платина игры'] : []).concat(groupsOf(g).filter(x => x.key !== BASE).map(x => ({ x, st: groupStats(g, x) })).filter(o => o.st.full && !o.st.locked).map(o => `🏆 ${o.x.title}`));
        const sec = document.createElement('div');
        sec.className = 'gd-sec mt-5 ga-card' + (full ? ' is-plat' : '');
        sec.id = 'ga-sec';
        sec.innerHTML = (s.total || s.locked) ? `
            <div class="ga-card-top"><p class="gd-sec-title !mb-0">🏆 Список ачивок</p><div class="ga-card-num"><b>${s.done}</b> / ${s.total}</div></div>
            <div class="gs-bar mt-2" role="img" aria-label="Ачивки: ${s.pct}%"><span class="gs-seg" style="width:${s.pct}%;--sc:${full ? '#facc15' : '#fbbf24'}"></span></div>
            ${full && g.platAt ? `<p class="ga-platdate">🏆 Платина: <b>${fmt(g.platAt)}</b></p>` : ''}
            ${plats.length ? `<div class="ga-plats">${plats.map(t => `<span class="ga-plat-chip">${esc(t)}</span>`).join('')}</div>` : ''}
            ${(() => { const t = trophyPoints(g); return t.any ? `<p class="ga-tp">🏅 Трофейные очки: <b>${t.pts}</b> из ${t.max}</p>` : ''; })()}
            <p class="text-xs text-gray-400 mt-2">${s.left ? `Осталось ${s.left}` : '✓ Все ачивки получены'}${s.locked ? ` · 🔒 ${s.locked} в некупленных DLC — не в зачёте` : ''}</p>
            <button type="button" class="ga-open-big ga-open" data-gaopen="${g.id}">Открыть список</button>` : `
            <div class="ga-card-top"><p class="gd-sec-title !mb-0">🏆 Список ачивок</p><span class="text-xs text-gray-600">необязательно</span></div>
            <p class="text-xs text-gray-500 mt-2">Добавь ачивки игры списком и отмечай их по мере прохождения — потом сразу видно, чего не хватает до платины.</p>
            <button type="button" class="ga-open-big ga-open" data-gaopen="${g.id}">＋ Добавить список</button>`;
        return sec;
    }

    function injectSection() {
        if (!detailBody || detailBody.querySelector('#ga-sec') || !detailBody.children.length) return;
        const g = gameById(currentId());
        if (g) detailBody.appendChild(secEl(g));
    }

    /* после смены «куплено» у DLC карточка пересчитывается на месте */
    function refreshSection() {
        const old = detailBody && detailBody.querySelector('#ga-sec');
        const g = old && gameById(currentId());
        if (g) old.replaceWith(secEl(g));
    }
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-act^="dlc-"]')) setTimeout(refreshSection, 0); });

    if (detailBody) {
        detailBody.addEventListener('click', e => {
            const b = e.target.closest('[data-gaopen]');
            if (b) { e.stopPropagation(); open(b.dataset.gaopen); }
        });
        new MutationObserver(() => injectSection()).observe(detailBody, { childList: true });
    }

    /* ================= D: блок «Ачивки игр» на вкладке «Достижения» ================= */
    let gbFilter = 'all';
    const gbCover = v => { v = String(v || ''); return /^data:image\//i.test(v) || /^https?:\/\//i.test(v) ? v : ''; };
    function renderGamesBlock() {
        const host = $('ach-games-block');
        if (!host) return;
        const games = (data.games || []).filter(g => listOf(g).length);
        if (!games.length) { host.innerHTML = ''; return; }
        const rows = games.map(g => {
            const s = stats(g), gs = groupsOf(g).map(grp => ({ grp, st: groupStats(g, grp) })).filter(x => x.st.total && !x.st.locked);
            const plats = gs.filter(x => x.st.full).length;
            return { g, s, gs, plats, full: s.total > 0 && s.done >= s.total };
        });
        const totalPlat = rows.reduce((n, r) => n + r.plats, 0), fullGames = rows.filter(r => r.full).length;
        const cnt = f => rows.filter(r => f === 'all' || (f === 'full' ? r.full : !r.full)).length;
        const shown = rows.filter(r => gbFilter === 'all' || (gbFilter === 'full' ? r.full : !r.full))
            .sort((a, b) => (a.full - b.full) || (b.s.pct - a.s.pct) || String(a.g.title).localeCompare(String(b.g.title), 'ru'));
        const chip = (id, l) => `<button type="button" class="ach-chip is-sm${gbFilter === id ? ' is-on' : ''}" data-gbf="${id}">${l} <em>${cnt(id)}</em></button>`;
        const card = r => {
            const cv = gbCover(r.g.img), multi = r.gs.length > 1;
            const dl = multi ? `<div class="agb-groups">${r.gs.map(x => `<span class="agb-g${x.st.full ? ' is-full' : ''}" title="${esc(x.st.done + ' / ' + x.st.total)}">${x.st.full ? '🏆' : '▫️'} ${esc(x.grp.key === BASE ? 'Игра' : x.grp.title)}</span>`).join('')}</div>` : '';
            return `<button type="button" class="agb-card${r.full ? ' is-full' : ''}" data-gbopen="${r.g.id}">
                <span class="agb-cover">${cv ? `<img src="${esc(cv)}" alt="" loading="lazy">` : '<i>🎮</i>'}${r.plats ? `<b class="agb-plat">🏆${r.plats > 1 ? ' ×' + r.plats : ''}</b>` : ''}</span>
                <span class="agb-info"><b class="agb-t">${esc(r.g.title)}</b><em class="agb-p">${esc(r.g.platform || '')}</em>
                <span class="agb-bar"><i style="width:${r.s.pct}%"></i></span>
                <span class="agb-n">${r.s.done} / ${r.s.total} · ${r.s.pct}%${r.s.locked ? ` · 🔒 ${r.s.locked}` : ''}${(() => { const t = trophyPoints(r.g); return t.any ? ` · 🏅 ${t.pts}` : ''; })()}</span>${dl}</span></button>`;
        };
        const tp = trophyPoints();
        const lvl = tp.any ? `<div class="agb-lvl"><div class="agb-lv-n"><span>Трофейный уровень</span><b>${tp.level}</b></div>
            <div class="agb-lv-m"><div class="agb-bar"><i style="width:${tp.pct}%"></i></div><p><b>${tp.pts}</b> очков · до следующего уровня ${tp.next}</p>
            <p class="agb-tt">${Object.keys(TT).filter(k => tp.by[k]).map(k => `<span>${TT[k].ico} ${tp.by[k]}</span>`).join('')}</p></div></div>` : '';
        host.innerHTML = lvl + `<div class="agb-head"><div><h3 class="agb-h">🎮 Ачивки игр</h3><p class="agb-sub">Платин: <b>${totalPlat}</b> · игр со списком: <b>${rows.length}</b>${fullGames ? ` · закрыто полностью: <b>${fullGames}</b>` : ''}</p></div>
            <div class="ach-chips">${chip('all', 'Все')}${chip('prog', 'В процессе')}${chip('full', 'С платиной')}</div></div>
            <div class="agb-grid">${shown.length ? shown.map(card).join('') : '<div class="ach-empty">Здесь пока пусто — попробуйте другой фильтр 🔎</div>'}</div>`;
    }
    document.addEventListener('click', e => {
        const f = e.target.closest && e.target.closest('[data-gbf]');
        if (f) { gbFilter = f.dataset.gbf; renderGamesBlock(); return; }
        const o = e.target.closest && e.target.closest('[data-gbopen]');
        if (o) open(o.dataset.gbopen);
    });
    /* v21.15: над «Достижениями» — переключатель «сайта / игр»: страница одна, «игр» прокручивает вниз к блоку ачивок игр */
    let achSpy = null;
    function achTabsSet(k) { document.querySelectorAll('[data-achtab]').forEach(b => { const on = b.dataset.achtab === k; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }); }
    function achTabsSync() {
        try { const st = typeof getAchievementStats === 'function' ? getAchievementStats() : null; const a = $('ach-tab-n-site'); if (a && st) a.textContent = st.count + ' / ' + st.total; } catch (_) {}
        try { const n = (data.games || []).filter(g => listOf(g).length).length; const b = $('ach-tab-n-games'); if (b) b.textContent = n; } catch (_) {}
        const blk = $('ach-games-block');
        if (blk && !achSpy && 'IntersectionObserver' in window) {   // подсвечиваем раздел, который сейчас на экране
            achSpy = new IntersectionObserver(es => es.forEach(e => achTabsSet(e.isIntersecting ? 'games' : 'site')), { rootMargin: '0px 0px -55% 0px' });
            achSpy.observe(blk);
        }
    }
    window.achTab = k => {
        achTabsSet(k);
        const el = k === 'games' ? $('ach-games-block') : $('achievements');
        if (!el) return;
        const rm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
        if (k === 'games' && !el.children.length) return;       // игр со списком нет — прокручивать некуда
        el.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' });
    };
    /** Сумма по всем играм со списком ачивок — для профиля на главной */
    window.mhGameAchTotals = () => {
        let done = 0, total = 0, games = 0;
        (data.games || []).forEach(g => { if (!listOf(g).length) return; const s = stats(g); games++; done += s.done; total += s.total; });
        return { done, total, games };
    };
    if (typeof window.renderAchievementsPage === 'function') {
        const base = window.renderAchievementsPage;
        window.renderAchievementsPage = function () {
            const r = base.apply(this, arguments);
            if (pageShown('achievements')) {
                try { renderGamesBlock(); } catch (_) {}
                try { achTabsSync(); } catch (_) {}
            }
            if (pageShown('home')) {
                try { renderHomeAch(); } catch (_) {}
                try { renderGoal(); } catch (_) {}
            }
            return r;
        };
    }
    window.mhRenderGamesBlock = renderGamesBlock;

    /* ================= F3: карточки «Платины», «В процессе» и «Этот день в прошлом» на главной ================= */
    const isoTs = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : 0; };
    let platMigrated = false;
    function renderHomeAch() {
        const host = $('home-ach');
        if (!host) return;
        if (!platMigrated) { platMigrated = true; try { if (syncAll()) persistData(); } catch (_) {} platMigrated = false; }   // старым закрытым спискам (и после восстановления бэкапа) проставляем дату платины; флаг защищает от зацикливания   // старым закрытым спискам один раз проставляем дату платины
        const games = (data.games || []).filter(g => listOf(g).length);
        const plats = [];
        games.forEach(g => {
            const s = stats(g);
            if (s.total > 0 && s.done >= s.total && g.platAt) plats.push({ g, ts: g.platAt, label: g.title });
            (g.achGroups || []).forEach(x => { if (x.platAt && x.key !== BASE && groupStats(g, x).full && !isLocked(g, x)) plats.push({ g, ts: x.platAt, label: `${g.title} · ${x.title}` }); });
        });
        plats.sort((a, b) => b.ts - a.ts);
        const prog = games.map(g => ({ g, s: stats(g), last: listOf(g).reduce((m, a) => Math.max(m, a.done ? (a.ts || 0) : 0), 0) }))
            .filter(x => x.s.total > 0 && x.s.done > 0 && x.s.done < x.s.total).sort((a, b) => b.last - a.last).slice(0, 4);
        /* этот день в прошлых годах: ачивки, начало/конец прохождения, платины */
        const now = new Date(), md = now.getMonth() * 100 + now.getDate(), ev = [];
        const hit = ts => { if (!ts) return null; const d = new Date(ts); return d.getFullYear() < now.getFullYear() && d.getMonth() * 100 + d.getDate() === md ? d.getFullYear() : null; };
        (data.games || []).forEach(g => {
            const ach = {};
            listOf(g).forEach(a => { const y = a.done ? hit(a.ts) : null; if (y) ach[y] = (ach[y] || 0) + 1; });
            Object.keys(ach).forEach(y => ev.push({ y: +y, t: `🏆 ${ach[y]} ${ach[y] === 1 ? 'ачивка' : 'ачивок'} · ${g.title}` }));
            const st = hit(isoTs(g.startedAt)), fi = hit(isoTs(g.finishedAt)), pl = hit(g.platAt);
            if (st) ev.push({ y: st, t: `▶️ Начал играть · ${g.title}` });
            if (fi) ev.push({ y: fi, t: `🏁 Прошёл · ${g.title}` });
            if (pl) ev.push({ y: pl, t: `💎 Платина · ${g.title}` });
        });
        ev.sort((a, b) => b.y - a.y);
        // какие карточки скрыты в настройках главной (⚙️): ключи plat / prog / otd
        const off = (data.pageView && data.pageView.home && data.pageView.home.hide) || {};
        if (off.plat) plats.length = 0;
        if (off.prog) prog.length = 0;
        if (off.otd) ev.length = 0;
        if (!plats.length && !prog.length && !ev.length) { host.innerHTML = ''; return; }
        const card = (cls, h, body) => `<div class="hach-card ${cls}"><p class="hach-h">${h}</p>${body}</div>`;
        const open = id => `data-gbopen="${id}"`;
        const parts = [];
        if (plats.length) parts.push(card('is-plat', `🏆 Платины <b>${plats.length}</b>`, plats.slice(0, 3).map(x => `<button type="button" class="hach-row" ${open(x.g.id)}><span class="hach-t">${esc(x.label)}</span><em>${fmt(x.ts)}</em></button>`).join('')));
        if (prog.length) parts.push(card('', '🎯 В процессе', prog.map(x => `<button type="button" class="hach-row" ${open(x.g.id)}><span class="hach-t">${esc(x.g.title)}</span><span class="hach-bar"><i style="width:${x.s.pct}%"></i></span><em>${x.s.pct}%</em></button>`).join('')));
        if (ev.length) parts.push(card('', '📅 Этот день в прошлом', ev.slice(0, 5).map(x => `<p class="hach-ev"><b>${x.y}</b> ${esc(x.t)}</p>`).join('')));
        host.innerHTML = `<div class="hach-grid">${parts.join('')}</div>`;
    }
    window.mhRenderHomeAch = renderHomeAch;

    /* ================= G: карточка «🎯 Цель» на главной (день / месяц) =================
       data.goals = { hidden, dayN (по умолчанию 1), dayNotified:'YYYY-MM-DD', month:{ gid, since:'YYYY-MM', mode:'random'|'manual', doneAt }, history:[{ ts, text }] }
       Без штрафов и напоминаний: только тост, когда цель выполнена. */
    const goalsOf = () => (data.goals && typeof data.goals === 'object') ? data.goals : (data.goals = {});
    const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
    function todayCount() {
        const t0 = new Date(); t0.setHours(0, 0, 0, 0);
        const from = t0.getTime(), to = from + 864e5;
        return (data.games || []).reduce((n, g) => n + listOf(g).filter(a => a.done && a.ts >= from && a.ts < to).length, 0);
    }
    /* G2: цель месяца выбирается сама (случайная игра без платины) или вручную; в новом месяце меняется сама.
       Поле month.mode: 'random' | 'manual'. Платина считается по списку ачивок или по отметке trophy === 'full'. */
    const isPlat = g => { if (!g) return false; const s = stats(g); return g.trophy === 'full' || (s.total > 0 && s.done >= s.total); };
    const eligible = () => (data.games || []).filter(g => !g.hidden && !isPlat(g) && !['app', 'skipped'].includes(g.status));
    function rollMonth(avoid, strict) {
        const all = eligible();
        let pool = all.filter(g => String(g.id) !== String(avoid));
        if (!pool.length && !strict) pool = all;
        const withList = pool.filter(g => listOf(g).length && stats(g).total > 0);
        if (withList.length) pool = withList;
        return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    }
    const monthNow = () => dayKey().slice(0, 7);
    function ensureMonth(G) {
        const cm = monthNow();
        if (G.month && G.month.since === cm && gameById(G.month.gid)) return false;
        const g = rollMonth(G.month && G.month.gid, false);
        if (g) { G.month = { gid: g.id, since: cm, mode: 'random' }; return true; }
        if (G.month) { delete G.month; return true; }
        return false;
    }
    const ruPl = (n, a, b, c) => { const m = n % 100, k = n % 10; return (m > 10 && m < 20) ? c : k === 1 ? a : (k >= 2 && k <= 4) ? b : c; };
    function checkGoals() {
        const G = data.goals;
        if (!G || typeof G !== 'object') return;
        let ch = false;
        const n = Math.max(1, G.dayN || 1);
        if (G.dayNotified !== dayKey() && todayCount() >= n) {
            G.dayNotified = dayKey(); ch = true;
            toast(`🎯 Цель дня выполнена: ${todayCount()} ${todayCount() === 1 ? 'ачивка' : 'ачивок'} сегодня. Отличная работа!`, 'success');
        }
        const m = G.month, g = m && gameById(m.gid);
        if (m && g && !m.doneAt && isPlat(g)) {
            m.doneAt = Date.now(); ch = true;
            (G.history = Array.isArray(G.history) ? G.history : []).unshift({ ts: m.doneAt, text: `Платина в «${g.title}»` });
            G.history = G.history.slice(0, 50);
            toast(`🏆 Цель месяца достигнута: платина в «${esc(g.title)}»!`, 'success');
        }
        if (ch) { try { persistData(); } catch (_) {} }
    }
    function monthBanner(G) {
        const m = G.month, mg = m && gameById(m.gid), now = new Date();
        const mname = MONTHS[now.getMonth()];
        if (!mg) return `<div class="goal-ban is-empty"><div class="goal-ban-in"><span class="goal-cover"><i>🎯</i></span><div class="goal-ban-t"><p class="goal-k">Цель на ${esc(mname)}</p><p class="goal-gt">Нет подходящих игр</p><p class="goal-sub">Все игры уже с платиной или скрыты. Выбери игру сам.</p></div></div><div class="goal-btns"><button type="button" class="goal-btn is-main" data-goal="pick">Выбрать самому</button></div></div>`;
        const cv = (typeof gbCover === 'function' ? gbCover(mg.img) : ''), done = !!m.doneAt, hasList = listOf(mg).length > 0;
        const s = stats(mg), left = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
        const kicker = done ? `Цель на ${esc(mname)} выполнена` : `У тебя есть месяц: ${esc(mname)} · осталось ${left} ${ruPl(left, 'день', 'дня', 'дней')}`;
        let body, btns;
        if (!hasList && !done) {
            body = `<p class="goal-sub">Платина в этой игре. У неё ещё нет списка ачивок, прогресс считать не по чему.</p>`;
            btns = `<button type="button" class="goal-btn is-main" data-goal="addlist">Добавить список</button><button type="button" class="goal-btn" data-goal="reroll">🎲 Другая</button><button type="button" class="goal-btn" data-goal="pick">Выбрать самому</button>`;
        } else {
            body = `<div class="goal-bar${done ? ' is-done' : ''}"><i style="width:${done ? 100 : s.pct}%"></i></div><p class="goal-sub">Платина: ${hasList ? `${s.done} / ${s.total} · ${s.pct}%${done ? '' : ` · осталось ${s.left}`}` : 'получена'}</p>`;
            btns = done
                ? `<button type="button" class="goal-btn is-main" data-goal="reroll">🎲 Новая цель</button><button type="button" class="goal-btn" data-goal="pick">Выбрать самому</button>`
                : `<button type="button" class="goal-btn is-main" data-goal="open">Открыть список</button><button type="button" class="goal-btn" data-goal="reroll">🎲 Другая</button><button type="button" class="goal-btn" data-goal="pick">Выбрать самому</button>`;
        }
        return `<div class="goal-ban${done ? ' is-done' : ''}"><div class="goal-ban-bg">${cv ? `<img src="${esc(cv)}" alt="">` : ''}</div>
            <div class="goal-ban-in"><span class="goal-cover">${cv ? `<img src="${esc(cv)}" alt="">` : '<i>🎮</i>'}</span>
            <div class="goal-ban-t"><p class="goal-k">${kicker}</p><p class="goal-gt">${done ? '🏆 ' : ''}${esc(mg.title)}</p>${mg.platform ? `<p class="goal-pf">${esc(mg.platform)}</p>` : ''}${body}</div></div>
            <div class="goal-btns">${btns}</div></div>`;
    }
    function renderGoal() {
        const host = $('home-goal');
        if (!host) return;
        if (!(data.games || []).some(g => !g.hidden)) { host.innerHTML = ''; return; }
        const G = goalsOf();
        if (ensureMonth(G)) { try { persistData(); } catch (_) {} }
        checkGoals();
        // скрытие карточки теперь — в настройках главной (⚙️ → «Цели»); старую отметку «скрыто» переносим туда один раз
        if (G.hidden) { delete G.hidden; try { const pv = (data.pageView = data.pageView || {}), o = (pv.home = pv.home || {}); o.hide = o.hide || {}; o.hide.goal = true; persistData(); } catch (_) {} try { window.mhApplyHome && window.mhApplyHome(); } catch (_) {} }
        const n = Math.max(1, G.dayN || 1), c = todayCount(), dpct = Math.min(100, Math.round(c / n * 100)), ok = c >= n;
        const hist = (G.history || []).slice(0, 10);
        host.innerHTML = `<div class="goal-card"><div class="goal-top"><p class="goal-h">🎯 Цели</p></div>
            ${monthBanner(G)}
            <div class="goal-day"><div class="goal-day-l"><p class="goal-k">Сегодня</p><p class="goal-t">${c} / ${n} ${n === 1 ? 'ачивка' : 'ачивок'}${ok ? ' ✓' : ''}</p></div>
            <div class="goal-bar goal-day-bar${ok ? ' is-done' : ''}"><i style="width:${dpct}%"></i></div>
            <div class="goal-step" title="Сколько ачивок в день"><button type="button" data-goal="dayminus" aria-label="Меньше">−</button><b>${n}</b><button type="button" data-goal="dayplus" aria-label="Больше">+</button></div></div>
            ${hist.length ? `<details class="goal-hist"><summary>История целей · ${hist.length}</summary>${hist.map(h => `<p><b>${fmt(h.ts)}</b> ${esc(h.text)}</p>`).join('')}</details>` : ''}</div>`;
    }
    /** Окно выбора игры с поиском */
    function pickGame() {
        return new Promise(resolve => {
            closeLink();
            const all = (data.games || []).filter(g => !g.hidden).slice().sort((a, b) => (listOf(b).length > 0) - (listOf(a).length > 0) || String(a.title).localeCompare(String(b.title), 'ru'));
            const ov = document.createElement('div');
            ov.className = 'gl-ov';
            const rowsHtml = q => all.filter(g => !q || nk(g.title).includes(nk(q))).slice(0, 40).map(g => `<button type="button" class="gl-item" data-gl="pick" data-id="${esc(g.id)}"><span>${esc(g.title)}</span><em>${esc(g.platform || '')}${isPlat(g) ? ' · 🏆 платина' : listOf(g).length ? ` · ${stats(g).pct}%` : ' · нет списка'}</em></button>`).join('') || '<p class="gl-empty">Ничего не найдено</p>';
            ov.innerHTML = `<div class="gl-box" role="dialog" aria-modal="true" aria-label="Выбор игры"><p class="gl-title">🎯 Цель месяца: платина в игре</p><p class="gl-sub">Выбери игру. Лучше ту, у которой уже есть список ачивок.</p>
                <input class="gd-input" id="goal-q" type="search" placeholder="Поиск по названию…" style="margin-bottom:8px"><div class="gl-list" id="goal-list">${rowsHtml('')}</div><div class="gl-row"><button type="button" class="gl-btn" data-gl="cancel">Отмена</button></div></div>`;
            const done = id => { ov.remove(); linkOv = null; resolve(id); };
            ov.addEventListener('click', e => { if (e.target === ov) return done(null); const b = e.target.closest('[data-gl]'); if (!b) return; done(b.dataset.gl === 'pick' ? b.dataset.id : null); });
            ov.addEventListener('input', e => { if (e.target.id === 'goal-q') ov.querySelector('#goal-list').innerHTML = rowsHtml(e.target.value); });
            document.body.appendChild(ov); linkOv = ov; ov.querySelector('#goal-q').focus();
        });
    }
    document.addEventListener('click', async e => {
        const b = e.target.closest && e.target.closest('[data-goal]');
        if (!b) return;
        const G = goalsOf(), act = b.dataset.goal;
        G.touched = true;
        if (act === 'dayminus' || act === 'dayplus') {
            const n = Math.min(50, Math.max(1, (G.dayN || 1) + (act === 'dayplus' ? 1 : -1)));
            G.dayN = n; if (G.dayNotified === dayKey() && todayCount() < n) delete G.dayNotified;
            persistData(); renderGoal();
        } else if (act === 'reroll') {
            const g = rollMonth(G.month && G.month.gid, true);
            if (!g) { toast('Других подходящих игр без платины нет. Можно выбрать самому.', 'info'); return; }
            G.month = { gid: g.id, since: monthNow(), mode: 'random' };
            persistData(); renderGoal();
        } else if (act === 'pick') {
            const id = await pickGame();
            if (id == null) return;
            const g = gameById(id);
            if (isPlat(g)) { toast('У этой игры уже есть платина. Выбери другую.', 'info'); return; }
            G.month = { gid: Number(id), since: monthNow(), mode: 'manual' };
            persistData(); renderGoal();
        } else if (act === 'addlist') { if (G.month) open(G.month.gid, 'import'); }
        else if (act === 'open') { if (G.month) open(G.month.gid); }
    });
    window.mhRenderGoal = renderGoal;

    window.openGameAchievements = open;

    /* ================= Достижения хаба ================= */
    if (typeof ACHIEVEMENTS_LIST !== 'undefined' && !ACHIEVEMENTS_LIST.some(a => a.id === 'ach_list_maker')) {
        const games = d => d.games || [];
        const ticks = d => games(d).reduce((n, g) => n + (Array.isArray(g.achList) ? g.achList.filter(a => a.done && !lockedKey(g, keyOf(a))).length : 0), 0);
        ACHIEVEMENTS_LIST.push(
            { id: 'ach_list_maker', title: 'Составитель списка', desc: 'Добавить игре список из 10+ ачивок', icon: '📋', xp: 50,
              cond: d => games(d).some(g => Array.isArray(g.achList) && g.achList.length >= 10) },
            { id: 'ach_ticker', title: 'Галочки за прохождение', icon: '✅', isTiered: true, getVal: ticks,
              tiers: [
                  { req: 10, label: 'Lvl 1', xp: 40, desc: 'Отметить 10 ачивок в играх' },
                  { req: 50, label: 'Lvl 2', xp: 100, desc: 'Отметить 50 ачивок в играх' },
                  { req: 200, label: 'Lvl 3', xp: 250, desc: 'Отметить 200 ачивок в играх' }
              ] }
        );
        if (typeof ACH_CAT !== 'undefined' && ACH_CAT.games) ACH_CAT.games.push('ach_list_maker', 'ach_ticker');
    }

    /* Пересчёт при старте: если список правили вручную или меняли «куплено» у DLC, держим счётчики в порядке */
    document.addEventListener('mirvel-ready', () => { if (syncAll()) persistData(); }, { once: true });

    /* ---------- стили групп (встроены, чтобы не трогать css-файлы) ---------- */
    const gcss = document.createElement('style');
    gcss.textContent = `
    .ga-group{list-style:none;margin-top:6px}
    .ga-ghead{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 4px 2px}
    .ga-gtitle{font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#e5e7eb}
    .ga-gcount{margin-left:auto;font-size:12px;font-weight:800;color:#fbbf24}
    .ga-group.is-full .ga-gcount{color:#facc15}
    .ga-gtag{font-size:10px;font-weight:800;padding:2px 8px;border-radius:99px;border:1px solid rgba(255,255,255,.12);color:#9ca3af;background:rgba(255,255,255,.05)}
    .ga-gtag.is-lock{color:#fca5a5;border-color:rgba(248,113,113,.35);background:rgba(248,113,113,.1)}
    .ga-gtag.is-own{color:#6ee7b7;border-color:rgba(52,211,153,.35);background:rgba(52,211,153,.1)}
    .ga-gnote{font-size:11px;color:#9ca3af;padding:0 4px 4px;line-height:1.4}
    .ga-gtoggle{display:inline-flex;align-items:center;gap:6px;background:none;border:0;padding:2px 4px 2px 0;cursor:pointer;color:inherit;min-width:0;text-align:left}
    .ga-gtoggle:focus-visible,.ga-glink:focus-visible,.gl-item:focus-visible,.gl-btn:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:2px}
    .ga-garrow{font-size:11px;color:#9ca3af;width:12px;flex:none}
    .ga-gtag{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ga-glink{font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;cursor:pointer;color:#c4b5fd;background:rgba(139,92,246,.12);border:1px solid rgba(139,92,246,.3)}
    .ga-glink:hover{background:rgba(139,92,246,.22)}
    body:has(.gl-ov) #main{overflow:hidden}
    .gl-ov{overscroll-behavior:contain;touch-action:none;position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .gl-box{overscroll-behavior:contain;touch-action:pan-y;width:100%;max-width:420px;max-height:88vh;overflow:auto;border-radius:20px;padding:20px;color:#e5e7eb;background:rgba(24,24,32,.96);border:1px solid rgba(255,255,255,.1);box-shadow:0 20px 60px rgba(0,0,0,.55)}
    .gl-title{font-size:15px;font-weight:800;color:#fff;margin:0}
    .gl-sub{font-size:12px;color:#9ca3af;margin:4px 0 12px;word-break:break-word}
    .gl-list{display:flex;flex-direction:column;gap:6px}
    .gl-item{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:10px 12px;border-radius:12px;font-size:13px;font-weight:600;text-align:left;cursor:pointer;color:#e5e7eb;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
    .gl-item:hover{background:rgba(255,255,255,.1)}
    .gl-item em{font-style:normal;font-size:11px;color:#9ca3af;flex:none}
    .gl-item.is-cur{border-color:var(--theme-btn,#8b5cf6);background:rgba(139,92,246,.14)}
    .gl-new{border-style:dashed}
    .gl-empty{font-size:12px;color:#9ca3af;padding:4px 2px}
    .gl-row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
    .gl-btn{padding:9px 16px;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;color:#e5e7eb;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}
    .gl-btn:hover{background:rgba(255,255,255,.12)}
    .gl-danger{background:#dc2626;border-color:transparent;color:#fff}
    @media (max-width:480px){.gl-ov{align-items:flex-end;padding:10px}.gl-box{max-width:none}.gl-row .gl-btn{flex:1}}
    #game-ach-modal{padding:16px;align-items:center}
    #game-ach-modal .ga-panel{max-width:min(1080px,96vw);width:100%;height:min(94vh,980px);max-height:94vh;display:flex;flex-direction:column;overflow:hidden;border-radius:26px;padding:20px 22px}
    #ga-body{display:flex;flex-direction:column;flex:1;min-height:0}
    .ga-scroll{flex:1;min-height:0;overflow-y:auto;margin:10px -6px 0;padding:0 6px 8px}
    #game-ach-modal .ga-list{max-height:none;overflow:visible;gap:8px}
    .ga-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .ga-h{font-size:clamp(18px,3vw,26px);font-weight:900;color:#fff;line-height:1.15;word-break:break-word}
    .ga-topbtns{display:flex;align-items:center;gap:8px;flex:none}
    .ga-pill{padding:7px 14px;border-radius:99px;font-size:12px;font-weight:800;cursor:pointer;color:#e5e7eb;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);transition:background .15s}
    .ga-pill:hover{background:rgba(255,255,255,.14)}
    .ga-pill.is-on{background:var(--theme-btn,#8b5cf6);border-color:transparent;color:#fff}
    .ga-menuwrap{position:relative}
    .ga-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:5;min-width:210px;display:flex;flex-direction:column;padding:6px;border-radius:14px;background:rgba(24,24,32,.98);border:1px solid rgba(255,255,255,.12);box-shadow:0 14px 40px rgba(0,0,0,.55)}
    .ga-menu button{padding:10px 12px;border-radius:9px;font-size:13px;font-weight:600;text-align:left;cursor:pointer;color:#e5e7eb;background:none;border:0}
    .ga-menu button:hover{background:rgba(255,255,255,.08)}
    .ga-menu .is-danger{color:#fca5a5}
    .ga-hero{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:14px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
    .ga-hero.is-plat{background:linear-gradient(135deg,rgba(250,204,21,.16),rgba(250,204,21,.04));border-color:rgba(250,204,21,.4)}
    .ga-big{font-size:clamp(30px,6vw,44px);font-weight:900;color:#fbbf24;line-height:1;white-space:nowrap}
    .ga-big span{font-size:.5em;color:#9ca3af;font-weight:800}
    .ga-hero-r{flex:1;min-width:160px}
    .ga-plat{padding:6px 14px;border-radius:99px;font-size:13px;font-weight:900;color:#422006;background:linear-gradient(135deg,#fde68a,#facc15)}
    .ga-tabs{display:flex;gap:6px;overflow-x:auto;margin-top:12px;padding-bottom:2px}
    .ga-tab{flex:none;padding:8px 14px;border-radius:12px;font-size:12px;font-weight:800;cursor:pointer;color:#cbd5e1;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);white-space:nowrap}
    .ga-tab em{font-style:normal;color:#9ca3af;margin-left:4px}
    .ga-tab.is-on{color:#fff;border-color:var(--theme-btn,#8b5cf6);background:color-mix(in srgb,var(--theme-btn,#8b5cf6) 22%,transparent)}
    .ga-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
    .ga-sort{padding:6px 10px !important;font-size:12px;width:auto}
    #game-ach-modal .ga-row{padding:12px 14px;border-radius:16px}
    #game-ach-modal .ga-row.is-done{border-left:4px solid #facc15}
    #game-ach-modal .ga-actions{opacity:1}
    .ga-card{padding:16px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
    .ga-card.is-plat{background:linear-gradient(135deg,rgba(250,204,21,.14),rgba(250,204,21,.03));border-color:rgba(250,204,21,.4)}
    .ga-card-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
    .ga-card-num{font-size:14px;color:#9ca3af}.ga-card-num b{font-size:24px;color:#fbbf24;font-weight:900}
    .ga-plats{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .ga-plat-chip{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;color:#422006;background:linear-gradient(135deg,#fde68a,#facc15)}
    .ga-open-big{display:block;width:100%;margin-top:12px;padding:12px;border-radius:14px;font-size:14px;font-weight:800;cursor:pointer;color:#fff;background:var(--theme-btn,#8b5cf6);border:0;transition:filter .15s,transform .1s}
    .ga-open-big:hover{filter:brightness(1.12)}.ga-open-big:active{transform:scale(.99)}
    @media (max-width:640px){.ga-menu{right:auto;left:0}#game-ach-modal{padding:0}#game-ach-modal .ga-panel{max-width:none;width:100%;height:100dvh;max-height:100dvh;border-radius:0;padding:14px}.ga-hero{gap:10px}}
    .ga-pin{font-size:11px;opacity:.85}
    .ga-platdate{font-size:12px;color:#fbbf24;margin-top:8px}.ga-platdate b{color:#fde68a}
    .ga-ico.is-pin{filter:none}
    .ga-note{margin:8px 0 0;padding:8px 12px;border-radius:12px;font-size:12px;line-height:1.45;color:#d1d5db;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .ga-next{margin:2px 0 12px;border-radius:16px;background:rgba(var(--theme-rgb,139,92,246),.1);border:1px solid rgba(var(--theme-rgb,139,92,246),.3);overflow:hidden}
    .ga-next-h{width:100%;display:flex;gap:8px;align-items:center;padding:10px 14px;font-size:12px;font-weight:800;letter-spacing:.04em;color:#fff;text-align:left}
    .ga-next-h em{margin-left:auto;font-style:normal;opacity:.55}
    .ga-next-l{list-style:none;margin:0;padding:0 10px 10px;display:flex;flex-direction:column;gap:6px}
    .ga-nx{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.25)}
    .ga-tt{font-size:13px}
    .ga-row.tt-bronze{box-shadow:inset 0 0 0 1px rgba(205,127,50,.5)}
    .ga-row.tt-silver{box-shadow:inset 0 0 0 1px rgba(203,213,225,.5)}
    .ga-row.tt-gold{box-shadow:inset 0 0 0 1px rgba(250,204,21,.55)}
    .ga-row.tt-platinum{box-shadow:inset 0 0 0 1px rgba(103,232,249,.65)}
    .ga-cnt{display:flex;align-items:center;gap:8px;margin-top:6px}
    .ga-cbar{flex:1;max-width:220px;height:5px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden}
    .ga-cbar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--theme-btn,#a855f7),#22d3ee)}
    .ga-cnt b{font:700 11px ui-monospace,monospace;color:#9ca3af}
    .ga-cb{width:26px;height:26px;border-radius:8px;font-weight:900;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
    .ga-cin{display:flex;align-items:center;gap:6px}.ga-cin input{width:100px}
    .ga-tp{font-size:12px;color:#fbbf24;margin-top:8px}
    .ga-row.is-locked{opacity:.55}
    .ga-row.is-locked .ga-tick{cursor:not-allowed;font-size:13px;background:rgba(255,255,255,.04)}
    .ga-row.is-locked .ga-tick:hover{transform:none;border-color:rgba(255,255,255,.25)}`;
    document.head.appendChild(gcss);
})();
} catch (err) { console.error('[MIRVEL] 46-game-achievements.js', err); }

;/* 47-prompts.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const list = () => Array.isArray(data.prompts) ? data.prompts : (data.prompts = []);
    let editId = null;
    const closedGroups = new Set();   // свёрнутые группы (только на время сессии)
    const NO_GROUP = 'Без группы';

    function seed() {
        if (data.promptsSeeded || !window.MH_ACH_PROMPT) return;
        data.promptsSeeded = true;
        if (!list().some(p => p.id === 'ach-screens')) list().unshift({ id: 'ach-screens', title: 'Ачивки по скриншотам', text: window.MH_ACH_PROMPT });
        try { persistData(); } catch (_) {}
    }

    /* Этап E: обновление встроенных промптов без перезаписи твоих правок (один раз, флаг data.promptsV2) */
    function upgrade() {
        if (data.promptsV2 || !window.MH_ACH_PROMPT) return;
        data.promptsV2 = true;
        const n = s => String(s || '').replace(/\s+/g, ' ').trim();
        const cur = list().find(p => p.id === 'ach-screens');
        let kept = false;
        if (cur && n(cur.text) === n(window.MH_ACH_PROMPT_OLD)) cur.text = window.MH_ACH_PROMPT;
        else if (cur) kept = true;
        else if (!data.promptsSeeded) list().unshift({ id: 'ach-screens', title: 'Ачивки по скриншотам', text: window.MH_ACH_PROMPT });
        if (!list().some(p => p.id === 'ach-guide') && window.MH_ACH_GUIDE) list().push({ id: 'ach-guide', title: 'Гайд по оставшимся ачивкам', text: window.MH_ACH_GUIDE });
        try { persistData(); } catch (_) {}
        if (kept) setTimeout(() => toast('📝 Промпт «Ачивки по скриншотам» ты правил — я его не трогал. Новый текст всё равно копируется кнопкой в окне импорта ачивок.', 'info'), 2500);
    }

    /* Этап F2: ещё два встроенных шаблона (один раз, флаг data.promptsV3; удалённые не возвращаются, твои правки не затираются) */
    function upgrade3() {
        if (data.promptsV3 || !window.MH_ACH_UPDATE) return;
        data.promptsV3 = true;
        const add = (id, title, text) => { if (text && !list().some(p => p.id === id)) list().push({ id, title, text }); };
        add('ach-screens-tt', 'Ачивки по скриншотам (с типами трофеев)', window.MH_ACH_PROMPT);
        add('ach-update', 'Обновить мой промпт под формат сайта', window.MH_ACH_UPDATE);
        try { persistData(); } catch (_) {}
    }


    /* Этап G: правило версии сайта (один раз, флаг data.promptsV4; удалённый не возвращается, твои правки не затираются) */
    const SITE_VERSION_PROMPT = `ПРАВИЛО ВЕРСИИ САЙТА — выполняй при КАЖДОМ обновлении сайта, даже если я об этом не напоминаю.

В левом нижнем углу сайта висит маленькая метка версии, например v20.27. После каждого обновления её нужно повышать: было v20.27 — стало v20.28.

Как это делается:
1. Открой js/00-storage.js, найди строку const BUILD = '20.27'; и увеличь число на 0.01 (20.27 → 20.28, 20.99 → 21.00). Метка в углу берётся из этой константы, и по ней же браузер подгружает свежие js-файлы (?v=BUILD). Без повышения мои правки могут не дойти до браузера из-за кэша.
2. В index.html в строке <script src="js/00-storage.js?v=…"> поставь то же самое число.
3. Если правил CSS-файл — в index.html у его <link href="css/….css?v=…"> тоже поставь новое число (то же, что BUILD).
4. Если создал НОВЫЙ js-файл — обязательно добавь его имя в массив SCRIPTS в js/00-storage.js (в нужное место порядка загрузки). Иначе файл не подключится.
5. Версию повышай один раз за одно обновление (одна порция правок = +0.01), даже если правок много. Если в этом же обновлении ты её уже повысил — второй раз не повышай.
6. В конце ответа напиши: «Версия сайта: v…» и коротко перечисли, что изменилось.`;
    function upgrade4() {
        if (data.promptsV4) return;
        data.promptsV4 = true;
        if (!list().some(p => p.id === 'site-version')) list().push({ id: 'site-version', title: 'Правило версии сайта (v20.xx) — для ИИ', text: SITE_VERSION_PROMPT });
        try { persistData(); } catch (_) {}
    }

    /* Этап H: группы + промпт «Трек-лист альбома» (один раз, флаг data.promptsV5; удалённый не возвращается, твои правки не затираются) */
    const TRACKLIST_PROMPT_V1 = `ТРЕК-ЛИСТ АЛЬБОМА ДЛЯ МОЕГО САЙТА — найди треклист и выдай его в формате моего сайта.

Название альбома (и исполнителя, если я его указал) я пишу в этом же сообщении — в самом начале или в самом конце, например «Extension?». Это и есть запрос.

Что сделать:
1. Определи альбом. Если исполнитель не указан — возьми самый известный альбом с таким названием. Если вариантов несколько и неясно какой — всё равно выбери самый вероятный и ОДНОЙ строкой перед блоком напиши, какой именно взял (исполнитель, год). Если есть поиск в интернете — сверься с ним.
2. Выдай список ОДНИМ блоком кода (чтобы я скопировал его кнопкой), строго в таком виде:
1. Название трека 3:45
2. Название трека 4:02
3. Название трека 2:58

Правила формата:
• одна строка = один трек, номер с точкой: «1.», «2.», …; нумерация сквозная
• длительность в конце строки через пробел, формат М:СС (3:45). Если точно не знаешь — пиши трек БЕЗ длительности, цифры не выдумывай
• названия как на оригинальном релизе (язык и написание), без перевода и пометок вроде [Explicit]; фиты оставляй в названии: «(feat. Имя)»
• несколько дисков или сторон винила — перед каждой группой отдельная строка с решёткой: «# Диск 2», «# Сторона B»
• бонус-треки — отдельной секцией «# Бонус-треки»
• в блоке никаких звёздочек, markdown, комментариев и пояснений — только строки списка

3. Вне блока кода больше ничего не пиши (кроме одной строки про выбранный альбом из пункта 1).
4. Не уверен в списке — скажи это одной строкой и не придумывай треки.

Дальше я вставлю блок на сайте: страница релиза → «Трек-лист» → «📋 Вставить списком».`;
    const TRACKLIST_PROMPT = `ТРЕК-ЛИСТ АЛЬБОМА ДЛЯ МОЕГО САЙТА — найди треклист и выдай его в формате моего сайта.

Название альбома (и исполнителя, если я его указал) я пишу в этом же сообщении — в самом начале или в самом конце, например «Extension?». Это и есть запрос.

Что сделать:
1. Определи альбом. Если исполнитель не указан — возьми самый известный альбом с таким названием. Если вариантов несколько и неясно какой — всё равно выбери самый вероятный и ОДНОЙ строкой перед блоком напиши, какой именно взял (исполнитель, год). Если есть поиск в интернете — сверься с ним.
2. Выдай список ОДНИМ блоком кода (чтобы я скопировал его кнопкой), строго в таком виде:
Сторона A
1. Название трека 3:45
2. Название трека 4:02
Сторона B
3. Название трека 2:58

Правила формата:
• одна строка = один трек, номер с точкой: «1.», «2.», …; нумерация СКВОЗНАЯ через весь релиз (не начинай заново на каждой стороне или диске)
• длительность в конце строки через пробел, формат М:СС (3:45). Если точно не знаешь — пиши трек БЕЗ длительности, цифры не выдумывай
• названия как на оригинальном релизе (язык и написание), без перевода и пометок вроде [Explicit]; фиты оставляй в названии: «(feat. Имя)»
• СТОРОНЫ И ДИСКИ — отдельной строкой-заголовком перед группой треков, без номеров и без «#»:
  – виниловая пластинка: «Сторона A», «Сторона B»; если пластинок две (2LP): «LP 1 · Сторона A», «LP 1 · Сторона B», «LP 2 · Сторона C», «LP 2 · Сторона D»
  – CD с несколькими дисками: «Диск 1», «Диск 2»
  – один CD или одна цельная сторона без деления — заголовки не нужны
  – если не знаешь, как именно разбит конкретный винил, но знаешь, что он на сторонах, — делай по стандартной раскладке тиража, а не угадывай наугад; нет уверенности — без заголовков
• бонус-треки — отдельным заголовком «Бонус-треки»
• в блоке никаких звёздочек, markdown, комментариев и пояснений — только заголовки и строки списка

3. Вне блока кода больше ничего не пиши (кроме одной строки про выбранный альбом из пункта 1).
4. Не уверен в списке — скажи это одной строкой и не придумывай треки.

Дальше я вставлю блок на сайте: страница релиза → «Трек-лист» → вставка (можно сразу в поле «Название трека» или через «📋 Вставить списком»). Заголовки сторон станут секциями сами.`;
    const BUILTIN_GROUPS = { 'ach-screens': 'Ачивки', 'ach-screens-tt': 'Ачивки', 'ach-update': 'Ачивки', 'ach-guide': 'Ачивки', 'site-version': 'Для сайта', 'tracklist': 'Музыка' };
    function upgrade5() {
        if (data.promptsV5) return;
        data.promptsV5 = true;
        if (!list().some(p => p.id === 'tracklist')) list().push({ id: 'tracklist', title: 'Трек-лист альбома (для вставки списком)', text: TRACKLIST_PROMPT, group: 'Музыка' });
        list().forEach(p => { if (!p.group && BUILTIN_GROUPS[p.id]) p.group = BUILTIN_GROUPS[p.id]; });
        try { persistData(); } catch (_) {}
    }

    /* Этап H2: промпт треков теперь просит стороны/диски; обновляем только если ты его не правил (флаг data.promptsV6) */
    function upgrade6() {
        if (data.promptsV6) return;
        data.promptsV6 = true;
        const n = t => String(t || '').replace(/\s+/g, ' ').trim();
        const cur = list().find(p => p.id === 'tracklist');
        if (cur && n(cur.text) === n(TRACKLIST_PROMPT_V1)) cur.text = TRACKLIST_PROMPT;
        else if (cur && n(cur.text) !== n(TRACKLIST_PROMPT)) {
            if (!list().some(p => p.id === 'tracklist-sides')) list().push({ id: 'tracklist-sides', title: 'Трек-лист альбома (со сторонами и дисками)', text: TRACKLIST_PROMPT, group: 'Музыка' });
            setTimeout(() => toast('📝 Твой промпт «Трек-лист альбома» я не трогал — рядом добавил новый, со сторонами и дисками.', 'info'), 2500);
        }
        try { persistData(); } catch (_) {}
    }

    const groupOf = p => String((p && p.group) || '').trim() || NO_GROUP;

    async function copy(t) {
        try { await navigator.clipboard.writeText(t); return true; } catch (_) {}
        try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (_) { return false; }
    }

    function itemHTML(p) {
        return p.id === editId ? `
            <div class="pr-item is-edit" data-pid="${esc(p.id)}">
                <input class="gd-input" id="pr-title" maxlength="80" value="${esc(p.title)}" placeholder="Название промпта">
                <input class="gd-input" id="pr-group" list="pr-groups" maxlength="40" value="${esc(p.group || '')}" placeholder="Группа (выбери или впиши новую, например: Музыка)">
                <datalist id="pr-groups">${[...new Set(list().map(x => String(x.group || '').trim()).filter(Boolean))].map(g => `<option value="${esc(g)}">`).join('')}</datalist>
                <textarea class="gd-input pr-text" id="pr-text" rows="8" placeholder="Текст промпта">${esc(p.text)}</textarea>
                <div class="flex gap-2"><button type="button" class="gd-tool" data-pr="save">Сохранить</button><button type="button" class="gd-tool" data-pr="cancel">Отмена</button></div>
            </div>` : `
            <details class="pr-item" data-pid="${esc(p.id)}">
                <summary><span class="pr-title">${esc(p.title || 'Без названия')}</span><span class="pr-meta">${(p.text || '').length} симв.</span></summary>
                <pre class="pr-pre">${esc(p.text)}</pre>
                <div class="flex flex-wrap gap-2 mt-2">
                    <button type="button" class="gd-tool" data-pr="copy">📋 Скопировать</button>
                    <button type="button" class="gd-tool" data-pr="edit">✏️ Изменить</button>
                    <button type="button" class="gd-tool" data-pr="del">🗑 Удалить</button>
                </div>
            </details>`;
    }

    function paint() {
        const body = $('pr-body');
        if (!body) return;
        const groups = [];
        list().forEach(p => {
            const g = groupOf(p);
            let o = groups.find(x => x.name === g);
            if (!o) groups.push(o = { name: g, items: [] });
            o.items.push(p);
        });
        groups.sort((a, b) => (a.name === NO_GROUP) - (b.name === NO_GROUP));
        body.innerHTML = (groups.length ? groups.map(g => `
            <details class="pr-group" data-g="${esc(g.name)}"${closedGroups.has(g.name) ? '' : ' open'}>
                <summary class="pr-group-h"><span>📁 ${esc(g.name)}</span><span class="pr-meta">${g.items.length}</span></summary>
                <div class="space-y-2 mt-2">
                    ${g.items.map(itemHTML).join('')}
                    <button type="button" class="gd-tool" data-pr="new" data-g="${g.name === NO_GROUP ? '' : esc(g.name)}">➕ Промпт в эту группу</button>
                </div>
            </details>`).join('') : '<p class="text-sm text-gray-500">Пока пусто. Добавь свой первый промпт.</p>')
            + '<button type="button" class="gd-tool mt-2" data-pr="new" data-g="">➕ Новый промпт</button>';
    }

    function build() {
        if ($('prompts-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        seed(); upgrade(); upgrade3(); upgrade4(); upgrade5(); upgrade6();
        const card = document.createElement('div');
        card.id = 'prompts-card';
        card.className = 'glass p-8 rounded-3xl space-y-4';
        card.dataset.stab = 'prompts';
        card.innerHTML = `<h3 class="font-bold text-xl">📝 Промпты</h3>
            <p class="text-sm text-gray-400">Заготовки текста для нейросетей, разложенные по группам: скопировал, вставил в чат (со скриншотами или названием альбома) — получил готовый результат. Сюда можно добавлять свои промпты и группы.</p>
            <div id="pr-body" class="space-y-2"></div>`;
        host.appendChild(card);
        card.addEventListener('toggle', e => {
            const d = e.target;
            if (!d.classList || !d.classList.contains('pr-group')) return;
            if (d.open) closedGroups.delete(d.dataset.g); else closedGroups.add(d.dataset.g);
        }, true);
        card.addEventListener('click', async e => {
            const b = e.target.closest('[data-pr]');
            if (!b) return;
            const id = b.closest('[data-pid]')?.dataset.pid;
            const p = list().find(x => x.id === id);
            switch (b.dataset.pr) {
                case 'copy': if (p) toast((await copy(p.text)) ? 'Промпт скопирован 📋' : 'Не удалось скопировать', 'info'); break;
                case 'edit': editId = id; paint(); break;
                case 'cancel': editId = null; if (list().some(x => x.id === 'new-tmp')) data.prompts = list().filter(x => x.id !== 'new-tmp'); paint(); break;
                case 'new': { if (list().some(x => x.id === 'new-tmp')) data.prompts = list().filter(x => x.id !== 'new-tmp'); const n = { id: 'new-tmp', title: '', text: '', group: b.dataset.g || '' }; closedGroups.delete(b.dataset.g || NO_GROUP); list().push(n); editId = n.id; paint(); $('pr-title')?.focus(); break; }
                case 'save': {
                    const t = ($('pr-title')?.value || '').trim(), x = ($('pr-text')?.value || '').trim();
                    if (!p || !x) { toast('Напиши текст промпта', 'error'); break; }
                    p.title = t.slice(0, 80) || 'Без названия'; p.text = x.slice(0, 20000); p.group = ($('pr-group')?.value || '').trim().slice(0, 40);
                    if (p.id === 'new-tmp') p.id = uid();
                    editId = null; try { persistData(); } catch (_) {} paint(); break;
                }
                case 'del':
                    if (!p || !(await mhConfirm(`Удалить промпт «${p.title}»?`, { title: 'Удалить промпт?', okText: 'Удалить', danger: true }))) break;
                    data.prompts = list().filter(x => x !== p); try { persistData(); } catch (_) {} paint(); break;
            }
        });
        paint();
        return true;
    }

    // карточка вставляется, когда настройки уже построены (как у 42-platform-settings.js)
    function init() {
        if (build()) return;
        let n = 0; const iv = setInterval(() => { if (build() || ++n > 15) clearInterval(iv); }, 600);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 47-prompts.js', err); }

;/* 48-dialogs.js */
try {
(() => {
    'use strict';
    if (window.mhConfirm && window.mhPrompt) return;

    const CSS = `
    .mhd-ov{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;
        background:rgba(0,0,0,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:0;transition:opacity .16s ease}
    .mhd-ov.is-in{opacity:1}
    .mhd-box{width:100%;max-width:420px;max-height:88vh;overflow:auto;border-radius:20px;padding:20px;color:#e5e7eb;
        background:rgba(24,24,32,.94);border:1px solid rgba(255,255,255,.1);box-shadow:0 20px 60px rgba(0,0,0,.55);
        transform:translateY(8px) scale(.97);transition:transform .16s ease}
    .mhd-ov.is-in .mhd-box{transform:none}
    .mhd-title{font-size:15px;font-weight:800;margin:0 0 8px;color:#fff}
    .mhd-msg{font-size:13px;line-height:1.5;color:#cbd5e1;white-space:pre-line;word-break:break-word}
    .mhd-in{width:100%;margin-top:12px;padding:10px 12px;border-radius:12px;font-size:14px;color:#fff;outline:none;
        background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);font-family:inherit;resize:vertical}
    .mhd-in:focus{border-color:var(--theme-btn,#8b5cf6);box-shadow:0 0 0 3px color-mix(in srgb,var(--theme-btn,#8b5cf6) 28%,transparent)}
    .mhd-in.is-bad{border-color:#f87171}
    .mhd-row{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
    .mhd-btn{padding:9px 16px;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid rgba(255,255,255,.12);
        background:rgba(255,255,255,.06);color:#e5e7eb;transition:background .15s,transform .1s}
    .mhd-btn:hover{background:rgba(255,255,255,.12)}
    .mhd-btn:active{transform:scale(.97)}
    .mhd-btn:focus-visible{outline:2px solid var(--theme-btn,#8b5cf6);outline-offset:2px}
    .mhd-ok{background:var(--theme-btn,#8b5cf6);border-color:transparent;color:#fff}
    .mhd-ok:hover{background:var(--theme-btn,#8b5cf6);filter:brightness(1.12)}
    .mhd-danger{background:#dc2626;border-color:transparent;color:#fff}
    .mhd-danger:hover{background:#ef4444}
    @media (max-width:480px){.mhd-ov{align-items:flex-end;padding:10px}.mhd-box{max-width:none;border-radius:20px}
        .mhd-row .mhd-btn{flex:1}}
    @media (prefers-reduced-motion:reduce){.mhd-ov,.mhd-box{transition:none}}`;

    let styled = false;
    function ensureStyle() {
        if (styled) return; styled = true;
        const s = document.createElement('style'); s.id = 'mhd-style'; s.textContent = CSS; document.head.appendChild(s);
    }

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // окна идут по очереди, чтобы два подряд (как «Название» → «Описание») не накладывались
    let chain = Promise.resolve();

    function open(kind, message, o) {
        o = o || {};
        const run = () => new Promise(resolve => {
            ensureStyle();
            const prevFocus = document.activeElement;
            const ov = document.createElement('div');
            ov.className = 'mhd-ov';
            const isPrompt = kind === 'prompt';
            const title = o.title || (isPrompt ? 'Введите значение' : (o.danger ? 'Подтвердите действие' : 'Подтверждение'));
            const okText = o.okText || (isPrompt ? 'Сохранить' : 'ОК');
            const cancelText = o.cancelText || 'Отмена';
            const field = isPrompt
                ? (o.multiline
                    ? `<textarea class="mhd-in" rows="4" maxlength="${o.maxLength || 2000}" placeholder="${esc(o.placeholder || '')}">${esc(o.value || '')}</textarea>`
                    : `<input class="mhd-in" type="text" maxlength="${o.maxLength || 300}" autocomplete="off" placeholder="${esc(o.placeholder || '')}" value="${esc(o.value || '')}">`)
                : '';
            ov.innerHTML = `<div class="mhd-box" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
                <h3 class="mhd-title">${esc(title)}</h3>
                <div class="mhd-msg">${esc(message)}</div>${field}
                <div class="mhd-row">
                    <button type="button" class="mhd-btn" data-x="cancel">${esc(cancelText)}</button>
                    <button type="button" class="mhd-btn ${o.danger ? 'mhd-danger' : 'mhd-ok'}" data-x="ok">${esc(okText)}</button>
                </div></div>`;
            document.body.appendChild(ov);
            requestAnimationFrame(() => ov.classList.add('is-in'));
            const inp = ov.querySelector('.mhd-in');
            const okBtn = ov.querySelector('[data-x="ok"]');
            const cancelBtn = ov.querySelector('[data-x="cancel"]');
            // фокус: в поле ввода; для опасных действий — на «Отмена», чтобы случайный Enter ничего не удалил
            setTimeout(() => { try { (inp || (o.danger ? cancelBtn : okBtn)).focus(); if (inp && inp.select) inp.select(); } catch (_) {} }, 30);

            let done = false;
            const finish = val => {
                if (done) return; done = true;
                document.removeEventListener('keydown', onKey, true);
                ov.classList.remove('is-in');
                setTimeout(() => ov.remove(), 170);
                try { if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus(); } catch (_) {}
                resolve(val);
            };
            const accept = () => {
                if (!isPrompt) return finish(true);
                const v = inp.value;
                if (o.required && !v.trim()) { inp.classList.add('is-bad'); inp.focus(); return; }
                finish(v);
            };
            function onKey(e) {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(isPrompt ? null : false); return; }
                if (e.key === 'Enter') {
                    const multi = isPrompt && o.multiline;
                    if (e.target === cancelBtn) return;               // Enter на «Отмена» работает как клик по ней
                    if (multi && !(e.ctrlKey || e.metaKey)) return;   // в textarea Enter = перенос строки
                    e.preventDefault(); e.stopPropagation(); accept();
                    return;
                }
                if (e.key === 'Tab') {                                // фокус не уходит за окно
                    const els = [...ov.querySelectorAll('input,textarea,button')];
                    const i = els.indexOf(document.activeElement);
                    if (e.shiftKey && i <= 0) { e.preventDefault(); els[els.length - 1].focus(); }
                    else if (!e.shiftKey && i === els.length - 1) { e.preventDefault(); els[0].focus(); }
                }
            }
            document.addEventListener('keydown', onKey, true);
            ov.addEventListener('mousedown', e => { if (e.target === ov) finish(isPrompt ? null : false); });
            okBtn.addEventListener('click', accept);
            cancelBtn.addEventListener('click', () => finish(isPrompt ? null : false));
            if (inp) inp.addEventListener('input', () => inp.classList.remove('is-bad'));
        });
        const p = chain.then(run, run);
        chain = p.catch(() => {});
        return p;
    }

    window.mhConfirm = (message, opts) => open('confirm', message, opts);
    window.mhPrompt = (message, opts) => open('prompt', message, opts);
})();
} catch (err) { console.error('[MIRVEL] 48-dialogs.js', err); }

;/* 49-picker.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cover = v => { v = String(v || ''); return /^data:image\//i.test(v) || /^https?:\/\//i.test(v) ? v : ''; };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    body:has(.mhp-ov:not(.hidden)) #main{overflow:hidden}
    .mhp-ov{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.66);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);overscroll-behavior:contain}
    .mhp-ov.hidden{display:none}
    .mhp-box{width:100%;max-width:460px;max-height:92vh;overflow:auto;overscroll-behavior:contain;border-radius:26px;padding:20px;color:#e5e7eb;background:rgba(22,22,30,.97);border:1px solid rgba(255,255,255,.1);box-shadow:0 24px 70px rgba(0,0,0,.6)}
    .mhp-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
    .mhp-head h3{font-size:19px;font-weight:900;color:#fff}
    .mhp-x{width:30px;height:30px;border-radius:9px;color:#9ca3af;font-size:13px}
    .mhp-x:hover{color:#fff;background:rgba(255,255,255,.1)}
    .mhp-grp{display:flex;align-items:center;gap:8px;margin-top:8px}
    .mhp-lbl{flex:none;width:74px;font-size:11px;font-weight:700;color:#6b7280}
    .mhp-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;flex:1;min-width:0}
    .mhp-chips::-webkit-scrollbar{display:none}
    .mhp-chip{flex:none;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;color:#cbd5e1;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:background .15s,border-color .15s,color .15s}
    .mhp-chip:hover{color:#fff;background:rgba(255,255,255,.12)}
    .mhp-chip.is-on{color:#fff;background:rgba(var(--theme-rgb,139,92,246),.32);border-color:var(--theme-btn,#8b5cf6)}
    .mhp-card{position:relative;display:flex;gap:16px;align-items:center;margin-top:16px;padding:16px;border-radius:20px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);min-height:150px}
    .mhp-card>*:not(.mhp-bg){position:relative;z-index:1}
    .mhp-bg{position:absolute;inset:0;z-index:0;overflow:hidden;border-radius:inherit}
    .mhp-bg img{width:100%;height:100%;object-fit:cover;filter:blur(24px) saturate(1.2);transform:scale(1.3);opacity:.4}
    .mhp-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,14,20,.85),rgba(14,14,20,.4))}
    .mhp-cover{flex:none;width:108px;height:108px;border-radius:14px;overflow:hidden;display:grid;place-items:center;background:rgba(255,255,255,.08);box-shadow:0 10px 28px rgba(0,0,0,.55);font-size:36px}
    .mhp-card[data-kind=games] .mhp-cover{height:144px}
    .mhp-cover img{width:100%;height:100%;object-fit:cover;display:block}
    .mhp-info{min-width:0;flex:1}
    .mhp-sub{font-size:12px;font-weight:700;color:var(--theme-btn,#a78bfa);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mhp-title{font-size:22px;font-weight:900;line-height:1.15;color:#fff;margin-top:3px;overflow-wrap:anywhere}
    .mhp-meta{font-size:12px;color:#c7cbd3;margin-top:6px;line-height:1.4}
    .mhp-empty{padding:30px 10px;text-align:center;font-size:13px;color:#9ca3af;line-height:1.5}
    .mhp-card.is-rolling .mhp-title,.mhp-card.is-rolling .mhp-cover{animation:mhpSpin .16s ease-out}
    .mhp-card.is-land .mhp-cover{animation:mhpLand .45s cubic-bezier(.2,.9,.3,1.2)}
    .mhp-card.is-land .mhp-title{animation:mhpFade .35s ease-out}
    @keyframes mhpSpin{from{opacity:.2;transform:translateY(-8px)}to{opacity:1;transform:none}}
    @keyframes mhpLand{from{transform:scale(.85) rotate(-3deg)}to{transform:none}}
    @keyframes mhpFade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    .mhp-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
    .mhp-btn{flex:1 1 auto;padding:10px 14px;border-radius:14px;font-size:13px;font-weight:800;color:#e5e7eb;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);cursor:pointer;text-align:center}
    .mhp-btn:hover{color:#fff;background:rgba(255,255,255,.16)}
    .mhp-btn.is-main{color:#fff;background:rgba(var(--theme-rgb,139,92,246),.5);border-color:var(--theme-btn,#8b5cf6)}
    .mhp-btn:disabled{opacity:.45;cursor:default}
    .mhp-note{margin-top:10px;font-size:11px;color:#6b7280;text-align:center}
    .mhp-home-btn{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.14)!important}
    .mhp-home-btn:hover{background:rgba(255,255,255,.16)!important}
    @media (max-width:480px){
        .mhp-ov{align-items:flex-end;padding:8px}
        .mhp-box{max-width:none;padding:16px;border-radius:22px}
        .mhp-cover{width:88px;height:88px}
        .mhp-card[data-kind=games] .mhp-cover{height:118px}
        .mhp-title{font-size:19px}
        .mhp-lbl{width:70px;font-size:10.5px}
    }
    @media (prefers-reduced-motion:reduce){.mhp-card.is-rolling .mhp-title,.mhp-card.is-rolling .mhp-cover,.mhp-card.is-land .mhp-cover,.mhp-card.is-land .mhp-title{animation:none}}
    `;
    document.head.appendChild(css);

    /* ---------- окно ---------- */
    const ov = document.createElement('div');
    ov.id = 'mh-pick';
    ov.className = 'mhp-ov hidden';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="mhp-box"><div class="mhp-head"><h3 id="mhp-title"></h3><button type="button" class="mhp-x" data-p="close" aria-label="Закрыть">✕</button></div>
        <div id="mhp-filters"></div><div id="mhp-card" class="mhp-card"></div><div id="mhp-actions" class="mhp-actions"></div><p id="mhp-note" class="mhp-note"></p></div>`;
    document.body.appendChild(ov);

    /* ---------- состояние (живёт, пока открыта страница) ---------- */
    const F = {
        music: { fmt: 'all', fresh: false },
        games: { st: 'auto', plat: '' }
    };
    let kind = 'music', cur = null, timer = null, rolling = false;

    const stOf = g => (g && g.status) || '';
    const lists = () => (kind === 'music'
        ? [...(data.cds || []).map(i => ({ i, key: 'cds' })), ...(data.vinyls || []).map(i => ({ i, key: 'vinyls' }))]
        : (data.games || []).filter(g => !g.hidden && !['app', 'skipped'].includes(stOf(g))).map(i => ({ i, key: 'games' })));

    /** пул по фильтрам → { list, label } */
    function pool() {
        const all = lists();
        if (kind === 'music') {
            const f = F.music;
            const list = all.filter(x => (f.fmt === 'all' || x.key === f.fmt) && (!f.fresh || !(x.i.playCount > 0)));
            return { list, label: list.length ? `${list.length} в пуле` : '' };
        }
        const f = F.games;
        let base = all.filter(x => !f.plat || x.i.platform === f.plat);
        if (f.st === 'backlog') base = base.filter(x => stOf(x.i) === 'backlog');
        else if (f.st === 'playing') base = base.filter(x => ['playing', 'unfinished', 'dropped'].includes(stOf(x.i)));
        else if (f.st === 'any') { /* всё */ }
        else {      // «Авто»: сначала «В планах», потом игры без статуса, потом начатые, онлайн, песочницы
            const tiers = [['backlog'], [''], ['unfinished', 'playing', 'dropped'], ['online'], ['sandbox']];
            const t = tiers.map(ts => base.filter(x => ts.includes(stOf(x.i)))).find(a => a.length);
            base = t || [];
            return { list: base, label: base.length ? `${base.length} в пуле · сначала «В планах»` : '' };
        }
        return { list: base, label: base.length ? `${base.length} в пуле` : '' };
    }

    const chip = (grp, val, text, on) => `<button type="button" class="mhp-chip${on ? ' is-on' : ''}" data-p="f" data-g="${grp}" data-v="${E(val)}" aria-pressed="${on ? 'true' : 'false'}">${E(text)}</button>`;
    function paintFilters() {
        const box = $('mhp-filters');
        if (kind === 'music') {
            const f = F.music;
            box.innerHTML = `<div class="mhp-grp"><span class="mhp-lbl">Формат</span><div class="mhp-chips">${chip('fmt', 'all', 'Всё', f.fmt === 'all')}${chip('fmt', 'cds', '💿 CD', f.fmt === 'cds')}${chip('fmt', 'vinyls', '💽 Винил', f.fmt === 'vinyls')}</div></div>
                <div class="mhp-grp"><span class="mhp-lbl">Что брать</span><div class="mhp-chips">${chip('fresh', '0', 'Любое', !f.fresh)}${chip('fresh', '1', 'Ещё не слушал', f.fresh)}</div></div>`;
        } else {
            const f = F.games;
            const plats = [...new Set((data.games || []).filter(g => !g.hidden && g.platform).map(g => g.platform))].sort((a, b) => String(a).localeCompare(String(b), 'ru'));
            box.innerHTML = `<div class="mhp-grp"><span class="mhp-lbl">Статус</span><div class="mhp-chips">${[['auto', 'Авто'], ['backlog', 'В планах'], ['playing', 'Начатые'], ['any', 'Любая']].map(([v, t]) => chip('st', v, t, f.st === v)).join('')}</div></div>
                ${plats.length > 1 ? `<div class="mhp-grp"><span class="mhp-lbl">Платформа</span><div class="mhp-chips">${chip('plat', '', 'Все', !f.plat)}${plats.map(p => chip('plat', p, p, f.plat === p)).join('')}</div></div>` : ''}`;
        }
    }

    function metaOf(x) {
        const i = x.i;
        if (kind === 'music') {
            return [x.key === 'vinyls' ? '💽 Винил' : '💿 CD', i.year, i.label, i.playCount > 0 ? `слушал ${i.playCount} ${(() => { const n = i.playCount, m = n % 100, k = n % 10; return (m > 10 && m < 20) ? 'раз' : (k >= 2 && k <= 4) ? 'раза' : 'раз'; })()}` : 'ещё не слушал'].filter(Boolean).join(' · ');
        }
        const ST = { backlog: 'В планах', playing: 'В процессе', unfinished: 'Недопройдено', completed: 'Пройдено', dropped: 'Заброшено', online: 'Онлайн-игра', sandbox: 'Песочница' };
        return [ST[stOf(i)], i.year, i.developer, i.hours ? `${i.hours} ч` : ''].filter(Boolean).join(' · ');
    }
    function paintCard(x, anim) {
        const card = $('mhp-card'), i = x.i, src = cover(i.img);
        card.dataset.kind = kind;
        card.className = 'mhp-card' + (anim ? ' ' + anim : '');
        const sub = kind === 'music' ? (i.artist || 'Разные исполнители') : (i.platform || '');
        card.innerHTML = `<div class="mhp-bg">${src ? `<img src="${E(src)}" alt="">` : ''}</div>
            <span class="mhp-cover">${src ? `<img src="${E(src)}" alt="">` : (kind === 'music' ? '💿' : '🎮')}</span>
            <div class="mhp-info"><p class="mhp-sub">${E(sub)}</p><p class="mhp-title">${E(i.title || 'Без названия')}</p><p class="mhp-meta">${E(kind === 'music' ? metaOf(x) : metaOf(x))}</p></div>`;
    }
    function paintActions(x) {
        const box = $('mhp-actions');
        if (!x) { box.innerHTML = ''; return; }
        const main = kind === 'music'
            ? `<button type="button" class="mhp-btn is-main" data-p="play">▶ Слушать</button>`
            : (stOf(x.i) !== 'playing' ? `<button type="button" class="mhp-btn is-main" data-p="play">▶ Начать играть</button>` : '');
        box.innerHTML = `<button type="button" class="mhp-btn" data-p="again">🎲 Ещё вариант</button><button type="button" class="mhp-btn" data-p="open">Открыть</button>${main}`;
    }

    function roll() {
        clearTimeout(timer);
        const { list, label } = pool();
        const note = $('mhp-note');
        if (!list.length) {
            cur = null; rolling = false;
            $('mhp-card').className = 'mhp-card';
            $('mhp-card').innerHTML = `<p class="mhp-empty" style="width:100%">${kind === 'music'
                ? (lists().length ? 'Под эти фильтры ничего не подошло. Сними «Ещё не слушал» или выбери другой формат.' : 'В коллекции пока нет релизов.')
                : (lists().length ? 'Под эти фильтры игр нет. Выбери другой статус или платформу.' : 'Добавь игры в коллекцию, тогда будет из чего выбирать.')}</p>`;
            paintActions(null); note.textContent = '';
            return;
        }
        note.textContent = label;
        let pick = list[Math.floor(Math.random() * list.length)];
        if (list.length > 1) while (cur && pick.i === cur.i) pick = list[Math.floor(Math.random() * list.length)];
        if (reduce() || list.length === 1) { cur = pick; rolling = false; paintCard(pick, 'is-land'); paintActions(pick); return; }
        rolling = true;
        $('mhp-actions').querySelectorAll('button').forEach(b => { b.disabled = true; });
        const TOTAL = 12; let tick = 0, last = null;
        const step = () => {
            tick++;
            if (tick >= TOTAL) { cur = pick; rolling = false; paintCard(pick, 'is-land'); paintActions(pick); return; }
            let shown = list[Math.floor(Math.random() * list.length)];
            if (list.length > 1) while (shown === last) shown = list[Math.floor(Math.random() * list.length)];
            last = shown;
            paintCard(shown, 'is-rolling');
            timer = setTimeout(step, 50 + Math.pow(tick / TOTAL, 2) * 170);
        };
        step();
    }

    function close() { clearTimeout(timer); rolling = false; ov.classList.add('hidden'); }
    function open(k) {
        kind = k === 'games' ? 'games' : 'music';
        if (!lists().length) { try { showToast(kind === 'music' ? 'У вас пока нет релизов в коллекции!' : 'Добавьте игры в коллекцию, тогда будет из чего выбирать 🎮'); } catch (_) {} return; }
        cur = null;
        $('mhp-title').textContent = kind === 'music' ? '🎲 Что послушать?' : '🎮 Во что поиграть?';
        ov.setAttribute('aria-label', kind === 'music' ? 'Что послушать' : 'Во что поиграть');
        paintFilters();
        ov.classList.remove('hidden');
        roll();
        setTimeout(() => { const b = ov.querySelector('[data-p=again]'); if (b && !b.disabled) b.focus(); }, 0);
    }

    ov.addEventListener('click', e => {
        if (e.target === ov) return close();
        const b = e.target.closest('[data-p]');
        if (!b || b.disabled) return;
        const act = b.dataset.p;
        if (act === 'close') return close();
        if (act === 'f') {
            const g = b.dataset.g, v = b.dataset.v;
            if (g === 'fmt') F.music.fmt = v;
            else if (g === 'fresh') F.music.fresh = v === '1';
            else if (g === 'st') F.games.st = v;
            else if (g === 'plat') F.games.plat = v;
            paintFilters(); roll(); return;
        }
        if (rolling) return;
        if (act === 'again') return roll();
        if (!cur) return;
        const id = cur.i.id;
        if (act === 'open') {
            close();
            if (kind === 'music') { if (typeof window.openMusicDetail === 'function') window.openMusicDetail(cur.key, id); }
            else if (typeof window.openGameDetail === 'function') { if (typeof showPage === 'function') showPage('games'); window.openGameDetail(id); }
        } else if (act === 'play') {
            if (kind === 'music') { close(); if (typeof window.listenTo === 'function') window.listenTo(id); }
            else {
                const title = cur.i.title;
                if (typeof window.mhSetGameStatus === 'function' && window.mhSetGameStatus(id, 'playing')) { try { showToast(`Приятной игры: <strong>${E(title)}</strong> 🎮`); } catch (_) {} }
                close();
            }
        }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ov.classList.contains('hidden')) { e.stopPropagation(); close(); } }, true);

    window.mhPicker = { open, close };

    /* Старые точки входа (главная, палитра Ctrl+K) теперь ведут в новое окно */
    const oldRelease = window.getRandomRelease;
    window.getRandomRelease = function () { try { open('music'); } catch (e) { if (typeof oldRelease === 'function') oldRelease(); } };
})();
} catch (err) { console.error('[MIRVEL] 49-picker.js', err); }

;/* 50-toolbar.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const PAGES = ['games', 'cds', 'vinyls'];
    const LABEL = { cards: 'Вид: карточки', covers: 'Вид: обложки', list: 'Вид: список' };
    const NEXT = { cards: 'обложки', covers: 'список', list: 'карточки' };

    const css = document.createElement('style');
    css.textContent = `
    [data-mh-list="games"],[data-mh-list="cds"],[data-mh-list="vinyls"]{display:none!important}
    .mh-tb{position:relative;align-items:center;flex-wrap:wrap;max-width:100%;flex-shrink:1!important}
    .mh-tb>.mh-tb-src{display:none!important}
    .mh-tb>.mh-tb-view,.mh-tb>.mh-tb-roll,.mh-tb>.mh-tb-more{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;min-height:46px;padding:0 16px;border-radius:14px;font-size:13px;font-weight:800;line-height:1.15;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;white-space:nowrap;transition:background .18s,border-color .18s,transform .18s}
    .mh-tb>.mh-tb-view:hover,.mh-tb>.mh-tb-roll:hover,.mh-tb>.mh-tb-more:hover,.mh-tb>.mh-tb-more[aria-expanded="true"]{background:rgba(255,255,255,.11);border-color:var(--theme-btn,#8b5cf6)}
    .mh-tb>.mh-tb-more{padding:0 14px;font-size:20px;letter-spacing:1px}
    .mh-tb>.mh-tb-roll{order:1}
    .mh-tb>.mh-tb-view{order:2}
    .mh-tb>.mh-tb-more{order:3}
    .mh-tb>.mh-tb-main{order:4;min-height:46px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;padding-top:0;padding-bottom:0}
    .mh-tb-menu{position:absolute;right:0;top:calc(100% + 8px);z-index:70;min-width:230px;max-width:calc(100vw - 32px);padding:6px;border-radius:16px;background:rgba(17,15,28,.97);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:mhTbIn .14s ease-out}
    .mh-tb-menu[hidden]{display:none}
    .mh-tb-menu button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:11px 14px;border-radius:11px;font-size:13.5px;font-weight:700;color:#e5e7eb;background:none;border:0;cursor:pointer}
    .mh-tb-menu button:hover,.mh-tb-menu button:focus-visible{background:rgba(255,255,255,.09);color:#fff;outline:none}
    .mh-tb-menu small{display:block;font-size:11px;font-weight:600;color:#9ca3af;margin-top:1px}
    @keyframes mhTbIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
    @media(max-width:767px){
        .mh-tb{width:100%;gap:10px}
        .mh-tb>.mh-tb-main{order:0;flex:1 1 100%;width:100%}
        .mh-tb>.mh-tb-view,.mh-tb>.mh-tb-roll{flex:1 1 0;min-width:0;padding:0 10px;font-size:12.5px;white-space:normal;text-align:center}
        .mh-tb>.mh-tb-more{flex:0 0 48px}
        .mh-tb-menu{left:0;right:0;max-width:none}
    }
    @media(min-width:768px){
        #games>div:first-child,#cds>div:first-child,#vinyls>div:first-child{flex-wrap:wrap}
        #games>div:first-child>div:first-child,#cds>div:first-child>div:first-child,#vinyls>div:first-child>div:first-child{flex-wrap:wrap;max-width:100%}
        #games>div:first-child input,#cds>div:first-child input,#vinyls>div:first-child input{max-width:100%}
        #games>div:first-child>div:last-child,#cds>div:first-child>div:last-child,#vinyls>div:first-child>div:last-child{margin-left:auto}
    }
    @media(prefers-reduced-motion:reduce){.mh-tb-menu{animation:none}}
    `;
    document.head.appendChild(css);

    /* ---------- «Вид: …» ---------- */
    const listOn = k => !!(data.listMode && data.listMode[k]);
    const modeOf = k => listOn(k) ? 'list'
        : ((k === 'games' ? data.gameViewMode : (data.viewMode || {})[k]) === 'covers' ? 'covers' : 'cards');

    function setList(k, on) {
        if (listOn(k) === on) return;
        const lb = document.querySelector(`[data-mh-list="${k}"]`);
        if (lb) { lb.click(); return; }
        if (!data.listMode) data.listMode = {};
        data.listMode[k] = on; save();
    }
    function nextView(k) {
        // игры крутит 40-games-extras.js (его кнопка #game-view-btn) — здесь только CD и винил
        if (!data.viewMode) data.viewMode = {};
        const m = modeOf(k);
        if (m === 'cards') { data.viewMode[k] = 'covers'; save(); }
        else if (m === 'covers') { data.viewMode[k] = 'grid'; save(); setList(k, true); }
        else { setList(k, false); data.viewMode[k] = 'grid'; save(); }
        paint(k);
    }
    function paint(k) {
        const b = document.querySelector(`#${k} .mh-tb-view`);
        if (!b) return;
        const m = modeOf(k);
        if (k !== 'games' && b.textContent !== LABEL[m]) b.textContent = LABEL[m];
        b.title = 'Сменить вид: сейчас ' + LABEL[m].replace('Вид: ', '') + ', дальше — ' + NEXT[m];
    }

    /* ---------- меню «⋯» ---------- */
    function closeMenus(except) {
        document.querySelectorAll('.mh-tb-menu').forEach(m => {
            if (m === except) return;
            m.hidden = true;
            const t = m.previousElementSibling; t && t.classList && t.classList.contains('mh-tb-more') && t.setAttribute('aria-expanded', 'false');
        });
    }
    function menuItems(key, bar) {
        const items = [];
        const share = bar.querySelector('[data-share-col]');
        const cfg = bar.querySelector('.mh-gear');
        const copy = bar.querySelector('#mh-copy-games-btn');
        if (share) items.push({ ico: '📤', t: 'Поделиться', s: 'Картинка-мозаика коллекции', el: share });
        if (cfg) items.push({ ico: '🎛️', t: 'Настроить страницу', s: 'Какие блоки показывать', el: cfg });
        if (copy) items.push({ ico: '📋', t: 'Список для нейросети', s: 'Скопировать названия игр', el: copy });
        return items;
    }
    function buildMenu(key, bar) {
        const items = menuItems(key, bar);
        let more = bar.querySelector('.mh-tb-more'), menu = bar.querySelector('.mh-tb-menu');
        const sig = items.map(i => i.t).join('|');
        if (!items.length) { more && more.remove(); menu && menu.remove(); return; }
        if (!more) {
            more = document.createElement('button');
            more.type = 'button'; more.className = 'mh-tb-more';
            more.textContent = '⋯';
            more.title = 'Ещё'; more.setAttribute('aria-label', 'Ещё');
            more.setAttribute('aria-haspopup', 'true'); more.setAttribute('aria-expanded', 'false');
            menu = document.createElement('div');
            menu.className = 'mh-tb-menu'; menu.hidden = true; menu.setAttribute('role', 'menu');
            bar.append(more, menu);
            more.addEventListener('click', e => {
                e.stopPropagation();
                const open = menu.hidden;
                closeMenus(open ? menu : null);
                menu.hidden = !open;
                more.setAttribute('aria-expanded', String(open));
                if (open) menu.querySelector('button')?.focus({ preventScroll: true });
            });
            menu.addEventListener('click', e => {
                const b = e.target.closest('[data-i]');
                if (!b) return;
                const it = menu._items[Number(b.dataset.i)];
                closeMenus();
                more.focus({ preventScroll: true });
                if (it && it.el.isConnected) it.el.click();
            });
        }
        menu._items = items;
        if (menu.dataset.sig !== sig) {
            menu.dataset.sig = sig;
            menu.innerHTML = items.map((i, n) =>
                `<button type="button" role="menuitem" data-i="${n}"><span aria-hidden="true">${i.ico}</span><span>${i.t}<small>${i.s}</small></span></button>`).join('');
        }
    }

    /* ---------- сборка панели ---------- */
    function sync(key) {
        const sec = $(key);
        if (!sec) return;
        const bar = sec.querySelector(':scope > div:first-child > div:last-child');
        if (!bar) return;
        bar.classList.add('mh-tb');

        // скрываем «редкие» кнопки: их нажимает меню
        bar.querySelectorAll('[data-share-col], .mh-gear, #mh-copy-games-btn').forEach(b => b.classList.add('mh-tb-src'));

        // «Вид»
        let view = key === 'games' ? $('game-view-btn') : bar.querySelector('button[onclick^="toggleViewMode"], .mh-tb-view');
        if (view && !view.classList.contains('mh-tb-view')) {
            view.classList.add('mh-tb-view');
            if (key !== 'games') {
                view.removeAttribute('onclick');
                view.onclick = () => nextView(key);
            }
        }
        // «Во что поиграть?»
        const roll = $('game-roll-btn');
        if (key === 'games' && roll) roll.classList.add('mh-tb-roll');
        // главная кнопка («+ Новый …») — последняя белая
        const main = [...bar.children].filter(c => c.tagName === 'BUTTON' && c.classList.contains('bg-white') && !c.classList.contains('mh-tb-src')).pop();
        if (main) main.classList.add('mh-tb-main');

        buildMenu(key, bar);
        paint(key);
    }

    function init() {
        PAGES.forEach(key => {
            const sec = $(key);
            if (!sec) return;
            sync(key);
            const bar = sec.querySelector(':scope > div:first-child > div:last-child');
            if (bar) new MutationObserver(() => sync(key)).observe(bar, { childList: true });
            const grid = $(key === 'cds' ? 'cd-grid' : key === 'vinyls' ? 'vinyl-grid' : 'games-grid');
            if (grid) {
                const repaint = () => paint(key);
                new MutationObserver(repaint).observe(grid, { childList: true, attributes: true, attributeFilter: ['class'] });
            }
        });
        document.addEventListener('click', e => { if (!e.target.closest('.mh-tb-menu, .mh-tb-more')) closeMenus(); });
        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            const open = document.querySelector('.mh-tb-menu:not([hidden])');
            if (!open) return;
            const t = open.previousElementSibling;
            closeMenus(); t && t.focus && t.focus({ preventScroll: true });
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    document.addEventListener('mirvel-ready', () => setTimeout(() => PAGES.forEach(sync), 0), { once: true });
})();
} catch (err) { console.error('[MIRVEL] 50-toolbar.js', err); }

;/* 51-recap.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const W = 1080, H = 1920;
    const FD = "'Unbounded', 'Inter', system-ui, sans-serif", FU = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
    const num = v => Number(v) || 0;
    const MONTHS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    const pl = (n, f) => { n = Math.abs(Math.round(n)); const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? f[0] : a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[1] : f[2]; };
    const fmtN = n => Math.round(n).toLocaleString('ru-RU');
    const isoTs = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : 0; };
    const idTs = id => { const n = Number(id); return n > 1e12 && n < 4e12 ? n : 0; };
    const hidden = g => { try { return typeof isGameHidden === 'function' && isGameHidden(g); } catch (_) { return false; } };
    const safeImg = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };
    const cache = new Map();
    const loadImg = src => {
        if (!src) return Promise.resolve(null);
        if (cache.has(src)) return cache.get(src);
        const p = new Promise(res => { const im = new Image(); if (!/^data:/i.test(src)) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
        if (cache.size > 300) cache.clear();
        cache.set(src, p); return p;
    };

    /* ---------- Сбор данных за период (y = год или 0 = всё время) ---------- */
    function collect(y) {
        const A = y ? new Date(y, 0, 1).getTime() : -Infinity, B = y ? new Date(y + 1, 0, 1).getTime() : Infinity;
        const inP = ts => ts > 0 && ts >= A && ts < B;
        const ev = [];                                   // события для «активных месяцев»
        const games = (data.games || []).filter(g => !hidden(g));
        const D = { y, ev, years: new Set() };
        const yr = ts => { if (ts) D.years.add(new Date(ts).getFullYear()); };

        const added = [];
        [['cds', '💿'], ['vinyls', '💽'], ['games', '🎮'], ['stuff', '📦']].forEach(([k, ic]) => (data[k] || []).forEach(it => {
            if (k === 'games' && hidden(it)) return;
            const ts = idTs(it.id); yr(ts);
            if (y ? inP(ts) : true) { added.push({ k, it }); if (ts) ev.push(ts); }
        }));
        D.added = added;
        D.spent = added.reduce((s, a) => s + num(a.it.price), 0);
        D.addedBy = { cds: 0, vinyls: 0, games: 0, stuff: 0 }; added.forEach(a => D.addedBy[a.k]++);

        let ach = 0, plats = [], dlcPlats = 0, relevant = new Set();
        games.forEach(g => {
            const st = isoTs(g.startedAt), fi = isoTs(g.finishedAt); yr(st); yr(fi);
            if (inP(st)) { ev.push(st); relevant.add(g); }
            if (inP(fi)) { ev.push(fi); relevant.add(g); }
            if (!y && (st || fi || g.status === 'completed' || num(g.hours) > 0)) relevant.add(g);
            if (y && inP(idTs(g.id))) relevant.add(g);
            (g.achList || []).forEach(a => { if (a && a.done) { if (a.ts) yr(a.ts); if (y ? inP(a.ts) : true) { ach++; if (a.ts) ev.push(a.ts); relevant.add(g); } } });
            if (g.trophy === 'full' && num(g.trophyTotal) > 0) { const t = num(g.platAt); yr(t); if (y ? inP(t) : true) { plats.push({ g, ts: t }); if (t) ev.push(t); } }
            (g.achGroups || []).forEach(x => { if (x.platAt && x.key !== 'base' && (y ? inP(x.platAt) : true)) { dlcPlats++; ev.push(x.platAt); } });
        });
        D.ach = ach; D.plats = plats.sort((a, b) => b.ts - a.ts); D.dlcPlats = dlcPlats;
        D.finished = games.filter(g => y ? inP(isoTs(g.finishedAt)) : (g.status === 'completed' || isoTs(g.finishedAt)));
        const rel = [...relevant];
        D.hours = rel.reduce((s, g) => s + num(g.hours), 0);
        D.longest = rel.filter(g => num(g.hours) > 0).sort((a, b) => num(b.hours) - num(a.hours)).slice(0, 5);
        const cnt = (arr, f) => { const m = new Map(); arr.forEach(x => { const k = f(x); if (!k) return; const e = m.get(k.toLowerCase()) || { name: k, n: 0 }; e.n++; m.set(k.toLowerCase(), e); }); return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 5); };
        D.artists = cnt(added.filter(a => a.k === 'cds' || a.k === 'vinyls'), a => String(a.it.artist || '').trim());
        D.platforms = cnt(rel, g => String(g.platform || '').trim()).slice(0, 4);
        // месяцы: для года — 12 столбцов, для всего времени — по годам
        if (y) { D.buckets = MONTHS.map((m, i) => ({ l: m, n: ev.filter(t => new Date(t).getMonth() === i).length })); }
        else { const ys = [...D.years].filter(v => v > 1990).sort(); D.buckets = ys.slice(-8).map(v => ({ l: String(v), n: ev.filter(t => new Date(t).getFullYear() === v).length })); }
        D.eventsTotal = ev.length + (y ? 0 : added.length - ev.length);
        return D;
    }

    /* ---------- Рисование ---------- */
    function rrect(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function clip(c, t, maxW) { t = String(t == null ? '' : t); if (c.measureText(t).width <= maxW) return t; while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t.replace(/[\s.,;:–-]+$/, '') + '…'; }
    function fit(c, t, wt, fam, size, min, maxW) { for (let s = size; s >= min; s -= 2) { c.font = `${wt} ${s}px ${fam}`; if (c.measureText(t).width <= maxW) return; } c.font = `${wt} ${min}px ${fam}`; }
    function cover(c, im, x, y, w, h) { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return; const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s; c.imageSmoothingQuality = 'high'; c.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h); }
    const hueOf = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
    const spaced = (c, px) => { try { c.letterSpacing = px + 'px'; } catch (_) {} };

    function frame(c, rgb, idx, label, title) {
        c.fillStyle = '#05050a'; c.fillRect(0, 0, W, H);
        const hues = [['139,92,246', '6,182,212'], ['234,179,8', '236,72,153'], ['16,185,129', '59,130,246'], ['244,63,94', '168,85,247']][idx % 4];
        const g1 = c.createRadialGradient(W * 0.2, 260, 40, W * 0.2, 260, 1100); g1.addColorStop(0, `rgba(${idx ? hues[0] : rgb},0.42)`); g1.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g1; c.fillRect(0, 0, W, H);
        const g2 = c.createRadialGradient(W * 0.9, H * 0.85, 40, W * 0.9, H * 0.85, 1100); g2.addColorStop(0, `rgba(${hues[1]},0.28)`); g2.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g2; c.fillRect(0, 0, W, H);
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        spaced(c, 8); c.font = `800 28px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText(clip(c, label, 960), W / 2, 130); spaced(c, 0);
        fit(c, title, 800, FD, 96, 40, 940); c.fillStyle = '#fff'; c.fillText(clip(c, title, 940), W / 2, 270);
        spaced(c, 6); c.font = `800 30px ${FD}`; c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillText('MIRVEL HUB', W / 2, 1850); spaced(c, 0);
    }
    function card(c, x, y, w, h) { rrect(c, x, y, w, h, 40); c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke(); }
    function bigStats(c, list, y0) {
        const h = list.length <= 3 ? 240 : 200, gap = 30; let y = y0;
        list.forEach(s => {
            card(c, 80, y, W - 160, h); c.textAlign = 'center';
            fit(c, s.v, 800, FD, 110, 40, W - 220); c.fillStyle = s.color || '#fff'; c.fillText(clip(c, s.v, W - 220), W / 2, y + h * 0.58);
            fit(c, s.l, 600, FU, 36, 20, W - 220); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillText(clip(c, s.l, W - 220), W / 2, y + h * 0.86);
            y += h + gap;
        });
        return y;
    }
    async function coverGrid(c, items, x, y, w, h, sub) {      // items: [{title,img,sub}]
        const n = items.length; if (!n) return;
        const cols = n === 1 ? 1 : (n === 2 || n === 4) ? 2 : 3, rows = Math.ceil(n / cols), gap = 24;
        const capH = sub ? 100 : 60;
        const cell = Math.floor(Math.min((w - gap * (cols - 1)) / cols, (h - rows * capH - gap * (rows - 1)) / rows, 420));
        const gw = cols * cell + (cols - 1) * gap, gh = rows * (cell + capH) + (rows - 1) * gap, x0 = x + (w - gw) / 2, y0 = y + Math.max(0, (h - gh) / 2);
        const ims = await Promise.all(items.map(i => loadImg(safeImg(i.img))));
        items.forEach((it, i) => {
            const r = Math.floor(i / cols), col = i % cols, inRow = r === rows - 1 ? n - r * cols : cols, rowW = inRow * cell + (inRow - 1) * gap;
            const cx = x + (w - rowW) / 2 + col * (cell + gap), cy = y0 + r * (cell + capH + gap);
            c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 24; c.shadowOffsetY = 8; rrect(c, cx, cy, cell, cell, 28); c.fillStyle = '#0d0d14'; c.fill(); c.restore();
            c.save(); rrect(c, cx, cy, cell, cell, 28); c.clip();
            if (ims[i]) cover(c, ims[i], cx, cy, cell, cell);
            else { const hh = hueOf(it.title), g = c.createLinearGradient(cx, cy, cx + cell, cy + cell); g.addColorStop(0, `hsl(${hh} 55% 30%)`); g.addColorStop(1, `hsl(${(hh + 45) % 360} 60% 16%)`); c.fillStyle = g; c.fillRect(cx, cy, cell, cell); }
            c.restore(); rrect(c, cx, cy, cell, cell, 28); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke();
            c.textAlign = 'center'; c.font = `800 ${cell > 250 ? 30 : 24}px ${FU}`; c.fillStyle = '#fff'; c.fillText(clip(c, it.title, cell), cx + cell / 2, cy + cell + 38);
            if (it.sub) { c.font = `700 ${cell > 250 ? 26 : 22}px ${FU}`; c.fillStyle = '#67e8f9'; c.fillText(clip(c, it.sub, cell), cx + cell / 2, cy + cell + 76); }
        });
    }
    function bars(c, rows, y0, color) {       // rows: [{label,value,text}]
        const max = Math.max(1, ...rows.map(r => r.value)), rh = 150; let y = y0;
        rows.forEach((r, i) => {
            card(c, 80, y, W - 160, rh - 20);
            c.textAlign = 'left'; c.font = `800 36px ${FU}`; c.fillStyle = '#fff'; c.fillText(clip(c, `${i + 1}. ${r.label}`, W - 160 - 60 - 220), 120, y + 56);
            c.textAlign = 'right'; c.font = `800 36px ${FD}`; c.fillStyle = color; c.fillText(r.text, W - 120, y + 56);
            rrect(c, 120, y + 80, W - 240, 18, 9); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fill();
            rrect(c, 120, y + 80, Math.max(18, (W - 240) * r.value / max), 18, 9); c.fillStyle = color; c.fill();
            y += rh;
        });
        c.textAlign = 'center';
    }
    function monthBars(c, bk, y0) {
        const x0 = 90, w = W - 180, h = 700, n = bk.length, gap = n > 8 ? 14 : 24, bw = (w - gap * (n - 1)) / n, max = Math.max(1, ...bk.map(b => b.n));
        card(c, 60, y0 - 40, W - 120, h + 200);
        let top = 0;
        bk.forEach((b, i) => { if (b.n > bk[top].n) top = i; });
        bk.forEach((b, i) => {
            const bh = b.n ? Math.max(14, (h - 60) * b.n / max) : 6, x = x0 + i * (bw + gap), y = y0 + h - bh;
            rrect(c, x, y, bw, bh, Math.min(16, bw / 2)); c.fillStyle = i === top ? '#fbbf24' : 'rgba(167,139,250,0.75)'; c.fill();
            c.textAlign = 'center'; if (b.n) { c.font = `800 ${n > 8 ? 26 : 32}px ${FU}`; c.fillStyle = '#fff'; c.fillText(String(b.n), x + bw / 2, y - 14); }
            c.font = `700 ${n > 8 ? 24 : 30}px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillText(b.l, x + bw / 2, y0 + h + 50);
        });
        return top;
    }

    /* ---------- Слайды ---------- */
    function buildSlides(D) {
        const S = [], per = D.y ? String(D.y) : 'ВСЁ ВРЕМЯ';
        const lowData = D.eventsTotal < 15;
        const hasAny = D.added.length || D.ach || D.plats.length || D.finished.length || D.hours;
        if (!hasAny) return S;
        const intro = [];
        if (D.added.length) intro.push({ v: fmtN(D.added.length), l: pl(D.added.length, ['позиция добавлена', 'позиции добавлено', 'позиций добавлено']), color: '#c4b5fd' });
        if (D.finished.length) intro.push({ v: fmtN(D.finished.length), l: pl(D.finished.length, ['игра пройдена', 'игры пройдено', 'игр пройдено']), color: '#34d399' });
        const pc = D.plats.length + D.dlcPlats; if (pc) intro.push({ v: fmtN(pc), l: pl(pc, ['платина', 'платины', 'платин']), color: '#67e8f9' });
        if (D.ach) intro.push({ v: fmtN(D.ach), l: pl(D.ach, ['ачивка получена', 'ачивки получено', 'ачивок получено']), color: '#fbbf24' });
        S.push({ key: 'intro', name: 'Итоги', async draw(c, rgb) {
            frame(c, rgb, 0, 'MIRVEL РЕКАП', per);
            const end = bigStats(c, intro.slice(0, 4), 360);
            if (lowData) { c.textAlign = 'center'; c.font = `600 32px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillText('Данных пока мало — дополняй коллекцию,', W / 2, Math.min(end + 30, 1760)); c.fillText('и рекап станет полнее.', W / 2, Math.min(end + 76, 1806)); }
        } });
        if (D.plats.length || D.ach) {
            const st = []; const pc2 = D.plats.length + D.dlcPlats;
            if (pc2) st.push({ v: fmtN(pc2), l: pl(pc2, ['платина', 'платины', 'платин']), color: '#67e8f9' });
            if (D.ach) st.push({ v: fmtN(D.ach), l: pl(D.ach, ['ачивка', 'ачивки', 'ачивок']), color: '#fbbf24' });
            S.push({ key: 'plat', name: 'Платины', async draw(c, rgb) {
                frame(c, rgb, 1, per, '🏆 ДОСТИЖЕНИЯ');
                const end = bigStats(c, st, 360);
                const top = D.plats.filter(p => p.g).slice(0, 3).map(p => ({ title: p.g.title, img: p.g.img, sub: p.ts ? new Date(p.ts).toLocaleDateString('ru-RU') : '' }));
                if (top.length) await coverGrid(c, top, 60, end + 10, W - 120, 1790 - end - 20, true);
            } });
        }
        if (D.finished.length) S.push({ key: 'done', name: 'Пройдено', async draw(c, rgb) {
            frame(c, rgb, 2, per, '✅ ПРОЙДЕНО');
            c.textAlign = 'center'; fit(c, String(D.finished.length), 800, FD, 200, 80, 800); c.fillStyle = '#34d399'; c.fillText(String(D.finished.length), W / 2, 500);
            c.font = `700 40px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillText(pl(D.finished.length, ['игра', 'игры', 'игр']), W / 2, 565);
            const items = D.finished.slice().sort((a, b) => isoTs(b.finishedAt) - isoTs(a.finishedAt)).slice(0, 6).map(g => ({ title: g.title, img: g.img, sub: g.finishedAt ? new Date(isoTs(g.finishedAt)).toLocaleDateString('ru-RU') : '' }));
            await coverGrid(c, items, 60, 620, W - 120, 1170, true);
        } });
        if (D.hours >= 1) S.push({ key: 'hours', name: 'Часы', async draw(c, rgb) {
            frame(c, rgb, 3, per, '⏱ НАИГРАНО');
            c.textAlign = 'center'; fit(c, fmtN(D.hours), 800, FD, 180, 70, 900); c.fillStyle = '#fb7185'; c.fillText(fmtN(D.hours), W / 2, 480);
            c.font = `700 40px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.65)'; c.fillText(pl(D.hours, ['час', 'часа', 'часов']) + (D.hours >= 48 ? ` · это ${(D.hours / 24).toFixed(1).replace('.0', '')} сут.` : ''), W / 2, 545);
            c.font = `800 30px ${FU}`; spaced(c, 4); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillText('САМЫЕ ДОЛГИЕ', W / 2, 650); spaced(c, 0);
            bars(c, D.longest.map(g => ({ label: g.title, value: num(g.hours), text: fmtN(num(g.hours)) + ' ч' })), 690, '#fb7185');
        } });
        if (D.added.length) S.push({ key: 'added', name: 'Коллекция', async draw(c, rgb) {
            frame(c, rgb, 2, per, '📦 КОЛЛЕКЦИЯ');
            const L = [['cds', '💿', 'CD'], ['vinyls', '💽', 'винил'], ['games', '🎮', 'игры'], ['stuff', '📦', 'вещи']].filter(x => D.addedBy[x[0]]);
            const st = [{ v: fmtN(D.added.length), l: pl(D.added.length, ['позиция добавлена', 'позиции добавлено', 'позиций добавлено']), color: '#c4b5fd' }];
            if (D.spent > 0) st.push({ v: fmtN(D.spent) + ' ₴', l: 'потрачено', color: '#22d3ee' });
            const end = bigStats(c, st, 360);
            const rows = L.map(x => ({ label: `${x[1]} ${x[2]}`, value: D.addedBy[x[0]], text: String(D.addedBy[x[0]]) }));
            if (rows.length > 1) bars(c, rows, end + 20, '#a78bfa');
        } });
        if (D.artists.length || D.platforms.length > 1) S.push({ key: 'fav', name: 'Любимое', async draw(c, rgb) {
            frame(c, rgb, 0, per, '❤ ЛЮБИМОЕ');
            let y = 340;
            if (D.artists.length) { c.textAlign = 'center'; c.font = `800 30px ${FU}`; spaced(c, 4); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillText('ИСПОЛНИТЕЛИ', W / 2, y); spaced(c, 0); bars(c, D.artists.map(a => ({ label: a.name, value: a.n, text: '×' + a.n })), y + 30, '#f472b6'); y += 30 + D.artists.length * 150 + 40; }
            if (D.platforms.length > 1 && y < 1300) { c.textAlign = 'center'; c.font = `800 30px ${FU}`; spaced(c, 4); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillText('ПЛАТФОРМЫ', W / 2, y); spaced(c, 0); bars(c, D.platforms.slice(0, Math.max(1, Math.floor((1800 - y - 30) / 150))).map(a => ({ label: a.name, value: a.n, text: '×' + a.n })), y + 30, '#34d399'); }
        } });
        if (D.buckets.filter(b => b.n).length >= 2 && D.ev.length >= 3) S.push({ key: 'months', name: 'Активность', async draw(c, rgb) {
            frame(c, rgb, 1, per, '📅 АКТИВНОСТЬ');
            const top = monthBars(c, D.buckets, 520);
            c.textAlign = 'center'; c.font = `700 38px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.7)';
            c.fillText(`${D.y ? 'Самый активный месяц' : 'Самый активный год'}: ${D.buckets[top].l}`, W / 2, 1460);
            c.font = `600 28px ${FU}`; c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillText('ачивки, прохождения, добавленное — по датам, которые есть', W / 2, 1512);
        } });
        return S;
    }

    async function renderSlide(s, rgb) {
        try { await Promise.race([Promise.all([`800 80px Unbounded`, `700 40px Inter`].map(f => document.fonts.load(f, 'Аa').catch(() => {}))), new Promise(r => setTimeout(r, 1200))]); } catch (_) {}
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
        await s.draw(c, rgb);
        return new Promise(res => cv.toBlob(res, 'image/png'));
    }

    /* ---------- Окно ---------- */
    let modal = null, D = null, slides = [], idx = 0, blobs = [], urls = [], tok = 0, curYear = 0;
    const BTN = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all';
    function years() { const ys = [...collect(0).years].filter(v => v > 1990).sort((a, b) => b - a); return ys; }
    function ensure() {
        if (modal) return;
        modal = document.createElement('div'); modal.id = 'recap-modal';
        modal.className = 'hidden fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[70] p-3';
        modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `<div class="glass no-hover w-full max-w-md rounded-3xl p-4 sm:p-5 max-h-[96vh] overflow-y-auto">
            <div class="flex items-center justify-between gap-3 mb-3"><h3 class="text-lg font-black">🎞 Mirvel Рекап</h3>
                <button type="button" class="text-gray-400 hover:text-white px-2 py-1" id="rc-x" aria-label="Закрыть">✕</button></div>
            <div id="rc-years" class="hx-seg flex-wrap mb-3"></div>
            <div class="relative"><img id="rc-img" alt="" class="w-full rounded-2xl border border-white/10 transition-opacity" style="aspect-ratio:9/16;max-height:62vh;object-fit:contain;background:#05050a;margin:0 auto;width:auto;display:block">
                <div id="rc-empty" class="hidden absolute inset-0 flex items-center justify-center text-center text-sm text-gray-400 p-6">Пока нечего показывать за этот период. Добавляй игры, ачивки и даты — рекап соберётся сам.</div></div>
            <div class="flex items-center justify-between gap-2 mt-3">
                <button type="button" id="rc-prev" class="${BTN}" aria-label="Назад">←</button>
                <div class="text-center min-w-0"><p id="rc-name" class="text-sm font-bold truncate"></p><p id="rc-dots" class="text-xs text-gray-500"></p></div>
                <button type="button" id="rc-next" class="${BTN}" aria-label="Дальше">→</button></div>
            <div class="flex gap-2 mt-3"><button type="button" id="rc-save" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">⬇ Скачать слайд</button>
                <button type="button" id="rc-all" class="${BTN}" title="Скачать все слайды">⬇ Все</button></div>
            <p class="text-[11px] text-gray-500 mt-2">Если данных мало — слайды без данных пропускаются. Даты берутся из прохождений, ачивок и добавления позиций.</p></div>`;
        document.body.appendChild(modal);
        $('rc-x').onclick = () => closeModal('recap-modal');
        modal.addEventListener('mousedown', e => { if (e.target === modal) closeModal('recap-modal'); });
        document.addEventListener('keydown', e => { if (modal.classList.contains('hidden')) return; if (e.key === 'Escape') closeModal('recap-modal'); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
        $('rc-prev').onclick = () => go(-1); $('rc-next').onclick = () => go(1);
        $('rc-years').addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (b) load(Number(b.dataset.y)); });
        $('rc-save').onclick = () => save(idx);
        $('rc-all').onclick = async () => { for (let i = 0; i < slides.length; i++) { await save(i); await new Promise(r => setTimeout(r, 350)); } };
        new MutationObserver(() => { if (modal.classList.contains('hidden')) { tok++; urls.forEach(u => u && URL.revokeObjectURL(u)); urls = []; blobs = []; } }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
    async function save(i) {
        const b = await getBlob(i); if (!b) return;
        const u = urls[i], a = document.createElement('a'); a.href = u; a.download = `mirvel-recap-${curYear || 'all'}-${i + 1}-${slides[i].key}.png`;
        document.body.appendChild(a); a.click(); a.remove();
    }
    async function getBlob(i) {
        if (blobs[i]) return blobs[i];
        let rgb = '139, 92, 246'; try { rgb = (getComputedStyle(document.body).getPropertyValue('--theme-rgb') || rgb).trim() || rgb; } catch (_) {}
        const b = await renderSlide(slides[i], rgb); if (!b) return null;
        blobs[i] = b; urls[i] = URL.createObjectURL(b); return b;
    }
    function go(d) { if (!slides.length) return; idx = (idx + d + slides.length) % slides.length; show(); }
    async function show() {
        const my = ++tok, img = $('rc-img');
        $('rc-empty').classList.toggle('hidden', slides.length > 0); img.classList.toggle('hidden', !slides.length);
        ['rc-prev', 'rc-next', 'rc-save', 'rc-all'].forEach(id => { $(id).disabled = !slides.length; $(id).style.opacity = slides.length ? '' : '.4'; });
        $('rc-name').textContent = slides.length ? slides[idx].name : ''; $('rc-dots').textContent = slides.length ? slides.map((_, i) => i === idx ? '●' : '○').join(' ') : '';
        if (!slides.length) return;
        img.style.opacity = '0.45';
        try { const b = await getBlob(idx); if (my !== tok || !b) return; img.src = urls[idx]; } catch (e) { console.warn('[MIRVEL] recap:', e); if (typeof showToast === 'function') showToast('Не удалось собрать слайд', 'error'); }
        finally { if (my === tok) img.style.opacity = '1'; }
    }
    function load(y) {
        curYear = y; urls.forEach(u => u && URL.revokeObjectURL(u)); urls = []; blobs = []; idx = 0;
        D = collect(y); slides = buildSlides(D);
        const ys = years();
        $('rc-years').innerHTML = [...ys.slice(0, 6).map(v => [v, String(v)]), [0, 'За всё время']].map(([v, l]) => `<button type="button" data-y="${v}" class="${v === y ? 'is-on' : ''}">${l}</button>`).join('');
        show();
    }
    function open(year) {
        ensure();
        const ys = years();
        const y = year !== undefined ? Number(year) : (ys.includes(new Date().getFullYear()) ? new Date().getFullYear() : (ys[0] || 0));
        modal.classList.remove('hidden'); load(y);
    }
    window.openRecap = open;

    function addButton() {
        const head = document.querySelector('#analytics > div:first-child');
        if (!head || head.querySelector('[data-recap]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.dataset.recap = '1';
        b.className = 'mt-4 ' + BTN; b.textContent = '🎞 Рекап'; b.title = 'Итоги года картинками';
        b.onclick = () => open(); head.appendChild(b);
    }
    const base = window.renderAll; if (typeof renderAll === 'function') { const rb = renderAll; renderAll = function () { rb(); addButton(); }; }
    addButton();
})();
} catch (err) { console.error('[MIRVEL] 51-recap.js', err); }

;/* 52-stuff.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = v => Number(v) || 0;
    const CATS = { music: { ico: '🎵', name: 'Мерч', bg: 'rgba(168,85,247,.22)', fg: '#d8b4fe' }, clothing: { ico: '👕', name: 'Одежда', bg: 'rgba(20,184,166,.22)', fg: '#5eead4' },
        gear: { ico: '🎧', name: 'Техника', bg: 'rgba(245,158,11,.22)', fg: '#fcd34d' }, book: { ico: '📚', name: 'Книги', bg: 'rgba(251,146,60,.24)', fg: '#fdba74' },
        other: { ico: '📦', name: 'Другое', bg: 'rgba(148,163,184,.22)', fg: '#cbd5e1' } };
    const RS = { unread: ['📖', 'Не читал', 'rs-unread'], reading: ['📗', 'Читаю', 'rs-reading'], done: ['✓', 'Прочитано', 'rs-done'] };
    let rsF = 'all';   // фильтр по статусу чтения (только на чипе «Книги»)
    const catOf = i => { const c = i.category || 'music'; return CATS[c] ? c : 'other'; };
    const SORTS = [['title', 'По названию'], ['price_desc', 'Сначала дорогие'], ['price_asc', 'Сначала дешёвые'], ['recent', 'Недавно добавленные'], ['rating', 'По оценке']];
    const LS = 'mirvel_stuff_cat';
    let cat = 'all'; try { cat = localStorage.getItem(LS) || 'all'; } catch (_) {}
    const safeImg = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };
    const price = i => { try { return String(fmtPrice(i)); } catch (_) { return i.price ? String(i.price) : ''; } };
    const noPrice = i => { try { return typeof isNoPrice === 'function' && isNoPrice(i); } catch (_) { return false; } };
    const stars = n => { n = Math.max(0, Math.min(5, num(n))); return n ? '★'.repeat(n) : ''; };
    const idDate = id => { const n = num(id); return n > 1e12 && n < 4e12 ? new Date(n).toLocaleDateString('ru-RU') : ''; };
    const find = id => (data.stuff || []).find(x => x.id === Number(id));
    const listOn = () => !!(data.listMode && data.listMode.stuff);
    const viewOf = () => listOn() ? 'list' : (data.viewMode && data.viewMode.stuff === 'covers' ? 'covers' : 'cards');
    const VLABEL = { cards: 'Вид: карточки', covers: 'Вид: обложки', list: 'Вид: список' };

    const css = document.createElement('style'); css.id = 'mh-stuff-css';
    css.textContent = `
    [data-mh-list="stuff"]{display:none!important}
    .mh-st-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:18px}
    .mh-st-chips{display:flex;flex-wrap:wrap;gap:8px}
    .mh-st-chip{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:0 14px;border-radius:999px;font-size:13px;font-weight:700;color:#cbd5e1;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .mh-st-chip:hover{background:rgba(255,255,255,.1);color:#fff}
    .mh-st-chip.is-on{color:#fff;background:rgba(139,92,246,.22);border-color:var(--theme-btn,#8b5cf6);box-shadow:0 0 0 1px var(--theme-btn,#8b5cf6) inset}
    .mh-st-chip small{opacity:.6;font-weight:800}
    .mh-st-ctl{display:flex;gap:8px;align-items:center}
    .mh-st-ctl select,.mh-st-ctl button{min-height:38px;border-radius:12px;font-size:13px;font-weight:700;color:#e5e7eb;background:#0d0d14;border:1px solid rgba(255,255,255,.12);padding:0 12px;cursor:pointer}
    .mh-st-ctl button:hover,.mh-st-ctl select:hover{border-color:var(--theme-btn,#8b5cf6)}
    .mh-st-grid{align-items:stretch;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:18px;padding:4px;overflow:visible}
    .mh-st-grid.is-covers{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
    @media(max-width:560px){.mh-st-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.mh-st-grid.is-covers{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.mh-st-bar{align-items:stretch}.mh-st-ctl{width:100%}.mh-st-ctl select{flex:1;min-width:0}}
    .mh-st-card{height:100%;position:relative;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:transform .25s,border-color .25s,box-shadow .25s;outline:none}
    .mh-st-card:hover,.mh-st-card:focus-visible{transform:translateY(-3px);border-color:var(--theme-btn,#8b5cf6);box-shadow:0 12px 30px rgba(0,0,0,.35)}
    .mh-st-img{position:relative;aspect-ratio:4/3;background:linear-gradient(135deg,rgba(139,92,246,.25),rgba(6,182,212,.18));display:flex;align-items:center;justify-content:center;font-size:44px;overflow:hidden}
    .is-covers .mh-st-img{aspect-ratio:1/1;font-size:34px}
    .mh-st-img img{width:100%;height:100%;object-fit:cover}
    .mh-st-img.is-book{background:#0d0d14}
    .mh-st-img .bgb{position:absolute;inset:-14px;width:calc(100% + 28px);height:calc(100% + 28px);object-fit:cover;filter:blur(18px) saturate(1.3) brightness(.55);transform:scale(1.05)}
    .mh-st-img.is-book .fgb{position:relative;width:auto;max-width:78%;height:88%;object-fit:contain;border-radius:4px 8px 8px 4px;box-shadow:-3px 0 0 rgba(255,255,255,.14) inset,0 10px 26px rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.5)}
    .mh-st-img.is-book.no-cover{background:linear-gradient(135deg,rgba(251,146,60,.32),rgba(236,72,153,.2))}
    .is-books .mh-st-img{aspect-ratio:3/4}
    .mh-st-rs{position:absolute;right:10px;top:10px;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;backdrop-filter:blur(6px);background:rgba(0,0,0,.55);color:#e5e7eb;border:1px solid rgba(255,255,255,.14)}
    .mh-st-rs.rs-reading{background:rgba(59,130,246,.35);color:#bfdbfe;border-color:rgba(96,165,250,.5)}
    .mh-st-rs.rs-done{background:rgba(34,197,94,.3);color:#bbf7d0;border-color:rgba(74,222,128,.5)}
    .mh-st-rsbar{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-4px 0 2px}
    .mh-st-rsbar button{min-height:32px;padding:0 12px;border-radius:999px;font-size:12px;font-weight:700;color:#cbd5e1;background:rgba(251,146,60,.08);border:1px solid rgba(251,146,60,.25);cursor:pointer;transition:all .2s}
    .mh-st-rsbar button:hover{background:rgba(251,146,60,.18);color:#fff}
    .mh-st-rsbar button.is-on{color:#fff;background:rgba(251,146,60,.3);border-color:#fb923c}
    .mh-st-rsbar small{opacity:.65;font-weight:800;margin-left:4px}
    .mh-st-rsw{display:flex;gap:6px;flex-wrap:wrap}
    .mh-st-rsw button{flex:1;min-width:92px;padding:9px 10px;border-radius:12px;font-size:12px;font-weight:800;color:#cbd5e1;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .mh-st-rsw button:hover{background:rgba(255,255,255,.1)}
    .mh-st-rsw button.on{color:#fff;background:rgba(251,146,60,.28);border-color:#fb923c}
    .mh-st-cat{position:absolute;left:10px;bottom:10px;padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.03em;backdrop-filter:blur(6px)}
    .mh-st-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:4px;min-width:0}
    .mh-st-sub{font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#c4b5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mh-st-title{font-size:15px;font-weight:800;color:#fff;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0}
    .mh-st-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:2px}
    .mh-st-price{font-family:ui-monospace,monospace;font-weight:800;font-size:14px;color:#22d3ee}
    .mh-st-stars{font-size:12px;color:#facc15;letter-spacing:1px}
    .mh-st-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
    .mh-st-tags span{padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;color:#e5e7eb;background:rgba(255,255,255,.08)}
    .mh-st-more{position:absolute;top:8px;right:8px;width:34px;height:34px;border-radius:999px;background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.15);color:#fff;font-size:18px;line-height:1;cursor:pointer;z-index:26;opacity:0;transition:opacity .2s}
    .mh-st-card:hover .mh-st-more,.mh-st-more:focus-visible{opacity:1}
    @media(hover:none){.mh-st-more{opacity:1}}
    .is-covers .mh-st-body{display:none}
    .is-covers .mh-st-card::after{content:attr(data-t);position:absolute;left:0;right:0;bottom:0;padding:22px 8px 8px;font-size:11px;font-weight:800;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.85));white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
    .mh-st-empty{grid-column:1/-1;text-align:center;padding:48px 16px;border:1px dashed rgba(255,255,255,.14);border-radius:24px;color:#9ca3af}
    .mh-st-empty b{display:block;font-size:18px;color:#fff;margin:8px 0 4px}
    .mh-st-empty button{margin-top:14px;padding:10px 20px;border-radius:14px;font-weight:800;background:#fff;color:#000;border:0;cursor:pointer}
    .mh-st-menu{position:fixed;z-index:90;min-width:200px;padding:6px;border-radius:16px;background:rgba(17,15,28,.98);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 40px rgba(0,0,0,.5)}
    .mh-st-menu button{display:flex;gap:10px;align-items:center;width:100%;text-align:left;padding:10px 12px;border-radius:10px;border:0;background:none;color:#e5e7eb;font-size:13.5px;font-weight:700;cursor:pointer}
    .mh-st-menu button:hover{background:rgba(255,255,255,.09);color:#fff}
    .mh-st-menu .is-danger{color:#f87171}
    #stuff-detail-modal dl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:13px;margin:0}
    #stuff-detail-modal dt{color:#9ca3af;font-weight:700}
    #stuff-detail-modal dd{margin:0;color:#fff;font-weight:700;word-break:break-word}
    .mh-st-stars-in{display:inline-flex;gap:2px}.mh-st-stars-in button{font-size:24px;line-height:1;color:rgba(255,255,255,.2);background:none;border:0;cursor:pointer;padding:0 1px}.mh-st-stars-in button.on{color:#facc15}
    `;
    document.head.appendChild(css);

    /* ---------- Панель: чипы типов, сортировка, вид ---------- */
    function ensureBar(grid) {
        let bar = $('mh-stuff-bar');
        if (bar) return bar;
        const old = $('sort-stuff-title'); if (old && old.parentElement) old.parentElement.style.display = 'none';
        bar = document.createElement('div'); bar.id = 'mh-stuff-bar'; bar.className = 'mh-st-bar';
        bar.innerHTML = `<div class="mh-st-chips" id="mh-st-chips"></div>
            <div class="mh-st-ctl"><select id="mh-st-sort" aria-label="Сортировка">${SORTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
            <button type="button" id="mh-st-view"></button></div>`;
        grid.insertAdjacentElement('beforebegin', bar);
        $('mh-st-chips').addEventListener('click', e => {
            const b = e.target.closest('[data-c]'); if (!b) return;
            cat = b.dataset.c; try { localStorage.setItem(LS, cat); } catch (_) {}
            render();
        });
        $('mh-st-sort').addEventListener('change', e => { if (!data.sortMode) data.sortMode = {}; data.sortMode.stuff = e.target.value; save(); });
        $('mh-st-view').addEventListener('click', () => {
            if (!data.viewMode) data.viewMode = {}; if (!data.listMode) data.listMode = {};
            const m = viewOf();
            if (m === 'cards') data.viewMode.stuff = 'covers';
            else if (m === 'covers') { data.viewMode.stuff = 'grid'; data.listMode.stuff = true; }
            else { data.listMode.stuff = false; data.viewMode.stuff = 'grid'; }
            save();
        });
        return bar;
    }

    function sorted(list) {
        const mode = (data.sortMode && data.sortMode.stuff) || 'title';
        const byT = (a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'ru');
        const f = { title: byT, price_desc: (a, b) => num(b.price) - num(a.price) || byT(a, b), price_asc: (a, b) => num(a.price) - num(b.price) || byT(a, b),
            recent: (a, b) => num(b.id) - num(a.id), rating: (a, b) => num(b.rating) - num(a.rating) || byT(a, b) }[mode] || byT;
        return list.sort(f);
    }

    function chipsOf(i) {
        const c = catOf(i), out = [];
        if (c === 'clothing') { if (i.size) out.push('Размер ' + i.size); if (i.style) out.push(i.style); }
        if (c === 'book') { if (i.year) out.push(String(i.year)); if (i.label) out.push(i.label); if (i.formatDetails) out.push(i.formatDetails); }
        if (c === 'music') { if (i.year) out.push(String(i.year)); if (i.formatDetails) out.push(i.formatDetails); }
        if (i.condition) out.push(i.condition);
        if (i.whereBought) out.push('🛒 ' + i.whereBought);
        return out.slice(0, 3);
    }

    function cardHTML(i, lazy) {
        return `<div class="mh-st-card" data-mid="${i.id}" data-mkey="stuff" data-t="${E(i.title || '')}" role="button" tabindex="0"${lazy ? ' data-lz="1" data-stuff-stub' : ''}>${lazy ? '' : cardBody(i)}</div>`;
    }

    function cardBody(i) {
        const c = catOf(i), m = CATS[c], src = safeImg(i.img), sub = i.brand || i.artist || '';
        const tags = (i.tags || []).slice(0, 3).map(t => `<span style="background:${E(t.color || 'rgba(255,255,255,.1)')}">${E(t.text)}</span>`).join('') + ((i.tags || []).length > 3 ? `<span>+${i.tags.length - 3}</span>` : '');
        const info = chipsOf(i).map(t => `<span>${E(t)}</span>`).join('');
        const np = noPrice(i);
        return `
            <div class="mh-st-img${c === 'book' ? ' is-book' + (src ? '' : ' no-cover') : ''}">${src ? (c === 'book' ? `<img class="bgb" src="${E(src)}" alt="" loading="lazy" decoding="async"><img class="fgb" src="${E(src)}" alt="" loading="lazy" decoding="async">` : `<img src="${E(src)}" alt="" loading="lazy" decoding="async">`) : m.ico}<span class="mh-st-cat" style="background:${m.bg};color:${m.fg}">${m.ico} ${m.name}</span>${c === 'book' && RS[i.readStatus] ? `<span class="mh-st-rs ${RS[i.readStatus][2]}">${RS[i.readStatus][0]} ${RS[i.readStatus][1]}</span>` : ''}</div>
            <div class="mh-st-body">
                ${sub ? `<p class="mh-st-sub">${E(sub)}</p>` : ''}
                <h3 class="mh-st-title" title="${E(i.title || '')}">${E(i.title || 'Без названия')}${i.isGift ? ' 🎁' : ''}${i.isCustom ? ' 💿' : ''}</h3>
                <div class="mh-st-row"><span class="mh-st-price${np ? ' custom-price-hint' : ''}"${np ? ` data-custom-price="stuff:${i.id}" title="Нажми, чтобы указать цену"` : ''}>${E(price(i))}</span><span class="mh-st-stars">${stars(i.rating)}</span></div>
                ${info || tags ? `<div class="mh-st-tags">${info}${tags}</div>` : ''}
            </div>
            <button type="button" class="mh-st-more" data-more="${i.id}" aria-label="Действия" aria-haspopup="menu">⋯</button>`;
    }

    function render() {
        const grid = $('stuff-grid'); if (!grid || !pageShown('stuff')) return;
        ensureBar(grid);
        const all = data.stuff || [];
        const q = String(($('search-stuff') || {}).value || '').toLowerCase().trim();
        const counts = { all: all.length }; Object.keys(CATS).forEach(k => { counts[k] = all.filter(i => catOf(i) === k).length; });
        if (cat !== 'all' && !counts[cat]) cat = 'all';
        $('mh-st-chips').innerHTML = [['all', 'Все']].concat(Object.keys(CATS).filter(k => counts[k]).map(k => [k, `${CATS[k].ico} ${CATS[k].name}`]))
            .map(([k, l]) => `<button type="button" class="mh-st-chip${k === cat ? ' is-on' : ''}" data-c="${k}">${l} <small>${counts[k]}</small></button>`).join('');
        const sel = $('mh-st-sort'); const mode = (data.sortMode && data.sortMode.stuff) || 'title'; if (sel.value !== mode && SORTS.some(s => s[0] === mode)) sel.value = mode;
        $('mh-st-view').textContent = VLABEL[viewOf()];
        let items = all.filter(i => (cat === 'all' || catOf(i) === cat) && (!q || [i.title, i.artist, i.brand, i.whereBought, i.size, i.style, i.condition, i.formatDetails, i.editionName, i.label, i.note, String(i.year || '')].concat((i.tags || []).map(t => t.text)).some(v => String(v || '').toLowerCase().includes(q))));
        let rsBar = '';
        if (cat === 'book') {
            const bk = all.filter(i => catOf(i) === 'book'), cn = k => bk.filter(i => (i.readStatus || '') === k).length;
            if (rsF !== 'all' && rsF !== 'none' && !RS[rsF]) rsF = 'all';
            rsBar = `<div class="mh-st-rsbar"><button type="button" data-rsf="all" class="${rsF === 'all' ? 'is-on' : ''}">Все<small>${bk.length}</small></button>`
                + Object.keys(RS).map(k => `<button type="button" data-rsf="${k}" class="${rsF === k ? 'is-on' : ''}">${RS[k][0]} ${RS[k][1]}<small>${cn(k)}</small></button>`).join('') + '</div>';
            if (rsF !== 'all') items = items.filter(i => (i.readStatus || '') === rsF);
        } else rsF = 'all';
        items = sorted(items.slice());
        grid.className = 'mh-st-grid' + (cat === 'book' ? ' is-books' : '') + (viewOf() === 'covers' ? ' is-covers' : '') + (listOn() ? ' mh-listed' : '');
        if (!items.length) {
            grid.innerHTML = all.length ? `${rsBar}<div class="mh-st-empty"><div style="font-size:36px">🔍</div><b>Ничего не найдено</b>Попробуй другой тип или поиск</div>`
                : `<div class="mh-st-empty"><div style="font-size:40px">🧥</div><b>Пока нет вещей</b>Одежда, мерч, техника — всё, что не диск и не игра<br><button type="button" data-add="1">+ Новый предмет</button></div>`;
            return;
        }
        const lazy = window.MirvelLazy;
        const limit = lazy?.defer && lazy.plan(grid.id, items.slice(0, 6).map(i => i.id).join('|'), items.length);
        grid.innerHTML = rsBar + items.map((i, index) => cardHTML(i, limit && index >= limit)).join('');
        if (limit) grid.querySelectorAll('[data-stuff-stub]').forEach((el, idx) => {
            const item = items[limit + idx];
            el.removeAttribute('data-stuff-stub');
            lazy.defer(el, () => el.insertAdjacentHTML('afterbegin', cardBody(item)));
        });
    }

    /* ---------- Меню «⋯» ---------- */
    let menu = null, menuAt = 0;
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    function openMenu(btn, id) {
        closeMenu();
        menuAt = Date.now();
        menu = document.createElement('div'); menu.className = 'mh-st-menu'; menu.setAttribute('role', 'menu');
        menu.innerHTML = `<button data-a="open" role="menuitem">👁 Открыть</button><button data-a="edit" role="menuitem">✏️ Редактировать</button><button data-a="note" role="menuitem">📝 Заметка</button><button data-a="del" class="is-danger" role="menuitem">🗑 Удалить</button>`;
        document.body.appendChild(menu);
        const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
        menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
        menu.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
        menu.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; closeMenu(); act(b.dataset.a, id); });
    }
    async function act(a, id) {
        const it = find(id); if (!it) return;
        if (a === 'open') openDetail(id);
        else if (a === 'edit') { closeDetail(); openModal('stuff', it.id); }
        else if (a === 'note') { closeDetail(); if (typeof openNote === 'function') openNote('stuff', it.id); }
        else if (a === 'del') {
            const ok = typeof mhConfirm === 'function' ? await mhConfirm(`Удалить «${it.title || 'вещь'}»? Это нельзя отменить.`, { title: 'Удалить вещь', okText: 'Удалить', cancelText: 'Отмена', danger: true }) : false;
            if (!ok) return;
            closeDetail(); data.stuff = (data.stuff || []).filter(x => x.id !== it.id); save();
            if (typeof showToast === 'function') showToast('Вещь удалена');
        }
    }

    /* ---------- Страница вещи ---------- */
    let dm = null, curId = null;
    function closeDetail() { if (dm) dm.classList.add('hidden'); curId = null; }
    function ensureDetail() {
        if (dm) return;
        dm = document.createElement('div'); dm.id = 'stuff-detail-modal';
        dm.className = 'hidden fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[70] p-3';
        dm.setAttribute('role', 'dialog'); dm.setAttribute('aria-modal', 'true');
        document.body.appendChild(dm);
        dm.addEventListener('mousedown', e => { if (e.target === dm) closeDetail(); });
        dm.addEventListener('click', e => {
            if (e.target.closest('[data-x]')) return closeDetail();
            const a = e.target.closest('[data-a]'); if (a) return act(a.dataset.a, curId);
            const rb2 = e.target.closest('[data-rs]');
            if (rb2) { const it = find(curId); if (!it) return; it.readStatus = it.readStatus === rb2.dataset.rs ? '' : rb2.dataset.rs; save(); paint(); return; }
            const s = e.target.closest('[data-star]');
            if (s) { const it = find(curId); if (!it) return; const v = Number(s.dataset.star); it.rating = num(it.rating) === v ? 0 : v; save(); paint(); }
        });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && dm && !dm.classList.contains('hidden')) closeDetail(); });
    }
    function paint() {
        const i = find(curId); if (!i) return closeDetail();
        const c = catOf(i), m = CATS[c], src = safeImg(i.img);
        const rows = [['Цена', price(i)], ['Где куплено', i.whereBought], ['Тип', `${m.ico} ${m.name}`], [c === 'book' ? 'Автор' : 'Артист', i.artist], ['Бренд', i.brand], ['Размер', i.size], ['Стиль / цвет', i.style],
            ['Год', i.year], [c === 'book' ? 'Издательство' : 'Лейбл', i.label], ['Версия', i.editionName], ['Дисков', i.discs], [c === 'book' ? 'Переплёт' : 'Формат', i.formatDetails], ['Состояние', i.condition], ['Подарок', i.isGift ? 'Да 🎁' : ''], ['Добавлено', idDate(i.id)]]
            .filter(r => r[1] !== undefined && r[1] !== null && String(r[1]).trim() !== '');
        const url = i.url ? safeUrl(i.url) : '';
        const tags = (i.tags || []).map(t => `<span class="px-2.5 py-1 rounded-full text-xs font-bold text-white" style="background:${E(t.color || 'rgba(255,255,255,.1)')}">${E(t.text)}</span>`).join('');
        dm.innerHTML = `<div class="glass no-hover w-full rounded-3xl p-4 sm:p-6 overflow-y-auto" style="max-width:780px;max-height:94vh">
            <div class="flex justify-between items-start gap-3 mb-4"><div class="min-w-0">
                <p class="text-[11px] font-black tracking-widest uppercase" style="color:${m.fg}">${m.ico} ${m.name}</p>
                <h3 class="text-2xl font-black leading-tight break-words">${E(i.title || 'Без названия')}</h3></div>
                <button type="button" data-x class="text-gray-400 hover:text-white px-2 py-1 text-xl" aria-label="Закрыть">✕</button></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div class="rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center" style="background:#05050a;min-height:200px;max-height:46vh">${src ? `<img src="${E(src)}" alt="" class="w-full h-full object-contain" style="max-height:46vh">` : `<span style="font-size:72px">${m.ico}</span>`}</div>
                <div class="space-y-4 min-w-0">
                    <div><p class="text-[10px] uppercase font-black tracking-widest text-gray-500 mb-1">Оценка</p><div class="mh-st-stars-in">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="${n <= num(i.rating) ? 'on' : ''}" aria-label="Оценка ${n}">★</button>`).join('')}</div></div>
                    ${c === 'book' ? `<div><p class="text-[10px] uppercase font-black tracking-widest text-gray-500 mb-1">Статус чтения</p><div class="mh-st-rsw">${Object.keys(RS).map(k => `<button type="button" data-rs="${k}" class="${i.readStatus === k ? 'on' : ''}">${RS[k][0]} ${RS[k][1]}</button>`).join('')}</div></div>` : ''}
                    <dl>${rows.map(r => `<dt>${r[0]}</dt><dd>${E(r[1])}</dd>`).join('')}</dl>
                    ${url ? `<a href="${E(url)}" target="_blank" rel="noopener noreferrer" class="inline-block text-sm font-bold text-blue-400 hover:underline">🔗 Ссылка на вещь</a>` : ''}
                    ${tags ? `<div class="flex flex-wrap gap-2">${tags}</div>` : ''}
                </div></div>
            ${i.note ? `<div class="mt-5 p-4 rounded-2xl bg-white/5 border border-white/10"><p class="text-[10px] uppercase font-black tracking-widest text-gray-500 mb-1">Заметка</p><p class="text-sm text-gray-200 whitespace-pre-wrap break-words">${E(i.note)}</p></div>` : ''}
            <div class="flex flex-wrap gap-2 mt-5">
                <button type="button" data-a="edit" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white">✏️ Редактировать</button>
                <button type="button" data-a="note" class="bg-white/5 border border-white/10 hover:bg-white/10 px-4 py-3 rounded-xl font-bold">📝 Заметка</button>
                <button type="button" data-a="del" class="bg-red-950/60 border border-red-500/25 hover:bg-red-900/70 text-red-300 px-4 py-3 rounded-xl font-bold">🗑</button></div>
        </div>`;
    }
    function openDetail(id) { if (!find(id)) return; ensureDetail(); curId = Number(id); paint(); dm.classList.remove('hidden'); }
    window.openStuffDetail = openDetail;

    /* ---------- События ---------- */
    document.addEventListener('click', e => {
        if (menu && !e.target.closest('.mh-st-menu')) closeMenu();
        const grid = $('stuff-grid'); if (!grid || !grid.contains(e.target)) return;
        if (e.target.closest('[data-add]')) { openModal('stuff'); return; }
        const rf = e.target.closest('[data-rsf]'); if (rf) { rsF = rf.dataset.rsf; render(); return; }
        const more = e.target.closest('[data-more]');
        if (more) { e.stopPropagation(); openMenu(more, more.dataset.more); return; }
        if (e.target.closest('.mh-fav') || e.target.closest('[data-custom-price]')) return;
        const card = e.target.closest('.mh-st-card'); if (card) openDetail(card.dataset.mid);
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeMenu();
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('mh-st-card')) { e.preventDefault(); openDetail(e.target.dataset.mid); }
    });
    window.addEventListener('scroll', () => { if (Date.now() - menuAt > 500) closeMenu(); }, true);

    window.mhRenderStuff = render;
    if ($('stuff-grid')) ensureBar($('stuff-grid'));
})();
} catch (err) { console.error('[MIRVEL] 52-stuff.js', err); }

;/* 53-forms.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const origOpen = window.openModal, origToggle = window.toggleCategoryFields;
    if (typeof origOpen !== 'function' || typeof origToggle !== 'function') return;

    // подписи пунктов в списке: для вещей и общие (для желаемого)
    const STUFF = { clothing: '👕 Одежда', music: '🎵 Мерч (музыкальный)', gear: '🎧 Техника / Аудио', book: '📚 Книги', other: '📦 Другое' };
    const WISHL = { cd: '💿 CD', vinyl: '💽 Винил', burn: '📀 Записать на CD (свои файлы)', music: '💿 Музыка (CD / Винил)', merch: '🎤 Мерч (постеры, значки, сумки…)', clothing: '👕 Одежда', gear: '🔌 Техника / Аудио', collectible: '🗿 Коллекционки (стилбуки, фигурки, артбуки)', event: '🎟 Концерты и билеты', book: '📚 Книги', other: '🎁 Другое' };
    const NEWC = ['merch', 'collectible', 'event', 'book', 'cd', 'vinyl', 'burn'];   // эти категории только для «Желаемого»
    const ARTIST_CATS = ['music', 'cd', 'vinyl', 'merch', 'event', 'burn'];
    const AUTHOR_CATS = ['book'];   // у книги поле «Исполнитель» работает как «Автор»
    const BRAND_PH = { collectible: 'Издатель / бренд (опционально)', clothing: 'Бренд (опционально)', gear: 'Бренд и модель устройства', other: 'Бренд / производитель (опционально)' };
    let mode = '';           // cds | vinyls | stuff | wishlists

    function arrange() {
        const sel = $('item-category'); if (!sel) return;
        const wrap = sel.parentElement, label = wrap && wrap.querySelector('label');
        wrap && wrap.classList.toggle('hidden', mode === 'cds' || mode === 'vinyls');
        if (label) { if (!label.dataset.orig) label.dataset.orig = label.textContent; label.textContent = mode === 'stuff' ? 'Тип вещи' : label.dataset.orig; }
        [...sel.options].forEach(o => {
            if (!o.dataset.orig) o.dataset.orig = o.textContent;
            const lab = mode === 'stuff' ? STUFF : mode === 'wishlists' ? WISHL : null;
            o.textContent = (lab && lab[o.value]) || o.dataset.orig;
            if (NEWC.includes(o.value)) { o.hidden = o.value === 'book' ? !(mode === 'wishlists' || mode === 'stuff') : mode !== 'wishlists'; o.disabled = o.hidden; }
            if (o.value === 'music') { o.hidden = mode === 'wishlists'; o.disabled = o.hidden; }
        });
        const h = document.querySelector('#modal h2');
        if (h) { if (!h.dataset.orig) h.dataset.orig = h.textContent; h.textContent = mode === 'stuff' ? 'Редактор вещи' : h.dataset.orig; }
    }

    // книга в «Вещах»: показываем год / издательство / переплёт / состояние / статус чтения, прячем диски и версию
    function bookUI(on) {
        const mc = $('music-fields-container'); if (!mc) return;
        const q = id => $(id), disc = q('item-discs') && q('item-discs').parentElement, rs = q('book-status-row');
        if (on) mc.classList.remove('hidden');
        if (disc) disc.classList.toggle('hidden', on);
        if (rs) rs.classList.toggle('hidden', !on);
        const sets = [['item-label', on ? 'Издательство (напр. АСТ)' : 'Лейбл (напр. Warp)'], ['item-format-details', on ? 'Переплёт (твёрдый / мягкий)' : 'Цвет винила / Тип бокса']];
        sets.forEach(([id, ph]) => { const el = q(id); if (el) el.placeholder = ph; });
        const c0 = q('item-condition') && q('item-condition').options[0]; if (c0) c0.textContent = on ? 'Состояние книги' : 'Состояние носителя';
        const rw = q('rating-stars-wrapper'); if (rw) { const l = rw.querySelector('label'); if (l && !l.dataset.orig) l.dataset.orig = l.textContent; if (on) rw.classList.remove('hidden'); if (l) l.textContent = on ? 'Оценка книги ⭐' : l.dataset.orig; }
    }

    function apply() {
        const cat = $('item-category') && $('item-category').value;
        if (!cat || cat === 'games') return;                         // «Игры» в желаемом настраивает 45-wishlist-games.js
        const artist = $('item-artist'), brand = $('item-brand'), gearBox = $('gear-fields-container');
        const music = ARTIST_CATS.includes(cat), author = AUTHOR_CATS.includes(cat);
        const keepArtist = artist && artist.value.trim() && !music;  // старые данные не прячем
        artist && artist.classList.toggle('hidden', !music && !author && !keepArtist);
        // бренд: у одежды, техники и «другого» (поле лежит в блоке техники)
        if (gearBox && brand) {
            gearBox.classList.toggle('hidden', music || author);
            brand.placeholder = BRAND_PH[cat] || BRAND_PH.other;
        }
        const aa = $('aa-row'); if (aa) aa.style.display = (music || (keepArtist && !author)) ? '' : 'none';   // «Фото артиста» — только для музыки
        bookUI(cat === 'book' && mode === 'stuff');
        const t = $('item-title');
        const TITLE_PH = { burn: 'Название альбома (который записать на CD)', merch: 'Название мерча', event: 'Название концерта / события', collectible: 'Название (стилбук, фигурка, артбук…)', book: 'Название книги' };
        if (t) t.placeholder = TITLE_PH[cat] || (['music', 'cd', 'vinyl'].includes(cat) ? (mode === 'stuff' || mode === 'wishlists' ? 'Название мерча / релиза' : 'Название альбома') : 'Название вещи');
        if (artist) artist.placeholder = author ? 'Автор (опционально)' : 'Исполнитель / Артист (опционально)';
    }

    window.toggleCategoryFields = function () {
        const r = origToggle.apply(this, arguments);
        try { apply(); } catch (e) { console.warn('[forms]', e); }
        return r;
    };

    window.openModal = function (type, id) {
        mode = type;
        try { arrange(); } catch (_) {}
        const r = origOpen.apply(this, arguments);
        try {
            const sel = $('item-category');
            if (type === 'stuff' && !id) {
                // новая вещь: тип берём из выбранного чипа на вкладке «Вещи»
                let c = ''; try { c = localStorage.getItem('mirvel_stuff_cat') || ''; } catch (_) {}
                sel.value = STUFF[c] ? c : 'clothing';
            }
            if (type === 'stuff' && id) {
                // техника со старым «Исполнителем» → показываем в «Бренде»
                const it = (data.stuff || []).find(x => x.id === parseInt(id));
                if (it && it.category === 'gear' && it.artist && !it.brand) { $('item-brand').value = it.artist; $('item-artist').value = ''; }
            }
            if ((type === 'cds' || type === 'vinyls') && !id) sel.value = 'music';
            window.toggleCategoryFields();
        } catch (e) { console.warn('[forms]', e); }
        return r;
    };
})();
} catch (err) { console.error('[MIRVEL] 53-forms.js', err); }

;/* 54-tags.js */
try {
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const PAL = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];
    const COLS = [['wishlists', 'Желаемое'], ['cds', 'CD'], ['vinyls', 'Винил'], ['stuff', 'Вещи']];
    const LS = 'mirvel_tags_sort';
    const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(String(c || '')) || /^(rgb|hsl)a?\([\d\s.,%]+\)$/i.test(String(c || ''))) ? c : '#8b5cf6';
    const tags = () => { if (!Array.isArray(data.availableTags)) data.availableTags = []; return data.availableTags; };
    const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    const findTag = text => tags().find(t => same(t.text, text));
    const eachItem = fn => COLS.forEach(([k]) => (data[k] || []).forEach(i => { if (i && Array.isArray(i.tags)) fn(i); }));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    function usage(text) {
        const parts = [];
        let total = 0;
        COLS.forEach(([k, name]) => { const n = (data[k] || []).filter(i => (i.tags || []).some(t => t.text === text)).length; if (n) { parts.push(`${name} ${n}`); total += n; } });
        return { parts, total };
    }
    const commit = () => { try { save(); } catch (_) {} };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    .tg-box{padding:22px;border-radius:24px;width:100%;max-width:480px;max-height:92vh;overflow-y:auto;border:1px solid rgba(255,255,255,.1);box-shadow:0 20px 60px rgba(0,0,0,.5)}
    @media(max-width:640px){.tg-box{max-height:80vh;padding:18px}}
    .tg-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;background:var(--c,#8b5cf6);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .tg-row{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
    .tg-row .tg-use{flex:1;min-width:0;font-size:11px;color:#9ca3af;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tg-row .tg-use.is-zero{opacity:.5}
    .tg-ib{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:10px;background:rgba(255,255,255,.06);color:#d1d5db;font-size:13px;cursor:pointer;border:0;position:relative;flex:none}
    .tg-ib:hover{background:rgba(255,255,255,.14);color:#fff}
    .tg-ib.is-del:hover{background:rgba(239,68,68,.2);color:#fca5a5}
    .tg-ib input[type=color]{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;padding:0;border:0}
    .tg-dot{width:16px;height:16px;border-radius:50%;background:var(--c);border:2px solid rgba(255,255,255,.35)}
    .tg-tools{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
    .tg-in{flex:1;min-width:0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:9px 12px;color:#fff;font-size:13px;outline:none}
    .tg-in:focus{border-color:rgba(139,92,246,.6)}
    select.tg-in{flex:none;background:#0d0d14;color:#d1d5db}
    .tg-new{padding:12px;border-radius:16px;background:rgba(139,92,246,.07);border:1px solid rgba(139,92,246,.25)}
    .tg-sw{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px}
    .tg-sw button,.tg-sw label{width:24px;height:24px;border-radius:50%;background:var(--c);border:2px solid transparent;cursor:pointer;padding:0;position:relative}
    .tg-sw button.is-on,.tg-sw label.is-on{border-color:#fff;transform:scale(1.15)}
    .tg-sw label{background:conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#ec4899,#ef4444);overflow:hidden}
    .tg-sw label input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;padding:0;border:0}
    .tg-merge{padding:12px;border-radius:14px;background:rgba(250,204,21,.08);border:1px solid rgba(250,204,21,.35);margin-bottom:10px;font-size:12px;color:#fde68a}
    .tg-merge .tg-chip{cursor:pointer;margin:4px 4px 0 0}
    .tg-pick{padding:5px 12px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;background:var(--c);border:2px solid transparent;opacity:.45;cursor:pointer;transition:all .15s}
    .tg-pick.is-on{opacity:1;border-color:#fff}
    .tg-quick{display:flex;gap:8px;margin-top:8px}
    .tg-more{padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#c4b5fd;background:rgba(139,92,246,.14);border:1px solid rgba(139,92,246,.4);cursor:pointer}
    `;
    document.head.appendChild(css);

    /* ---------- окно управления ---------- */
    let sortMode = 'name', query = '', mergeFrom = null, newColor = PAL[5];
    try { sortMode = localStorage.getItem(LS) || 'name'; } catch (_) {}

    function build() {
        const modal = $('tags-manager-modal'); if (!modal || modal.dataset.tgBuilt) return;
        modal.dataset.tgBuilt = '1';
        modal.innerHTML = `<div class="glass tg-box" role="dialog" aria-label="Управление тегами">
            <div class="flex items-center justify-between gap-3">
                <h2 class="text-2xl font-bold">🏷️ Теги <span id="tg-count" class="text-sm text-gray-500 font-bold"></span></h2>
                <button type="button" class="tg-ib" id="tg-close" aria-label="Закрыть">✕</button>
            </div>
            <div class="tg-new mt-4">
                <div class="flex gap-2"><input id="new-tag-text" class="tg-in" maxlength="30" placeholder="Новый тег — название, Enter" autocomplete="off"><button type="button" class="tg-ib" id="tg-add" style="width:auto;padding:0 14px;font-weight:800;background:var(--theme-btn,#8b5cf6);color:#fff">＋</button></div>
                <div class="tg-sw" id="tg-sw"></div>
            </div>
            <div class="tg-tools"><input id="tg-search" class="tg-in" placeholder="🔍 Найти тег" autocomplete="off">
                <select id="tg-sort" class="tg-in" aria-label="Сортировка"><option value="name">А–Я</option><option value="use">По использованию</option><option value="new">Сначала новые</option></select></div>
            <div id="tg-merge"></div>
            <div id="manage-tags-list" class="space-y-2"></div>
        </div>`;
        $('tg-sort').value = sortMode;
        modal.addEventListener('click', e => { if (e.target === modal) close(); });
        $('tg-close').onclick = close;
        $('tg-add').onclick = createFromInput;
        $('new-tag-text').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); createFromInput(); } });
        $('tg-search').addEventListener('input', e => { query = e.target.value; renderList(); });
        $('tg-sort').addEventListener('change', e => { sortMode = e.target.value; try { localStorage.setItem(LS, sortMode); } catch (_) {} renderList(); });
        $('tg-sw').addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { newColor = b.dataset.c; renderSwatches(); } });
        $('tg-sw').addEventListener('input', e => { if (e.target.type === 'color') { newColor = e.target.value; renderSwatches(); } });
        const list = $('manage-tags-list');
        list.addEventListener('click', onListClick);
        list.addEventListener('change', e => { const row = e.target.closest('[data-t]'); if (row && e.target.type === 'color') recolor(row.dataset.t, e.target.value); });
        $('tg-merge').addEventListener('click', onMergeClick);
    }
    const close = () => { mergeFrom = null; try { closeModal('tags-manager-modal'); } catch (_) { $('tags-manager-modal').classList.add('hidden'); } };

    function renderSwatches() {
        const custom = !PAL.includes(newColor);
        $('tg-sw').innerHTML = PAL.map(c => `<button type="button" data-c="${c}" style="--c:${c}" class="${newColor === c ? 'is-on' : ''}" aria-label="Цвет ${c}"></button>`).join('')
            + `<label class="${custom ? 'is-on' : ''}" title="Свой цвет"${custom ? ` style="background:${E(safeColor(newColor))}"` : ''}><input type="color" value="${/^#[0-9a-f]{6}$/i.test(newColor) ? newColor : '#8b5cf6'}"></label>`;
    }

    function renderMerge() {
        const box = $('tg-merge'); if (!box) return;
        if (mergeFrom == null) { box.innerHTML = ''; return; }
        const others = tags().filter(t => t.text !== mergeFrom);
        box.innerHTML = `<div class="tg-merge">Объединить <b>${E(mergeFrom)}</b> с… (выберите тег, который останется)<br>
            ${others.length ? others.map(t => `<span class="tg-chip" data-m="${E(t.text)}" style="--c:${E(safeColor(t.color))}">${E(t.text)}</span>`).join('') : '<i>Других тегов нет</i>'}
            <br><button type="button" class="tg-more mt-2" data-m-cancel="1" style="margin-top:8px">Отмена</button></div>`;
    }

    function renderList() {
        const list = $('manage-tags-list'); if (!list) return;
        let arr = tags().map((t, i) => ({ t, i, u: usage(t.text) }));
        const q = query.trim().toLowerCase();
        if (q) arr = arr.filter(x => x.t.text.toLowerCase().includes(q));
        arr.sort(sortMode === 'use' ? (a, b) => b.u.total - a.u.total || a.t.text.localeCompare(b.t.text, 'ru')
            : sortMode === 'new' ? (a, b) => b.i - a.i
            : (a, b) => a.t.text.localeCompare(b.t.text, 'ru'));
        $('tg-count').textContent = tags().length ? `· ${tags().length}` : '';
        list.innerHTML = arr.length ? arr.map(({ t, u }) => `<div class="tg-row" data-t="${E(t.text)}">
            <span class="tg-chip" style="--c:${E(safeColor(t.color))}">${E(t.text)}</span>
            <span class="tg-use${u.total ? '' : ' is-zero'}">${u.total ? E(u.parts.join(' · ')) : 'не используется'}</span>
            <label class="tg-ib" title="Цвет"><span class="tg-dot" style="--c:${E(safeColor(t.color))}"></span><input type="color" value="${/^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#8b5cf6'}"></label>
            <button type="button" class="tg-ib" data-a="ren" title="Переименовать">✎</button>
            <button type="button" class="tg-ib" data-a="merge" title="Объединить с другим тегом">🔀</button>
            <button type="button" class="tg-ib is-del" data-a="del" title="Удалить">🗑</button></div>`).join('')
            : `<p class="text-sm text-gray-500 text-center py-6">${tags().length ? 'Ничего не найдено' : 'Тегов пока нет. Создайте первый строкой выше.'}</p>`;
        renderMerge();
    }

    function createTag(text, color) {
        text = String(text || '').trim().replace(/\s+/g, ' ');
        if (!text) return null;
        const ex = findTag(text);
        if (ex) return { tag: ex, existed: true };
        const tag = { text, color: safeColor(color) };
        tags().push(tag); commit();
        return { tag, existed: false };
    }
    function createFromInput() {
        const inp = $('new-tag-text'); const r = createTag(inp.value, newColor);
        if (!r) { inp.focus(); return; }
        if (r.existed) { toast(`Тег «${r.tag.text}» уже есть`, 'error'); return; }
        inp.value = ''; inp.focus(); renderList(); renderModalTags(); toast('Тег создан 🏷️', 'success');
    }

    function recolor(text, color) {
        const t = findTag(text); if (!t) return;
        color = safeColor(color); t.color = color;
        eachItem(i => i.tags.forEach(x => { if (x.text === text) x.color = color; }));
        commit(); renderList(); renderModalTags();
    }
    async function rename(text) {
        const next = await mhPrompt('Новое название тега', { title: 'Переименовать тег', value: text, required: true, maxLength: 30, okText: 'Сохранить' });
        if (next == null) return;
        const nv = String(next).trim().replace(/\s+/g, ' '); if (!nv || nv === text) return;
        const clash = tags().find(t => t.text !== text && same(t.text, nv));
        if (clash) { toast(`Тег «${clash.text}» уже есть. Используйте «Объединить».`, 'error'); return; }
        const t = findTag(text); if (!t) return; t.text = nv;
        eachItem(i => { i.tags = i.tags.map(x => x.text === text ? { ...x, text: nv } : x); });
        if (typeof currentFilter !== 'undefined' && currentFilter === text) currentFilter = nv;
        commit(); renderList(); renderModalTags(); toast('Тег переименован ✎', 'success');
    }
    async function remove(text) {
        const u = usage(text);
        const ok = await mhConfirm(u.total ? `Удалить тег «${text}»? Он будет снят с записей (${u.parts.join(', ')}). Сами записи останутся.` : `Удалить тег «${text}»?`,
            { title: 'Удаление тега', okText: 'Удалить', cancelText: 'Отмена', danger: true });
        if (!ok) return;
        data.availableTags = tags().filter(t => t.text !== text);
        eachItem(i => { i.tags = i.tags.filter(x => x.text !== text); });
        if (typeof currentFilter !== 'undefined' && currentFilter === text) currentFilter = null;
        commit(); renderList(); renderModalTags(); toast('Тег удалён');
    }
    async function merge(from, to) {
        const u = usage(from);
        const ok = await mhConfirm(`Объединить «${from}» в «${to}»? ${u.total ? `У ${u.total} записей тег «${from}» заменится на «${to}».` : ''} Тег «${from}» исчезнет.`,
            { title: 'Объединение тегов', okText: 'Объединить', cancelText: 'Отмена' });
        if (!ok) return;
        const target = findTag(to); if (!target) return;
        eachItem(i => {
            if (!i.tags.some(x => x.text === from)) return;
            const has = i.tags.some(x => x.text === to);
            i.tags = i.tags.filter(x => x.text !== from);
            if (!has) i.tags.push({ text: target.text, color: target.color });
        });
        data.availableTags = tags().filter(t => t.text !== from);
        if (typeof currentFilter !== 'undefined' && currentFilter === from) currentFilter = to;
        mergeFrom = null; commit(); renderList(); renderModalTags(); toast('Теги объединены 🔀', 'success');
    }
    function onListClick(e) {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const text = b.closest('[data-t]')?.dataset.t; if (text == null) return;
        if (b.dataset.a === 'ren') rename(text);
        else if (b.dataset.a === 'del') remove(text);
        else if (b.dataset.a === 'merge') { mergeFrom = text; renderMerge(); $('tg-merge').scrollIntoView({ block: 'nearest' }); }
    }
    function onMergeClick(e) {
        if (e.target.closest('[data-m-cancel]')) { mergeFrom = null; renderMerge(); return; }
        const c = e.target.closest('[data-m]'); if (c && mergeFrom != null) merge(mergeFrom, c.dataset.m);
    }

    window.openTagsManager = () => { build(); mergeFrom = null; query = ''; const s = $('tg-search'); if (s) s.value = ''; renderSwatches(); renderList(); $('tags-manager-modal').classList.remove('hidden'); };
    window.renderManageTagsList = () => { if ($('tg-count')) renderList(); };
    window.addGlobalTag = () => { build(); createFromInput(); };
    window.deleteTag = text => remove(text);

    /* ---------- выбор тегов в форме ---------- */
    window.toggleTag = tag => {
        const i = tempTags.findIndex(t => t.text === tag.text);
        if (i > -1) tempTags.splice(i, 1); else tempTags.push({ text: tag.text, color: tag.color });
        renderModalTags();
    };
    function ensureQuick() {
        const list = $('available-tags-list');
        if (!list || $('tg-quick')) return;
        const q = document.createElement('div');
        q.id = 'tg-quick'; q.className = 'tg-quick';
        q.innerHTML = '<input id="tg-quick-in" class="tg-in" maxlength="30" placeholder="＋ Новый тег (Enter)" autocomplete="off"><button type="button" class="tg-more" id="tg-quick-add">Добавить</button>';
        list.insertAdjacentElement('afterend', q);
        const go = () => {
            const inp = $('tg-quick-in'); const r = createTag(inp.value, PAL[tags().length % PAL.length]);
            if (!r) return;
            if (!tempTags.some(t => t.text === r.tag.text)) tempTags.push({ text: r.tag.text, color: r.tag.color });
            inp.value = ''; renderModalTags(); if ($('tg-count')) renderList();
        };
        $('tg-quick-add').onclick = go;
        $('tg-quick-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } });
    }
    window.renderModalTags = () => {
        const list = $('available-tags-list'); if (!list) return;
        ensureQuick();
        list.innerHTML = '';
        tags().forEach(t => {
            const on = tempTags.some(x => x.text === t.text);
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'tg-pick' + (on ? ' is-on' : '');
            b.style.setProperty('--c', safeColor(t.color));
            b.textContent = (on ? '✓ ' : '') + t.text;
            b.setAttribute('aria-pressed', on);
            b.onclick = () => window.toggleTag(t);
            list.appendChild(b);
        });
        if (!tags().length) list.innerHTML = '<span class="text-xs text-gray-500">Тегов ещё нет — создайте первый ниже.</span>';
    };
    // редактирование записи не должно менять её теги «на лету» (до нажатия «Сохранить»)
    const origOpen = window.openModal;
    if (typeof origOpen === 'function') window.openModal = function () { const r = origOpen.apply(this, arguments); try { tempTags = (tempTags || []).map(t => ({ text: t.text, color: t.color })); window.renderModalTags(); } catch (_) {} return r; };

    /* ---------- компактный фильтр на странице ---------- */
    const LIM = 8; let showAll = false;
    function compact() {
        const box = $('filter-tags'); if (!box) return;
        const bs = [...box.children];
        let more = $('tg-more');
        if (bs.length <= LIM) { more && more.remove(); return; }
        bs.forEach((b, i) => { b.style.display = (showAll || i < LIM || /ring-2/.test(b.className)) ? '' : 'none'; });
        if (!more) {
            more = document.createElement('button'); more.id = 'tg-more'; more.type = 'button'; more.className = 'tg-more';
            more.onclick = () => { showAll = !showAll; compact(); };
            box.insertAdjacentElement('afterend', more);
        }
        more.textContent = showAll ? 'Свернуть' : `Показать все (${bs.length})`;
    }
    function init() { const box = $('filter-tags'); if (!box) return; new MutationObserver(compact).observe(box, { childList: true }); compact(); }
    if ($('filter-tags')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
} catch (err) { console.error('[MIRVEL] 54-tags.js', err); }
