/* Авто-бэкап (65-auto-backup.js, подключается после 64-showcase.js).
   Раз в N дней (по умолчанию 7) сайт делает резервную копию .json или напоминает о ней.
   • Chrome / Edge / Opera на компьютере: можно выбрать ПАПКУ — копии сохраняются в неё сами, без диалогов
     (старые удаляются, остаётся 5 последних файлов mirvel_auto_*.json). Выбери папку, которую синхронизирует
     Google Drive / Dropbox / OneDrive — копия окажется ещё и в облаке.
     После перезапуска браузера Chrome иногда просит подтвердить доступ к папке — тогда появляется карточка с одной кнопкой.
   • Остальные браузеры (Firefox, Safari, телефон): карточка «Пора сделать бэкап» с кнопкой «Скачать».
   Хранение: data.autoBackup = { on, days, snooze, dir } (необязательное поле, попадает в бэкап).
   Поле «последний бэкап» общее: data.lastBackup (его же ставит «Экспорт (.json)»), поэтому ручной экспорт тоже сдвигает срок.
   Сама папка (handle) лежит в отдельной IndexedDB «mirvel_hub_backup» — в .json она не попадает.
   Откат: убрать '65-auto-backup.js' из списка SCRIPTS в 00-storage.js. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const DAY = 864e5;
    const MIN_ITEMS = 10;                 // меньше — копировать нечего
    const KEEP = 5;                       // сколько файлов держим в папке
    const PREFIX = 'mirvel_auto_';
    const DB = 'mirvel_hub_backup', ST = 'h', HK = 'dir';
    const FS = typeof window.showDirectoryPicker === 'function';
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const esc2 = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    let busy = false;

    /* ---------- настройки ---------- */
    const cfg = () => Object.assign({ on: true, days: 7, snooze: 0, dir: '' },
        (data && data.autoBackup && typeof data.autoBackup === 'object' && !Array.isArray(data.autoBackup)) ? data.autoBackup : {});
    function setCfg(patch) {
        data.autoBackup = Object.assign(cfg(), patch);
        try { persistData(); } catch (_) {}
    }
    const itemCount = () => ['cds', 'vinyls', 'games', 'stuff', 'wishlists'].reduce((n, k) => n + (Array.isArray(data[k]) ? data[k].length : 0), 0);
    const fmt = ts => new Date(ts).toLocaleString((window.mirvelLocale ? mirvelLocale() : 'ru-RU'), { dateStyle: 'medium', timeStyle: 'short' });

    /* ---------- папка (handle) в IndexedDB ---------- */
    const openDb = () => new Promise((res, rej) => {
        if (!('indexedDB' in window)) return rej(new Error('no idb'));
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(ST);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
    async function getDir() {
        if (!FS) return null;
        try {
            const db = await openDb();
            return await new Promise((res, rej) => { const q = db.transaction(ST).objectStore(ST).get(HK); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); });
        } catch (_) { return null; }
    }
    async function putDir(handle) {
        try {
            const db = await openDb();
            await new Promise((res, rej) => {
                const tx = db.transaction(ST, 'readwrite');
                if (handle) tx.objectStore(ST).put(handle, HK); else tx.objectStore(ST).delete(HK);
                tx.oncomplete = res; tx.onerror = () => rej(tx.error);
            });
            return true;
        } catch (_) { return false; }
    }
    async function hasAccess(dir, ask) {
        const o = { mode: 'readwrite' };
        try {
            if ((await dir.queryPermission(o)) === 'granted') return true;
            if (ask) return (await dir.requestPermission(o)) === 'granted';
        } catch (_) {}
        return false;
    }

    /* ---------- запись копии ---------- */
    const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`; };
    async function writeToDir(dir) {
        const prevLast = data.lastBackup;
        data.lastBackup = Date.now();                       // чтобы это время уже лежало внутри файла
        try {
            const fh = await dir.getFileHandle(`${PREFIX}${stamp()}.json`, { create: true });
            const w = await fh.createWritable();
            await w.write(JSON.stringify(data));
            await w.close();
        } catch (e) { data.lastBackup = prevLast; throw e; }
        try {                                               // оставляем KEEP последних, трогаем только свои файлы
            const names = [];
            for await (const [n, h] of dir.entries()) if (h.kind === 'file' && n.startsWith(PREFIX) && n.endsWith('.json')) names.push(n);
            names.sort();
            while (names.length > KEEP) await dir.removeEntry(names.shift());
        } catch (_) {}
        persistData();
    }

    /** manual = true, когда это клик пользователя (можно показывать диалоги доступа) */
    async function run(manual) {
        if (busy) return;
        busy = true;
        try {
            const dir = await getDir();
            if (dir && await hasAccess(dir, manual)) {
                try {
                    await writeToDir(dir);
                    hideBanner();
                    toast(`Авто-бэкап сохранён в папку «${esc2(dir.name)}» 🛟`, 'success');
                } catch (e) {
                    console.warn('[MIRVEL] авто-бэкап: не записалось', e);
                    toast('Не удалось записать в папку — скачиваю файл вместо этого', 'error');
                    if (manual) window.exportData(); else showBanner('dl');
                }
            } else if (manual) {
                window.exportData();                         // нет папки / отказали в доступе — обычное скачивание
                hideBanner();
            } else {
                showBanner(dir ? 'perm' : 'dl', dir && dir.name);
            }
        } finally { busy = false; refresh(); }
    }

    /* ---------- когда пора ---------- */
    function isDue() {
        const c = cfg();
        if (!c.on || itemCount() < MIN_ITEMS || Date.now() < (Number(c.snooze) || 0)) return false;
        return Date.now() - (Number(data.lastBackup) || 0) >= c.days * DAY;
    }
    function check() {
        try { if (!isDue() || document.visibilityState !== 'visible' || $('ab-banner')) return; } catch (_) { return; }
        run(false);
    }

    /* ---------- карточка-напоминание ---------- */
    function css() {
        if ($('ab-style')) return;
        const s = document.createElement('style'); s.id = 'ab-style';
        s.textContent = `#ab-banner{position:fixed;right:14px;bottom:70px;z-index:60;max-width:330px;padding:14px 16px;border-radius:18px;background:rgba(18,18,26,.96);border:1px solid rgba(52,211,153,.35);box-shadow:0 12px 40px rgba(0,0,0,.5);color:#e5e7eb;font:500 13px/1.4 system-ui,sans-serif}
#ab-banner b{display:block;font-size:14px;margin-bottom:4px}
#ab-banner .ab-row{display:flex;gap:8px;margin-top:10px}
#ab-banner button{flex:1;padding:8px 10px;border-radius:12px;font-weight:700;font-size:12px;cursor:pointer;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#e5e7eb}
#ab-banner button.ab-go{background:rgba(16,185,129,.35);border-color:rgba(52,211,153,.5);color:#d1fae5}
#ab-box select{background:#14141c;color:#e5e7eb}`;
        document.head.appendChild(s);
    }
    function hideBanner() { const b = $('ab-banner'); if (b) b.remove(); }
    function showBanner(kind, dirName) {
        if ($('ab-banner')) return;
        css();
        const last = Number(data.lastBackup) || 0;
        const ago = last ? `Последняя копия — ${Math.max(1, Math.round((Date.now() - last) / DAY))} дн. назад.` : 'Копию ещё ни разу не делали.';
        const b = document.createElement('div');
        b.id = 'ab-banner';
        b.innerHTML = kind === 'perm'
            ? `<b>🛟 Пора сделать бэкап</b>${ago} Браузеру нужно подтвердить доступ к папке «${esc2(dirName || '')}».<div class="ab-row"><button type="button" class="ab-go" data-ab="go">Сохранить в папку</button><button type="button" data-ab="later">Позже</button></div>`
            : `<b>🛟 Пора сделать бэкап</b>${ago} Данные лежат только в этом браузере.<div class="ab-row"><button type="button" class="ab-go" data-ab="go">Скачать .json</button><button type="button" data-ab="later">Позже</button></div>`;
        b.addEventListener('click', e => {
            const t = e.target.closest('[data-ab]'); if (!t) return;
            if (t.dataset.ab === 'go') run(true);
            else { setCfg({ snooze: Date.now() + DAY }); hideBanner(); }
        });
        document.body.appendChild(b);
    }

    /* ---------- блок в «Настройках» ---------- */
    function build() {
        if ($('ab-box')) return;
        const card = $('last-backup-text') && $('last-backup-text').closest('.glass');
        if (!card) return;
        css();
        const box = document.createElement('div');
        box.id = 'ab-box';
        box.className = 'pt-4 mt-1 border-t border-white/10 space-y-3';
        box.innerHTML = `<p class="text-xs font-black text-emerald-400 uppercase tracking-widest">🛟 Авто-бэкап</p>
            <label class="flex items-center justify-between gap-3 text-xs text-gray-300"><span>Делать копию сам / напоминать</span><input type="checkbox" id="ab-on" class="w-4 h-4"></label>
            <div class="flex items-center justify-between gap-3 text-xs text-gray-300"><span>Как часто</span>
                <select id="ab-days" class="border border-white/10 rounded-lg px-2 py-1">
                    <option value="1">каждый день</option><option value="3">раз в 3 дня</option><option value="7">раз в неделю</option>
                    <option value="14">раз в 2 недели</option><option value="30">раз в месяц</option></select></div>
            <div id="ab-dir-row" class="space-y-2"></div>
            <p id="ab-info" class="text-[11px] text-gray-500"></p>
            <button type="button" id="ab-now" class="w-full py-2.5 rounded-xl text-xs font-bold transition" style="background:rgba(16,185,129,.18);border:1px solid rgba(52,211,153,.35);color:#6ee7b7">🛟 Сделать бэкап сейчас</button>`;
        card.appendChild(box);
        $('ab-on').onchange = e => { setCfg({ on: e.target.checked }); if (e.target.checked) check(); else hideBanner(); refresh(); };
        $('ab-days').onchange = e => { setCfg({ days: Number(e.target.value) || 7, snooze: 0 }); refresh(); check(); };
        $('ab-now').onclick = () => run(true);
        $('ab-dir-row').addEventListener('click', async e => {
            const t = e.target.closest('[data-abdir]'); if (!t) return;
            if (t.dataset.abdir === 'forget') { await putDir(null); setCfg({ dir: '' }); toast('Папка отвязана — дальше будет напоминание со скачиванием'); refresh(); return; }
            try {
                const dir = await window.showDirectoryPicker({ id: 'mirvel-backup', mode: 'readwrite' });
                if (!(await putDir(dir))) throw new Error('не удалось запомнить папку');
                setCfg({ dir: dir.name, snooze: 0 });
                toast(`Папка «${esc2(dir.name)}» выбрана ✅`, 'success');
                await run(true);                              // сразу проверяем, что запись работает
            } catch (err) {
                if (err && err.name !== 'AbortError') toast('Не удалось выбрать папку: ' + esc2(err.message || err), 'error');
            }
            refresh();
        });
        refresh();
    }

    function refresh() {
        const box = $('ab-box'); if (!box) return;
        const c = cfg();
        $('ab-on').checked = !!c.on;
        $('ab-days').value = String(c.days);
        $('ab-days').disabled = !c.on;
        const row = $('ab-dir-row');
        if (!FS) {
            row.innerHTML = '<p class="text-[11px] text-gray-500">Этот браузер не умеет сам писать в папку (так умеют Chrome / Edge / Opera на компьютере). Вместо этого придёт напоминание и кнопка «Скачать».</p>';
        } else if (c.dir) {
            row.innerHTML = `<p class="text-[11px] text-emerald-300">📁 Папка: «${esc2(c.dir)}» — копии кладутся туда сами (хранятся ${KEEP} последних).</p>
                <button type="button" data-abdir="pick" class="w-full bg-white/5 border border-white/10 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition">📁 Другая папка</button>
                <button type="button" data-abdir="forget" class="w-full bg-white/5 border border-white/10 py-2 rounded-xl text-xs font-bold text-gray-400 hover:bg-white/10 transition">Не сохранять в папку</button>`;
        } else {
            row.innerHTML = `<button type="button" data-abdir="pick" class="w-full bg-white/5 border border-white/10 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 transition">📁 Выбрать папку для авто-копий</button>
                <p class="text-[11px] text-gray-500">Выберите папку, которую синхронизирует Google Drive / Dropbox / OneDrive — копия окажется и в облаке. Chrome не пускает в корень диска и системные папки («Документы», «Загрузки») — создайте внутри них свою подпапку.</p>`;
        }
        const last = Number(data.lastBackup) || 0;
        let info = last ? `Последняя копия: ${fmt(last)}. ` : 'Копию ещё не делали. ';
        if (!c.on) info += 'Авто-бэкап выключен.';
        else if (itemCount() < MIN_ITEMS) info += `Включится, когда в коллекции будет хотя бы ${MIN_ITEMS} записей.`;
        else {
            const left = Math.ceil((last + c.days * DAY - Date.now()) / DAY);
            info += (!last || left <= 0) ? 'Пора — следующая копия сделается при ближайшей проверке.' : `Следующая — примерно через ${left} дн.`;
        }
        $('ab-info').textContent = info;
    }

    /* ---------- запуск ---------- */
    const baseRender = typeof renderAll === 'function' ? renderAll : null;
    if (baseRender) renderAll = function () { baseRender.apply(this, arguments); try { build(); refresh(); } catch (_) {} };
    window.runAutoBackup = () => run(true);

    function start() {
        try { build(); } catch (_) {}
        setTimeout(check, 4000);
        setInterval(check, 30 * 60 * 1000);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(check, 1500); });
    }
    if (window.MirvelStore && !MirvelStore.booting) start();
    else document.addEventListener('mirvel-ready', start, { once: true });
})();
