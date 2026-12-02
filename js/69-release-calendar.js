/* =========================================================
   MIRVEL HUB — 69-release-calendar.js (подключается последним)
   «Календарь релизов» в разделе «Желаемое»:
   • кнопка «📅 Календарь» в шапке → панель над списком: месяц сеткой (◀ ▶, «Сегодня»), фильтр по платформе/категории,
     список «Ближайшие» и «Уже вышли»; клик по дню показывает записи этого дня; клик по записи открывает её форму;
   • источник — поле releaseDate ('ГГГГ-ММ-ДД') у позиций желаемого (сейчас оно есть у игр, см. 45-wishlist-games.js);
     у музыки и вещей такого поля нет — ничего не выдумываем, но если оно появится, подхватится само;
   • на главной — необязательный блок «🎁 Ближайший релиз» (его можно двигать/скрывать в «Перемещать блоки»).
   Ничего в данных не меняет и не пишет в позиции. Данные: data.rcPrefs = { on: true, home: true, open: false }.
   Выключается в Настройки → «Интерфейс»: «Календарь релизов» и «Ближайший релиз на главной».
   Откат: убрать '69-release-calendar.js' из списка в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const commit = () => { try { persistData(); } catch (_) {} };
    const prefs = () => {
        const p = (typeof data !== 'undefined' && data) ? (data.rcPrefs && typeof data.rcPrefs === 'object' ? data.rcPrefs : (data.rcPrefs = {})) : {};
        if (typeof p.on !== 'boolean') p.on = true;
        if (typeof p.home !== 'boolean') p.home = true;
        if (typeof p.open !== 'boolean') p.open = false;
        return p;
    };
    const lang = () => { try { return data.lang || 'ru'; } catch (_) { return 'ru'; } };
    const LOC = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const loc = () => LOC[lang()] || 'ru-RU';
    const wl = () => (typeof data !== 'undefined' && data && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const CAT = { cd: '💿 CD', vinyl: '💽 Винил', games: '🎮 Игры', clothing: '👕 Одежда', gear: '🔌 Техника', collectible: '🗿 Коллекционки', event: '🎟 Концерты', book: '📚 Книги', other: '🎁 Другое' };
    const catOf = i => { try { return typeof wishCat === 'function' ? wishCat(i) : (i.category || 'other'); } catch (_) { return i.category || 'other'; } };
    const groupOf = i => i.platform ? String(i.platform) : (CAT[catOf(i)] || CAT.other);
    const logo = n => { try { return window.mhPlatLogo ? window.mhPlatLogo.svg(n, 14) : ''; } catch (_) { return ''; } };

    const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
    const today0 = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
    const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const parse = s => {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
        if (!m) return null;
        const d = new Date(+m[1], +m[2] - 1, +m[3]); d.setHours(0, 0, 0, 0);
        return isNaN(d) ? null : d;
    };
    function entries() {
        const t = today0().getTime();
        return wl().map(i => {
            const d = parse(i.releaseDate); if (!d) return null;
            return { i, d, key: ymd(d), days: Math.round((d.getTime() - t) / 864e5), grp: groupOf(i) };
        }).filter(Boolean).sort((a, b) => a.d - b.d || String(a.i.title).localeCompare(String(b.i.title)));
    }

    let view = (() => { const t = today0(); return new Date(t.getFullYear(), t.getMonth(), 1); })();
    let fGrp = '', selDay = '';

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #rc-btn{background:rgba(34,211,238,.14);color:#a5f3fc;border:1px solid rgba(34,211,238,.4)}
    #rc-btn.is-on{background:rgba(34,211,238,.32);color:#fff}
    #rc-panel{margin:0 0 22px;padding:16px 18px;border-radius:24px;background:linear-gradient(160deg,rgba(34,211,238,.09),rgba(139,92,246,.06));border:1px solid rgba(255,255,255,.08)}
    #rc-panel.hidden{display:none}
    .rc-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
    .rc-head h3{flex:1;min-width:140px;font-size:1.15rem;font-weight:900;color:#fff}
    .rc-nav{width:36px;height:36px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);color:#fff;font-weight:900;cursor:pointer}
    .rc-nav:hover{background:rgba(255,255,255,.16)}
    .rc-today{height:36px;padding:0 14px;border-radius:12px;font-size:12px;font-weight:800;color:#e5e7eb;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);cursor:pointer}
    .rc-today:hover{background:rgba(255,255,255,.16)}
    .rc-chips{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px}
    .rc-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;transition:all .2s}
    .rc-chip:hover{color:#fff;background:rgba(255,255,255,.1)}
    .rc-chip.is-on{color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.85);background:rgba(var(--theme-rgb,139,92,246),.28)}
    .rc-chip i{font-style:normal;opacity:.7}
    .rc-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
    .rc-dow{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#6b7280;text-align:center;padding:2px 0 4px}
    .rc-cell{position:relative;aspect-ratio:7/4;min-height:44px;border-radius:12px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.05);padding:4px 5px;font-size:11px;font-weight:700;color:#9ca3af;text-align:left;overflow:hidden;cursor:default}
    .rc-cell.is-out{opacity:.35}
    .rc-cell.is-today{border-color:rgba(var(--theme-rgb,139,92,246),.9);color:#fff}
    .rc-cell.has{cursor:pointer;color:#fff;background:rgba(var(--theme-rgb,139,92,246),.16);border-color:rgba(var(--theme-rgb,139,92,246),.4)}
    .rc-cell.has:hover{background:rgba(var(--theme-rgb,139,92,246),.3)}
    .rc-cell.is-sel{outline:2px solid #22d3ee;outline-offset:-2px}
    .rc-cell.is-past.has{background:rgba(52,211,153,.12);border-color:rgba(52,211,153,.35)}
    .rc-cell img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.38;z-index:0}
    .rc-cell > span,.rc-cell > b{position:relative;z-index:1}
    .rc-cell b{position:absolute;right:5px;bottom:3px;font-size:10px;background:rgba(0,0,0,.65);border-radius:999px;padding:0 6px;color:#fff}
    .rc-sec{display:flex;align-items:center;gap:10px;margin:16px 0 8px;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280}
    .rc-sec button{font-size:11px;letter-spacing:0;text-transform:none;color:#22d3ee;cursor:pointer;font-weight:700}
    .rc-list{display:flex;flex-direction:column;gap:8px}
    .rc-row{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07);cursor:pointer;text-align:left;width:100%;transition:background .2s,border-color .2s}
    .rc-row:hover{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.18)}
    .rc-ph{flex:0 0 auto;width:46px;height:46px;border-radius:10px;background:rgba(255,255,255,.06) center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden}
    .rc-ph img{width:100%;height:100%;object-fit:cover}
    .rc-info{flex:1;min-width:0}
    .rc-info b{display:block;font-size:13px;font-weight:800;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .rc-info small{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:11px;color:#9ca3af;overflow:hidden;white-space:nowrap}
    .rc-when{flex:0 0 auto;text-align:right;font-size:11px;color:#9ca3af;line-height:1.3}
    .rc-when strong{display:block;font-size:13px;color:#67e8f9;font-weight:900}
    .rc-when strong.is-out{color:#6ee7b7}
    .rc-empty{padding:14px;border-radius:16px;border:1px dashed rgba(255,255,255,.14);color:#9ca3af;font-size:13px;text-align:center}
    #home-release{cursor:pointer}
    #home-release.hidden{display:none}
    #home-release .hr-in{display:flex;align-items:center;gap:14px}
    #home-release .rc-ph{width:64px;height:64px;border-radius:14px}
    #home-release .hr-k{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280}
    #home-release .hr-t{font-size:1.05rem;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #home-release .hr-d{font-size:12px;color:#9ca3af;margin-top:2px}
    #home-release .hr-n{margin-left:auto;text-align:right;font-weight:900;color:#67e8f9;font-size:1.4rem;line-height:1}
    #home-release .hr-n small{display:block;font-size:10px;color:#9ca3af;font-weight:700;margin-top:3px}
    @media (max-width:640px){.rc-cell{aspect-ratio:1/1;min-height:38px;border-radius:9px;font-size:10px}#rc-panel{padding:12px}}
    `;
    document.head.appendChild(css);

    /* ---------- разметка ---------- */
    const fmtLong = d => d.toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
    const ph = i => i.img ? `<span class="rc-ph"><img src="${E(i.img)}" alt="" loading="lazy"></span>` : `<span class="rc-ph">${i.category === 'games' ? '🎮' : '🎁'}</span>`;
    function when(e) {
        if (e.days > 1) return `<strong><span>${e.days}</span> <span>дн.</span></strong><span>${E(fmtLong(e.d))}</span>`;
        if (e.days === 1) return `<strong>Завтра</strong><span>${E(fmtLong(e.d))}</span>`;
        if (e.days === 0) return `<strong class="is-out">Вышло!</strong><span>Сегодня</span>`;
        return `<strong class="is-out">Вышло!</strong><span>${E(fmtLong(e.d))}</span>`;
    }
    function row(e) {
        const sub = [e.i.platform ? `${logo(e.i.platform)}<span>${E(e.i.platform)}</span>` : `<span>${E(e.grp)}</span>`];
        return `<button type="button" class="rc-row" data-rc-open="${E(e.i.id)}">${ph(e.i)}<span class="rc-info"><b>${E(e.i.title)}</b><small>${sub.join('')}</small></span><span class="rc-when">${when(e)}</span></button>`;
    }

    function paint() {
        const p = $('rc-panel'); if (!p || p.classList.contains('hidden')) return;
        const all = entries();
        const groups = {}; all.forEach(e => { groups[e.grp] = (groups[e.grp] || 0) + 1; });
        const gk = Object.keys(groups).sort((a, b) => groups[b] - groups[a]);
        if (fGrp && !groups[fGrp]) fGrp = '';
        const list = all.filter(e => !fGrp || e.grp === fGrp);

        const y = view.getFullYear(), m = view.getMonth();
        const first = new Date(y, m, 1), startOff = (first.getDay() + 6) % 7;      // неделя с понедельника
        const dim = new Date(y, m + 1, 0).getDate();
        const byDay = {}; list.forEach(e => { (byDay[e.key] = byDay[e.key] || []).push(e); });
        const tKey = ymd(today0());
        const dow = [];
        for (let k = 0; k < 7; k++) dow.push(new Date(2024, 0, 1 + k).toLocaleDateString(loc(), { weekday: 'short' }));
        let cells = '';
        const total = Math.ceil((startOff + dim) / 7) * 7;
        for (let c = 0; c < total; c++) {
            const d = new Date(y, m, 1 - startOff + c), key = ymd(d), es = byDay[key] || [];
            const cls = ['rc-cell'];
            if (d.getMonth() !== m) cls.push('is-out');
            if (key === tKey) cls.push('is-today');
            if (es.length) { cls.push('has'); if (d < today0() || key === tKey) cls.push('is-past'); }
            if (key === selDay) cls.push('is-sel');
            const img = es.find(e => e.i.img);
            cells += `<div class="${cls.join(' ')}"${es.length ? ` data-rc-day="${key}" role="button" tabindex="0" title="${E(es.map(e => e.i.title).join(', '))}"` : ''}>${img ? `<img src="${E(img.i.img)}" alt="" loading="lazy">` : ''}<span>${d.getDate()}</span>${es.length > 1 ? `<b>${es.length}</b>` : ''}</div>`;
        }

        let body;
        if (selDay) {
            const es = byDay[selDay] || [];
            body = `<div class="rc-sec"><span>${E(fmtLong(parse(selDay)))}</span><button type="button" data-rc-clear="1">Показать все</button></div>
                <div class="rc-list">${es.length ? es.map(row).join('') : ''}</div>`;
        } else {
            const up = list.filter(e => e.days >= 0), past = list.filter(e => e.days < 0).reverse();
            body = `<div class="rc-sec"><span>Ближайшие</span></div>
                <div class="rc-list">${up.length ? up.slice(0, 10).map(row).join('') : `<div class="rc-empty">${all.length ? 'Впереди релизов нет' : 'Пока нет позиций с датой выхода — укажи «Дату выхода» у игры в желаемом'}</div>`}</div>
                ${past.length ? `<div class="rc-sec"><span>Уже вышли</span></div><div class="rc-list">${past.slice(0, 6).map(row).join('')}</div>` : ''}`;
        }

        p.innerHTML = `
            <div class="rc-head">
                <button type="button" class="rc-nav" data-rc-nav="-1" aria-label="◀">◀</button>
                <h3>${E(cap(view.toLocaleDateString(loc(), { month: 'long', year: 'numeric' }).replace(/\s?г\.$/, '')))}</h3>
                <button type="button" class="rc-today" data-rc-today="1">Сегодня</button>
                <button type="button" class="rc-nav" data-rc-nav="1" aria-label="▶">▶</button>
            </div>
            ${gk.length > 1 ? `<div class="rc-chips"><button type="button" class="rc-chip${fGrp ? '' : ' is-on'}" data-rc-g="">Все</button>${gk.map(g => `<button type="button" class="rc-chip${fGrp === g ? ' is-on' : ''}" data-rc-g="${E(g)}">${E(g)} <i>${groups[g]}</i></button>`).join('')}</div>` : ''}
            <div class="rc-grid">${dow.map(x => `<div class="rc-dow">${E(x)}</div>`).join('')}${cells}</div>
            ${body}`;
    }

    function openItem(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        try { window.openModal('wishlists', it.id); } catch (_) {}
    }

    function panel() {
        let p = $('rc-panel');
        const grid = $('wishlist-grid'); if (!grid) return null;
        if (!p) {
            p = document.createElement('div'); p.id = 'rc-panel'; p.className = 'hidden';
            const head = grid.closest('section') && grid.closest('section').firstElementChild;   // сразу под шапкой «Желаемого»
            if (head && head !== grid) head.insertAdjacentElement('afterend', p); else grid.insertAdjacentElement('beforebegin', p);
            p.addEventListener('click', e => {
                const t = e.target;
                const o = t.closest('[data-rc-open]'); if (o) { openItem(o.dataset.rcOpen); return; }
                const n = t.closest('[data-rc-nav]'); if (n) { view = new Date(view.getFullYear(), view.getMonth() + (+n.dataset.rcNav), 1); selDay = ''; paint(); return; }
                if (t.closest('[data-rc-today]')) { const d = today0(); view = new Date(d.getFullYear(), d.getMonth(), 1); selDay = ''; paint(); return; }
                const g = t.closest('[data-rc-g]'); if (g) { fGrp = g.dataset.rcG; selDay = ''; paint(); return; }
                if (t.closest('[data-rc-clear]')) { selDay = ''; paint(); return; }
                const dd = t.closest('[data-rc-day]'); if (dd) { selDay = selDay === dd.dataset.rcDay ? '' : dd.dataset.rcDay; paint(); }
            });
            p.addEventListener('keydown', e => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const dd = e.target.closest && e.target.closest('[data-rc-day]'); if (!dd) return;
                e.preventDefault(); selDay = selDay === dd.dataset.rcDay ? '' : dd.dataset.rcDay; paint();
            });
        }
        return p;
    }

    function setOpen(on) {
        const p = panel(); if (!p) return;
        prefs().open = !!on; commit();
        p.classList.toggle('hidden', !on || !prefs().on);
        const b = $('rc-btn'); if (b) { b.classList.toggle('is-on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
        if (on) {
            const e = entries().find(x => x.days >= 0);      // открываем на месяце ближайшего релиза
            if (e && !selDay) view = new Date(e.d.getFullYear(), e.d.getMonth(), 1);
            paint();
            try { p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
    }

    /* ---------- кнопка в шапке «Желаемого» ---------- */
    function mountBtn() {
        const on = prefs().on;
        let b = $('rc-btn');
        if (!on) { if (b) b.remove(); const p = $('rc-panel'); if (p) p.classList.add('hidden'); return; }
        if (b) return;
        const add = document.querySelector('#wishlists button[onclick*="openModal(\'wishlists\')"]');
        if (!add) return;
        b = document.createElement('button');
        b.id = 'rc-btn'; b.type = 'button'; b.className = add.className;
        b.textContent = '📅 Календарь';
        b.onclick = () => setOpen(!(prefs().open && !$('rc-panel').classList.contains('hidden')));
        add.insertAdjacentElement('beforebegin', b);
        if (add.parentElement) add.parentElement.style.flexWrap = 'wrap';      // на телефоне кнопки не должны уезжать за край
        if (prefs().open) setOpen(true);
    }

    /* ---------- блок «Ближайший релиз» на главной ---------- */
    function homeBlock() {
        const home = $('home'); if (!home) return;
        let el = $('home-release');
        const pr = prefs();
        const next = entries().find(e => e.days >= 0);
        if (!pr.on || !pr.home || !next) { if (el) el.classList.add('hidden'); return; }
        if (!el) {
            el = document.createElement('div');
            el.id = 'home-release'; el.className = 'glass p-5 rounded-3xl mb-10';
            const goal = $('home-goal');
            if (goal && goal.parentElement === home) goal.insertAdjacentElement('afterend', el);
            else { const spot = $('spot-section'); if (spot && spot.parentElement === home) spot.insertAdjacentElement('beforebegin', el); else home.appendChild(el); }
            el.addEventListener('click', () => {
                try { window.showPage('wishlists'); } catch (_) {}
                if (prefs().on) { const d = next && next.d; if (d) view = new Date(d.getFullYear(), d.getMonth(), 1); selDay = ''; fGrp = ''; setOpen(true); }
            });
        }
        el.classList.remove('hidden');
        const n = next.days;
        el.innerHTML = `<div class="hr-k">🎁 Ближайший релиз</div><div class="hr-in" style="margin-top:8px">${ph(next.i)}<div style="min-width:0"><div class="hr-t">${E(next.i.title)}</div><div class="hr-d">${E(next.i.platform || next.grp)} · ${E(fmtLong(next.d))}</div></div><div class="hr-n">${n === 0 ? '<span>Вышло!</span>' : n === 1 ? '<span>Завтра</span>' : `<span>${n}</span><small>дн.</small>`}</div></div>`;
    }

    /* ---------- настройки ---------- */
    function buildSettings() {
        const card = $('ui-custom-card');
        if (!card) return false;
        if ($('rc-on')) return true;
        const anchor = $('uc-reset');
        const mk = (id, title, sub, key) => {
            const lab = document.createElement('label');
            lab.className = 'uc-sw';
            lab.innerHTML = `<span>${title}<small>${sub}</small></span><input type="checkbox" id="${id}">`;
            if (anchor) anchor.insertAdjacentElement('beforebegin', lab); else card.appendChild(lab);
            const inp = $(id); inp.checked = prefs()[key];
            inp.addEventListener('change', () => { prefs()[key] = inp.checked; commit(); sync(); });
        };
        mk('rc-on', 'Календарь релизов', 'Кнопка «📅 Календарь» в «Желаемом»: месяц сеткой и список ближайших релизов', 'on');
        mk('rc-home', 'Ближайший релиз на главной', 'Небольшой блок с самым ближайшим релизом из желаемого', 'home');
        return true;
    }

    function sync() {
        try { mountBtn(); } catch (_) {}
        const p = $('rc-panel'); if (p && prefs().on && prefs().open) { p.classList.remove('hidden'); paint(); }
        try { homeBlock(); } catch (_) {}
    }

    /* блок главной учитывается в «Перемещать блоки» (60-home-layout.js читает его по id #home-release) */
    function init() {
        prefs(); panel(); sync();
        if (!buildSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (buildSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
        const grid = $('wishlist-grid');
        if (grid) {
            let t = 0;
            new MutationObserver(() => { clearTimeout(t); t = setTimeout(sync, 60); }).observe(grid, { childList: true });
        }
        document.addEventListener('mirvel-lang', () => setTimeout(sync, 0));
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
