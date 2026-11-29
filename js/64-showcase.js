/* Публичная витрина (64-showcase.js, подключается после 63-wish-price.js).
   Кнопка «🌐 Витрина» на страницах CD / Винил / Игры собирает ОДИН самодостаточный файл showcase.html:
   красивая страница только для просмотра — вкладки, поиск, сортировка, карточки с обложками, окно релиза с треками.
   Файл можно залить на любой хостинг (GitHub Pages, Netlify…) или просто отправить другу — он работает без сервера и без твоих данных.
   Что попадёт в файл, решаешь ты: разделы, цены (по умолчанию НЕ попадают), заметки (по умолчанию НЕ попадают), треки, обложки (размер).
   Скрытые игры (🙈) в витрину не попадают никогда.
   Откат: убрать '64-showcase.js' из списка в 00-storage.js. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const KEY = 'mh_showcase_opts';
    const SECTIONS = [
        { k: 'cds', n: 'CD', e: '💿' }, { k: 'vinyls', n: 'Винил', e: '💽' },
        { k: 'games', n: 'Игры', e: '🎮' }, { k: 'wishlists', n: 'Желаемое', e: '🎁' }
    ];
    const DEF = { secs: { cds: true, vinyls: true, games: true, wishlists: false }, title: '', sub: '', prices: false, notes: false, tracks: true, covers: true, size: 260 };
    let o = (() => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}'), {}); } catch (_) { return Object.assign({}, DEF); } })();
    o.secs = Object.assign({}, DEF.secs, o.secs || {});
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} };

    /* ---------- обложка → маленький JPEG ---------- */
    function thumb(src, size) {
        return new Promise(res => {
            if (!src) return res('');
            const im = new Image();
            if (!/^data:/i.test(src)) im.crossOrigin = 'anonymous';
            im.onload = () => {
                try {
                    const k = Math.min(1, size / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
                    const c = document.createElement('canvas'); c.width = w; c.height = h;
                    const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
                    res(c.toDataURL('image/jpeg', 0.72));
                } catch (_) { res(''); }
            };
            im.onerror = () => res('');
            im.src = src;
        });
    }

    /* ---------- что попадёт в файл ---------- */
    const hasText = v => v !== undefined && v !== null && String(v).trim() !== '';
    function fields(key, it) {
        const f = [], add = (k, v) => { if (hasText(v)) f.push([k, String(v)]); };
        if (key === 'games') { add('Платформа', it.platform); add('Разработчик', it.developer); add('Издатель', it.publisher); add('Издание', it.edition); add('Регион', it.region); if (it.digital) add('Формат', 'Цифровая'); }
        else if (key === 'wishlists') { add('Хочу', 'в списке желаемого'); }
        else { add('Лейбл', it.label); add('Версия', it.editionName); add('Дисков', it.discs); add('Формат', it.formatDetails); add('Состояние', it.condition); const p = it.phys || {}; add('Страна', p.country); add('Каталожный №', p.cat); add('Штрихкод', p.bar); }
        if (o.prices && Number(it.price) > 0) add('Цена', Math.round(Number(it.price)).toLocaleString('ru-RU') + ' ₴');
        return f;
    }
    async function collect(progress) {
        const out = [];
        const jobs = [];
        SECTIONS.filter(s => o.secs[s.k]).forEach(s => {
            const list = (data[s.k] || []).filter(it => it && !it.hidden);
            list.forEach(it => jobs.push([s, it]));
            out.push({ k: s.k, n: s.n, e: s.e, items: [] });
        });
        let done = 0;
        for (const [s, it] of jobs) {
            const sec = out.find(x => x.k === s.k);
            const rec = { t: it.title || '', a: it.artist || it.developer || '', y: it.year || '', r: Number(it.rating) || 0, f: fields(s.k, it) };
            if (key_isGame(s.k) && it.platform) rec.p = it.platform;
            if (o.covers) { const im = await thumb(it.img, o.size); if (im) rec.i = im; }
            if (o.notes && hasText(it.note)) rec.n = String(it.note).slice(0, 1500);
            if (o.tracks && Array.isArray(it.tracks) && it.tracks.length) rec.tr = it.tracks.slice(0, 120).map(t => t.sep ? { s: 1, t: t.t } : { t: t.t, d: t.d || '', r: Number(t.r) || 0, f: t.f ? 1 : 0 });
            if (o.prices && Number(it.price) > 0) rec.pr = Number(it.price);
            sec.items.push(rec);
            if (++done % 8 === 0) { progress && progress(done, jobs.length); await new Promise(r => setTimeout(r)); }
        }
        return out.filter(s => s.items.length);
    }
    const key_isGame = k => k === 'games';

    /* ---------- страница-витрина (этот код выполняется уже внутри showcase.html) ---------- */
    function viewer() {
        const D = JSON.parse(document.getElementById('d').textContent);
        const $ = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
        const root = document.getElementById('app');
        const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
        document.title = D.title;
        const head = $('header', 'hd');
        head.append($('h1', '', D.title));
        if (D.sub) head.append($('p', 'sub', D.sub));
        const stats = $('div', 'stats');
        D.secs.forEach(s => stats.append($('span', 'chip', s.e + ' ' + s.items.length + ' · ' + s.n)));
        const all = D.secs.reduce((a, s) => a.concat(s.items), []);
        const rated = all.filter(x => x.r > 0);
        if (rated.length) stats.append($('span', 'chip', '★ средняя ' + (rated.reduce((a, x) => a + x.r, 0) / rated.length).toFixed(1)));
        if (D.total) stats.append($('span', 'chip', '💰 ' + Math.round(D.total).toLocaleString('ru-RU') + ' ₴'));
        head.append(stats);
        const bar = $('div', 'bar'), tabs = $('div', 'tabs'), q = $('input', 'q'), sort = $('select', 'sort');
        q.type = 'search'; q.placeholder = 'Поиск…';
        [['t', 'По названию'], ['a', 'По исполнителю'], ['y', 'Сначала новые'], ['r', 'По оценке']].forEach(p => { const op = $('option', '', p[1]); op.value = p[0]; sort.append(op); });
        bar.append(tabs, q, sort);
        const grid = $('main', 'grid'); const foot = $('footer', 'ft', 'Витрина создана в MIRVEL HUB · ' + D.date);
        root.append(head, bar, grid, foot);
        let cur = 0;
        const buildTabs = () => { tabs.textContent = ''; D.secs.forEach((s, i) => { const b = $('button', 'tab' + (i === cur ? ' on' : ''), s.e + ' ' + s.n); b.onclick = () => { cur = i; buildTabs(); draw(); }; tabs.append(b); }); };
        const norm = s => String(s || '').toLowerCase();
        function draw() {
            const s = D.secs[cur]; if (!s) return;
            const k = sort.value, term = norm(q.value);
            let list = s.items.filter(x => !term || norm(x.t + ' ' + x.a + ' ' + x.y + ' ' + (x.tr || []).map(t => t.t).join(' ')).includes(term));
            list = list.slice().sort((a, b) => k === 'y' ? (Number(b.y) || 0) - (Number(a.y) || 0) : k === 'r' ? b.r - a.r : String(a[k] || '').localeCompare(String(b[k] || ''), 'ru'));
            grid.textContent = '';
            if (!list.length) grid.append($('p', 'empty', 'Ничего не найдено'));
            list.forEach(x => {
                const c = $('button', 'card');
                const cv = $('div', 'cv'); if (x.i) { const im = $('img'); im.src = x.i; im.alt = ''; im.loading = 'lazy'; cv.append(im); } else cv.append($('span', '', (x.t || '?').trim().charAt(0).toUpperCase()));
                c.append(cv, $('div', 'ct', x.t), $('div', 'ca', [x.a, x.y].filter(Boolean).join(' · ')));
                if (x.r) c.append($('div', 'cr', stars(x.r)));
                c.onclick = () => open(x);
                grid.append(c);
            });
        }
        function open(x) {
            const ov = $('div', 'ov'), bx = $('div', 'bx');
            const close = () => { ov.remove(); document.removeEventListener('keydown', esc); };
            const esc = e => { if (e.key === 'Escape') close(); };
            document.addEventListener('keydown', esc);
            ov.onclick = e => { if (e.target === ov) close(); };
            const x2 = $('button', 'x', '✕'); x2.onclick = close;
            const top = $('div', 'dtop');
            if (x.i) { const im = $('img'); im.src = x.i; im.alt = ''; top.append(im); }
            const tx = $('div', 'dtx'); tx.append($('h2', '', x.t)); if (x.a) tx.append($('div', 'ca', x.a + (x.y ? ' · ' + x.y : ''))); if (x.r) tx.append($('div', 'cr', stars(x.r)));
            (x.f || []).forEach(p => { const r = $('div', 'row'); r.append($('span', '', p[0]), $('b', '', p[1])); tx.append(r); });
            top.append(tx); bx.append(x2, top);
            if (x.n) { bx.append($('h3', '', 'Заметка'), $('p', 'note', x.n)); }
            if (x.tr && x.tr.length) {
                bx.append($('h3', '', 'Треклист'));
                const ol = $('div', 'tl'); let n = 0;
                x.tr.forEach(t => { if (t.s) { ol.append($('div', 'ts', t.t)); return; } const r = $('div', 'tr'); r.append($('span', 'tn', ++n), $('span', 'tt', (t.f ? '♥ ' : '') + t.t), $('span', 'tr2', t.r ? stars(t.r) : ''), $('span', 'td', t.d)); ol.append(r); });
                bx.append(ol);
            }
            ov.append(bx); document.body.append(ov);
        }
        q.oninput = draw; sort.onchange = draw;
        buildTabs(); draw();
    }

    const CSS = ':root{color-scheme:dark;--a:#a855f7;--b:#06b6d4}*{box-sizing:border-box}body{margin:0;background:#0a0a14;color:#f3f4f6;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}'
        + '#app{max-width:1200px;margin:0 auto;padding:28px 16px 40px}.hd h1{margin:0;font-size:clamp(26px,5vw,44px);font-weight:900;background:linear-gradient(90deg,var(--a),var(--b));-webkit-background-clip:text;background-clip:text;color:transparent}'
        + '.sub{margin:6px 0 0;color:#9ca3af;font-size:15px}.stats{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.chip{padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-size:12px;font-weight:700}'
        + '.bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;position:sticky;top:0;z-index:5;background:rgba(10,10,20,.92);backdrop-filter:blur(8px);padding:10px 0;margin-bottom:10px}.tabs{display:flex;gap:6px;flex-wrap:wrap}'
        + '.tab{padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#d1d5db;font-weight:700;cursor:pointer;font-size:13px}.tab.on{background:rgba(168,85,247,.3);border-color:var(--a);color:#fff}'
        + '.q,.sort{padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:13px}.q{flex:1;min-width:140px}.sort option{background:#12121c}'
        + '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}.card{text-align:left;padding:0 0 10px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);color:inherit;cursor:pointer;overflow:hidden;transition:transform .15s,border-color .15s}'
        + '.card:hover,.card:focus-visible{transform:translateY(-3px);border-color:var(--a);outline:none}.cv{aspect-ratio:1;background:linear-gradient(135deg,#1a1230,#0d0d14);display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:900;color:#4b5563}.cv img{width:100%;height:100%;object-fit:cover;display:block}'
        + '.ct{padding:8px 10px 0;font-weight:800;font-size:13px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.ca{padding:2px 10px 0;color:#9ca3af;font-size:12px}.cr{padding:2px 10px 0;color:#fbbf24;font-size:12px;letter-spacing:1px}'
        + '.empty{grid-column:1/-1;color:#9ca3af;text-align:center;padding:40px 0}.ft{margin-top:36px;text-align:center;color:#6b7280;font-size:12px}'
        + '.ov{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.7);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px}.bx{position:relative;width:100%;max-width:560px;max-height:92vh;overflow:auto;padding:20px;border-radius:20px;background:#12121c;border:1px solid rgba(255,255,255,.12)}'
        + '.x{position:absolute;top:12px;right:12px;width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);border:0;color:#fff;cursor:pointer}.dtop{display:flex;gap:16px;flex-wrap:wrap}.dtop img{width:160px;height:160px;object-fit:cover;border-radius:14px}.dtx{flex:1;min-width:180px;padding-right:30px}.dtx h2{margin:0 0 4px;font-size:20px}'
        + '.row{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px}.row span{color:#9ca3af}h3{margin:18px 0 8px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#9ca3af}.note{white-space:pre-wrap;color:#d1d5db}'
        + '.tl{display:flex;flex-direction:column;gap:2px}.ts{margin-top:8px;font-weight:800;color:var(--b);font-size:12px}.tr{display:grid;grid-template-columns:26px 1fr auto 44px;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,.03);font-size:13px}.tn,.td{color:#6b7280}.tr2{color:#fbbf24;font-size:11px}.td{text-align:right}'
        + '@media(max-width:520px){.grid{grid-template-columns:repeat(2,1fr)}.tr{grid-template-columns:22px 1fr 44px}.tr2{display:none}}';

    function esc2(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function buildHtml(secs) {
        const total = o.prices ? secs.reduce((a, s) => a + s.items.reduce((b, x) => b + (x.pr || 0), 0), 0) : 0;
        const title = o.title.trim() || ((data.name ? data.name + ' — ' : '') + 'коллекция');
        const payload = { title, sub: o.sub.trim(), secs, total, date: new Date().toLocaleDateString('ru-RU') };
        const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(new RegExp('\\u2028', 'g'), '\\u2028').replace(new RegExp('\\u2029', 'g'), '\\u2029');
        return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">'
            + '<title>' + esc2(title) + '</title><style>' + CSS + '</style></head><body><div id="app"></div>'
            + '<script id="d" type="application/json">' + json + '<\/script><script>(' + viewer.toString() + ')();<\/script></body></html>';
    }

    /* ---------- окно настроек ---------- */
    function closeDlg() { const d = $('sc-dlg'); if (d) d.remove(); }
    function openDlg(pre) {
        closeDlg();
        if (pre && o.secs.hasOwnProperty(pre)) { /* открыли с конкретной страницы — раздел точно включён */ o.secs[pre] = true; }
        const counts = {}; SECTIONS.forEach(s => counts[s.k] = (data[s.k] || []).filter(x => x && !x.hidden).length);
        const d = document.createElement('div'); d.id = 'sc-dlg'; d.className = 'sc-ov';
        d.innerHTML = `<div class="sc-box" role="dialog" aria-modal="true" aria-label="Витрина">
            <div class="sc-top"><b>🌐 Публичная витрина</b><button type="button" class="sc-x" data-x>✕</button></div>
            <p class="sc-p">Соберу один файл <b>showcase.html</b> — страницу только для просмотра. Залей на хостинг или отправь другу. Ничего лишнего: решаешь ты.</p>
            <div class="sc-g">${SECTIONS.map(s => `<label class="sc-c"><input type="checkbox" data-sec="${s.k}" ${o.secs[s.k] ? 'checked' : ''}> ${s.e} ${s.n} <i>${counts[s.k]}</i></label>`).join('')}</div>
            <input id="sc-title" class="sc-i" placeholder="Заголовок (например, «Коллекция Mirvel»)" value="${esc2(o.title)}">
            <input id="sc-sub" class="sc-i" placeholder="Подпись (необязательно)" value="${esc2(o.sub)}">
            <div class="sc-g">
              <label class="sc-c"><input type="checkbox" id="sc-tracks" ${o.tracks ? 'checked' : ''}> Треклисты</label>
              <label class="sc-c"><input type="checkbox" id="sc-prices" ${o.prices ? 'checked' : ''}> Цены и сумма трат</label>
              <label class="sc-c"><input type="checkbox" id="sc-notes" ${o.notes ? 'checked' : ''}> Мои заметки</label>
              <label class="sc-c"><input type="checkbox" id="sc-covers" ${o.covers ? 'checked' : ''}> Обложки</label>
            </div>
            <label class="sc-l">Размер обложек <select id="sc-size" class="sc-i"><option value="180">маленькие (файл легче)</option><option value="260">средние</option><option value="400">крупные</option></select></label>
            <p class="sc-warn">🔒 Цены, заметки и скрытые игры по умолчанию не публикуются. Файл станет доступен всем, у кого есть ссылка.</p>
            <div id="sc-st" class="sc-st"></div>
            <div class="sc-r"><button type="button" class="sc-b" id="sc-prev">👁 Предпросмотр</button><button type="button" class="sc-b sc-main" id="sc-dl">⬇ Скачать showcase.html</button></div></div>`;
        document.body.appendChild(d);
        $('sc-size').value = String(o.size);
        d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) closeDlg(); });
        const read = () => {
            d.querySelectorAll('[data-sec]').forEach(c => o.secs[c.dataset.sec] = c.checked);
            o.title = $('sc-title').value; o.sub = $('sc-sub').value; o.tracks = $('sc-tracks').checked; o.prices = $('sc-prices').checked;
            o.notes = $('sc-notes').checked; o.covers = $('sc-covers').checked; o.size = Number($('sc-size').value) || 260; save();
        };
        const go = async mode => {
            read();
            if (!SECTIONS.some(s => o.secs[s.k] && counts[s.k])) { $('sc-st').textContent = 'Выбери хотя бы один непустой раздел'; return; }
            const btns = d.querySelectorAll('.sc-b'); btns.forEach(b => b.disabled = true);
            $('sc-st').textContent = '⏳ Собираю…';
            try {
                const secs = await collect((n, t) => { $('sc-st').textContent = `⏳ Готовлю обложки: ${n} из ${t}…`; });
                const html = buildHtml(secs);
                const mb = (html.length / 1048576).toFixed(1);
                if (mode === 'dl') { downloadFile('showcase.html', html, 'text/html'); $('sc-st').textContent = `✅ Готово: showcase.html, ${mb} МБ. Залей его на хостинг как обычный файл.`; }
                else { const u = URL.createObjectURL(new Blob([html], { type: 'text/html' })); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); $('sc-st').textContent = `Предпросмотр открыт (${mb} МБ).`; }
            } catch (e) { $('sc-st').textContent = 'Не получилось собрать: ' + (e && e.message || e); }
            btns.forEach(b => b.disabled = false);
        };
        $('sc-dl').onclick = () => go('dl'); $('sc-prev').onclick = () => go('prev');
    }
    window.openShowcase = openDlg;

    /* ---------- кнопки ---------- */
    function addButtons() {
        ['cds', 'vinyls', 'games'].forEach(key => {
            const bar = document.querySelector(`#${key} > div:first-child > div:last-child`);
            if (!bar || bar.querySelector('[data-showcase]')) return;
            const b = document.createElement('button'); b.type = 'button'; b.dataset.showcase = key;
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.title = 'Страница-витрина для просмотра: один файл showcase.html'; b.textContent = '🌐 Витрина';
            b.addEventListener('click', () => openDlg(key));
            const share = bar.querySelector('[data-share-col]');
            if (share) share.after(b); else bar.insertBefore(b, bar.firstChild);
        });
    }
    const css = document.createElement('style');
    css.textContent = '.sc-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
        + '.sc-box{width:100%;max-width:460px;max-height:92vh;overflow:auto;padding:20px;border-radius:22px;background:#12121c;border:1px solid rgba(255,255,255,.12);color:#fff;display:flex;flex-direction:column;gap:10px}'
        + '.sc-top{display:flex;justify-content:space-between;align-items:center;font-size:17px}.sc-x{width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);color:#fff}.sc-p{margin:0;color:#9ca3af;font-size:12px;line-height:1.5}'
        + '.sc-g{display:grid;grid-template-columns:1fr 1fr;gap:6px}.sc-c{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);font-size:13px;cursor:pointer}.sc-c i{margin-left:auto;font-style:normal;color:#9ca3af;font-size:11px}'
        + '.sc-i{width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px 12px;color:#fff;font-size:13px}.sc-i option{background:#12121c}.sc-l{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#9ca3af}'
        + '.sc-warn{margin:0;padding:8px 10px;border-radius:10px;background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.3);color:#fde68a;font-size:11px;line-height:1.5}.sc-st{min-height:16px;font-size:12px;color:#9ca3af}'
        + '.sc-r{display:flex;gap:8px;flex-wrap:wrap}.sc-b{flex:1 1 140px;padding:11px 12px;border-radius:12px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);color:#fff;font-weight:700;font-size:13px}.sc-b.sc-main{background:rgba(168,85,247,.3);border-color:rgba(168,85,247,.7)}.sc-b:disabled{opacity:.5;cursor:wait}';
    document.head.appendChild(css);

    const base = typeof renderAll === 'function' ? renderAll : null;
    if (base) renderAll = function () { base(); addButtons(); };
    addButtons();
})();
