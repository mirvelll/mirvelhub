/* =========================================================
   MIRVEL HUB — 83-profile.js (v21.11)
   «🪪 Профиль» как в Steam: карточка на главной под приветствием.
   • Уровень — тот же, что в приветствии: data.xp (ачивки дают XP, а ачивки уже считают часы, размер коллекции и т. д.), 500 XP = уровень.
   • Значки: считаются на лету из твоих данных (ничего не хранится): Коллекционер игр, Виниломан, CD-коллекционер, Хранитель вещей,
     Перфекционист (игры на 100% ачивок), Финишер, Марафонец (часы), Охотник за ачивками, Критик, Мечтатель, Ветеран хаба.
     У каждого 4 ступени: Бронза / Серебро / Золото / Платина.
   • Рамки аватара и фоны профиля открываются за уровни (см. FRAMES / BGS); выбор — кнопка «✏️ Оформить».
   • Витрина значков — до 5 любимых; пока не выбрал, показываются лучшие из полученных.
   Хранение (всё необязательно): data.sprofile = { frame, bg, feat: [id значков], seenLvl, tiers: { id: ступень } }.
   Блок — обычный ребёнок #home: выключается в «Настройки: Главная», двигается в «Раскладке главной» (ключ 'sprofile').
   v21.11: карточка визуально сливается с приветствием в одну панель (только когда они стоят рядом, без «Раскладки главной»);
   у значков своя подсказка в стиле сайта вместо системной title (название, ступень, сколько осталось до следующей).
   v21.16: подсказка больше не гаснет от прокрутки внутренних лент (бегущая «Любимое») и от перерисовок; гаснет только при прокрутке страницы.
   v21.15: в цифрах профиля две отдельные — «ачивок сайта» (72/92) и «ачивок игр» (сумма по играм со списком).
   v21.14: «ачивок» в профиле считаются так же, как на странице «Достижения» (было 72/53, стало 72/92).
   v21.13: подсказка значков показывается всегда при наведении мыши (раньше не работала там, где браузер не сообщает hover:hover).
   v21.12: профиль окончательно слит с приветствием — одна панель: рамка аватара с уровнем, фон профиля, витрина значков и цифры живут внутри блока приветствия
   (отдельной карточки больше нет); подсказка значка стала богаче: как получить, лесенка ступеней с порогами, прогресс до следующей.
   Откат: убрать '83-profile.js' из SCRIPTS.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const arr = k => Array.isArray(data[k]) ? data[k] : [];
    const nf = n => { try { return Number(n).toLocaleString('ru-RU'); } catch (_) { return String(n); } };
    const XP_PER_LVL = 500;

    /* ---------- значки ---------- */
    const TIER_NAMES = ['', 'Бронза', 'Серебро', 'Золото', 'Платина'], ROMAN = ['', 'I', 'II', 'III', 'IV'];
    const hoursOf = () => arr('games').reduce((s, g) => s + (Number(g.hours) || 0), 0);
    const BADGES = [
        { id: 'games',  ico: '🎮', t: 'Коллекционер игр',     u: 'игр',          tiers: [10, 25, 50, 100],   val: () => arr('games').length },
        { id: 'vinyl',  ico: '💽', t: 'Виниломан',            u: 'пластинок',    tiers: [5, 15, 30, 60],     val: () => arr('vinyls').length },
        { id: 'cd',     ico: '💿', t: 'CD-коллекционер',      u: 'дисков',       tiers: [10, 30, 60, 100],   val: () => arr('cds').length },
        { id: 'stuff',  ico: '📦', t: 'Хранитель вещей',      u: 'предметов',    tiers: [3, 10, 25, 50],     val: () => arr('stuff').length },
        { id: 'perf',   ico: '🏆', t: 'Перфекционист',        u: 'игр на 100%',  tiers: [1, 5, 10, 25],      val: () => arr('games').filter(g => Number(g.trophyTotal) > 0 && Number(g.trophyDone) >= Number(g.trophyTotal)).length },
        { id: 'done',   ico: '🏁', t: 'Финишер',              u: 'пройдено',     tiers: [5, 15, 30, 60],     val: () => arr('games').filter(g => g.status === 'completed').length },
        { id: 'hours',  ico: '⏱️', t: 'Марафонец',            u: 'часов',        tiers: [100, 500, 1000, 2500], val: () => Math.floor(hoursOf()) },
        { id: 'ach',    ico: '🎖️', t: 'Охотник за ачивками',  u: 'ачивок',       tiers: [10, 25, 50, 100],   val: () => arr('unlockedAchievements').length },
        { id: 'critic', ico: '⭐', t: 'Критик',               u: 'оценок',       tiers: [10, 30, 75, 150],   val: () => [].concat(arr('cds'), arr('vinyls'), arr('games')).filter(i => (Number(i.rating) || 0) > 0).length },
        { id: 'wish',   ico: '🎁', t: 'Мечтатель',            u: 'желаний',      tiers: [5, 15, 30, 60],     val: () => arr('wishlists').length },
        { id: 'vet',    ico: '🕰️', t: 'Ветеран хаба',         u: 'дней',         tiers: [30, 180, 365, 730], val: () => {
            const now = Date.now(); let min = 0;
            [].concat(arr('cds'), arr('vinyls'), arr('games'), arr('stuff'), arr('wishlists')).forEach(i => { const id = Number(i.id); if (id > 1.2e12 && id <= now && (!min || id < min)) min = id; });
            return min ? Math.floor((now - min) / 86400000) : 0;
        } }
    ];
    const DESC = {
        games: 'Все игры, добавленные в твою коллекцию.', vinyl: 'Пластинки на твоей полке.', cd: 'Компакт-диски в коллекции.',
        stuff: 'Предметы из раздела «Вещи».', perf: 'Игры, где собраны все достижения — 100%.', done: 'Игры со статусом «Пройдено».',
        hours: 'Сумма часов во всех твоих играх.', ach: 'Открытые достижения хаба.', critic: 'Релизы и игры, которым ты поставил оценку.',
        wish: 'Позиции в списке желаемого.', vet: 'Дней с первой добавленной позиции в хаб.'
    };
    function badgeState(b) {
        const v = Math.max(0, Number(b.val()) || 0);
        let tier = 0; b.tiers.forEach((r, i) => { if (v >= r) tier = i + 1; });
        const next = tier < 4 ? b.tiers[tier] : null, prev = tier > 0 ? b.tiers[tier - 1] : 0;
        return { b, v, tier, next, pct: next ? Math.max(0, Math.min(100, Math.round((v - prev) / (next - prev) * 100))) : 100 };
    }
    const states = () => BADGES.map(badgeState);

    /* ---------- рамки и фоны (открываются за уровни) ---------- */
    const FRAMES = [
        { id: 'plain',   t: 'Простая',  lvl: 1 },
        { id: 'neon',    t: 'Неон',     lvl: 2 },
        { id: 'gold',    t: 'Золото',   lvl: 4 },
        { id: 'aurora',  t: 'Аврора',   lvl: 6 },
        { id: 'fire',    t: 'Огонь',    lvl: 9 },
        { id: 'rainbow', t: 'Радуга',   lvl: 12 }
    ];
    const BGS = [
        { id: 'classic', t: 'Классика', lvl: 1 },
        { id: 'space',   t: 'Космос',   lvl: 1 },
        { id: 'sunset',  t: 'Закат',    lvl: 3 },
        { id: 'ocean',   t: 'Океан',    lvl: 5 },
        { id: 'matrix',  t: 'Матрица',  lvl: 7 },
        { id: 'sakura',  t: 'Сакура',   lvl: 10 },
        { id: 'goldbg',  t: 'Золотой час', lvl: 14 }
    ];
    const level = () => Math.floor((Number(data.xp) || 0) / XP_PER_LVL) + 1;
    const sp = () => (data.sprofile && typeof data.sprofile === 'object' && !Array.isArray(data.sprofile)) ? data.sprofile : (data.sprofile = {});
    const pickOk = (list, id, lvl) => { const x = list.find(f => f.id === id); return x && x.lvl <= lvl ? x.id : list[0].id; };
    const lvlColor = l => ['spl0', 'spl1', 'spl2', 'spl3', 'spl4', 'spl5'][Math.min(5, Math.floor((l - 1) / 5))];

    /* ---------- «открылось новое» (тихо при первом запуске) ---------- */
    function announce(lvl, st) {
        const p = sp(); let dirty = false;
        if (typeof p.seenLvl !== 'number') { p.seenLvl = lvl; dirty = true; }
        else if (lvl > p.seenLvl) {
            const got = FRAMES.filter(f => f.lvl > p.seenLvl && f.lvl <= lvl).map(f => '🖼️ рамка «' + f.t + '»')
                .concat(BGS.filter(f => f.lvl > p.seenLvl && f.lvl <= lvl).map(f => '🎨 фон «' + f.t + '»'));
            toast(`⬆️ Уровень ${lvl}!` + (got.length ? ' Открыто: ' + got.join(', ') : ''), 'success');
            p.seenLvl = lvl; dirty = true;
        }
        if (!p.tiers || typeof p.tiers !== 'object') { p.tiers = {}; st.forEach(s => { p.tiers[s.b.id] = s.tier; }); dirty = true; }
        else st.forEach(s => {
            const was = p.tiers[s.b.id];
            if (typeof was !== 'number') { p.tiers[s.b.id] = s.tier; dirty = true; }
            else if (s.tier > was) { toast(`${s.b.ico} Значок «${s.b.t}» — ${TIER_NAMES[s.tier]}!`, 'success'); p.tiers[s.b.id] = s.tier; dirty = true; }
        });
        if (dirty) { try { persistData(); } catch (_) {} }
    }

/* ---------- профиль внутри приветствия ---------- */
    function host() {
        const ban = $('greeting-banner'); if (!ban) return null;
        let b = $('home-sprofile');
        if (!b) {
            b = document.createElement('div'); b.id = 'home-sprofile'; b.className = 'spf';
            try { if (data.pageView && data.pageView.home && data.pageView.home.hide && data.pageView.home.hide.sprofile) b.setAttribute('data-mh-hidden', ''); } catch (_) {}
        }
        if (b.parentElement !== ban) ban.appendChild(b);          // всегда последний ребёнок приветствия — нижняя полоса панели
        return b;
    }
    function featured(st) {
        const earned = st.filter(s => s.tier > 0), p = sp();
        if (Array.isArray(p.feat)) { const out = p.feat.map(id => earned.find(s => s.b.id === id)).filter(Boolean).slice(0, 5); return out; }
        return earned.slice().sort((a, b) => b.tier - a.tier || b.v - a.v).slice(0, 5);
    }
    const badgeEl = (s, cls = '') => `<div class="spf-b spt${s.tier} ${cls}" tabindex="0" data-spf-tip="${s.b.id}" aria-label="${E(s.b.t)} — ${TIER_NAMES[s.tier]} (${nf(s.v)} ${E(s.b.u)})"><span>${s.b.ico}</span><i>${ROMAN[s.tier]}</i></div>`;
    function nextUnlock(lvl) {
        return FRAMES.map(f => ({ n: '🖼️ рамка «' + f.t + '»', l: f.lvl })).concat(BGS.map(f => ({ n: '🎨 фон «' + f.t + '»', l: f.lvl }))).filter(x => x.l > lvl).sort((a, b) => a.l - b.l)[0];
    }
    function render() {
        const b = host(); if (!b) return;
        if (!b.isConnected || !($('home') && !$('home').classList.contains('hidden'))) return;
        const ban = $('greeting-banner');
        const lvl = level(), st = states(), p = sp();
        if (tipFor && !tipFor.isConnected) tipHide();
        announce(lvl, st);
        const frame = pickOk(FRAMES, p.frame, lvl), bg = pickOk(BGS, p.bg, lvl);
        const name = data.name || 'Коллекционер';
        const feat = featured(st), slots = [];
        for (let i = 0; i < 5; i++) slots.push(feat[i] ? badgeEl(feat[i]) : `<div class="spf-b empty" data-spf="edit" data-spf-tip="empty" aria-label="Выбрать значки">＋</div>`);
        let ach = '—'; try { const as = getAchievementStats(); ach = `${as.count}<small>/${as.total}</small>`; }   /* то же число, что на странице «Достижения» (ступени считаются отдельно) */ catch (_) { ach = String(arr('unlockedAchievements').length); }

        let gach = '—'; try { const g = window.mhGameAchTotals ? window.mhGameAchTotals() : null; if (g) gach = `${nf(g.done)}<small>/${nf(g.total)}</small>`; } catch (_) {}
        /* фон профиля — слой под приветствием */
        let bgl = $('spf-bgl');
        if (!bgl) { bgl = document.createElement('div'); bgl.id = 'spf-bgl'; bgl.setAttribute('aria-hidden', 'true'); const bb = $('banner-bg'); bb ? bb.insertAdjacentElement('afterend', bgl) : ban.insertBefore(bgl, ban.firstChild); }
        bgl.className = 'spf-bgl spf-bg-' + bg;

        /* аватар с рамкой и уровнем — вместо простого аватара справа */
        const col = $('main-avatar') && $('main-avatar').parentElement;
        let ava = $('spf-ava');
        if (!ava && col) { ava = document.createElement('div'); ava.id = 'spf-ava'; col.insertBefore(ava, col.firstChild); }
        if (ava) {
            ava.className = 'spf-ava spf-fr-' + frame;
            ava.innerHTML = `<span class="spf-img"></span><span class="spf-lvl ${lvlColor(lvl)}" tabindex="0" data-spf-tip="level" aria-label="Уровень ${lvl}">${lvl}</span>`;
            const holder = ava.querySelector('.spf-img');
            if (data.avatar) { const im = document.createElement('img'); im.alt = ''; im.src = data.avatar; holder.replaceWith(im); im.className = 'spf-img'; }
            else holder.textContent = (name.trim()[0] || '?').toUpperCase();
        }

        const html = `<div class="spf-strip">
            <div class="spf-showw"><span class="spf-cap">Витрина значков</span><div class="spf-show">${slots.join('')}</div></div>
            <div class="spf-right">
                <div class="spf-stats">
                    <div><b>${nf(arr('games').length)}</b><span>игр</span></div>
                    <div><b>${nf(Math.round(hoursOf()))}</b><span>часов</span></div>
                    <div><b>${ach}</b><span>ачивок сайта</span></div>
                    <div><b>${gach}</b><span>ачивок игр</span></div>
                    <div><b>${st.filter(s => s.tier > 0).length}</b><span>значков</span></div>
                </div>
                <button type="button" class="spf-edit" data-spf="edit">✏️ Оформить</button>
            </div>
        </div>`;
        if (b.__spfHtml !== html) { b.innerHTML = html; b.__spfHtml = html; }   // не пересобираем значки, пока ничего не изменилось — наведённый значок и его подсказка не «моргают»
    }

    
    /* ---------- окно «Оформить» ---------- */
    function closeM() { const m = $('spf-ov'); if (m) m.remove(); }
    function openM() {
        closeM();
        const m = document.createElement('div'); m.id = 'spf-ov'; m.className = 'spf-ov'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
        document.body.appendChild(m);
        m.addEventListener('mousedown', e => { if (e.target === m) closeM(); });
        paintM();
    }
    function paintM() {
        const m = $('spf-ov'); if (!m) return;
        const lvl = level(), st = states(), p = sp(), top = m.querySelector('.spf-box'), keep = top ? top.scrollTop : 0;
        const feat = Array.isArray(p.feat) ? p.feat : featured(st).map(s => s.b.id);
        const frame = pickOk(FRAMES, p.frame, lvl), bg = pickOk(BGS, p.bg, lvl);
        const tile = s => {
            const on = feat.indexOf(s.b.id), earned = s.tier > 0;
            return `<button type="button" class="spf-bt${earned ? '' : ' off'}${on >= 0 ? ' on' : ''}" ${earned ? `data-spf-feat="${s.b.id}"` : 'disabled'}>
                <span class="spf-bi spt${s.tier}"><span>${s.b.ico}</span>${s.tier ? `<i>${ROMAN[s.tier]}</i>` : ''}</span>
                <span class="spf-bx"><b>${E(s.b.t)}</b><small>${s.tier ? TIER_NAMES[s.tier] + ' · ' : 'Не получен · '}${nf(s.v)}${s.next ? ' / ' + nf(s.next) : ''} ${E(s.b.u)}</small>
                <span class="spf-bar"><i style="width:${s.pct}%"></i></span></span>
                ${on >= 0 ? `<em class="spf-pin">${on + 1}</em>` : ''}</button>`;
        };
        const opt = (list, cur, kind) => list.map(x => {
            const lock = x.lvl > lvl;
            return `<button type="button" class="spf-op${cur === x.id ? ' on' : ''}${lock ? ' lock' : ''}" ${lock ? 'disabled' : `data-spf-${kind}="${x.id}"`}>
                ${kind === 'frame' ? `<span class="spf-ava spf-fr-${x.id} mini"><span class="spf-img">🎧</span></span>` : `<span class="spf-sw spf-bg-${x.id}"></span>`}
                <b>${E(x.t)}</b><small>${lock ? '🔒 уровень ' + x.lvl : 'доступно'}</small></button>`;
        }).join('');
        m.innerHTML = `<div class="spf-box">
            <button type="button" class="spf-x" data-spf="close" aria-label="Закрыть">✕</button>
            <h3>🪪 Оформление профиля</h3>
            <p class="spf-sub">Твой уровень — ${lvl}. Новые рамки и фоны открываются с ростом уровня (XP дают ачивки).</p>
            <h4>Витрина значков <small>выбрано ${feat.filter(id => st.some(s => s.b.id === id && s.tier > 0)).length} из 5</small></h4>
            <div class="spf-bgrid">${st.map(tile).join('')}</div>
            <h4>Рамка аватара</h4><div class="spf-ogrid">${opt(FRAMES, frame, 'frame')}</div>
            <h4>Фон профиля</h4><div class="spf-ogrid">${opt(BGS, bg, 'bg')}</div>
        </div>`;
        const nb = m.querySelector('.spf-box'); if (nb) nb.scrollTop = keep;
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('spf-ov')) closeM(); });
    document.addEventListener('click', e => {
        const t = e.target.closest && e.target.closest('[data-spf],[data-spf-feat],[data-spf-frame],[data-spf-bg]'); if (!t) return;
        const p = sp();
        if (t.dataset.spf === 'edit') return void openM();
        if (t.dataset.spf === 'close') return void closeM();
        if (t.dataset.spfFeat) {
            const st = states(), cur = (Array.isArray(p.feat) ? p.feat : featured(st).map(s => s.b.id)).filter(id => st.some(s => s.b.id === id && s.tier > 0));
            const i = cur.indexOf(t.dataset.spfFeat);
            if (i >= 0) cur.splice(i, 1); else if (cur.length >= 5) { toast('В витрине максимум 5 значков — сними один', 'error'); return; } else cur.push(t.dataset.spfFeat);
            p.feat = cur;
        } else if (t.dataset.spfFrame) p.frame = t.dataset.spfFrame;
        else if (t.dataset.spfBg) p.bg = t.dataset.spfBg;
        else return;
        try { persistData(); } catch (_) {}
        paintM(); render();
    });

    /* ---------- своя подсказка у значков (вместо системной title) ---------- */
    let tipEl = null, tipFor = null, tipT = 0;
    function tipHtml(id) {
        if (id === 'empty') return { tier: 0, html: '<div class="spf-tp-simple">＋ Выбрать значки для витрины</div>' };
        if (id === 'level') {
            const lvl = level(), xp = (Number(data.xp) || 0) % XP_PER_LVL, nu = nextUnlock(lvl), pct = Math.round(xp / XP_PER_LVL * 100);
            return { tier: 3, html: `<div class="spf-tp-head"><span class="spf-tp-ico spf-tp-lv">${lvl}</span><div class="spf-tp-t"><b>Уровень ${lvl}</b><em>Профиль</em></div></div>
                <div class="spf-tp-val"><b>${xp}</b> / ${XP_PER_LVL} XP</div>
                <div class="spf-tp-bar"><i style="width:${pct}%"></i></div>
                <div class="spf-tp-next"><span>Ещё <b>${XP_PER_LVL - xp}</b> XP до уровня ${lvl + 1}</span></div>
                ${nu ? `<div class="spf-tp-unl">Дальше: ${E(nu.n)}<br><span>на уровне ${nu.l}</span></div>` : '<div class="spf-tp-max">✨ Всё оформление открыто</div>'}` };
        }
        const s = states().find(x => x.b.id === id); if (!s) return null;
        const left = s.next ? Math.max(0, s.next - s.v) : 0;
        const ladder = s.b.tiers.map((th, i) => {
            const n = i + 1, cls = n <= s.tier ? 'done' : (n === s.tier + 1 ? 'cur' : '');
            return `<div class="spf-lad spt${n} ${cls}"><span class="spf-lad-dot">${n <= s.tier ? '✓' : ROMAN[n]}</span><b>${nf(th)}</b><small>${TIER_NAMES[n]}</small></div>`;
        }).join('');
        const nextLine = s.next
            ? `<div class="spf-tp-bar"><i style="width:${s.pct}%"></i></div><div class="spf-tp-next"><span>Ещё <b>${nf(left)}</b> до «${TIER_NAMES[s.tier + 1]}»</span><span>${nf(s.v)} / ${nf(s.next)}</span></div>`
            : '<div class="spf-tp-max">✨ Максимальная ступень — так держать!</div>';
        return { tier: s.tier, html: `<div class="spf-tp-head"><span class="spf-tp-ico">${s.b.ico}</span><div class="spf-tp-t"><b>${E(s.b.t)}</b><em>${TIER_NAMES[s.tier] || 'Не получен'} ${ROMAN[s.tier]}</em></div></div>
            ${DESC[s.b.id] ? `<div class="spf-tp-d">${E(DESC[s.b.id])}</div>` : ''}
            <div class="spf-tp-val"><b>${nf(s.v)}</b> ${E(s.b.u)}</div>
            <div class="spf-ladder">${ladder}</div>${nextLine}` };
    }
    function tipShow(target) {
        const t = tipHtml(target.dataset.spfTip); if (!t) return;
        if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'spf-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
        tipFor = target;
        tipEl.className = 'spt' + t.tier; tipEl.innerHTML = t.html;
        tipEl.style.left = '0px'; tipEl.style.top = '0px';
        const r = target.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
        const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
        let top = r.top - h - 12, below = false;
        if (top < 8) { top = r.bottom + 12; below = true; }
        tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
        tipEl.style.setProperty('--ax', Math.max(16, Math.min(w - 16, r.left + r.width / 2 - left)) + 'px');
        if (below) tipEl.classList.add('is-below');
        requestAnimationFrame(() => { if (tipEl && tipFor === target) tipEl.classList.add('is-in'); });
    }
    function tipHide() { clearTimeout(tipT); tipFor = null; if (tipEl) tipEl.classList.remove('is-in'); }
    document.addEventListener('mouseover', e => {
        const t = e.target.closest && e.target.closest('[data-spf-tip]');      // без проверки (hover:hover): на сенсорных ноутбуках и в удалённом столе она даёт «нет», и подсказка не показывалась
        if (t === tipFor) return;
        tipHide(); if (t) tipShow(t);
    }, { passive: true });
    document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-spf-tip]'); if (t) { tipHide(); tipShow(t); } });
    document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-spf-tip]')) tipHide(); });
    document.addEventListener('pointerdown', e => {            // на телефоне подсказка показывается по нажатию и сама гаснет
        if (e.pointerType !== 'touch') return;
        const t = e.target.closest && e.target.closest('[data-spf-tip]:not(.empty)');
        if (!t) return void tipHide();
        tipHide(); tipShow(t); tipT = setTimeout(tipHide, 2800);
    }, { passive: true });
    ['wheel', 'keydown'].forEach(ev => document.addEventListener(ev, tipHide, { passive: true, capture: true }));
    /* скролл гасит подсказку только когда прокручивается сама страница: внутренние ленты (бегущая «Любимое», карусели) скроллятся постоянно и раньше убирали подсказку сразу после появления */
    document.addEventListener('scroll', e => { const t = e.target; if (t === document || t === document.documentElement || t === document.body || (t && t.id === 'main')) tipHide(); }, { passive: true, capture: true });

    /* ---------- подключение к перерисовке сайта ---------- */
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); try { render(); } catch (e) { console.warn('[MIRVEL] профиль:', e && e.message); } return r; };
    }
    document.addEventListener('mirvel-ready', () => { try { host(); render(); } catch (_) {} });
    try { host(); } catch (_) {}
    window.mhProfile = { render, badges: states, level };

    /* ---------- стили ---------- */
    const css = document.createElement('style');
    css.textContent = `
    /* v21.12: профиль — нижняя полоса приветствия (одна панель) */
    @media(min-width:768px){#greeting-banner:has(#home-sprofile:not([data-mh-hidden])){display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:stretch;column-gap:1.5rem;row-gap:22px}}
    .spf{position:relative;z-index:10;flex:0 0 100%;width:100%;grid-column:1/-1;margin:0}
    .spf-strip{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px 32px;padding-top:20px;border:0 solid transparent;border-top-width:1px;border-image:linear-gradient(90deg,transparent,rgba(255,255,255,.18),rgba(var(--theme-rgb,139,92,246),.4),rgba(255,255,255,.18),transparent) 1}
    .spf-cap{display:block;margin-bottom:8px;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#94a3b8}
    .spf-right{display:flex;flex-wrap:wrap;align-items:center;gap:14px 26px}
    .spf-lvl{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 8px;border-radius:999px;font-weight:900;font-size:14px;color:#fff;border:2px solid var(--c);box-shadow:0 0 12px -2px var(--c);background:rgba(8,8,14,.85);cursor:default}
    .spf-lvl.spl0{--c:#94a3b8}.spf-lvl.spl1{--c:#34d399}.spf-lvl.spl2{--c:#60a5fa}.spf-lvl.spl3{--c:#a78bfa}.spf-lvl.spl4{--c:#facc15}.spf-lvl.spl5{--c:#f472b6}
    .spf-bar{flex:1 1 auto;height:7px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}
    .spf-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#a855f7,#ec4899,#22d3ee)}
    .spf-show{display:flex;gap:10px;flex-wrap:wrap}
    .spf-b{position:relative;width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:24px;background:rgba(0,0,0,.35);border:2px solid var(--tc,rgba(255,255,255,.14));cursor:default;transition:transform .22s cubic-bezier(.34,1.56,.64,1),box-shadow .2s,background .2s}
    .spf-b:not(.empty):hover{transform:translateY(-4px) scale(1.09);background:rgba(0,0,0,.5);box-shadow:0 10px 22px -8px var(--tc),0 0 18px -4px var(--tc)}
    .spf-b i,.spf-bi i{position:absolute;right:-5px;bottom:-6px;font:900 9px Inter,sans-serif;font-style:normal;padding:1px 5px;border-radius:99px;background:var(--tc);color:#111}
    .spf-b.empty{cursor:pointer;border-style:dashed;color:#64748b;font-size:20px;font-weight:700}.spf-b.empty:hover{color:#fff;border-color:#a78bfa}
    .spt1{--tc:#cd7f32}.spt2{--tc:#c0c7d1}.spt3{--tc:#facc15}.spt4{--tc:#67e8f9}
    .spf-b.spt4,.spf-bi.spt4{box-shadow:0 0 14px -2px #67e8f9}
    .spf-stats{display:flex;gap:10px 26px;flex:0 0 auto}
    .spf-stats div{text-align:center}.spf-stats b{display:block;font-size:20px;font-weight:900;color:#fff;line-height:1.1}.spf-stats b small{font-size:12px;color:#94a3b8}
    .spf-stats span{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;font-weight:800}
    .spf-edit{padding:8px 13px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.35);color:#e5e7eb;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;transition:background .2s,transform .2s}
    .spf-edit:hover{background:rgba(255,255,255,.16);transform:translateY(-1px)}
    /* фон профиля — слой под содержимым приветствия */
    .spf-bgl{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.55}
    .spf-bgl::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,8,14,.55),rgba(8,8,14,.15))}
    .spf-bgl.spf-bg-classic{display:none}
    #spf-ava{display:none}
    @media(min-width:768px){#greeting-banner:has(#home-sprofile:not([data-mh-hidden])) #main-avatar{display:none!important}#greeting-banner:has(#home-sprofile:not([data-mh-hidden])) #spf-ava{display:block}}
    /* аватар и рамки */
    .spf-ava{position:relative;flex:0 0 auto;width:96px;height:96px;border-radius:50%;padding:6px}
    .spf-ava>.spf-lvl{position:absolute;right:-6px;bottom:-4px;z-index:3}
    .spf-ava::before{content:'';position:absolute;inset:0;border-radius:50%;background:var(--ring,rgba(255,255,255,.2))}
    .spf-ava .spf-img{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;object-fit:cover;background:#151521;font-size:38px;font-weight:900;color:#c4b5fd}
    .spf-fr-plain{--ring:rgba(255,255,255,.22)}
    .spf-fr-neon{--ring:linear-gradient(135deg,#a855f7,#22d3ee)}.spf-fr-neon::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 18px 1px rgba(168,85,247,.6);pointer-events:none}
    .spf-fr-gold{--ring:linear-gradient(135deg,#fde68a,#d97706 45%,#fef3c7 60%,#b45309)}.spf-fr-gold::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 18px 1px rgba(250,204,21,.45);pointer-events:none}
    .spf-fr-aurora::before{background:conic-gradient(from 0deg,#34d399,#22d3ee,#818cf8,#c084fc,#34d399);animation:spfSpin 7s linear infinite}
    .spf-fr-fire::before{background:conic-gradient(from 0deg,#fde047,#f97316,#dc2626,#f97316,#fde047);animation:spfSpin 4s linear infinite}
    .spf-fr-fire::after{content:'';position:absolute;inset:-2px;border-radius:50%;box-shadow:0 0 22px 2px rgba(249,115,22,.55);pointer-events:none}
    .spf-fr-rainbow::before{background:conic-gradient(from 0deg,#ef4444,#f59e0b,#eab308,#22c55e,#06b6d4,#6366f1,#d946ef,#ef4444);animation:spfSpin 5s linear infinite}
    @keyframes spfSpin{to{transform:rotate(360deg)}}
    @media(prefers-reduced-motion:reduce){.spf-ava::before{animation:none!important}}
    .spf-ava.mini{width:46px;height:46px;padding:3px}.spf-ava.mini .spf-img{font-size:18px}
    /* фоны */
    .spf-bg-classic{background:rgba(255,255,255,.04);backdrop-filter:blur(14px)}
    .spf-bg-space{background:radial-gradient(circle at 15% 20%,#4c1d95,transparent 55%),radial-gradient(circle at 85% 80%,#0e7490,transparent 55%),#0b0b16}
    .spf-bg-sunset{background:linear-gradient(120deg,#f97316,#db2777 55%,#6d28d9)}
    .spf-bg-ocean{background:linear-gradient(120deg,#0e7490,#2563eb 60%,#312e81)}
    .spf-bg-matrix{background:repeating-linear-gradient(0deg,rgba(34,197,94,.08) 0 2px,transparent 2px 6px),linear-gradient(120deg,#052e16,#022c22 60%,#000)}
    .spf-bg-sakura{background:linear-gradient(120deg,#be185d,#f472b6 55%,#fbcfe8)}
    .spf-bg-goldbg{background:linear-gradient(120deg,#78350f,#d97706 55%,#fde68a)}
    .spf-sw{display:block;width:100%;height:34px;border-radius:10px}
    /* окно */
    .spf-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.66);backdrop-filter:blur(6px)}
    .spf-box{position:relative;width:min(720px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:24px;border-radius:24px;background:#0f0f19;border:1px solid rgba(255,255,255,.12);color:#e5e7eb}
    .spf-box h3{margin:0;font-size:20px;font-weight:900;color:#fff}
    .spf-box h4{margin:20px 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:800;color:#a78bfa}.spf-box h4 small{color:#6b7280;text-transform:none;letter-spacing:0;font-weight:600;margin-left:6px}
    .spf-sub{margin:4px 0 0;font-size:12px;color:#9ca3af}
    .spf-x{position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:99px;border:0;background:rgba(255,255,255,.07);color:#9ca3af;cursor:pointer}.spf-x:hover{background:rgba(255,255,255,.16);color:#fff}
    .spf-bgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
    .spf-bt{position:relative;display:flex;gap:10px;align-items:center;text-align:left;padding:10px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb}
    .spf-bt:hover:not(.off){border-color:#a78bfa}.spf-bt.on{background:rgba(139,92,246,.16);border-color:#8b5cf6}.spf-bt.off{opacity:.45;cursor:default}
    .spf-bi{position:relative;flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:rgba(0,0,0,.35);border:2px solid var(--tc,rgba(255,255,255,.14))}
    .spf-bx{flex:1 1 auto;min-width:0}.spf-bx b{display:block;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.spf-bx small{display:block;font-size:11px;color:#9ca3af;margin:1px 0 5px}
    .spf-bx .spf-bar{height:5px}
    .spf-pin{position:absolute;top:-6px;right:-6px;width:20px;height:20px;border-radius:99px;background:#8b5cf6;color:#fff;font:900 11px Inter,sans-serif;font-style:normal;display:flex;align-items:center;justify-content:center}
    .spf-ogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}
    .spf-op{display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 8px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;color:#e5e7eb}
    .spf-op b{font-size:12px;color:#fff}.spf-op small{font-size:10px;color:#9ca3af}
    .spf-op:hover:not(.lock){border-color:#a78bfa}.spf-op.on{border-color:#22d3ee;background:rgba(34,211,238,.1)}.spf-op.lock{opacity:.45;cursor:default}
    @media(max-width:767px){.spf-strip{flex-direction:column;align-items:flex-start}.spf-right{width:100%;justify-content:space-between}.spf-stats{gap:10px 18px;flex-wrap:wrap}}
    /* подсказка значка */
    #spf-tip{position:fixed;z-index:9500;width:240px;padding:13px 15px 14px;border-radius:16px;background:rgba(14,14,24,.95);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.13);box-shadow:0 18px 40px -12px rgba(0,0,0,.85),0 0 26px -8px var(--tc,#8b5cf6);color:#e5e7eb;pointer-events:none;opacity:0;transform:translateY(6px) scale(.97);transition:opacity .16s ease,transform .22s cubic-bezier(.2,.9,.3,1.15)}
    #spf-tip.is-below{transform:translateY(-6px) scale(.97)}
    #spf-tip.is-in{opacity:1;transform:none}
    #spf-tip::before{content:'';position:absolute;left:16px;right:16px;top:0;height:2px;border-radius:0 0 4px 4px;background:var(--tc,#8b5cf6);opacity:.9}
    #spf-tip::after{content:'';position:absolute;left:var(--ax,50%);bottom:-6px;width:10px;height:10px;margin-left:-5px;background:#0e0e18;border-right:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);transform:rotate(45deg)}
    #spf-tip.is-below::after{bottom:auto;top:-6px;transform:rotate(225deg)}
    .spf-tp-head{display:flex;align-items:center;gap:11px}
    .spf-tp-ico{flex:0 0 auto;width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;background:rgba(0,0,0,.4);border:2px solid var(--tc,rgba(255,255,255,.2));box-shadow:0 0 14px -3px var(--tc,transparent)}
    .spf-tp-t{min-width:0}.spf-tp-t b{display:block;font-size:14px;font-weight:900;color:#fff;line-height:1.2}
    .spf-tp-t em{display:inline-block;margin-top:3px;padding:1px 8px;border-radius:99px;font:900 10px Inter,sans-serif;font-style:normal;letter-spacing:.08em;text-transform:uppercase;color:#111;background:var(--tc,#94a3b8)}
    .spf-tp-val{margin-top:11px;font-size:12px;color:#9ca3af}.spf-tp-val b{font-size:20px;font-weight:900;color:#fff;margin-right:2px}
    .spf-tp-bar{height:5px;border-radius:99px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}.spf-tp-bar i{display:block;height:100%;border-radius:99px;background:var(--tc,#8b5cf6)}
    .spf-tp-next{display:flex;justify-content:space-between;gap:8px;margin-top:6px;font-size:11px;color:#9ca3af}.spf-tp-next b{color:#e5e7eb}.spf-tp-next span:last-child{font:700 10px ui-monospace,Menlo,Consolas,monospace;color:#6b7280}
    .spf-tp-max{margin-top:9px;font-size:11px;font-weight:800;color:var(--tc,#a78bfa)}
    .spf-tp-simple{font-size:12px;font-weight:700;color:#e5e7eb;text-align:center}
    #spf-tip{width:264px}
    .spf-tp-d{margin-top:10px;font-size:11.5px;line-height:1.4;color:#94a3b8}
    .spf-tp-val{margin-top:10px}
    .spf-ladder{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:12px 0 2px;padding:10px 6px 8px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);position:relative}
    .spf-lad{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;opacity:.5}
    .spf-lad:not(:last-child)::after{content:'';position:absolute;top:11px;left:calc(50% + 14px);right:calc(-50% + 14px);height:2px;border-radius:2px;background:rgba(255,255,255,.12)}
    .spf-lad.done:not(:last-child)::after{background:var(--tc)}
    .spf-lad.done,.spf-lad.cur{opacity:1}
    .spf-lad-dot{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:900 10px Inter,sans-serif;color:var(--tc);border:2px solid var(--tc);background:rgba(0,0,0,.4)}
    .spf-lad.done .spf-lad-dot{background:var(--tc);color:#111}
    .spf-lad.cur .spf-lad-dot{box-shadow:0 0 10px -1px var(--tc)}
    .spf-lad b{margin-top:3px;font-size:11px;font-weight:900;color:#fff}
    .spf-lad small{font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:800}
    .spf-tp-lv{font-size:17px;font-weight:900;color:#fff;--tc:#a78bfa}
    .spf-tp-unl{margin-top:10px;padding:8px 10px;border-radius:10px;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.22);font-size:11px;font-weight:700;color:#e5e7eb;line-height:1.35}.spf-tp-unl span{color:#a78bfa;font-weight:800}
    .spf-b:focus-visible{outline:2px solid #a78bfa;outline-offset:2px}
    @media(prefers-reduced-motion:reduce){#spf-tip{transition:opacity .1s}}
    `;
    document.head.appendChild(css);
})();
