/* Ненавязчивые подсказки: маленькая карточка в углу, редко и только про то, с чем вы реально взаимодействуете.
   Игры: от ~20 ч в счётчике или открывали недавно. Вещи: открывали несколько раз за последний месяц.
   Непротронутое (0 часов, никогда не открывали) не трогаем.
   Хранение: data.nudge = { off, opens:{'g:id':[ts…]}, hrs:{'g:id':{h,ts}}, snooze:{key:ts}, never:{key:true}, day:{d,n}, last } */
(() => {
    const $ = id => document.getElementById(id);
    const DAY = 864e5;
    const MIN_GAP = 25 * 60e3, FIRST_WAIT = 2 * 60e3, MAX_PER_DAY = 3, SHOW_MS = 14000;
    let cur = null, timer = 0, lastInput = Date.now(), booted = Date.now();

    function N() {
        let n = data.nudge;
        if (!n || typeof n !== 'object' || Array.isArray(n)) n = data.nudge = {};
        ['opens', 'hrs', 'snooze', 'never', 'day'].forEach(k => { if (!n[k] || typeof n[k] !== 'object' || Array.isArray(n[k])) n[k] = {}; });
        return n;
    }
    let saveT = 0;
    const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { persistData(); } catch (_) {} }, 2500); };
    const esc2 = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    /* ---- учёт: что открывали ---- */
    function noteOpen(key) {
        const n = N(), a = n.opens[key] || (n.opens[key] = []);
        a.push(Date.now()); if (a.length > 6) a.splice(0, a.length - 6);
        saveSoon();
    }
    document.addEventListener('click', e => {
        const t = e.target; if (!t || !t.closest) return;
        const g = t.closest('[data-gid]');
        if (g && !t.closest('[data-act]')) { noteOpen('g:' + g.dataset.gid); return; }
        const s = t.closest('.mh-st-card[data-mid]');
        if (s && !t.closest('[data-more],.mh-fav,[data-custom-price]')) noteOpen('s:' + s.dataset.mid);
    }, true);
    ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true }));

    const recent = (key, days) => (N().opens[key] || []).filter(t => Date.now() - t < days * DAY).length;

    /* ---- слежение за часами: когда они менялись в последний раз ---- */
    function trackHours() {
        const n = N(); let ch = false;
        (data.games || []).forEach(g => {
            const k = 'g:' + g.id, h = Number(g.hours) || 0, r = n.hrs[k];
            if (!r || r.h !== h) { n.hrs[k] = { h, ts: Date.now() }; ch = true; }
        });
        if (ch) saveSoon();
    }

    /* ---- кандидаты ---- */
    function candidates() {
        const n = N(), now = Date.now(), out = [];
        const free = k => !n.never[k] && !(n.snooze[k] > now);
        (data.games || []).forEach(g => {
            const k = 'g:' + g.id; if (g.hidden || !free(k)) return;
            const h = Number(g.hours) || 0, op14 = recent(k, 14);
            if (!(h >= 20 || op14 >= 1)) return;                      // непротронутое не трогаем
            const age = now - ((n.hrs[k] && n.hrs[k].ts) || now);
            const title = esc2(g.title || 'игра');
            if ((h >= 20 || (h > 0 && op14 >= 2)) && age >= 14 * DAY)
                out.push({ key: k, w: 3, icon: '⏱', text: `О, а может, уже стоит обновить количество часов в «${title}»? Сейчас там ${h} ч.`, act: 'Обновить', go: () => openGame(g.id, true) });
            else if (!Number(g.rating) && h >= 10 && recent(k, 30) >= 1)
                out.push({ key: k, w: 2, icon: '⭐', text: `Как тебе «${title}»? Оценки пока нет.`, act: 'Оценить', go: () => openGame(g.id, false) });
        });
        (data.stuff || []).forEach(s => {
            const k = 's:' + s.id; if (!free(k)) return;
            if (recent(k, 30) >= 2 && !Number(s.rating))
                out.push({ key: k, w: 1, icon: '📦', text: `Часто открываешь «${esc2(s.title || 'вещь')}». Поставишь оценку или заметку?`, act: 'Открыть', go: () => { try { showPage('stuff'); window.openStuffDetail && window.openStuffDetail(s.id); } catch (_) {} } });
        });
        return out;
    }
    function pick(list) {
        const bag = []; list.forEach(c => { for (let i = 0; i < c.w; i++) bag.push(c); });
        return bag.length ? bag[Math.floor(Math.random() * bag.length)] : null;
    }
    function openGame(id, focusHours) {
        try { showPage('games'); } catch (_) {}
        if (focusHours) {                       // часы правятся в окне редактирования игры
            try { window.openGameModal(id); } catch (_) {}
            setTimeout(() => { const el = $('gx-hours') || $('gd-hours'); if (el) { el.focus(); el.select && el.select(); } }, 250);
        } else { try { window.openGameDetail && window.openGameDetail(id); } catch (_) {} }
    }

    /* ---- показ ---- */
    function busy() {
        return [...document.querySelectorAll('.fixed.inset-0, [id$="-modal"], [id$="-detail"]')].some(e => !e.classList.contains('hidden') && e.getClientRects().length && getComputedStyle(e).position === 'fixed');
    }
    function hide(snoozeDays) {
        const el = $('mh-nudge'); clearTimeout(timer);
        if (cur && snoozeDays) { N().snooze[cur.key] = Date.now() + snoozeDays * DAY; saveSoon(); }
        cur = null;
        if (el) { el.classList.remove('is-in'); el.classList.add('is-out'); setTimeout(() => el.remove(), 300); }
    }
    function show(c, manual) {
        const n = N(); hide(0);
        cur = c;
        const el = document.createElement('aside'); el.id = 'mh-nudge'; el.setAttribute('role', 'status');
        el.innerHTML = `<div class="nd-body"><span class="nd-ic">${c.icon}</span><p>${c.text}</p><button type="button" class="nd-x" data-a="later" aria-label="Закрыть">✕</button></div>
            <div class="nd-btns"><button type="button" class="nd-go" data-a="go">${c.act}</button><button type="button" data-a="later">Позже</button><button type="button" data-a="never">Не напоминать про это</button></div>
            <button type="button" class="nd-off" data-a="off">Выключить все подсказки</button><span class="nd-bar"></span>`;
        el.addEventListener('click', e => {
            const a = e.target.closest('button')?.dataset.a; if (!a) return;
            if (a === 'go') { const g = c.go; hide(7); g(); }
            else if (a === 'later') hide(3);
            else if (a === 'never') { N().never[c.key] = true; hide(0); saveSoon(); try { showToast('Больше не напомню про это'); } catch (_) {} }
            else if (a === 'off') { N().off = true; hide(0); saveSoon(); try { showToast('Подсказки выключены. Включить: Настройки хаба → 💡 Подсказки'); } catch (_) {} }
        });
        el.addEventListener('mouseenter', () => { clearTimeout(timer); el.classList.add('is-paused'); });
        el.addEventListener('mouseleave', () => { el.classList.remove('is-paused'); clearTimeout(timer); timer = setTimeout(() => hide(7), 6000); });
        document.body.appendChild(el);
        requestAnimationFrame(() => el.classList.add('is-in'));
        timer = setTimeout(() => hide(7), SHOW_MS);
        if (!manual) {
            const d = new Date().toISOString().slice(0, 10);
            if (n.day.d !== d) n.day = { d, n: 0 };
            n.day.n++; n.last = Date.now(); saveSoon();
        }
    }
    function pass() {
        try {
            if (!data || document.hidden) return;
            trackHours();
            const n = N(), now = Date.now();
            if (n.off || cur) return;
            if (now - booted < FIRST_WAIT || now - lastInput > 60e3) return;          // не сразу после входа и только пока вы за сайтом
            if (n.last && now - n.last < MIN_GAP) return;
            const d = new Date().toISOString().slice(0, 10);
            if (n.day.d === d && n.day.n >= MAX_PER_DAY) return;
            if (busy()) return;
            const c = pick(candidates()); if (c) show(c, false);
        } catch (e) { console.warn('[nudge]', e); }
    }
    window.mhNudgeNow = () => { const c = pick(candidates()); if (c) show(c, true); else try { showToast('Подходящих подсказок сейчас нет: нет игр от 20 ч или недавно открытых'); } catch (_) {} };

    /* ---- настройки ---- */
    function settingsCard() {
        const grid = $('profile') && $('profile').querySelector('.grid'); if (!grid || $('mh-nudge-card')) return;
        const box = document.createElement('div'); box.id = 'mh-nudge-card'; box.className = 'glass p-8 rounded-3xl space-y-4';
        box.innerHTML = `<h3 class="font-bold text-xl">💡 Подсказки</h3>
            <p style="font-size:12px;color:#9ca3af">Редкие мелкие напоминания в углу: обновить часы в игре, поставить оценку. Только про то, с чем вы реально взаимодействуете.</p>
            <label style="display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="nd-on"> Показывать подсказки</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" id="nd-now" class="nd-set">Показать подсказку сейчас</button><button type="button" id="nd-reset" class="nd-set">Вернуть всё, что отключил(а)</button></div>`;
        grid.appendChild(box);
        const cb = box.querySelector('#nd-on');
        cb.checked = !N().off;
        cb.onchange = () => { N().off = !cb.checked; persistData(); };
        box.querySelector('#nd-now').onclick = () => window.mhNudgeNow();
        box.querySelector('#nd-reset').onclick = () => { const n = N(); n.never = {}; n.snooze = {}; n.off = false; cb.checked = true; persistData(); try { showToast('Подсказки снова включены'); } catch (_) {} };
    }

    function mount() {
        const st = document.createElement('style');
        st.textContent = `#mh-nudge{position:fixed;z-index:45;left:280px;bottom:22px;width:min(350px,calc(100vw - 32px));padding:14px 16px 16px 18px;border-radius:20px;background:linear-gradient(160deg,rgba(30,26,52,.97),rgba(14,14,24,.97));border:1px solid rgba(255,255,255,.13);box-shadow:0 18px 48px rgba(0,0,0,.55),0 0 0 1px rgba(var(--theme-rgb,139,92,246),.15);font-size:13px;color:#d1d5db;overflow:hidden;opacity:0;transform:translate(-34px,18px) scale(.9);transform-origin:left bottom;pointer-events:none;transition:opacity .28s,transform .45s cubic-bezier(.34,1.56,.64,1)}
        #mh-nudge::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(#22d3ee,#a855f7)}
        #mh-nudge::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.09) 50%,transparent 65%);transform:translateX(-120%);pointer-events:none}
        #mh-nudge.is-in{opacity:1;transform:none;pointer-events:auto}
        #mh-nudge.is-in::after{animation:nd-shine 1.1s .45s ease-out 1 both}
        #mh-nudge.is-out{opacity:0;transform:translate(-26px,10px) scale(.94);transition:opacity .22s,transform .26s ease-in}
        @keyframes nd-shine{to{transform:translateX(120%)}}
        #mh-nudge .nd-body{display:flex;gap:12px;align-items:flex-start}
        #mh-nudge .nd-ic{flex:0 0 auto;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;background:linear-gradient(145deg,rgba(var(--theme-rgb,139,92,246),.4),rgba(6,182,212,.28));border:1px solid rgba(255,255,255,.16);transform:scale(.3) rotate(-25deg)}
        #mh-nudge.is-in .nd-ic{animation:nd-pop .65s .15s cubic-bezier(.34,1.8,.64,1) forwards}
        @keyframes nd-pop{60%{transform:scale(1.18) rotate(8deg)}to{transform:none}}
        #mh-nudge p{flex:1;line-height:1.5;margin:2px 0 0;color:#e5e7eb;font-weight:600}
        #mh-nudge .nd-x{background:none;border:0;color:#6b7280;cursor:pointer;font-size:13px;padding:2px 4px;border-radius:8px;transition:color .2s,background .2s,transform .25s}#mh-nudge .nd-x:hover{color:#fff;background:rgba(255,255,255,.1);transform:rotate(90deg)}
        #mh-nudge .nd-btns{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0 50px}
        #mh-nudge .nd-btns button,.nd-set{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#e5e7eb;border-radius:11px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;transition:transform .22s cubic-bezier(.34,1.56,.64,1),background .2s,border-color .2s}
        .nd-set{padding:8px 12px;font-size:12px}#mh-nudge .nd-btns button:hover,.nd-set:hover{background:rgba(255,255,255,.16);transform:translateY(-2px)}
        #mh-nudge .nd-btns button:active{transform:scale(.95)}
        #mh-nudge .nd-btns .nd-go{background:linear-gradient(90deg,#7c3aed,#06b6d4);border:0;color:#fff;box-shadow:0 6px 16px rgba(124,58,237,.4)}
        #mh-nudge .nd-off{display:block;margin:10px 0 0 50px;background:none;border:0;color:#6b7280;font-size:11px;cursor:pointer;text-decoration:underline}#mh-nudge .nd-off:hover{color:#9ca3af}
        #mh-nudge .nd-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;transform-origin:left;background:linear-gradient(90deg,#06b6d4,#a855f7);opacity:.7;animation:nd-bar ${SHOW_MS}ms linear forwards}
        #mh-nudge.is-paused .nd-bar{animation-play-state:paused}@keyframes nd-bar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
        @media(max-width:767px){#mh-nudge{left:12px;bottom:84px;transform:translateY(30px) scale(.94)}}@media(prefers-reduced-motion:reduce){#mh-nudge,#mh-nudge .nd-ic{transition:none;animation:none!important;transform:none}#mh-nudge .nd-bar{animation:none}}`;
        document.head.appendChild(st);
        settingsCard();
        const si = setInterval(() => { settingsCard(); if ($('mh-nudge-card')) clearInterval(si); }, 2000);
        setInterval(pass, 60e3);
        setTimeout(trackHours, 4000);
    }
    document.addEventListener('mirvel-ready', () => setTimeout(mount, 800), { once: true });
})();
