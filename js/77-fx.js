/* =========================================================
   MIRVEL HUB — 77-fx.js (v20.95)
   1) Заливка ползунков (range): ставит --p по значению, чтобы дорожка закрашивалась до ручки.
   2) Подсветка винилового плеера, пока играет атмосфера (класс .is-on на #cozy-turntable-deck).
   3) Стимовское превью игры: наведи на карточку игры ~0.5 с — рядом появится мини-окно
      (обложка, статус, часы, оценка, цена, ачивки). Выключается: data.fxPeek = false (или в Настройках → Интерфейс).
   Своих данных не хранит, кроме необязательного флага data.fxPeek.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const fxOff = k => { try { return typeof data !== 'undefined' && data && data[k] === false; } catch (_) { return false; } };

    /* ---------- 1. ползунки ---------- */
    function fill(r) {
        const min = parseFloat(r.min || 0), max = parseFloat(r.max || 100), v = parseFloat(r.value || 0);
        const p = max > min ? ((v - min) / (max - min)) * 100 : 0;
        const s = p.toFixed(1) + '%';
        if (r.style.getPropertyValue('--p') !== s) r.style.setProperty('--p', s);
    }
    const allRanges = () => document.querySelectorAll('input[type="range"]');
    document.addEventListener('input', e => { if (e.target && e.target.type === 'range') fill(e.target); }, true);
    document.addEventListener('change', e => { if (e.target && e.target.type === 'range') fill(e.target); }, true);
    // значения, которые код выставляет сам (при открытии настроек), ловим лёгким опросом
    setInterval(() => { if (!document.hidden) allRanges().forEach(fill); }, 700);
    allRanges().forEach(fill);

    /* ---------- 2. подсветка плеера ---------- */
    const plate = $('turntable-vinyl-plate'), deck = $('cozy-turntable-deck');
    if (plate && deck) {
        const sync = () => deck.classList.toggle('is-on', plate.classList.contains('spin-slow'));
        new MutationObserver(sync).observe(plate, { attributes: true, attributeFilter: ['class'] });
        sync();
    }

    /* ---------- подсветка выбранного режима в плеере ---------- */
    if (deck) {
        const MAP = { vinyl: 'vinyl', vinyl_pure: 'vinyl', vinyl_old: 'vinyl', rain: 'rain', space: 'space', tape: 'tape' };
        const syncModes = () => {
            let m = 'vinyl'; try { m = MAP[data.cozyAtmosphereMode] || 'vinyl'; } catch (_) {}
            deck.querySelectorAll('.dk-modes button').forEach(b => b.classList.toggle('is-act', b.dataset.m === m));
        };
        deck.addEventListener('pointerenter', syncModes);
        deck.addEventListener('focusin', syncModes);
        deck.addEventListener('click', () => setTimeout(syncModes, 60));
        document.addEventListener('mirvel-ready', syncModes);
        syncModes();
    }

    /* ---------- 3. превью игры ---------- */
    const ST = {
        backlog: 'В планах', playing: 'В процессе', unfinished: 'Недопройдено', completed: 'Пройдено',
        online: 'Онлайн-игра', sandbox: 'Песочница', dropped: 'Заброшено', skipped: 'Не в планах', app: 'Приложение'
    };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let box = null, timer = 0, curCard = null;

    function enabled() { try { return !(typeof data !== 'undefined' && data && data.fxPeek === false); } catch (_) { return true; } }
    function ensure() {
        if (box) return box;
        box = document.createElement('div'); box.id = 'mh-peek'; box.setAttribute('aria-hidden', 'true');
        document.body.appendChild(box);
        return box;
    }
    function hide() {
        clearTimeout(timer); curCard = null;
        if (box) box.classList.remove('is-in');
    }
    function show(card) {
        if (!enabled() || !card.isConnected) return;
        const id = card.dataset.gid;
        const g = ((typeof data !== 'undefined' && data && data.games) || []).find(x => String(x.id) === String(id));
        if (!g) return;
        const img = card.querySelector('img');
        const src = g.imgBanner || (img && (img.currentSrc || img.src));    // своя картинка баннера или обложка
        const hours = Number(g.hours) || 0;
        const rating = Math.round(Number(g.rating) || 0);
        const done = Number(g.trophyDone) || 0, total = Number(g.trophyTotal) || 0;
        const chips = [
            g.status && ST[g.status] ? `<span class="pk-st">${esc(ST[g.status])}</span>` : '',
            g.platform ? `<span>${esc(g.platform)}</span>` : '',
            hours ? `<span>⏱ ${hours % 1 ? hours.toFixed(1) : hours} ч</span>` : '',
            window.mhRv ? window.mhRv.peekChip(g, rating > 0 ? `<span>${'★'.repeat(Math.min(5, rating))}${'☆'.repeat(Math.max(0, 5 - rating))}</span>` : '') : (rating > 0 ? `<span>${'★'.repeat(Math.min(5, rating))}${'☆'.repeat(Math.max(0, 5 - rating))}</span>` : ''),
            Number(g.price) > 0 ? `<span>💰 ${esc(g.price)}</span>` : ''
        ].join('');
        const ach = total ? `<div class="pk-ach"><span>🏆 Достижения</span><span>${done} / ${total}</span></div><div class="pk-bar"><i style="width:${Math.min(100, done / total * 100)}%"></i></div>` : '';
        // больше сведений: время прохождения, даты, разработчик, дополнения, очередь, заметка
        const ttb = Number(g.ttb) || 0, nf = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
        const dmy = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || '')); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
        const QT = { first: '🔥 Сначала', later: '⏳ Потом', someday: '💤 Когда-нибудь' };
        const tm = ttb ? `<div class="pk-ach pk-tm"><span>⏳ Время прохождения</span><span>${hours ? nf(Math.min(hours, ttb)) + ' / ' : '~'}${nf(ttb)} ч</span></div>${hours ? `<div class="pk-bar pk-bar2"><i style="width:${Math.min(100, hours / ttb * 100)}%"></i></div>` : ''}${hours && hours < ttb && g.status !== 'completed' ? `<div class="pk-sub">Осталось ≈ ${nf(ttb - hours)} ч</div>` : ''}` : '';
        const facts = [
            g.developer ? ['🛠', g.developer] : null,
            g.releaseDate ? ['📅', 'Выход: ' + (dmy(g.releaseDate) || g.releaseDate)] : null,
            g.startedAt && dmy(g.startedAt) ? ['▶', 'Начато: ' + dmy(g.startedAt)] : null,
            g.finishedAt && dmy(g.finishedAt) ? ['✅', 'Пройдено: ' + dmy(g.finishedAt)] : null,
            Array.isArray(g.dlcs) && g.dlcs.length ? ['🧩', 'Дополнений: ' + g.dlcs.length] : null,
            QT[g.queueTier] ? ['🎯', 'В очереди: ' + QT[g.queueTier].replace(/^\S+\s/, '')] : null,
            g.coop ? ['🤝', 'Можно с другом'] : null
        ].filter(Boolean);
        const factsH = facts.length ? `<div class="pk-facts">${facts.map(f => `<span><i>${f[0]}</i>${esc(f[1])}</span>`).join('')}</div>` : '';
        const nt = String(g.note || '').trim().replace(/\s+/g, ' ');
        const noteH = nt ? `<div class="pk-note">“${esc(nt.length > 110 ? nt.slice(0, 108) + '…' : nt)}”</div>` : '';
        const el = ensure();
        el.classList.toggle('pk-plat', typeof window.mhGameGlow === 'function' && window.mhGameGlow(g) === ' gc-plat');   // v21.11
        el.classList.toggle('pk-done', typeof window.mhGameGlow === 'function' && window.mhGameGlow(g) === ' gc-done');
        el.innerHTML = `<div class="pk-ban"${src ? '' : ' style="background:linear-gradient(135deg,#4c1d95,#0e7490)"'}>${src ? `<img src="${esc(src)}" alt="" style="${window.mhFitCss(g.imgFit?.bn)}">` : ''}</div>
            <div class="pk-body"><h4>${esc(g.title)}</h4><div class="pk-row">${chips || '<span>Пока без отметок</span>'}</div>${ach}${tm}${factsH}${noteH}</div>`;
        const r = card.getBoundingClientRect(), w = 300, gap = 14;
        const h = el.offsetHeight || 160;
        let left = r.right + gap, side = 'left';
        if (left + w > innerWidth - 8) { left = r.left - w - gap; side = 'right'; }
        if (left < 8) { left = Math.max(8, Math.min(innerWidth - w - 8, r.left)); }
        const top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2));
        el.style.left = left + 'px'; el.style.top = top + 'px';
        el.style.setProperty('--pk-o', side); el.style.setProperty('--pk-dx', side === 'left' ? '-14px' : '14px');
        requestAnimationFrame(() => el.classList.add('is-in'));
    }

    document.addEventListener('mouseover', e => {
        if (!matchMedia('(hover:hover)').matches) return;
        const card = e.target.closest && !e.target.closest('.mh-friend') && e.target.closest('.game-card[data-gid]');
        if ((card || null) === curCard) return;
        hide();
        if (!card) return;
        curCard = card;
        timer = setTimeout(() => show(card), 520);
    }, { passive: true });
    document.addEventListener('mouseout', e => {
        const to = e.relatedTarget;
        if (curCard && (!to || !curCard.contains(to))) hide();
    }, { passive: true });
    ['scroll', 'mousedown', 'keydown', 'wheel'].forEach(ev => document.addEventListener(ev, hide, { passive: true, capture: true }));

    /* ---------- размер свечения за курсором (data.fxSpotSize, % от нормы; по умолчанию 55) ---------- */
    function glowSize() { try { const v = Number(data.fxSpotSize); return v >= 30 && v <= 160 ? v : 55; } catch (_) { return 55; } }
    function applyGlow() { document.documentElement.style.setProperty('--glow-k', (glowSize() / 100).toFixed(2)); }
    applyGlow();
    document.addEventListener('mirvel-ready', applyGlow);

    /* ---------- 4. подсветка за курсором + полоска прокрутки ---------- */
    (() => {
        const spot = document.createElement('div'); spot.id = 'mh-spot'; document.body.appendChild(spot);
        const prog = document.createElement('div'); prog.id = 'mh-prog'; document.body.appendChild(prog);
        let raf = 0, x = 0, y = 0;
        document.addEventListener('pointermove', e => {
            if (e.pointerType === 'touch' || fxOff('fxSpot')) { spot.classList.remove('is-on'); return; }
            x = e.clientX; y = e.clientY;
            if (raf) return;
            raf = requestAnimationFrame(() => { raf = 0; spot.style.setProperty('--sx', x + 'px'); spot.style.setProperty('--sy', y + 'px'); spot.classList.add('is-on'); });
        }, { passive: true });
        document.documentElement.addEventListener('mouseleave', () => spot.classList.remove('is-on'));
        let t = 0;
        const upd = () => {
            t = 0;
            const h = document.documentElement.scrollHeight - innerHeight, y2 = window.scrollY;
            prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y2 / h) : 0) + ')';
            prog.classList.toggle('is-on', h > 400 && y2 > 40 && !fxOff('fxProg'));
        };
        window.addEventListener('scroll', () => { if (!t) t = requestAnimationFrame(upd); }, { passive: true });
    })();

    /* ---------- 4b. наклон карточек к курсору (data.fxTilt === false — выключить) ---------- */
    (() => {
        if (!matchMedia('(hover:hover)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const SEL = '.game-card, .release-card';
        let cur = null, raf = 0, ev = null;
        const reset = () => { if (!cur) return; cur.classList.remove('mh-tilt'); cur.style.removeProperty('--rx'); cur.style.removeProperty('--ry'); cur = null; };
        document.addEventListener('pointermove', e => {
            if (e.pointerType === 'touch') return;
            if (fxOff('fxTilt')) { reset(); return; }
            const c = e.target.closest && e.target.closest(SEL);
            if (c !== cur) { reset(); cur = c; if (c && !c.closest('[data-lz]')) c.classList.add('mh-tilt'); else cur = null; }
            if (!cur) return;
            ev = e;
            if (raf) return;
            raf = requestAnimationFrame(() => {
                raf = 0; if (!cur || !ev) return;
                const r = cur.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width - .5, py = (ev.clientY - r.top) / r.height - .5;
                cur.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg'); cur.style.setProperty('--rx', (-py * 9).toFixed(2) + 'deg');
            });
        }, { passive: true });
        document.documentElement.addEventListener('mouseleave', reset);
        window.addEventListener('scroll', reset, { passive: true });
    })();

    /* ---------- 5. конфетти: игра стала «Пройдено» или набрала 100% ачивок ---------- */
    let snap = null;
    const gState = g => (g.status === 'completed' ? 'c' : '') + ((Number(g.trophyTotal) > 0 && Number(g.trophyDone) >= Number(g.trophyTotal)) ? 'a' : '');
    function takeSnap() { const m = new Map(); ((typeof data !== 'undefined' && data && data.games) || []).forEach(g => m.set(g.id, gState(g))); return m; }
    function confetti() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (typeof data !== 'undefined' && data && data.fxConfetti === false) return;
        const cv = document.createElement('canvas'); cv.id = 'mh-confetti'; document.body.appendChild(cv);
        const dpr = Math.min(2, devicePixelRatio || 1), W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
        const ctx = cv.getContext('2d'), cols = ['#22d3ee', '#a855f7', '#f472b6', '#facc15', '#34d399', '#fff'];
        const ps = Array.from({ length: 140 }, (_, i) => {
            const side = i % 2 ? 1 : -1, a = (-Math.PI / 2) + side * (0.25 + Math.random() * 0.7);
            const v = (9 + Math.random() * 11) * dpr;
            return { x: W / 2 + side * W * 0.18, y: H * 0.72, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: (6 + Math.random() * 7) * dpr, h: (3 + Math.random() * 5) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length] };
        });
        const t0 = performance.now();
        (function frame(t) {
            const k = t - t0; ctx.clearRect(0, 0, W, H);
            ps.forEach(p => { p.vy += .35 * dpr; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
                ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k / 2600); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
            if (k < 2600) requestAnimationFrame(frame); else cv.remove();
        })(t0);
    }
    window.mhConfetti = confetti;
    const saveBase = window.save;
    if (typeof saveBase === 'function') {
        window.save = function () {
            const r = saveBase.apply(this, arguments);
            try {
                if (!snap) { snap = takeSnap(); return r; }
                const now = takeSnap(); let win = false;
                now.forEach((v, id) => { const o = snap.get(id); if (o !== undefined && v.length > o.length && v.split('').some(c => !o.includes(c))) win = true; });
                snap = now; if (win) setTimeout(confetti, 250);
            } catch (_) {}
            return r;
        };
        document.addEventListener('mirvel-ready', () => { snap = null; setTimeout(() => { snap = takeSnap(); }, 1500); }, { once: true });
        setTimeout(() => { if (!snap) snap = takeSnap(); }, 4000);
    }

    /* ---------- 6. числа на главной «набегают» ---------- */
    (() => {
        const SEL = '.page:not(.hidden) .glass.p-6 > h3.font-black';
        const last = new WeakMap(); let busy = false;
        const NUM = /\d[\d\s\u00a0.,]*\d|\d/;
        function parse(t) {
            const m = t.match(NUM); if (!m) return null;
            const raw = m[0].replace(/[\s\u00a0]/g, ''); const dec = /[.,](\d{1,2})$/.exec(raw);
            const n = parseFloat(dec ? raw.slice(0, raw.length - dec[0].length).replace(/[.,]/g, '') + '.' + dec[1] : raw.replace(/[.,]/g, ''));
            return isFinite(n) ? { m, n, d: dec ? dec[1].length : 0 } : null;
        }
        function run(el) {
            const txt = el.textContent, p = parse(txt); if (!p || p.n <= 0 || el.children.length) return;
            const prev = last.get(el); last.set(el, txt);
            if (prev === txt) return;
            const from = prev ? (parse(prev) || { n: 0 }).n : 0; if (from === p.n) return;
            const t0 = performance.now(), dur = 900, a = txt.slice(0, p.m.index), b = txt.slice(p.m.index + p.m[0].length);
            busy = true;
            (function step(t) {
                const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = from + (p.n - from) * e;
                el.textContent = k >= 1 ? txt : a + v.toLocaleString('ru-RU', { minimumFractionDigits: p.d, maximumFractionDigits: p.d }) + b;
                if (k < 1) requestAnimationFrame(step); else setTimeout(() => { busy = false; }, 50);
            })(t0);
        }
        const scan = () => { if (busy || document.hidden || fxOff('fxCount')) return; document.querySelectorAll(SEL).forEach(run); };
        setInterval(scan, 600);
    })();

    /* ---------- 7. карточка «✨ Эффекты» в настройках ---------- */
    (() => {
        const ROWS = [['fxPeek', 'Превью игры при наведении', 'Мини-окно со статусом, часами и ачивками'], ['fxConfetti', 'Конфетти', 'Когда игра пройдена или набрала 100% ачивок'], ['fxSpot', 'Свечение за курсором', 'Мягкий свет следует за мышкой'], ['fxCount', 'Набегающие числа', 'Цифры на главной считаются вверх'], ['fxTilt', 'Наклон карточек', 'Карточки игр и релизов слегка поворачиваются к курсору (только на компьютере)'], ['fxProg', 'Полоска прокрутки', 'Цветная линия сверху страницы — показывает, насколько ты прокрутил']];
        function build() {
            if ($('fx-card')) return true;
            const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
            const ui0 = $('ui-custom-card');
            if (!host || !ui0 || typeof data === 'undefined' || !data) return false;
            const card = document.createElement('div'); card.id = 'fx-card'; card.className = 'glass p-8 rounded-3xl space-y-2'; card.dataset.stab = ui0.dataset.stab || 'look';
            card.innerHTML = '<h3 class="font-bold text-xl" style="margin-bottom:6px">✨ Эффекты</h3>' + ROWS.map(r => '<label class="uc-sw"><span>' + r[1] + '<small>' + r[2] + '</small></span><input type="checkbox" data-fx="' + r[0] + '"' + (fxOff(r[0]) ? '' : ' checked') + '></label>').join('');
            const phm = (data.perHourMode || 'cards');
            card.insertAdjacentHTML('beforeend', '<div class="uc-sw" style="display:block"><span>💸 Цена за час игры<small>Цена ÷ сыгранные часы. Где показывать плашку</small></span><div class="hx-seg" id="fx-ph" style="margin-top:8px">' + [['cards', 'На карточках'], ['page', 'Только на странице игры'], ['off', 'Выключено']].map(o => '<button type="button" data-ph="' + o[0] + '" class="' + (phm === o[0] ? 'is-on' : '') + '">' + o[1] + '</button>').join('') + '</div></div>');
            card.addEventListener('click', e => {
                const b = e.target.closest && e.target.closest('[data-ph]'); if (!b) return;
                data.perHourMode = b.dataset.ph; try { persistData(); updateUI(); } catch (_) {}
                card.querySelectorAll('[data-ph]').forEach(x => x.classList.toggle('is-on', x === b));
            });
            card.insertAdjacentHTML('beforeend', '<label class="uc-sw" style="display:block"><span>Размер свечения за курсором<small>Меньше — аккуратнее, больше — сильнее заливает фон</small></span><div style="display:flex;align-items:center;gap:10px;margin-top:8px"><input type="range" id="fx-glow-size" min="30" max="160" step="5" value="' + glowSize() + '" style="flex:1"><b id="fx-glow-val" style="min-width:44px;text-align:right;font-size:12px">' + glowSize() + '%</b></div></label>');
            card.addEventListener('input', e => {
                if (e.target.id !== 'fx-glow-size') return;
                const v = Number(e.target.value); data.fxSpotSize = v; applyGlow();
                const o = $('fx-glow-val'); if (o) o.textContent = v + '%';
            });
            card.addEventListener('change', e => {
                if (e.target.id === 'fx-glow-size') { try { persistData(); } catch (_) {} return; }
                const k = e.target.dataset && e.target.dataset.fx; if (!k) return;
                data[k] = e.target.checked;
                try { persistData(); } catch (_) {}
            });
            const ui = $('ui-custom-card'); if (ui && ui.parentNode === host) ui.after(card); else host.appendChild(card);
            return true;
        }
        const tryBuild = () => { try { build(); const c = $('fx-card'), u = $('ui-custom-card'); if (c && u && c.dataset.stab !== u.dataset.stab) c.dataset.stab = u.dataset.stab; } catch (_) {} };
        document.addEventListener('mirvel-ready', () => setTimeout(tryBuild, 600), { once: true });
        setInterval(tryBuild, 2000);
    })();

    /* ---------- 8. v21.00: эквалайзер, «магнитные» кнопки, секрет на логотипе ---------- */
    (() => {
        const pb = document.querySelector('.dk-plate-btn');
        if (pb && !pb.querySelector('.dk-eq')) { const eq = document.createElement('span'); eq.className = 'dk-eq'; eq.setAttribute('aria-hidden', 'true'); eq.innerHTML = '<i></i><i></i><i></i><i></i>'; pb.appendChild(eq); }
        // кнопки справа тянутся к курсору, когда он рядом; каждую можно выключить (data.magnet, настройка в 78-social-look.js)
        const items = [['deck', $('cozy-turntable-deck')], ['add', document.querySelector('.dk-wrap button.fab-add')], ['notes', document.querySelector('.dk-wrap button.notes-fab')]]
            .filter(x => x[1]).map(([key, el]) => ({ key, el, x: 0, y: 0 }));
        if (items.length && matchMedia('(hover:hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const set = (it, x, y) => { it.x = x; it.y = y; it.el.style.translate = x || y ? x.toFixed(1) + 'px ' + y.toFixed(1) + 'px' : ''; };
            const off = k => { try { return !!(data.magnet && data.magnet[k] === false); } catch (_) { return false; } };
            document.addEventListener('pointermove', e => {
                items.forEach(it => {
                    if (off(it.key)) { if (it.x || it.y) set(it, 0, 0); return; }
                    if (it.key === 'deck' && it.el.matches(':hover')) return;      // панель плеера открыта — не дёргаем её под рукой
                    const r = it.el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2 - it.x), dy = e.clientY - (r.top + r.height / 2 - it.y);
                    if (Math.hypot(dx, dy) < 110) set(it, Math.max(-16, Math.min(16, dx * 0.28)), Math.max(-16, Math.min(16, dy * 0.28)));
                    else if (it.x || it.y) set(it, 0, 0);
                });
            }, { passive: true });
            document.documentElement.addEventListener('mouseleave', () => items.forEach(it => set(it, 0, 0)));
        }
        // секрет: 5 быстрых кликов по логотипу
        const logo = document.querySelector('.logo'); let n = 0, t = 0;
        if (logo) logo.addEventListener('click', () => {
            n++; clearTimeout(t); t = setTimeout(() => { n = 0; }, 1600);
            if (n >= 5) { n = 0; try { window.mhConfetti && window.mhConfetti(); showToast('🎉 Секрет найден! Ты настоящий коллекционер', 'success'); } catch (_) {} }
        });
    })();
})();
