/* =========================================================
   MIRVEL HUB — 74-comfort.js («удобство», подключается последним)
   Мелочи, которые делают сайт приятнее в руках и на мышке. Данные и логику страниц не трогает.
   • кнопка «наверх» в длинных списках (появляется после прокрутки)
   • тач-экраны: у мелких кнопок (точки темы, чипы-фильтры) увеличена область нажатия — сама кнопка не меняется
   • телефон: плавающие кнопки справа уезжают при прокрутке вниз и возвращаются при прокрутке вверх
   • телефон: уведомления компактнее, карточка «Пора сделать бэкап» не такая громоздкая
   • «Отправить бэкап» через системное меню «Поделиться» (Telegram, Drive, почта…) — если браузер это умеет
   • v20.92: справка по клавишам («?»), переходы «G» + буква, «Проверить файл бэкапа» (только просмотр, данные не трогает)
   Откат: убрать '74-comfort.js' из списка в 00-storage.js (или просто удалить файл).
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const phone = window.matchMedia('(max-width: 767px)');

    const css = document.createElement('style');
    css.id = 'mh-comfort-css';
    css.textContent = `
    /* ---------- «наверх» ---------- */
    #mh-totop{position:fixed;z-index:44;right:100px;bottom:32px;width:44px;height:44px;border-radius:999px;display:flex;align-items:center;justify-content:center;
        font-size:18px;font-weight:900;color:#fff;background:rgba(var(--theme-rgb,139,92,246),.85);border:1px solid rgba(255,255,255,.22);box-shadow:0 8px 24px rgba(0,0,0,.45);
        cursor:pointer;opacity:0;pointer-events:none;translate:0 12px;transition:opacity .25s,translate .25s,filter .2s;-webkit-tap-highlight-color:transparent}
    #mh-totop.is-on{opacity:1;pointer-events:auto;translate:0 0}
    #mh-totop:hover{filter:brightness(1.15)}
    @media(max-width:767px){#mh-totop{right:auto;left:12px;bottom:calc(72px + env(safe-area-inset-bottom,0px))}}
    @media print{#mh-totop{display:none!important}}

    /* ---------- область нажатия на тач-экранах ---------- */
    @media (pointer:coarse){
        .theme-dot,.mq-chip,.hero-chip,.cu-bar-t,.cu-bar-cfg,.mq-add,.mq-toggle,.fv-b{position:relative}
        .theme-dot::after{content:'';position:absolute;inset:-10px}
        .mq-chip::after,.hero-chip::after,.cu-bar-t::after,.cu-bar-cfg::after,.mq-add::after,.mq-toggle::after,.fv-b::after{content:'';position:absolute;inset:-8px -3px}
    }

    /* ---------- телефон ---------- */
    @media (max-width:767px){
        div.fixed.bottom-8.right-8{transition:translate .25s ease,opacity .25s ease}
        body.mh-fab-away div.fixed.bottom-8.right-8{translate:0 160px;opacity:0;pointer-events:none}
        #toast-container .toast{padding:10px 12px;font-size:13px;gap:8px}
        #toast-container .toast > span:last-child{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
        body #ab-banner{left:12px;right:12px;max-width:none;bottom:calc(68px + env(safe-area-inset-bottom,0px));padding:10px 12px;border-radius:16px}
        body #ab-banner .ab-row{margin-top:8px}
    }
    #ab-banner .ab-row{flex-wrap:wrap}
    #ab-banner .mh-share-btn{flex:1 1 100%}
    .mh-share-row{margin-top:10px}
    .mh-share-btn{width:100%;padding:10px 12px;border-radius:12px;font-size:12px;font-weight:800;color:#fff;cursor:pointer;
        background:rgba(var(--theme-rgb,139,92,246),.3);border:1px solid rgba(var(--theme-rgb,139,92,246),.55)}
    .mh-share-btn:hover{filter:brightness(1.15)}
    .mh-share-btn:disabled{opacity:.5;cursor:default}
    `;
    document.head.appendChild(css);

    /* ---------- кнопка «наверх» + прячем плавающие кнопки при прокрутке вниз ---------- */
    const top = document.createElement('button');
    top.id = 'mh-totop'; top.type = 'button'; top.textContent = '↑';
    top.setAttribute('aria-label', 'Наверх'); top.title = 'Наверх';
    top.addEventListener('click', () => { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); } });
    document.body.appendChild(top);

    let lastY = window.scrollY, ticking = false, idle = 0;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            const y = window.scrollY, d = y - lastY;
            top.classList.toggle('is-on', y > 700);
            if (phone.matches) {
                if (d > 12 && y > 160) document.body.classList.add('mh-fab-away');
                else if (d < -6 || y < 120) document.body.classList.remove('mh-fab-away');
                clearTimeout(idle);
                idle = setTimeout(() => document.body.classList.remove('mh-fab-away'), 1400);   // остановился — кнопки возвращаются
            }
            lastY = y;
        });
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ---------- «Отправить бэкап» ---------- */
    const mk = (type) => new File(['{}'], 'mirvel_backup.json', { type });
    function shareType() {
        try {
            if (!navigator.share || !navigator.canShare) return '';
            if (navigator.canShare({ files: [mk('application/json')] })) return 'application/json';
            if (navigator.canShare({ files: [mk('text/plain')] })) return 'text/plain';   // имя .json остаётся, тип — «текст»: так принимают больше приложений
        } catch (_) {}
        return '';
    }
    const SHARE_TYPE = shareType();
    async function sendBackup(btn) {
        if (!SHARE_TYPE || typeof data === 'undefined') return;
        const label = btn && btn.textContent;
        if (btn) { btn.disabled = true; btn.textContent = 'Готовлю файл…'; }
        try {
            const stamp = typeof todayStamp === 'function' ? todayStamp() : new Date().toISOString().slice(0, 10);
            const file = new File([JSON.stringify(data, null, 2)], `mirvel_backup_${stamp}.json`, { type: SHARE_TYPE });
            await navigator.share({ files: [file], title: 'MIRVEL HUB — бэкап' });
            data.lastBackup = Date.now();
            if (typeof persistData === 'function') persistData();
            if (typeof showToast === 'function') showToast('Бэкап отправлен 📤', 'success');
            const b = $('ab-banner'); if (b) b.remove();
            if (typeof updateUI === 'function') { try { updateUI(); } catch (_) {} }
        } catch (e) {
            if (!e || e.name !== 'AbortError') { if (typeof showToast === 'function') showToast('Не получилось отправить — скачай файл кнопкой «.json»', 'error'); }
        } finally { if (btn) { btn.disabled = false; btn.textContent = label; } }
    }
    function addShareButtons() {
        if (!SHARE_TYPE) return;
        // карточка «Пора сделать бэкап»
        const row = document.querySelector('#ab-banner .ab-row');
        if (row && !row.querySelector('.mh-share-btn')) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'mh-share-btn'; b.textContent = '📤 Отправить (Telegram, Drive…)';
            b.style.flexBasis = '100%';
            b.addEventListener('click', () => sendBackup(b));
            row.prepend(b);
        }
        // настройки → «Данные и хранилище»
        const last = $('last-backup-text');
        if (last && !document.getElementById('mh-share-settings')) {
            const w = document.createElement('div'); w.id = 'mh-share-settings'; w.className = 'mh-share-row';
            w.innerHTML = '<button type="button" class="mh-share-btn">📤 Отправить бэкап (Telegram, Drive, почта…)</button>';
            w.firstChild.addEventListener('click', () => sendBackup(w.firstChild));
            last.insertAdjacentElement('afterend', w);
        }
    }
    if (SHARE_TYPE) {
        new MutationObserver(addShareButtons).observe(document.body, { childList: true, subtree: true });
        addShareButtons();
    }

    /* ---------- v20.92: окна-помощники (свои id без «-modal», чтобы не пересекаться со старой логикой окон) ---------- */
    const st2 = document.createElement('style');
    st2.id = 'mh-comfort-css2';
    st2.textContent = `
    .mh-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:mhOvIn .16s ease-out}
    .mh-ov-card{width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:22px 24px;border-radius:22px;color:#e5e7eb;background:rgba(17,17,24,.97);border:1px solid rgba(255,255,255,.1);box-shadow:0 24px 70px rgba(0,0,0,.6)}
    .mh-ov-card h3{font-size:18px;font-weight:900;color:#fff;margin:0 0 4px}
    .mh-ov-card .mh-sub{font-size:12px;color:#9ca3af;margin-bottom:14px;line-height:1.4}
    .mh-ov-x{float:right;margin:-6px -8px 0 8px;width:32px;height:32px;border-radius:999px;border:0;background:rgba(255,255,255,.06);color:#9ca3af;font-size:15px;cursor:pointer}
    .mh-ov-x:hover{background:rgba(255,255,255,.14);color:#fff}
    .mh-keys{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;font-size:13px}
    .mh-keys h4,.mh-bk h4{grid-column:1/-1;margin:10px 0 0;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#9ca3af;font-weight:800}
    .mh-keys h4:first-child{margin-top:0}
    .mh-keys kbd{display:inline-block;min-width:26px;text-align:center;padding:3px 8px;border-radius:8px;font:800 12px ui-monospace,Menlo,Consolas,monospace;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-bottom-width:2px}
    .mh-bk table{width:100%;border-collapse:collapse;font-size:13px}
    .mh-bk th{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#9ca3af;text-align:right;padding:4px 6px;font-weight:800}
    .mh-bk th:first-child,.mh-bk td:first-child{text-align:left}
    .mh-bk td{padding:7px 6px;border-top:1px solid rgba(255,255,255,.06);text-align:right;font-variant-numeric:tabular-nums}
    .mh-bk .d-up{color:#34d399;font-weight:800}.mh-bk .d-down{color:#f87171;font-weight:800}.mh-bk .d-eq{color:#6b7280}
    .mh-bk .mh-verdict{margin-top:14px;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.45;font-weight:600}
    .mh-bk .v-ok{background:rgba(52,211,153,.12);border:1px solid rgba(52,211,153,.35);color:#a7f3d0}
    .mh-bk .v-warn{background:rgba(248,113,113,.12);border:1px solid rgba(248,113,113,.4);color:#fecaca}
    @keyframes mhOvIn{from{opacity:0}to{opacity:1}}
    @media(prefers-reduced-motion:reduce){.mh-ov{animation:none}}
    `;
    document.head.appendChild(st2);

    const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function closeOv() { const o = $('mh-ov'); if (o) o.remove(); }
    function openOv(html) {
        closeOv();
        const o = document.createElement('div');
        o.id = 'mh-ov'; o.className = 'mh-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
        o.innerHTML = '<div class="mh-ov-card"><button type="button" class="mh-ov-x" aria-label="Закрыть">✕</button>' + html + '</div>';
        o.addEventListener('mousedown', e => { if (e.target === o) closeOv(); });
        o.querySelector('.mh-ov-x').addEventListener('click', closeOv);
        document.body.appendChild(o);
        o.querySelector('.mh-ov-x').focus();
        return o;
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('mh-ov')) { e.stopPropagation(); closeOv(); } }, true);

    /* ---------- справка по клавишам («?») и переходы «g» → буква ---------- */
    const GO = { h: ['home', 'Главная'], c: ['cds', 'CD'], v: ['vinyls', 'Винил'], g: ['games', 'Игры'], s: ['stuff', 'Вещи'], w: ['wishlists', 'Желаемое'], t: ['tiers', 'Тир-листы'], a: ['analytics', 'Статистика'], r: ['achievements', 'Достижения'], p: ['profile', 'Настройки'] };
    function showKeys() {
        const k = (...a) => a.map(x => '<kbd>' + x + '</kbd>').join(' ');
        const go = Object.keys(GO).map(l => '<span>' + k('g', l) + '</span><span>' + GO[l][1] + '</span>').join('');
        openOv('<h3>Горячие клавиши</h3><div class="mh-sub">Работают, когда курсор не в поле ввода и нет открытых окон.</div><div class="mh-keys">'
            + '<h4>Основное</h4>'
            + '<span>' + k('Ctrl', 'K') + '</span><span>Поиск по всему хабу и команды</span>'
            + '<span>' + k('/') + '</span><span>Поиск на текущей странице</span>'
            + '<span>' + k('N') + '</span><span>Быстро добавить</span>'
            + '<span>' + k('M') + '</span><span>Заметки</span>'
            + '<span>' + k('Esc') + '</span><span>Закрыть окно</span>'
            + '<span>' + k('?') + '</span><span>Эта справка</span>'
            + '<h4>Переходы: нажми G, затем букву</h4>' + go + '</div>');
    }
    window.mhShowKeys = showKeys;
    let gAt = 0;
    document.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        const pal = $('command-palette');
        if ((pal && !pal.classList.contains('hidden')) || $('mh-ov')) return;
        if (typeof openModals === 'function' && openModals().length) return;
        if (e.key === '?') { e.preventDefault(); showKeys(); return; }
        const now = Date.now();
        if (gAt && now - gAt < 1200 && !e.shiftKey) {
            const dest = GO[(e.key || '').toLowerCase()];
            gAt = 0;
            if (dest && typeof showPage === 'function' && $(dest[0])) { e.preventDefault(); showPage(dest[0]); window.scrollTo(0, 0); return; }
        }
        gAt = (e.code === 'KeyG' && !e.shiftKey) ? now : 0;
    });
    try {
        if (typeof PALETTE_ACTIONS !== 'undefined' && Array.isArray(PALETTE_ACTIONS) && !PALETTE_ACTIONS.some(a => a && a.title === 'Горячие клавиши'))
            PALETTE_ACTIONS.push({ icon: '⌨️', title: 'Горячие клавиши', hint: 'Справка (клавиша ?)', run: showKeys });
    } catch (_) {}

    /* ---------- «Проверить файл бэкапа»: читает .json и показывает, что в нём, ничего не записывая ---------- */
    const BK_ROWS = [['cds', 'CD'], ['vinyls', 'Винил'], ['games', 'Игры'], ['stuff', 'Вещи'], ['wishlists', 'Желаемое'], ['quickNotes', 'Заметки'], ['prompts', 'Промпты'], ['unlockedAchievements', 'Ачивки']];
    function checkBackupFile(file) {
        const rd = new FileReader();
        rd.onerror = () => openOv('<h3>Не удалось прочитать файл</h3>');
        rd.onload = () => {
            let j;
            try { j = JSON.parse(rd.result); } catch (_) { j = null; }
            if (!j || typeof j !== 'object' || Array.isArray(j)) {
                openOv('<div class="mh-bk"><h3>Файл не подходит</h3><div class="mh-sub">' + escH(file.name) + '</div><div class="mh-verdict v-warn">Это не бэкап MIRVEL HUB (не читается как JSON-объект). Импортировать его не стоит.</div></div>');
                return;
            }
            const cur = (typeof data !== 'undefined' && data) || {};
            const len = o => (Array.isArray(o) ? o.length : 0);
            let rows = '', less = 0, known = 0;
            BK_ROWS.forEach(([k, name], ix) => {
                const a = len(j[k]), b = len(cur[k]);
                if (Array.isArray(j[k])) known++;
                const d = a - b;
                if (d < 0 && ix < 5) less++;   // предупреждаем только про коллекцию (CD, винил, игры, вещи, желаемое)
                rows += '<tr><td>' + name + '</td><td>' + a + '</td><td>' + b + '</td><td class="' + (d > 0 ? 'd-up' : d < 0 ? 'd-down' : 'd-eq') + '">' + (d > 0 ? '+' + d : d === 0 ? '=' : d) + '</td></tr>';
            });
            const withImg = ['cds', 'vinyls', 'games', 'stuff'].reduce((n, k) => n + (Array.isArray(j[k]) ? j[k].filter(x => x && x.img).length : 0), 0);
            const when = j.lastBackup ? new Date(j.lastBackup).toLocaleString('ru-RU') : '—';
            const kb = file.size > 1048576 ? (file.size / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(file.size / 1024)) + ' КБ';
            let verdict;
            if (!known) verdict = '<div class="mh-verdict v-warn">В файле нет ни одного раздела коллекции. Похоже, это не бэкап — импорт заменит данные пустыми.</div>';
            else if (less) verdict = '<div class="mh-verdict v-warn">В файле меньше записей, чем у тебя сейчас (красные «−»). Если импортируешь его, текущие данные будут заменены — сначала скачай свежий бэкап.</div>';
            else verdict = '<div class="mh-verdict v-ok">Файл читается, записей не меньше, чем сейчас. Импорт полностью заменяет текущие данные содержимым файла.</div>';
            openOv('<div class="mh-bk"><h3>Проверка бэкапа</h3><div class="mh-sub">' + escH(file.name) + ' · ' + kb + ' · последний бэкап в файле: ' + escH(when) + ' · обложек: ' + withImg + '<br>Ничего не записано и не изменено — это только просмотр.</div>'
                + '<table><thead><tr><th>Раздел</th><th>В файле</th><th>Сейчас</th><th>Разница</th></tr></thead><tbody>' + rows + '</tbody></table>' + verdict + '</div>');
        };
        rd.readAsText(file);
    }
    function addCheckButton() {
        const last = $('last-backup-text');
        if (!last || $('mh-bk-check')) return;
        const w = document.createElement('div'); w.id = 'mh-bk-check'; w.className = 'mh-share-row';
        w.innerHTML = '<button type="button" class="mh-share-btn" style="background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.14)">🔎 Проверить файл бэкапа (без импорта)</button><input type="file" accept=".json,application/json" class="hidden" style="display:none">';
        const btn = w.firstChild, inp = w.lastChild;
        btn.addEventListener('click', () => inp.click());
        inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) checkBackupFile(f); });
        const after = $('mh-share-settings') || last;
        after.insertAdjacentElement('afterend', w);
    }
    new MutationObserver(addCheckButton).observe(document.body, { childList: true, subtree: true });
    addCheckButton();

    onScroll();
})();
