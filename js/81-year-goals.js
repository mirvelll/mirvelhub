/* =========================================================
   MIRVEL HUB — 81-year-goals.js (v21.08)
   «🗓️ Цели на год» на главной (под блоком «🎯 Цели» — тот про ачивки дня и игру месяца, его не трогаем).
   Хранение: data.yearGoals = { '2026': [ { id, k, n, label?, cur?, doneAt? } ] }  (всё необязательное; нет записи — блока с целями нет)
   Виды цели (k):
     games_done — пройти N игр      (считаются игры со статусом «Пройдено» и датой прохождения в этом году)
     games_buy  — купить N игр      ┐
     vinyl_buy  — купить N винилов  ├ считаются по дате ДОБАВЛЕНИЯ на сайт (id записи = момент добавления;
     cd_buy     — купить N CD       ┘ «Желаемое → Куплено» тоже создаёт новую запись и идёт в зачёт)
     custom     — своя цель со счётчиком + / −  (label, cur)
   «В графике / отстаёшь / опережаешь» — сравнение с равномерным темпом на сегодняшний день года.
   Блок — обычный ребёнок #home, его можно двигать в «Раскладке главной» (ключ 'ygoals').
   Откат: убрать '81-year-goals.js' из SCRIPTS.
   ========================================================= */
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
        if (!b.isConnected || !($('home') && !$('home').classList.contains('hidden'))) return;      // скрытая страница не перерисовывается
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
