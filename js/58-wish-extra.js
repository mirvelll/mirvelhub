/* =========================================================
   MIRVEL HUB — 58-wish-extra.js (подключается после 57-wish-budget.js)
   «Желаемое»:
   1) Группа «Исполнители»: в форме хотелки галочка «В группу исполнителей» + необязательная «подгруппа»
      (например MBTDF). Исполнитель берётся из поля «Исполнитель». Сама раскладка по группам — 56-wish-groups.js.
      Поля: wishInArtists (true), wishSub (строка).
   2) Категория «📀 Записать на CD» (id burn): альбомы, которые хочу записать на свой CD.
      Поля: wishFolder (путь к папке на ПК), wishTracks (треклист, по строке на трек), wishSource (источник),
      wishFmt (формат файлов), wishBurn (search | have | done — статус). Приоритет и заметка — обычные поля хотелки.
      Путь на карточке копируется кнопкой; треклист открывается по кнопке «🎼 N трек.».
   3) В окне исполнителя блок «Что у него в желаемом».
   Все поля необязательные: старые записи работают как раньше.
   Откат: убрать '58-wish-extra.js' из списка в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const wl = () => (typeof data !== 'undefined' && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const lc = s => String(s || '').trim().toLowerCase();
    const toast = (m, t) => { try { showToast(m, t || 'info'); } catch (_) {} };
    const INPUT = 'w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-purple-500/50 text-sm';
    const LABEL = 'text-[10px] text-gray-400 font-bold block uppercase tracking-wider';

    /* ---------- 1–2. Поля в форме ---------- */
    function ensureFields() {
        if ($('wx2-artist')) return;
        const anchor = $('wx-fields') || $('item-url');
        if (!anchor) return;
        const a = document.createElement('div');
        a.id = 'wx2-artist'; a.className = 'hidden space-y-2';
        a.innerHTML = `
            <label class="flex items-center gap-2 text-sm text-gray-200 cursor-pointer select-none">
                <input type="checkbox" id="wx2-inartists" class="w-4 h-4 accent-pink-500">
                <span>🧑‍🎤 В группу «Исполнители»</span>
            </label>
            <div id="wx2-subrow" class="hidden space-y-1">
                <input id="wx2-sub" maxlength="60" list="wx2-sublist" placeholder="Подгруппа внутри исполнителя (например: MBTDF). Пусто — по категории" aria-label="Подгруппа исполнителя" class="${INPUT}">
                <datalist id="wx2-sublist"></datalist>
                <p class="text-[10px] text-gray-500">Исполнитель берётся из поля «Исполнитель» выше.</p>
            </div>`;
        const b = document.createElement('div');
        b.id = 'wx2-burn'; b.className = 'hidden space-y-3';
        b.innerHTML = `
            <div class="${LABEL}">📀 Запись на свой CD</div>
            <input id="wx2-folder" maxlength="300" placeholder="Папка на ПК (например: D:\\Music\\Kanye West\\MBDTF)" aria-label="Папка на ПК" class="${INPUT}">
            <textarea id="wx2-tracks" rows="4" maxlength="6000" placeholder="Треклист — по строке на трек:&#10;1. Dark Fantasy 4:40&#10;2. Gorgeous 5:57" aria-label="Треклист" class="${INPUT}" style="resize:vertical"></textarea>
            <input id="wx2-source" maxlength="120" placeholder="Источник (магазин, торрент, Bandcamp, друг…)" aria-label="Источник" class="${INPUT}">
            <div class="grid grid-cols-2 gap-3">
                <select id="wx2-fmt" aria-label="Формат файлов" class="w-full bg-[#0d0d14] p-3 rounded-xl border border-white/10 text-gray-300 focus:outline-none focus:border-purple-500/50 text-sm">
                    <option value="">Формат файлов</option><option>FLAC</option><option>MP3 320</option><option>MP3</option><option>WAV</option><option>Другое</option>
                </select>
                <select id="wx2-status" aria-label="Статус" class="w-full bg-[#0d0d14] p-3 rounded-xl border border-white/10 text-gray-300 focus:outline-none focus:border-purple-500/50 text-sm">
                    <option value="">Статус</option><option value="search">🔎 Ищу</option><option value="have">📂 Файлы есть</option><option value="done">✅ Записано</option>
                </select>
            </div>`;
        anchor.insertAdjacentElement('afterend', a);
        a.insertAdjacentElement('afterend', b);
        $('wx2-inartists').addEventListener('change', syncFields);
    }
    function syncFields() {
        const a = $('wx2-artist'), b = $('wx2-burn'); if (!a || !b) return;
        const isWish = $('edit-type') && $('edit-type').value === 'wishlists';
        const cat = $('item-category') ? $('item-category').value : '';
        a.classList.toggle('hidden', !isWish || cat === 'games' || cat === 'book');
        b.classList.toggle('hidden', !isWish || cat !== 'burn');
        const on = $('wx2-inartists') && $('wx2-inartists').checked;
        $('wx2-subrow') && $('wx2-subrow').classList.toggle('hidden', !on);
        if (on) {
            const subs = [...new Set(wl().map(x => String(x.wishSub || '').trim()).filter(Boolean))];
            const dl = $('wx2-sublist'); if (dl) dl.innerHTML = subs.map(s => `<option value="${E(s)}">`).join('');
        }
    }
    function fill(it) {
        $('wx2-inartists').checked = !!(it && it.wishInArtists);
        $('wx2-sub').value = (it && it.wishSub) || '';
        $('wx2-folder').value = (it && it.wishFolder) || '';
        $('wx2-tracks').value = (it && it.wishTracks) || '';
        $('wx2-source').value = (it && it.wishSource) || '';
        $('wx2-fmt').value = (it && it.wishFmt) || '';
        $('wx2-status').value = (it && it.wishBurn) || '';
    }

    function init() {
        ensureFields();
        if (!$('wx2-artist')) return;
        const origOpen = window.openModal;
        if (typeof origOpen === 'function') window.openModal = function (type, id) {
            const r = origOpen.apply(this, arguments);
            try {
                const it = (type === 'wishlists' && id) ? wl().find(x => x.id === parseInt(id)) : null;
                fill(it); syncFields();
            } catch (e) { console.warn('[wish-extra]', e); }
            return r;
        };
        const origToggle = window.toggleCategoryFields;
        if (typeof origToggle === 'function') window.toggleCategoryFields = function () {
            const r = origToggle.apply(this, arguments);
            try { syncFields(); } catch (_) {}
            return r;
        };
        const origSave = window.saveItem;
        if (typeof origSave === 'function') window.saveItem = async function () {
            let f = null, idStr = '', before = null;
            try {
                if ($('edit-type').value === 'wishlists' && $('item-category').value !== 'games') {
                    const cat = $('item-category').value;
                    const artist = $('item-artist').value.trim();
                    let inA = $('wx2-inartists').checked;
                    if (inA && !artist) { toast('Чтобы положить в «Исполнители», впиши исполнителя', 'info'); inA = false; }
                    f = { wishInArtists: inA, wishSub: inA ? $('wx2-sub').value.trim().slice(0, 60) : '' };
                    if (cat === 'burn') {
                        f.wishFolder = $('wx2-folder').value.trim().slice(0, 300);
                        f.wishTracks = $('wx2-tracks').value.replace(/\r/g, '').trim().slice(0, 6000);
                        f.wishSource = $('wx2-source').value.trim().slice(0, 120);
                        f.wishFmt = $('wx2-fmt').value;
                        f.wishBurn = $('wx2-status').value;
                    }
                    idStr = $('edit-id').value;
                    before = new Set(wl().map(x => x.id));
                }
            } catch (_) {}
            const r = await origSave.apply(this, arguments);
            if (f) {
                const item = idStr ? wl().find(x => x.id === parseInt(idStr)) : wl().find(x => !before.has(x.id));
                if (item) {
                    Object.keys(f).forEach(k => { if (f[k]) item[k] = f[k]; else delete item[k]; });
                    try { persistData(); updateUI(); } catch (_) {}
                }
            }
            return r;
        };
    }

    /* ---------- Карточка: копирование пути, треклист ---------- */
    function copyText(txt, okMsg) {
        const done = () => toast(okMsg, 'success');
        const fallback = () => {
            try {
                const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
                document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove();
                ok ? done() : toast('Не удалось скопировать', 'error');
            } catch (_) { toast('Не удалось скопировать', 'error'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
    }
    let pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; } }
    function openTracks(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        closePop();
        pop = document.createElement('div');
        pop.className = 'wx2-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
        const lines = String(it.wishTracks || '').split('\n').map(s => s.trim()).filter(Boolean);
        pop.innerHTML = `<div class="wx2-pop-in glass">
            <h3>${E(it.artist ? it.artist + ' — ' : '')}${E(it.title)}</h3>
            <ol>${lines.map(s => `<li>${E(s.replace(/^\s*\d+\s*[.)\-]\s*/, ''))}</li>`).join('')}</ol>
            ${it.wishFolder ? `<p class="wx2-path">📁 ${E(it.wishFolder)}</p>` : ''}
            <div class="wx2-pop-acts"><button type="button" data-a="copy">📋 Скопировать треклист</button><button type="button" data-a="close">Закрыть</button></div>
        </div>`;
        pop.addEventListener('click', e => {
            if (e.target === pop) return closePop();
            const b = e.target.closest('button[data-a]'); if (!b) return;
            if (b.dataset.a === 'close') closePop();
            else copyText(lines.map((s, k) => `${k + 1}. ${s.replace(/^\s*\d+\s*[.)\-]\s*/, '')}`).join('\n'), 'Треклист скопирован 📋');
        });
        document.body.appendChild(pop);
        const cb = pop.querySelector('[data-a="close"]'); cb && cb.focus();
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) closePop(); });
    const grid = $('wishlist-grid');
    if (grid) grid.addEventListener('click', e => {
        const c = e.target.closest('[data-wl-copy]');
        if (c) { e.stopPropagation(); e.preventDefault(); copyText(c.dataset.wlCopy, 'Путь скопирован 📁'); return; }
        const t = e.target.closest('[data-wl-tracks]');
        if (t) { e.stopPropagation(); e.preventDefault(); openTracks(t.dataset.wlTracks); }
    }, true);

    /* ---------- 3. Окно исполнителя: «Что у него в желаемом» ---------- */
    const baseArtist = window.showArtistStats;
    if (typeof baseArtist === 'function') window.showArtistStats = function (name) {
        const r = baseArtist.apply(this, arguments);
        try { paintArtistWish(String(name || '')); } catch (e) { console.warn('[wish-extra] artist block:', e); }
        return r;
    };
    function paintArtistWish(name) {
        const list = $('artist-releases-list'); if (!list) return;
        const host = list.closest('.space-y-3') || list.parentElement;
        let box = $('artist-wish-box');
        if (!box) { box = document.createElement('div'); box.id = 'artist-wish-box'; box.className = 'space-y-3'; host.insertAdjacentElement('afterend', box); }
        const n = lc(name);
        const items = wl().filter(i => i.category !== 'games' && lc(i.artist) === n);
        const catOf = i => (typeof WISH_CATS !== 'undefined' && WISH_CATS.find(c => c.id === wishCat(i))) || { ico: '🎁', name: 'Другое' };
        const prioOf = i => (typeof WISH_PRIOS !== 'undefined' && WISH_PRIOS.find(p => p.v === i.priority)) || null;
        const sum = items.reduce((s, i) => s + (Number(i.price) || 0), 0);
        box.innerHTML = `<p class="text-gray-500 text-[10px] uppercase tracking-wider font-bold">🎁 Что у него в желаемом${items.length ? ` · ${items.length}${sum > 0 ? ' · ' + Math.round(sum).toLocaleString('ru-RU') + ' ₴' : ''}` : ''}</p>`
            + (items.length ? `<div class="space-y-2 pr-1">${items.sort((a, b) => (typeof wishPrioRank === 'function' ? wishPrioRank(a) - wishPrioRank(b) : 0)).map(i => {
                const c = catOf(i), p = prioOf(i);
                return `<button type="button" data-aw="${E(i.id)}" class="aw-row">
                    <span class="aw-t">${c.ico} ${E(i.title)}${i.wishSub ? ` <i>· ${E(i.wishSub)}</i>` : ''}</span>
                    ${p ? `<span class="aw-p" style="--pc:${p.hex}">${p.ico}</span>` : ''}
                    <span class="aw-s">${(Number(i.price) || 0) > 0 ? Math.round(Number(i.price)).toLocaleString('ru-RU') + ' ₴' : E(c.name)}</span></button>`;
            }).join('')}</div>` : `<p class="text-gray-500 text-xs italic">Пока ничего</p>`)
            + `<button type="button" data-aw-add class="aw-add">＋ Добавить в желаемое</button>`;
        box.onclick = e => {
            if (e.target.closest('[data-aw-add]')) {
                try { closeModal('artist-stats-modal'); } catch (_) {}
                if (typeof showPage === 'function') showPage('wishlists');
                window.openModal('wishlists');
                $('item-artist').value = name;
                try { window.toggleCategoryFields(); } catch (_) {}
                return;
            }
            if (e.target.closest('[data-aw]')) {
                try { closeModal('artist-stats-modal'); } catch (_) {}
                if (typeof showPage === 'function') showPage('wishlists');
            }
        };
    }

    if ($('modal')) init(); else document.addEventListener('DOMContentLoaded', init);
})();
