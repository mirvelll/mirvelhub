/* =========================================================
   MIRVEL HUB — 85-reviews.js (v21.18)
   «Отзывы как в Steam» для игр: 👍 Рекомендую / 👎 Не рекомендую + короткий текст отзыва.
   Как оценивать игры — выбирается в «Настройки → Игры → Отзывы и оценки»:
     • 👍 Лайки (по умолчанию) — звёзды у игр не показываются (сами оценки в данных не трогаются);
     • ⭐ Звёзды — как раньше;
     • 👍⭐ Оба сразу.
   Данные (все поля необязательные, старые игры работают как раньше):
     game.rec = 1 | -1       — рекомендую / не рекомендую (нет поля = без оценки)
     game.review = 'текст'   — короткий отзыв (до 600 символов)
     game.recAt = timestamp  — когда последний раз менялся отзыв (для списка «Мои отзывы»)
     data.reviewsOn = false  — модуль выключен целиком (сайт как раньше, со звёздами)
     data.rvMode = 'thumbs' | 'stars' | 'both'
   Где видно: карточка игры, страница игры (кнопки 👍/👎 + поле отзыва), форма правки игры,
   меню по ПКМ на карточке, превью при наведении, строка фильтра «Отзывы» над списком игр,
   окно «📖 Мои отзывы», карточка статистики «Рекомендуют» вместо «Средняя оценка».
   Мелкие крючки в 16-games.js / 73-compact-ui.js / 77-fx.js вызывают window.mhRv и без модуля работают по-старому.
   Откат: убрать '85-reviews.js' из SCRIPTS (или выключить переключатель в настройках).
   ========================================================= */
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
        // одна строка с двумя крупными кнопками 👍 / 👎 (рисует showMenu в 73-compact-ui.js); повторный клик по активной снимает оценку
        return [{ rec: true, val: recOf(g), fn: v => setRec(g.id, v) }];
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
