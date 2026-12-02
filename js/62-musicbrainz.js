/* Автозаполнение релиза из MusicBrainz (бесплатно, без ключа, с CORS).
   В форме релиза (CD / винил / «записать на CD») появляется кнопка «🔎 Найти в MusicBrainz»:
   по полям «Исполнитель» и «Название» ищем издания, выбираешь нужное — подтягиваем
   год, лейбл, каталожный номер, штрихкод, страну, трек-лист (с секциями «Сторона A/B», «Диск 2») и обложку
   (Cover Art Archive). Заполняются только ПУСТЫЕ поля; всё можно поправить до сохранения.
   Трек-лист и «Об издании» (phys) кладутся в релиз после сохранения — старые данные не затираются. */
(() => {
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); } };
    const MB = 'https://musicbrainz.org/ws/2/';
    const MUSIC_CATS = /^(cd|vinyl|music|burn)$/;
    let pending = null;      // { tracks[], phys{} } — применяется после сохранения
    let seq = 0;
    let scanned = '';        // последний отсканированный / введённый штрихкод
    const tid = () => 'tmb' + Date.now().toString(36) + (seq++).toString(36);

    async function timed(url, ms = 12000) {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
        try { const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
        finally { clearTimeout(t); }
    }
    const lucene = s => String(s || '').replace(/([+\-&|!(){}\[\]^"~*?:\\\/])/g, '\\$1').trim();
    const fmtLen = ms => { if (!ms) return ''; const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const credit = ac => (ac || []).map(a => (a.name || (a.artist && a.artist.name) || '') + (a.joinphrase || '')).join('').trim();
    function countryName(code) {
        if (!code) return '';
        if (code === 'XW') return 'Весь мир';
        if (code === 'XE') return 'Европа';
        try { return new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) || code; } catch (_) { return code; }
    }

    /* ---- поиск изданий ---- */
    async function search(artist, title, barcode) {
        const parts = [];
        if (barcode) parts.push('barcode:' + String(barcode).replace(/\D/g, ''));
        if (!barcode && title) parts.push('release:"' + lucene(title) + '"');
        if (!barcode && artist) parts.push('artist:"' + lucene(artist) + '"');
        const j = await (await timed(MB + 'release/?fmt=json&limit=10&query=' + encodeURIComponent(parts.join(' AND ')))).json();
        return (j.releases || []).map(r => {
            const li = (r['label-info'] || [])[0] || {};
            const media = r.media || [];
            return {
                id: r.id, rg: r['release-group'] && r['release-group'].id,
                title: r.title, artist: credit(r['artist-credit']),
                year: (r.date || '').slice(0, 4), country: r.country || '',
                label: (li.label && li.label.name) || '', cat: li['catalog-number'] || '',
                barcode: r.barcode || '',
                fmt: [...new Set(media.map(m => m.format).filter(Boolean))].join('+'),
                count: media.reduce((s, m) => s + (m['track-count'] || 0), 0)
            };
        });
    }

    /* ---- детали издания: треки ---- */
    async function details(id) {
        const j = await (await timed(MB + 'release/' + id + '?fmt=json&inc=recordings+labels+artist-credits')).json();
        const media = j.media || [];
        const vinylSides = media.some(m => /vinyl|12"|10"|7"/i.test(m.format || ''));
        const tracks = [];
        media.forEach((m, mi) => {
            const list = m.tracks || [];
            if (media.length > 1) tracks.push({ id: tid(), sep: true, t: m.title ? `Диск ${mi + 1} · ${m.title}`.slice(0, 80) : `Диск ${mi + 1}` });
            let side = '';
            list.forEach(t => {
                const sm = /^([A-Za-z])\d{0,2}$/.exec(String(t.number || ''));
                if (vinylSides && sm && sm[1].toUpperCase() !== side) { side = sm[1].toUpperCase(); tracks.push({ id: tid(), sep: true, t: `Сторона ${side}` }); }
                tracks.push({ id: tid(), t: String(t.title || '').slice(0, 120), d: fmtLen(t.length), r: 0, f: false });
            });
        });
        return tracks;
    }

    async function cover(rel) {
        const urls = ['https://coverartarchive.org/release/' + rel.id + '/front-500'];
        if (rel.rg) urls.push('https://coverartarchive.org/release-group/' + rel.rg + '/front-500');
        for (const u of urls) {
            try {
                const r = await timed(u, 12000); const b = await r.blob();
                if (b && b.size > 500) { try { return await compressImage(b, 'cover'); } catch (_) { return null; } }
            } catch (_) {}
        }
        return null;
    }

    const put = (id, v) => { const e = $(id); if (e && v !== '' && v != null && !String(e.value || '').trim()) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; } return false; };

    async function pick(rel) {
        const st = $('mb-st'); st.className = 'mb-st'; st.textContent = '⏳ Загружаю трек-лист…';
        $('mb-list').innerHTML = '';
        const got = [];
        if (put('item-artist', rel.artist)) got.push('исполнитель');
        if (put('item-title', rel.title)) got.push('название');
        if (put('item-year', rel.year)) got.push('год');
        if (put('item-label', rel.label)) got.push('лейбл');
        let tracks = [];
        try { tracks = await details(rel.id); } catch (_) { st.textContent = 'Треки не загрузились — остальное заполнено.'; }
        const phys = {};
        if (rel.cat) phys.cat = rel.cat;
        if (rel.barcode || scanned) phys.bar = rel.barcode || scanned;
        if (rel.country) phys.country = countryName(rel.country);
        pending = { tracks, phys };
        const nT = tracks.filter(t => !t.sep).length;
        if (nT) got.push('треков: ' + nT);
        if (Object.keys(phys).length) got.push('данные издания');
        if (!$('edit-id').value) {
            st.textContent = '⏳ Ищу обложку…';
            const img = await cover(rel);
            if (img && !window.tempImg) {
                window.tempImg = img; got.push('обложка');
                const s = $('item-img-status'); if (s) { s.innerText = 'Обложка подтянута из MusicBrainz ✨'; s.classList.remove('hidden'); }
            }
        }
        st.className = 'mb-st mb-ok';
        st.textContent = '✅ Подтянул: ' + got.join(', ') + '. Трек-лист и данные издания сохранятся вместе с релизом.';
    }

    function showList(res) {
        const list = $('mb-list'); list.innerHTML = '';
        res.forEach(r => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'mb-row';
            const meta = [r.year, r.country, r.fmt, r.label && (r.label + (r.cat ? ' ' + r.cat : '')), r.count && (r.count + ' тр.')].filter(Boolean).join(' · ');
            b.innerHTML = `<b>${E(r.artist)} — ${E(r.title)}</b><span>${E(meta)}</span>`;
            b.onclick = () => pick(r);
            list.appendChild(b);
        });
    }

    /* ---- штрихкод: ввод вручную или камера ---- */
    async function runBarcode(code) {
        code = String(code || '').replace(/\D/g, '');
        const st = $('mb-st'), btn = $('mb-go');
        if (code.length < 8) { st.className = 'mb-st mb-bad'; st.textContent = 'Штрихкод — это 8–14 цифр под полосками'; return; }
        scanned = code; $('mb-bar').value = code; $('mb-list').innerHTML = '';
        btn.disabled = true; st.className = 'mb-st'; st.textContent = '⏳ Ищу штрихкод ' + code + '…';
        let res = [];
        try { res = await search('', '', code); }
        catch (_) { btn.disabled = false; st.className = 'mb-st mb-bad'; st.textContent = 'MusicBrainz не ответил. Попробуй чуть позже.'; return; }
        btn.disabled = false;
        if (!res.length) {
            pending = { tracks: [], phys: { bar: code } };
            st.className = 'mb-st mb-bad';
            st.textContent = 'Такого штрихкода в MusicBrainz нет. Номер сохраню в «Об издании», остальное впиши сам или найди по названию.';
            return;
        }
        if (res.length === 1) { await pick(res[0]); return; }
        st.textContent = 'Нашлось несколько изданий с этим штрихкодом — выбери:'; showList(res);
    }

    let stream = null, scanTimer = null, scanBusy = false;
    function stopScan() {
        if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
        const o = $('mb-scan'); if (o) o.remove();
    }
    function loadZxing() {
        if (window.ZXingBrowser) return Promise.resolve(true);
        return new Promise(res => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
            s.onload = () => res(!!window.ZXingBrowser); s.onerror = () => res(false);
            document.head.appendChild(s);
        });
    }
    async function openScanner() {
        const st = $('mb-st');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.className = 'mb-st mb-bad'; st.textContent = 'Камера недоступна (нужен https или localhost). Введи цифры штрихкода вручную.'; return; }
        stopScan();
        const o = document.createElement('div'); o.id = 'mb-scan'; o.className = 'mb-scan';
        o.innerHTML = '<video playsinline muted></video><div class="mb-frame"></div><div class="mb-hint">Наведи на штрихкод на обороте диска</div><button type="button" class="mb-close">✕ Закрыть</button>';
        document.body.appendChild(o);
        o.querySelector('.mb-close').onclick = stopScan;
        const video = o.querySelector('video');
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
        catch (_) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Нет доступа к камере. Разреши её в браузере или введи цифры вручную.'; return; }
        video.srcObject = stream; try { await video.play(); } catch (_) {}
        const done = code => { stopScan(); runBarcode(code); };
        if ('BarcodeDetector' in window) {
            let det; try { det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }); } catch (_) { det = new BarcodeDetector(); }
            scanTimer = setInterval(async () => {
                if (scanBusy) return; scanBusy = true;
                try { const r = await det.detect(video); if (r && r[0] && r[0].rawValue) done(r[0].rawValue); } catch (_) {}
                scanBusy = false;
            }, 300);
        } else {
            o.querySelector('.mb-hint').textContent = 'Загружаю сканер…';
            if (!(await loadZxing())) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Сканер не загрузился. Введи цифры штрихкода вручную.'; return; }
            o.querySelector('.mb-hint').textContent = 'Наведи на штрихкод на обороте диска';
            try {
                const reader = new ZXingBrowser.BrowserMultiFormatReader();
                const ctl = await reader.decodeFromStream(stream, video, (r) => { if (r && r.getText) done(r.getText()); });
                const prev = stopScan; stopScan = function () { try { ctl.stop(); } catch (_) {} stopScan = prev; prev(); };
            } catch (_) { stopScan(); st.className = 'mb-st mb-bad'; st.textContent = 'Не удалось запустить сканер. Введи цифры вручную.'; }
        }
    }

    async function run() {
        const artist = ($('item-artist').value || '').trim(), title = ($('item-title').value || '').trim();
        const st = $('mb-st'), list = $('mb-list'), btn = $('mb-go');
        list.innerHTML = '';
        if (!artist && !title) { st.className = 'mb-st'; st.textContent = 'Впиши исполнителя и/или название альбома'; return; }
        btn.disabled = true; st.className = 'mb-st'; st.textContent = '⏳ Ищу в MusicBrainz…';
        let res = [];
        try { res = await search(artist, title); }
        catch (_) { btn.disabled = false; st.className = 'mb-st mb-bad'; st.textContent = 'MusicBrainz не ответил (нет интернета или лимит запросов). Попробуй чуть позже.'; return; }
        btn.disabled = false;
        if (!res.length) { st.className = 'mb-st mb-bad'; st.textContent = 'Ничего не нашлось. Проверь написание (лучше латиницей, как на обложке).'; return; }
        st.textContent = 'Выбери издание (чем ближе к твоему — тем точнее данные):';
        showList(res);
    }

    function sync() {
        const box = $('mb-box'), c = $('item-category');
        if (box && c) box.style.display = MUSIC_CATS.test(c.value) ? '' : 'none';
    }
    function reset() { pending = null; scanned = ''; stopScan(); const bi = $('mb-bar'); if (bi) bi.value = ''; const l = $('mb-list'), s = $('mb-st'); if (l) l.innerHTML = ''; if (s) { s.textContent = ''; s.className = 'mb-st'; } setTimeout(sync, 0); }

    function mount() {
        const title = $('item-title'); if (!title || $('mb-box')) return;
        const css = document.createElement('style');
        css.textContent = '.mb-box{padding:10px;border:1px dashed rgba(168,85,247,.4);border-radius:14px;background:rgba(168,85,247,.06)}'
            + '.mb-btn{width:100%;padding:9px 12px;border-radius:10px;background:rgba(168,85,247,.2);border:1px solid rgba(168,85,247,.5);color:#e9d5ff;font-weight:700;font-size:13px;cursor:pointer}'
            + '.mb-btn:hover{background:rgba(168,85,247,.32)}.mb-btn:disabled{opacity:.5;cursor:wait}'
            + '.mb-bar{display:flex;gap:6px;align-items:stretch}.mb-bar input{flex:1;min-width:0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:8px 10px;color:#fff;font-size:13px}.mb-sm{width:auto;padding:8px 12px}'
            + '.mb-scan{position:fixed;inset:0;z-index:100000;background:#000;display:flex;align-items:center;justify-content:center}.mb-scan video{width:100%;height:100%;object-fit:cover}'
            + '.mb-frame{position:absolute;width:78%;max-width:420px;aspect-ratio:2/1;border:3px solid #a855f7;border-radius:16px;box-shadow:0 0 0 9999px rgba(0,0,0,.45)}'
            + '.mb-hint{position:absolute;bottom:90px;left:0;right:0;text-align:center;color:#fff;font-size:14px}.mb-close{position:absolute;top:16px;right:16px;padding:10px 16px;border-radius:12px;background:rgba(0,0,0,.6);color:#fff;border:1px solid rgba(255,255,255,.3);font-weight:700}'
            + '.mb-st{font-size:11px;color:#9ca3af;margin-top:6px}.mb-st:empty{display:none}.mb-ok{color:#86efac}.mb-bad{color:#fca5a5}'
            + '.mb-list{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:240px;overflow-y:auto}'
            + '.mb-row{text-align:left;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;font-size:12px;cursor:pointer;display:flex;flex-direction:column;gap:2px}'
            + '.mb-row:hover{border-color:rgba(168,85,247,.6);background:rgba(168,85,247,.12)}.mb-row span{color:#9ca3af;font-size:11px}';
        document.head.appendChild(css);
        const d = document.createElement('div'); d.id = 'mb-box'; d.className = 'mb-box';
        d.innerHTML = '<div class="mb-bar"><button type="button" id="mb-go" class="ibtn ib-pu" title="Найти в MusicBrainz — подтянуть год, лейбл, треки, обложку" aria-label="Найти в MusicBrainz">🎼</button><input id="mb-bar" inputmode="numeric" placeholder="Штрихкод (цифры)" autocomplete="off"><button type="button" id="mb-scanbtn" class="ibtn ib-pu" title="Сканировать штрихкод камерой" aria-label="Сканировать штрихкод">📷</button><button type="button" id="mb-barbtn" class="ibtn ib-pu" title="Найти по штрихкоду" aria-label="Найти по штрихкоду">🔍</button></div><div id="mb-st" class="mb-st"></div><div id="mb-list" class="mb-list"></div>';
        title.after(d);
        $('mb-go').onclick = run;
        $('mb-scanbtn').onclick = openScanner;
        $('mb-barbtn').onclick = () => runBarcode($('mb-bar').value);
        $('mb-bar').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runBarcode($('mb-bar').value); } });
        const cat = $('item-category'); if (cat) cat.addEventListener('change', sync);
        sync();

        const om = window.openModal;
        if (typeof om === 'function') window.openModal = function () { reset(); return om.apply(this, arguments); };

        /* после сохранения кладём треки и данные издания в релиз */
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            const p = pending, type = $('edit-type').value, editId = $('edit-id').value;
            const keys = ['cds', 'vinyls', type];
            const snap = {}; keys.forEach(k => { if (Array.isArray(data[k])) snap[k] = new Set(data[k].map(x => x.id)); });
            const r = await si.apply(this, arguments);
            if (p) {
                let it = null;
                if (editId) { for (const k of keys) { it = (data[k] || []).find(x => String(x.id) === String(editId)); if (it) break; } }
                else { for (const k of Object.keys(snap)) { it = (data[k] || []).find(x => !snap[k].has(x.id)); if (it) break; } }
                if (it) {
                    if (p.tracks.length && (!Array.isArray(it.tracks) || !it.tracks.length)) it.tracks = p.tracks;
                    if (Object.keys(p.phys).length) { it.phys = it.phys && typeof it.phys === 'object' ? it.phys : {}; Object.keys(p.phys).forEach(k => { if (!it.phys[k]) it.phys[k] = p.phys[k]; }); }
                    try { persistData(); updateUI(); } catch (_) {}
                    pending = null;
                }
            }
            return r;
        };
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
