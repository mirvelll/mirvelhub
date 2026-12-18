/* =========================================================
   MIRVEL HUB — 84-activity.js (v21.17)
   «🕒 Лента активности» на главной — как лента в Steam: что и когда происходило в хабе.
   Ничего не хранится: лента собирается на лету из уже существующих данных —
     • добавил CD / винил / игру / вещь / желаемое — по id записи (id = момент добавления; «Желаемое → Куплено» = «Купил»);
     • прошёл игру — game.finishedAt (статус «Пройдено»);
     • получил ачивку — data.achievementDates (+ название из ACHIEVEMENTS_LIST, у ступеней — «Название — Lvl N»);
     • ачивки в играх — game.achList[].ts, по одной строке на игру за день («+3 ачивки в «Игра»»).
   Скрытые игры (hidden) в ленту не попадают.
   Фильтр по типу — кнопки над лентой (выбор помнится в localStorage 'mh_act_f'); «Показать ещё» подгружает дальше.
   Клик по событию открывает нужный раздел.
   Единственное сохраняемое поле: data.activityOn — false выключает ленту («Настройки → Внешний вид → Лента активности»); по умолчанию включена.
   Блок — обычный ребёнок #home под «Целями на год»: выключается в «Настройки: Главная», двигается в «Раскладке главной» (ключ 'activity').
   Откат: убрать '84-activity.js' из SCRIPTS.
   ========================================================= */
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
        if (!b.isConnected || !($('home') && !$('home').classList.contains('hidden'))) return;      // скрытая страница не перерисовывается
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
