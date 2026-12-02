/* =========================================================
   MIRVEL HUB — 70-print-catalog.js (подключается последним)
   «🖨 Печать / PDF»: аккуратный каталог коллекции для печати или сохранения в PDF.
   • кнопка в Настройки (отдельная карточка «🖨 Печать / PDF») и «🖨 Печать» на страницах CD / Винил / Игры (рядом с «Поделиться»);
   • окно настройки: разделы (CD / Винил / Игры / Вещи / Желаемое), поля (обложка, артист, название, год, платформа, состояние, цена, заметки),
     сортировка, вид — компактный (таблица) или подробный (карточки);
   • печатная вёрстка: светлый фон, без меню и анимаций, шапка таблицы повторяется на каждой странице, записи не рвутся между страницами,
     внизу итог по разделам и общий (количество + сумма, если включена цена);
   • берёт ВСЮ коллекцию из данных, а не то, что показано на экране (подгрузка порциями, поиск и фильтры не мешают); скрытые игры не печатаются;
   • печать через window.print() — в PDF сохраняется средствами браузера («Сохранить как PDF»);
   • ничего в данных не меняет; запоминает только последний выбор: data.printPrefs.
   Тумблер не нужен — функция работает только по кнопке. Правила печати действуют лишь пока на body стоит класс mh-printing.
   Откат: убрать '70-print-catalog.js' из списка в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const commit = () => { try { persistData(); } catch (_) {} };

    const SECTIONS = [['cds', '💿 CD'], ['vinyls', '💽 Винил'], ['games', '🎮 Игры'], ['stuff', '📦 Вещи'], ['wishlists', '🎁 Желаемое']];
    const FIELDS = [['cover', 'Обложка'], ['artist', 'Артист / автор'], ['title', 'Название'], ['year', 'Год'], ['platform', 'Платформа'], ['condition', 'Состояние'], ['price', 'Цена'], ['note', 'Заметки']];
    const SORTS = [['title', 'По названию'], ['artist', 'По артисту'], ['price', 'Сначала дорогие'], ['year', 'По году'], ['added', 'По дате добавления'], ['site', 'Как на сайте']];
    const DEF = { sections: ['cds', 'vinyls', 'games', 'stuff'], fields: ['cover', 'artist', 'title', 'year', 'platform', 'condition', 'price'], sort: 'title', view: 'compact' };

    const prefs = () => {
        const d = (typeof data !== 'undefined' && data) ? data : {};
        let p = d.printPrefs;
        if (!p || typeof p !== 'object' || Array.isArray(p)) p = d.printPrefs = {};
        if (!Array.isArray(p.sections)) p.sections = DEF.sections.slice();
        if (!Array.isArray(p.fields)) p.fields = DEF.fields.slice();
        if (!SORTS.some(s => s[0] === p.sort)) p.sort = DEF.sort;
        if (p.view !== 'compact' && p.view !== 'detailed') p.view = DEF.view;
        return p;
    };
    const lang = () => { try { return data.lang || 'ru'; } catch (_) { return 'ru'; } };
    const LOC = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const num = v => Number(v) || 0;

    /* ---------- данные (вся коллекция) ---------- */
    function listOf(key) {
        if (key === 'games') {
            let all = [];
            try { all = typeof window.mhAllGames === 'function' ? window.mhAllGames() : (data.games || []); } catch (_) { all = data.games || []; }
            return (all || []).filter(g => g && !g.hidden);
        }
        return Array.isArray(data[key]) ? data[key].filter(Boolean) : [];
    }
    function priceTxt(i) {
        try { if (typeof fmtPrice === 'function') return String(fmtPrice(i)).replace(/<[^>]*>/g, ''); } catch (_) {}
        return num(i.price) + ' ₴';
    }
    const sortFn = mode => {
        const cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'ru', { sensitivity: 'base', numeric: true });
        switch (mode) {
            case 'artist': return (a, b) => cmp(a.artist || a.brand || a.developer, b.artist || b.brand || b.developer) || cmp(a.title, b.title);
            case 'price': return (a, b) => num(b.price) - num(a.price) || cmp(a.title, b.title);
            case 'year': return (a, b) => num(a.year) - num(b.year) || cmp(a.title, b.title);
            case 'added': return (a, b) => num(b.id) - num(a.id);
            case 'site': return null;
            default: return (a, b) => cmp(a.title, b.title);
        }
    };
    function build(key, i, f, sec) {
        const who = key === 'games' ? (i.developer || '') : key === 'stuff' ? (i.brand || i.artist || '') : (i.artist || '');
        const cond = [i.condition, key === 'games' && i.edition ? i.edition : '', (key === 'cds' || key === 'vinyls') && i.formatDetails ? i.formatDetails : ''].filter(Boolean).join(' · ');
        return {
            cover: f.cover && i.img && /^(data:image|https?:|blob:)/.test(String(i.img)) ? String(i.img) : '',
            artist: who, title: i.title || '—', year: i.year || '',
            platform: key === 'games' ? (i.platform || '') : '',
            condition: cond, price: priceTxt(i), pnum: num(i.price), note: String(i.note || '').replace(/\s+/g, ' ').trim()
        };
    }

    /* ---------- печатная вёрстка ---------- */
    const COL = { cover: '', artist: 'Артист / автор', title: 'Название', year: 'Год', platform: 'Платформа', condition: 'Состояние', price: 'Цена', note: 'Заметки' };
    function render(p) {
        const f = {}; p.fields.forEach(k => { f[k] = true; });
        const cols = FIELDS.map(x => x[0]).filter(k => f[k] && k !== 'cover');
        const fmt = n => Math.round(n * 100) / 100;
        const sortF = sortFn(p.sort);
        let totalN = 0, totalS = 0, out = '';
        const sums = [];
        SECTIONS.filter(s => p.sections.includes(s[0])).forEach(([key, label]) => {
            let items = listOf(key).slice();
            if (sortF) items.sort(sortF);
            if (!items.length) return;
            const rows = items.map(i => build(key, i, f, key));
            const sum = rows.reduce((s, r) => s + r.pnum, 0);
            totalN += rows.length; totalS += sum; sums.push([label, rows.length, sum]);
            const head = `<h2 class="pc-h"><span>${E(label)}</span><small><span>${rows.length}</span>${f.price ? ` · <span>${fmt(sum)}</span> <span>₴</span>` : ''}</small></h2>`;
            if (p.view === 'detailed') {
                out += `<section class="pc-sec">${head}<div class="pc-cards">${rows.map(r => `
                    <div class="pc-card">${f.cover ? `<div class="pc-cv">${r.cover ? `<img src="${E(r.cover)}" alt="">` : ''}</div>` : ''}
                    <div class="pc-tx"><b>${E(r.title)}</b>
                    ${f.artist && r.artist ? `<div>${E(r.artist)}</div>` : ''}
                    <div class="pc-m">${[f.year && r.year ? E(r.year) : '', f.platform && r.platform ? E(r.platform) : '', f.condition && r.condition ? E(r.condition) : ''].filter(Boolean).join(' · ')}</div>
                    ${f.price ? `<div class="pc-p">${E(r.price)}</div>` : ''}
                    ${f.note && r.note ? `<div class="pc-n">${E(r.note.length > 400 ? r.note.slice(0, 400) + '…' : r.note)}</div>` : ''}</div></div>`).join('')}</div></section>`;
            } else {
                out += `<section class="pc-sec">${head}<table class="pc-t"><thead><tr>${f.cover ? '<th class="c"></th>' : ''}${cols.map(k => `<th class="k-${k}">${E(COL[k])}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
                    `<tr>${f.cover ? `<td class="c">${r.cover ? `<img src="${E(r.cover)}" alt="">` : ''}</td>` : ''}${cols.map(k => `<td class="k-${k}">${E(k === 'note' && r.note.length > 200 ? r.note.slice(0, 200) + '…' : r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
            }
        });
        const date = new Date().toLocaleDateString(LOC[lang()] || 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
        const foot = sums.length ? `<section class="pc-sum"><h2 class="pc-h"><span>Итого</span></h2>
            ${sums.map(s => `<div class="pc-sr"><span>${E(s[0])}</span><span><span>${s[1]}</span>${f.price ? ` · <span>${fmt(s[2])}</span> <span>₴</span>` : ''}</span></div>`).join('')}
            <div class="pc-sr pc-tot"><span>Всего</span><span><span>${totalN}</span>${f.price ? ` · <span>${fmt(totalS)}</span> <span>₴</span>` : ''}</span></div></section>` : '';
        return { html: `<header class="pc-top"><h1>MIRVEL HUB</h1><div>${E(date)}</div></header>${out || '<p class="pc-empty">Нечего печатать — выбранные разделы пусты</p>'}${foot}`, count: totalN };
    }

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    #pc-modal{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.7);backdrop-filter:blur(6px)}
    #pc-modal.hidden{display:none}
    #pc-modal .pc-box{width:100%;max-width:560px;max-height:92vh;overflow:auto;background:#0f0f19;border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:22px;color:#e5e7eb}
    #pc-modal h3{font-size:1.25rem;font-weight:900;color:#fff;display:flex;justify-content:space-between;align-items:center;margin:0 0 4px}
    #pc-modal h3 button{color:#9ca3af;font-size:16px;padding:4px 8px;cursor:pointer}
    #pc-modal .pc-s{font-size:12px;color:#6b7280;margin:0 0 14px}
    #pc-modal .pc-l{font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#6b7280;margin:14px 0 7px}
    #pc-modal .pc-chips{display:flex;flex-wrap:wrap;gap:7px}
    #pc-modal .pc-chips label{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;font-size:13px;font-weight:700;color:#9ca3af;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;user-select:none}
    #pc-modal .pc-chips input{display:none}
    #pc-modal .pc-chips label:has(input:checked){color:#fff;border-color:rgba(var(--theme-rgb,139,92,246),.85);background:rgba(var(--theme-rgb,139,92,246),.28)}
    #pc-modal select{width:100%;background:#0d0d14;color:#d1d5db;border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:11px 12px;font-size:14px}
    #pc-modal .pc-act{display:flex;gap:10px;margin-top:20px}
    #pc-modal .pc-act button{flex:1;padding:13px;border-radius:14px;font-weight:800;font-size:14px;cursor:pointer}
    #pc-modal .pc-go{background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff}
    #pc-modal .pc-cancel{background:rgba(255,255,255,.08);color:#e5e7eb}
    #pc-modal .pc-info{margin-top:10px;font-size:12px;color:#9ca3af;min-height:16px}
    .pc-open-btn{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;padding:12px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer}
    .pc-open-btn:hover{background:rgba(255,255,255,.1)}
    #mh-print-root{display:none}

    /* печать: всё, кроме каталога, прячется; действует только пока идёт печать каталога */
    body.mh-printing > *:not(#mh-print-root){display:none!important}
    body.mh-printing #mh-print-root{display:block!important}
    body.mh-printing{background:#fff!important;color:#111!important;overflow:visible!important;height:auto!important}
    html:has(body.mh-printing){background:#fff!important;height:auto!important;overflow:visible!important}
    body.mh-printing::before,body.mh-printing::after,html:has(body.mh-printing)::before,html:has(body.mh-printing)::after{display:none!important;content:none!important}
    @page{margin:12mm;background:#fff}
    #mh-print-root{font-family:Arial,"Helvetica Neue",sans-serif;font-size:11px;line-height:1.35;color:#111;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    #mh-print-root *{animation:none!important;transition:none!important;box-shadow:none!important;text-shadow:none!important;color:inherit}
    #mh-print-root .pc-top{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:12px}
    #mh-print-root .pc-top h1{font-size:20px;font-weight:900;letter-spacing:.06em;margin:0}
    #mh-print-root .pc-h{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:800;margin:16px 0 6px;padding-bottom:3px;border-bottom:1px solid #999;break-after:avoid;page-break-after:avoid}
    #mh-print-root .pc-h small{font-size:11px;font-weight:600;color:#444}
    #mh-print-root .pc-t{width:100%;border-collapse:collapse;table-layout:auto}
    #mh-print-root .pc-t thead{display:table-header-group}
    #mh-print-root .pc-t th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #666;padding:3px 6px}
    #mh-print-root .pc-t td{padding:3px 6px;border-bottom:1px solid #ddd;vertical-align:middle}
    #mh-print-root .pc-t tr{break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-t .c{width:34px;padding:2px 6px 2px 0}
    #mh-print-root .pc-t .c img{display:block;width:30px;height:30px;object-fit:cover;border-radius:3px}
    #mh-print-root .pc-t .k-title{font-weight:700}
    #mh-print-root .pc-t .k-year{width:38px}
    #mh-print-root .pc-t .k-price{white-space:nowrap;text-align:right}
    #mh-print-root .pc-t th.k-price{text-align:right}
    #mh-print-root .pc-t .k-note{color:#444;font-size:10px}
    #mh-print-root .pc-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
    #mh-print-root .pc-card{display:flex;gap:10px;border:1px solid #ccc;border-radius:6px;padding:7px;break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-cv{flex:0 0 auto;width:66px;height:66px;background:#eee;border-radius:4px;overflow:hidden}
    #mh-print-root .pc-cv img{display:block;width:100%;height:100%;object-fit:cover}
    #mh-print-root .pc-tx{min-width:0;flex:1}
    #mh-print-root .pc-tx b{font-size:12px;font-weight:800}
    #mh-print-root .pc-m{color:#444;font-size:10px}
    #mh-print-root .pc-p{font-weight:800;margin-top:2px}
    #mh-print-root .pc-n{color:#444;font-size:10px;margin-top:3px;font-style:italic}
    #mh-print-root .pc-sum{margin-top:22px;break-inside:avoid;page-break-inside:avoid}
    #mh-print-root .pc-sr{display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dotted #bbb}
    #mh-print-root .pc-tot{font-weight:900;font-size:13px;border-bottom:0;border-top:2px solid #111;margin-top:4px;padding-top:5px}
    #mh-print-root .pc-empty{padding:30px;text-align:center;color:#666}
    `;
    document.head.appendChild(css);

    /* ---------- окно настройки ---------- */
    function ensureModal() {
        let m = $('pc-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'pc-modal'; m.className = 'hidden';
        m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="pc-box">
            <h3><span>🖨 Печать / PDF</span><button type="button" data-pc="close" aria-label="Закрыть">✕</button></h3>
            <p class="pc-s">Каталог коллекции для печати. Чтобы получить PDF, в окне печати выбери «Сохранить как PDF».</p>
            <div class="pc-l">Разделы</div><div class="pc-chips" id="pc-secs"></div>
            <div class="pc-l">Поля</div><div class="pc-chips" id="pc-flds"></div>
            <div class="pc-l">Сортировка</div><select id="pc-sort"></select>
            <div class="pc-l">Вид</div><select id="pc-view"><option value="compact">Компактный (таблица)</option><option value="detailed">Подробный (карточки)</option></select>
            <div class="pc-info" id="pc-info"></div>
            <div class="pc-act"><button type="button" class="pc-cancel" data-pc="close">Отмена</button><button type="button" class="pc-go" data-pc="go">🖨 Печать / PDF</button></div>
        </div>`;
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) close(); });
        m.addEventListener('click', e => {
            const b = e.target.closest('[data-pc]'); if (!b) return;
            if (b.dataset.pc === 'close') close(); else if (b.dataset.pc === 'go') go();
        });
        m.addEventListener('change', () => { read(); info(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.classList.contains('hidden')) close(); });
        return m;
    }
    function fill(preKey) {
        const p = prefs();
        if (preKey && !p.sections.includes(preKey)) p.sections = p.sections.concat(preKey);
        $('pc-secs').innerHTML = SECTIONS.map(s => `<label><input type="checkbox" data-s="${s[0]}"${p.sections.includes(s[0]) ? ' checked' : ''}>${E(s[1])}</label>`).join('');
        $('pc-flds').innerHTML = FIELDS.map(s => `<label><input type="checkbox" data-f="${s[0]}"${p.fields.includes(s[0]) ? ' checked' : ''}>${E(s[1])}</label>`).join('');
        $('pc-sort').innerHTML = SORTS.map(s => `<option value="${s[0]}"${p.sort === s[0] ? ' selected' : ''}>${E(s[1])}</option>`).join('');
        $('pc-view').value = p.view;
        info();
    }
    function read() {
        const p = prefs();
        p.sections = Array.from(document.querySelectorAll('#pc-secs input:checked')).map(x => x.dataset.s);
        p.fields = Array.from(document.querySelectorAll('#pc-flds input:checked')).map(x => x.dataset.f);
        p.sort = $('pc-sort').value; p.view = $('pc-view').value;
        commit();
        return p;
    }
    function info() {
        const p = prefs(); let n = 0;
        p.sections.forEach(k => { n += listOf(k).length; });
        const el = $('pc-info'); if (el) el.innerHTML = `<span>Записей в печати:</span> <b>${n}</b>`;
    }
    function open(preKey) {
        const m = ensureModal(); prefs(); fill(preKey);
        m.classList.remove('hidden');
    }
    function close() { const m = $('pc-modal'); if (m) m.classList.add('hidden'); }

    /* ---------- печать ---------- */
    let printing = false;
    function go() {
        if (printing) return;
        const p = read();
        if (!p.sections.length) { try { showToast('Выбери хотя бы один раздел'); } catch (_) {} return; }
        const r = render(p);
        if (!r.count) { try { showToast('Нечего печатать — выбранные разделы пусты'); } catch (_) {} return; }
        close();
        let root = $('mh-print-root'); if (root) root.remove();
        root = document.createElement('div'); root.id = 'mh-print-root'; root.innerHTML = r.html;
        document.body.appendChild(root);
        printing = true;
        const done = () => {
            window.removeEventListener('afterprint', done);
            document.body.classList.remove('mh-printing');
            const x = $('mh-print-root'); if (x) x.remove();
            printing = false;
        };
        window.addEventListener('afterprint', done);
        const imgs = Array.from(root.querySelectorAll('img'));
        const ready = Promise.race([
            Promise.all(imgs.map(im => im.complete ? 0 : new Promise(res => { im.onload = im.onerror = res; }))),
            new Promise(res => setTimeout(res, 5000))
        ]);
        ready.then(() => {
            document.body.classList.add('mh-printing');
            requestAnimationFrame(() => setTimeout(() => {
                try { window.print(); } catch (_) { done(); }
                setTimeout(() => { if (printing) done(); }, 120000);      // запасной вариант, если браузер не прислал afterprint
            }, 60));
        });
    }
    window.mhPrintCatalog = open;

    /* ---------- кнопки ---------- */
    function addPageButtons() {
        [['cds', 'cds'], ['vinyls', 'vinyls'], ['games', 'games']].forEach(([page, key]) => {
            const bar = document.querySelector(`#${page} > div:first-child > div:last-child`);
            if (!bar || bar.querySelector('[data-print-col]')) return;
            const b = document.createElement('button');
            b.type = 'button'; b.dataset.printCol = key;
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.title = 'Каталог для печати или PDF';
            b.textContent = '🖨 Печать';
            b.addEventListener('click', () => open(key));
            const share = bar.querySelector('[data-share-col]');
            if (share) share.insertAdjacentElement('afterend', b); else bar.insertBefore(b, bar.firstChild);
        });
    }
    function addSettings() {
        if ($('print-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'print-card'; card.className = 'glass p-8 rounded-3xl space-y-4';
        card.dataset.stab = 'data';
        card.innerHTML = `<h3 class="font-bold text-xl">🖨 Печать / PDF</h3>
            <p class="text-sm text-gray-400">Каталог всей коллекции в аккуратном виде: выбери разделы и поля, а в окне печати — «Сохранить как PDF».</p>
            <button type="button" class="pc-open-btn" id="pc-open">🖨 Печать / PDF…</button>`;
        host.appendChild(card);
        $('pc-open').addEventListener('click', () => open());
        return true;
    }

    function init() {
        prefs(); ensureModal();
        try { addPageButtons(); } catch (_) {}
        if (typeof renderAll === 'function') {
            const base = renderAll;
            renderAll = function () { const r = base.apply(this, arguments); try { addPageButtons(); } catch (_) {} return r; };
        }
        if (!addSettings()) {
            const prof = $('profile');
            if (prof) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe(prof, { childList: true, subtree: true }); }
        }
    }
    document.addEventListener('mirvel-ready', () => setTimeout(init, 0), { once: true });
})();
