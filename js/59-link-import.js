/* Добавление по ссылке: вставил ссылку на товар/игру — подтягиваем название, фото, цену, описание.
   Сайт статический, поэтому страницу читаем через публичные CORS-прокси (Open Graph + JSON-LD),
   для Steam — его публичный API, запасной вариант — Microlink. Если не вышло — форма остаётся обычной. */
(() => {
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const PROXIES = [
        u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
        u => 'https://corsproxy.io/?' + encodeURIComponent(u)
    ];
    let pendingDesc = '';

    async function timed(url, ms = 9000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    async function viaProxy(url, kind = 'text') {
        let last;
        for (const p of PROXIES) {
            try { const r = await timed(p(url)); return kind === 'blob' ? await r.blob() : await r.text(); } catch (e) { last = e; }
        }
        throw last || new Error('proxy');
    }

    function num(v) {
        let s = String(v ?? '').replace(/[^\d.,]/g, '');
        if (!s) return 0;
        const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
        if (c > -1 && d > -1) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
        else if (c > -1) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
        return parseFloat(s) || 0;
    }
    const CUR = { '₴': 'UAH', 'грн': 'UAH', 'UAH': 'UAH', '$': 'USD', 'US$': 'USD', '€': 'EUR', '£': 'GBP', 'zł': 'PLN' };
    const normCur = c => { c = String(c || '').trim(); return CUR[c] || (/^[A-Za-z]{3}$/.test(c) ? c.toUpperCase() : ''); };
    const abs = (u, base) => { try { return new URL(u, base).href; } catch (_) { return ''; } };
    const first = v => Array.isArray(v) ? first(v[0]) : (v && typeof v === 'object' ? (v.url || v['@id'] || '') : v || '');

    /* ---- разбор HTML страницы ---- */
    function parseHtml(html, url) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const m = n => (doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute('content') || '').trim();
        const out = {
            title: m('og:title') || m('twitter:title') || doc.title || '',
            description: m('og:description') || m('description') || m('twitter:description') || '',
            image: m('og:image') || m('og:image:url') || m('twitter:image') || '',
            site: m('og:site_name') || '',
            price: num(m('product:price:amount') || m('og:price:amount')),
            currency: normCur(m('product:price:currency') || m('og:price:currency')),
            brand: m('product:brand') || '', year: (m('music:release_date') || '').slice(0, 4)
        };
        const visit = o => {
            if (!o || typeof o !== 'object') return;
            if (Array.isArray(o)) { o.forEach(visit); return; }
            if (o['@graph']) visit(o['@graph']);
            const ty = [].concat(o['@type'] || []).join(' ');
            if (/Product|MusicAlbum|VideoGame|Book|MusicRecording|SoftwareApplication/i.test(ty)) {
                out.title = out.title || o.name || '';
                out.ld = out.ld || {};
                if (o.name) out.ld.name = o.name;
                if (o.description && !out.description) out.description = String(o.description);
                const im = first(o.image); if (im && !out.image) out.image = im;
                const b = o.brand && (o.brand.name || o.brand); if (b && typeof b === 'string') out.brand = out.brand || b;
                const a = o.byArtist && (o.byArtist.name || o.byArtist); if (a && typeof a === 'string') out.artist = a;
                if (o.datePublished && !out.year) out.year = String(o.datePublished).slice(0, 4);
                const of = [].concat(o.offers || [])[0];
                if (of && !out.price) {
                    const pr = of.price ?? of.lowPrice ?? (of.priceSpecification && of.priceSpecification.price);
                    out.price = num(pr); out.currency = out.currency || normCur(of.priceCurrency);
                }
            }
        };
        doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { visit(JSON.parse(s.textContent)); } catch (_) {} });
        out.image = out.image ? abs(out.image, url) : '';
        // убираем название магазина из хвоста заголовка
        const site = out.site || '';
        if (site) out.title = out.title.replace(new RegExp('\\s*[|\\-–—:]\\s*' + site.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'i'), '');
        out.title = out.title.replace(/\s+/g, ' ').trim();
        return out;
    }

    async function steamInfo(url) {
        const id = (url.match(/store\.steampowered\.com\/app\/(\d+)/) || [])[1];
        if (!id) return null;
        try {
            const j = JSON.parse(await viaProxy(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=ua&l=russian`));
            const d = j[id] && j[id].success && j[id].data; if (!d) return null;
            const po = d.price_overview;
            return {
                title: d.name, description: d.short_description || '', image: d.header_image || '', site: 'Steam',
                developer: (d.developers || [])[0] || '', publisher: (d.publishers || [])[0] || '',
                year: ((d.release_date && d.release_date.date) || '').match(/\d{4}/)?.[0] || '',
                price: po ? po.final / 100 : 0, currency: po ? normCur(po.currency) : 'UAH', game: true
            };
        } catch (_) { return null; }
    }
    async function microlink(url) {
        try {
            const j = await (await timed('https://api.microlink.io/?url=' + encodeURIComponent(url))).json();
            const d = j && j.data; if (!d) return null;
            return { title: d.title || '', description: d.description || '', image: (d.image && d.image.url) || '', site: d.publisher || '' };
        } catch (_) { return null; }
    }
    async function lookup(url) {
        let info = await steamInfo(url);
        if (!info) { try { info = parseHtml(await viaProxy(url), url); } catch (_) { info = null; } }
        if (!info || !info.title) info = (await microlink(url)) || info;
        return info && info.title ? info : null;
    }

    async function toUah(price, cur) {
        if (!price) return { v: 0, note: '' };
        if (!cur || cur === 'UAH') return { v: Math.round(price), note: '' };
        try {
            const j = await (await timed('https://open.er-api.com/v6/latest/' + cur, 6000)).json();
            const r = j && j.rates && j.rates.UAH;
            if (r) return { v: Math.round(price * r), note: `${price} ${cur} ≈ ${Math.round(price * r)} ₴` };
        } catch (_) {}
        return { v: 0, note: `цена ${price} ${cur} (курс не получен — впишите вручную)` };
    }
    async function loadImage(src) {
        if (!src) return '';
        try { return await compressImage(await viaProxy(src, 'blob'), 'cover'); } catch (_) { return src; }   // не вышло сжать — храним ссылку
    }
    const siteName = u => { try { const h = new URL(u).hostname.replace(/^www\./, '').split('.')[0]; return h.charAt(0).toUpperCase() + h.slice(1); } catch (_) { return ''; } };
    const put = (id, v, force) => { const e = $(id); if (e && v !== '' && v != null && (force || !String(e.value || '').trim())) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };

    /* ---- заполнение форм ---- */
    async function run(kind) {
        const inp = $('li-url-' + kind), st = $('li-st-' + kind), btn = $('li-go-' + kind);
        let url = inp.value.trim();
        if (!url) { st.textContent = 'Вставьте ссылку на товар'; return; }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
        if (!safeUrl(url)) { st.textContent = 'Не похоже на ссылку'; return; }
        btn.disabled = true; st.className = 'li-st'; st.textContent = '⏳ Читаю страницу…';
        const info = await lookup(url);
        if (!info) {
            btn.disabled = false; st.className = 'li-st li-bad';
            st.textContent = 'Магазин не отдал данные. Ссылку сохранил — остальное заполните вручную.';
            put(kind === 'g' ? 'game-url' : 'item-url', url); return;
        }
        const conv = await toUah(info.price, info.currency);
        const got = ['название'];
        if (kind === 'g') {
            put('game-title', info.title.replace(/^Save \d+% on /i, '').replace(/ on Steam$/i, ''));
            put('game-developer', info.developer || info.brand);
            put('game-publisher', info.publisher);
            put('game-year', info.year);
            if (conv.v) { put('game-price', conv.v); got.push('цена'); }
            put('game-url', url);
            if (/steampowered|gog\.com|epicgames/i.test(url)) { $('game-platform').value = 'PC CD/DVD'; $('game-digital').checked = true; }
        } else {
            let title = info.title, artist = info.artist || '';
            const cat = $('item-category').value;
            if (!artist && /^(cd|vinyl|music|burn)$/.test(cat)) {
                const by = title.match(/^(.+?),? by (.+)$/i), dash = title.match(/^(.+?)\s[–—-]\s(.+)$/);
                if (by) { title = by[1]; artist = by[2]; } else if (dash) { artist = dash[1]; title = dash[2]; }
            }
            put('item-title', title); put('item-artist', artist);
            if (conv.v) { put('item-price', conv.v); got.push('цена'); }
            put('item-where-bought', info.site || siteName(url));
            put('item-url', url);
            put('item-year', info.year);
            put('item-brand', info.brand);
        }
        if (info.description) { pendingDesc = info.description.slice(0, 1200); got.push('описание → в заметку'); }
        if (info.image) {
            st.textContent = '⏳ Загружаю картинку…';
            const img = await loadImage(info.image);
            if (img) {
                if (kind === 'g') { window.tempGameImg = img; const s = $('game-img-status'); if (s) { s.innerText = 'Обложка подтянута по ссылке ✨'; s.classList.remove('hidden'); } }
                else { window.tempImg = img; const s = $('item-img-status'); if (s) { s.innerText = 'Картинка подтянута по ссылке ✨'; s.classList.remove('hidden'); } }
                got.push('картинка');
            }
        }
        btn.disabled = false; st.className = 'li-st li-ok';
        st.textContent = '✅ Подтянул: ' + got.join(', ') + (conv.note ? ' · ' + conv.note : '') + '. Проверьте поля и сохраните.';
    }

    /* ---- интерфейс ---- */
    function box(kind) {
        const d = document.createElement('div'); d.className = 'li-box'; d.dataset.liBox = kind;
        d.innerHTML = `<button type="button" id="li-tg-${kind}" class="ibtn ib-cy li-tg" title="Вставить ссылку на товар — подтянем название, фото, цену" aria-label="Вставить ссылку на товар">🔗</button><div class="li-row hidden"><input id="li-url-${kind}" type="url" placeholder="Вставьте ссылку на товар" autocomplete="off"><button type="button" id="li-go-${kind}" class="ibtn ib-cy" title="Подтянуть название, фото и цену по ссылке" aria-label="Подтянуть по ссылке">📥</button></div><p id="li-st-${kind}" class="li-st"></p>`;
        const inp = d.querySelector('input'), row = d.querySelector('.li-row'), tg = d.querySelector('.li-tg');
        tg.onclick = () => { const open = row.classList.toggle('hidden') === false; tg.style.display = open ? 'none' : ''; if (open) inp.focus(); };
        d.querySelector('#li-go-' + kind).onclick = () => run(kind);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(kind); } });
        inp.addEventListener('paste', () => setTimeout(() => { if (/^https?:\/\//i.test(inp.value.trim())) run(kind); }, 50));
        return d;
    }
    function reset(kind) { const i = $('li-url-' + kind), s = $('li-st-' + kind); if (i) { i.value = ''; const r = i.closest('.li-row'), t = $('li-tg-' + kind); if (r) r.classList.add('hidden'); if (t) t.style.display = ''; } if (s) { s.textContent = ''; s.className = 'li-st'; } pendingDesc = ''; }

    function mount() {
        const css = document.createElement('style');
        css.textContent = '.li-box{margin:0 0 4px}.li-box:has(.li-row:not(.hidden)){padding:10px;border:1px dashed rgba(34,211,238,.35);border-radius:14px;background:rgba(34,211,238,.05)}.li-row.hidden{display:none}.li-row{display:flex;gap:8px}.li-row input{flex:1;min-width:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:10px 12px;color:#fff;font-size:13px}.li-row input:focus{outline:none;border-color:rgba(34,211,238,.6)}.li-row{align-items:stretch}.li-st{font-size:11px;color:#9ca3af;margin-top:6px;min-height:0}.li-st:empty{display:none}.li-ok{color:#6ee7b7}.li-bad{color:#fca5a5}';
        document.head.appendChild(css);
        const h = $('modal') && $('modal').querySelector('h2'); if (h) h.after(box('i'));
        const gid = $('game-edit-id'); if (gid) gid.after(box('g'));

        const om = window.openModal; if (typeof om === 'function') window.openModal = function () { reset('i'); return om.apply(this, arguments); };
        const og = window.openGameModal; if (typeof og === 'function') window.openGameModal = function () { reset('g'); return og.apply(this, arguments); };

        /* описание кладём в заметку нового предмета / игры */
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            const type = $('edit-type').value, isNew = !$('edit-id').value, desc = pendingDesc;
            const before = isNew && desc && Array.isArray(data[type]) ? new Set(data[type].map(x => x.id)) : null;
            const r = await si.apply(this, arguments);
            if (before) {
                const it = data[type].find(x => !before.has(x.id));
                if (it && !it.note) { it.note = desc; try { persistData(); updateUI(); } catch (_) {} pendingDesc = ''; }
            }
            return r;
        };
        const sg = window.saveGameItem;
        if (typeof sg === 'function') window.saveGameItem = async function () {
            const isNew = !$('game-edit-id').value, desc = pendingDesc;
            const before = isNew && desc ? new Set((data.games || []).map(x => x.id)) : null;
            const r = await sg.apply(this, arguments);
            if (before) {
                const it = (data.games || []).find(x => !before.has(x.id));
                if (it && !it.note) { it.note = desc; try { persistData(); updateUI(); } catch (_) {} pendingDesc = ''; }
            }
            return r;
        };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
