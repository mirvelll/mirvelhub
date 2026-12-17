/* =========================================================
   MIRVEL HUB — 86-similar.js (v21.19)
   «🏷️ Теги и похожие игры» — как теги сообщества и блок «Похожие» в Steam, только по твоей библиотеке.
   • Теги игры: game.tags = ['RPG', 'Инди', …] (необязательное поле, до 15 штук по 24 символа).
     Ставятся на странице игры (чипы, ✕, быстрые подсказки) и в форме правки («Теги через запятую»).
   • Блок «Похожее в твоей библиотеке» на странице игры: считается на лету из общих тегов, разработчика,
     издателя, серии (по началу названия), коллекции, набора и платформы. Показывает причину сходства; клик открывает игру.
   • Облако популярных тегов над списком игр: размер = сколько игр с тегом; клик включает фильтр (можно несколько
     тегов — игра должна иметь все). Теги ищутся и в строке поиска «Игр». Фильтр помнится только до перезагрузки.
   Ничего, кроме game.tags, не хранится. data.similarOn === false — модуль выключен («Настройки → Игры → Теги и похожие»).
   Крючки window.mhSim стоят в 16-games.js (фильтр, поиск, страница игры); без модуля сайт работает как раньше.
   Откат: убрать '86-similar.js' из SCRIPTS.
   ========================================================= */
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
