/* =========================================================
   MIRVEL HUB — 78-social-look.js (v21.04, подключается последним)
   1) «🔍 Настроить вид» обложки игры (квадрат в карточке + баннер при наведении) и Ctrl+V для обложек
   2) Мини-профиль друга при наведении на «Семья» / «Подарок», окно друга и список в настройках
   3) Новый вид карточки «Аккаунт»; аудит опыта и бэкап переехали на вкладку «Данные»
   4) Настройка «Примагничивать к курсору» (сам эффект — в 77-fx.js)
   Новые необязательные поля: game.imgFit, data.friends, data.magnet.
   Откат: убрать '78-social-look.js' из SCRIPTS в 00-storage.js.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const commit = () => { try { return persistData() !== false; } catch (_) { return false; } };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const imgSafe = s => { const v = String(s || ''); return /^data:image\//i.test(v) || /^(https?:|blob:)/i.test(v) ? v : ''; };
    const gameById = id => ((data && data.games) || []).find(x => String(x.id) === String(id));
    const clipImage = e => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => i.kind === 'file' && /^image\//.test(i.type)); return it ? it.getAsFile() : null; };
    const isOpen = id => { const m = $(id); return !!m && !m.classList.contains('hidden'); };

    /* ================= 1. ОБЛОЖКА ================= */
    const DEF = () => ({ x: 50, y: 50, z: 1 });
    const isDef = f => !f || (f.x === 50 && f.y === 50 && f.z === 1);
    const copyFit = f => ({ sq: Object.assign(DEF(), f && f.sq), bn: Object.assign(DEF(), f && f.bn) });

    let draft = null, draftFor = '';          // кадрирование в открытом редакторе игры и картинка, к которой оно относится
    const editingGame = () => { const id = Number($('game-edit-id')?.value) || 0; return id ? gameById(id) : null; };
    let draftBanner = '', workBanner = '';    // своя картинка баннера (game.imgBanner); пусто — берётся обложка
    const currentCover = () => window.tempGameImg || (editingGame() || {}).img || '';

    function syncCoverUI() {
        const btn = $('cvfit-open'), th = $('gxm-thumb'), src = currentCover();
        if (btn) btn.hidden = !imgSafe(src);
        const im = th && th.querySelector('img');
        if (im) {
            const css = draft && draftFor === src ? window.mhFitCss(draft.sq) : '';
            if (im.getAttribute('style') !== (css || null)) css ? im.setAttribute('style', css) : im.removeAttribute('style');
        }
    }
    function mountCoverButton() {
        const box = document.querySelector('#game-modal .gxm-cover-r');
        if (!box) return;
        if (!$('cvfit-open')) {
            const b = document.createElement('button');
            b.type = 'button'; b.id = 'cvfit-open'; b.className = 'gxm-btn'; b.textContent = '🔍 Настроить вид';
            b.addEventListener('click', openFit);
            box.appendChild(b);
            box.insertAdjacentHTML('beforeend', '<small class="cvfit-hint">Картинку можно вставить прямо сюда: Ctrl+V</small>');
            const th = $('gxm-thumb');
            if (th) {
                new MutationObserver(syncCoverUI).observe(th, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
                th.title = 'Настроить вид обложки';
                th.addEventListener('click', () => { if (imgSafe(currentCover())) openFit(); });
            }
        }
        syncCoverUI();
    }

    /* окно настройки */
    let work = null;
    function fitModal() {
        let m = $('cvfit-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'cvfit-modal'; m.className = 'sl-modal hidden';
        const stage = (k, name, inner) => `<div class="cvf-col" data-k="${k}">
            <p class="cvf-t">${name}</p>${inner}
            <label class="cvf-zoom"><span>Выше / ниже</span><input type="range" min="0" max="100" step="0.5" value="50" data-y="${k}"><b></b></label>
            <label class="cvf-zoom"><span>Масштаб</span><input type="range" min="1" max="3" step="0.01" value="1" data-z="${k}"><b></b></label>
            ${k === 'bn' ? '<div class="cvf-own"><button type="button" class="sl-btn" data-a="steamban">🎮 Из Steam</button><button type="button" class="sl-btn" data-a="pickban">🖼️ Своя картинка</button><button type="button" class="sl-btn" data-a="noban">↩ Взять обложку</button><small>или просто Ctrl+V</small></div><input type="file" id="cvf-file" accept="image/*" class="hidden">' : ''}</div>`;
        m.innerHTML = `<div class="sl-box cvf-box" role="dialog" aria-label="Настроить вид обложки">
            <div class="sl-head"><h3>🔍 Как будет выглядеть обложка</h3><button type="button" data-a="close" aria-label="Закрыть">✕</button></div>
            <p class="sl-sub">Тяни картинку мышкой, колёсиком приближай. Сама картинка не обрезается — всегда можно переделать.</p>
            <div class="cvf-grid">
                ${stage('sq', 'Квадрат в карточке', `<div class="cvf-card"><div class="cvf-stage cvf-sq"><img alt="" draggable="false"></div><div class="cvf-meta"><b class="cvf-name"></b><span class="cvf-plat"></span><i></i><i></i></div></div>`)}
                ${stage('bn', 'Баннер при наведении', `<div class="cvf-peek"><div class="cvf-stage cvf-bn"><img alt="" draggable="false"></div><div class="cvf-pbody"><b class="cvf-name"></b><span class="cvf-plat"></span></div></div>`)}
            </div>
            <div class="sl-foot"><button type="button" class="sl-btn" data-a="reset">↺ Как было</button><span></span><button type="button" class="sl-btn" data-a="close">Отмена</button><button type="button" class="sl-btn go" data-a="ok">Готово</button></div>
        </div>`;
        document.body.appendChild(m);
        let drag = null;
        m.addEventListener('pointerdown', e => {
            const st = e.target.closest('.cvf-stage'); if (!st) return;
            e.preventDefault(); st.setPointerCapture(e.pointerId);
            drag = { st, k: st.closest('[data-k]').dataset.k, x: e.clientX, y: e.clientY };
        });
        m.addEventListener('pointermove', e => {
            if (!drag) return;
            const f = work[drag.k], im = drag.st.querySelector('img');
            if (!im.naturalWidth) return;
            const W = drag.st.clientWidth, H = drag.st.clientHeight, k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
            if (Math.abs(e.clientY - drag.y) > Math.abs(e.clientX - drag.x)) makeRoom(drag.k);
            const ox = im.naturalWidth * k * f.z - W, oy = im.naturalHeight * k * f.z - H;
            if (ox > 0.5) f.x = clamp(f.x - (e.clientX - drag.x) / ox * 100, 0, 100);
            if (oy > 0.5) f.y = clamp(f.y - (e.clientY - drag.y) / oy * 100, 0, 100);
            drag.x = e.clientX; drag.y = e.clientY; paintFit();
        });
        ['pointerup', 'pointercancel'].forEach(ev => m.addEventListener(ev, () => { drag = null; }));
        m.addEventListener('wheel', e => {
            const st = e.target.closest('.cvf-stage'); if (!st) return;
            e.preventDefault();
            const f = work[st.closest('[data-k]').dataset.k];
            f.z = clamp(f.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 1, 3); paintFit();
        }, { passive: false });
        m.addEventListener('input', e => {
            const z = e.target.dataset.z, y = e.target.dataset.y;
            if (z) work[z].z = Number(e.target.value);
            else if (y) { makeRoom(y); work[y].y = Number(e.target.value); }
            else return;
            paintFit();
        });
        m.addEventListener('click', e => {
            const a = e.target.closest('[data-a]')?.dataset.a || (e.target === m ? 'close' : '');
            if (!a) return;
            if (a === 'pickban') { $('cvf-file').click(); return; }
            if (a === 'noban') { useBanner(''); return; }
            if (a === 'steamban') { steamBanner(e.target.closest('[data-a]')); return; }
            if (a === 'reset') { work = copyFit(); paintFit(); return; }
            if (a === 'ok') {
                const round = f => ({ x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10, z: Math.round(f.z * 100) / 100 });
                draft = { sq: round(work.sq), bn: round(work.bn) }; draftFor = currentCover(); draftBanner = workBanner;
                syncCoverUI(); toast('Вид обложки настроен — не забудь сохранить игру');
            }
            m.classList.add('hidden');
        });
        m.addEventListener('change', e => {
            if (e.target.id !== 'cvf-file') return;
            const file = e.target.files[0]; e.target.value = '';
            if (file) loadBanner(file);
        });
        return m;
    }
    let banReq = 0;                                          // чтобы поздний ответ Steam не лёг в другое окно
    async function steamBanner(btn) {
        const req = ++banReq, title = $('game-title')?.value.trim() || '', id = (editingGame() || {}).steamAppId;
        if (!id && !title) { toast('Сначала впиши название игры', 'error'); return; }
        btn.disabled = true; btn.textContent = '⏳ Ищу…';
        let found = null;
        try { found = await window.mhSteamBanner(id, title); } catch (_) {}
        btn.disabled = false; btn.textContent = '🎮 Из Steam';
        if (req !== banReq || !isOpen('cvfit-modal')) return;
        if (!found) { toast('В Steam не нашлось. Вставь картинку через Ctrl+V или выбери файл', 'error'); return; }
        useBanner(found.url);
        toast('Баннер из Steam: ' + E(found.name || title));
    }
    function useBanner(src) {
        banReq++;
        workBanner = src; work.bn = DEF();                  // другая картинка — кадрируем заново
        const m = $('cvfit-modal');
        m.querySelector('.cvf-bn img').src = imgSafe(src) || imgSafe(currentCover());
        m.querySelector('[data-a="noban"]').hidden = !src;
        paintFit();
    }
    async function loadBanner(file) {
        try { useBanner(await compressImage(file, { max: 900, quality: 0.75 })); }
        catch (_) { toast('Не удалось прочитать картинку', 'error'); }
    }
    /* если по высоте двигать некуда (картинка ровно по рамке) — чуть приближаем, чтобы появился запас */
    function makeRoom(k) {
        const st = $('cvfit-modal').querySelector(`.cvf-col[data-k="${k}"] .cvf-stage`), im = st.querySelector('img');
        const H = st.clientHeight;
        if (!im.naturalWidth || !H) return;
        const h = im.naturalHeight * Math.max(st.clientWidth / im.naturalWidth, H / im.naturalHeight);
        if (h * work[k].z < H * 1.2) work[k].z = Math.min(3, H * 1.2 / h);
    }
    function paintFit() {
        const m = $('cvfit-modal');
        ['sq', 'bn'].forEach(k => {
            const col = m.querySelector(`.cvf-col[data-k="${k}"]`), f = work[k];
            col.querySelector('img').setAttribute('style', window.mhFitCss(f));
            const r = col.querySelector('[data-z]'); r.value = f.z; r.style.setProperty('--p', ((f.z - 1) / 2 * 100) + '%');
            r.nextElementSibling.textContent = Math.round(f.z * 100) + '%';
            const v = col.querySelector('[data-y]'); v.value = f.y; v.style.setProperty('--p', f.y + '%');
            v.nextElementSibling.textContent = f.y < 45 ? 'верх' : f.y > 55 ? 'низ' : 'центр';
        });
    }
    function openFit() {
        const src = imgSafe(currentCover()); if (!src) return;
        const m = fitModal();
        banReq++;
        work = copyFit(draft); workBanner = draftBanner;
        if (draftFor !== currentCover()) { work.sq = DEF(); if (!workBanner) work.bn = DEF(); }    // обложку сменили
        m.querySelector('.cvf-sq img').src = src;
        m.querySelector('.cvf-bn img').src = imgSafe(workBanner) || src;
        m.querySelector('[data-a="noban"]').hidden = !workBanner;
        m.querySelectorAll('.cvf-name').forEach(n => { n.textContent = $('game-title')?.value || 'Название игры'; });
        m.querySelectorAll('.cvf-plat').forEach(n => { n.textContent = $('game-platform')?.value || ''; });
        m.classList.remove('hidden'); paintFit();
    }

    const openBase = window.openGameModal;
    window.openGameModal = (id = null) => {
        openBase(id);
        const g = id ? gameById(id) : null;
        draft = g && g.imgFit ? copyFit(g.imgFit) : null; draftFor = g ? (g.img || '') : '';
        draftBanner = (g && g.imgBanner) || '';
        const mount = () => { mountCoverButton(); mountFrom('pf-game-from'); };
        mount(); setTimeout(mount, 80);
    };
    const saveGameBase = window.saveGameItem;
    window.saveGameItem = async (...args) => {
        const editId = Number($('game-edit-id')?.value) || 0;
        const before = new Set((data.games || []).map(x => x.id));
        const img = currentCover(), fit = draft, fitFor = draftFor, banner = draftBanner;
        await saveGameBase(...args);
        if (isOpen('game-modal')) return;                                   // не сохранилось (нет названия)
        const g = editId ? gameById(editId) : (data.games || []).find(x => !before.has(x.id));
        if (!g) return;
        let changed = false;
        if ((g.imgBanner || '') !== banner) { if (banner) g.imgBanner = banner; else delete g.imgBanner; changed = true; }
        // квадрат привязан к обложке, баннер — к своей картинке, если она есть
        const next = fit ? { sq: fitFor === img ? fit.sq : DEF(), bn: banner || fitFor === img ? fit.bn : DEF() } : null;
        if (next && !(isDef(next.sq) && isDef(next.bn))) { g.imgFit = next; changed = true; }
        else if (g.imgFit) { delete g.imgFit; changed = true; }
        if (!changed) return;
        commit(); try { updateUI(); } catch (_) {}
        if (isOpen('game-detail-modal') && typeof window.openGameDetail === 'function') window.openGameDetail(g.id);
    };

    /* ================= 2. ДРУЗЬЯ ================= */
    const fkey = n => String(n || '').trim().toLowerCase();
    const KIND = { family: '👨‍👩‍👧 Семья', gift: '🎁 Подарок', code: '🔑 Код', free: '🆓 Бесплатно' };
    const gameKind = g => g.priceFamily ? 'family' : g.priceGift ? 'gift' : g.priceCode ? 'code' : g.priceFree ? 'free' : '';

    /** всё считается из самих игр и дополнений — вручную обновлять нечего */
    function friendsMap() {
        const map = new Map();
        const at = name => {
            const k = fkey(name);
            if (!map.has(k)) map.set(k, { key: k, name: String(name).trim(), items: [], n: {}, hours: 0, done: 0 });
            return map.get(k);
        };
        (data.games || []).forEach(g => {
            if (typeof isGameHidden === 'function' && isGameHidden(g)) return;
            const k = gameKind(g);
            if (k && fkey(g.priceFrom)) {
                const f = at(g.priceFrom);
                f.items.push({ g, kind: k }); f.n[k] = (f.n[k] || 0) + 1;
                f.hours += Number(g.hours) || 0; if (g.status === 'completed') f.done++;
            }
            (g.dlcs || []).forEach(d => {
                if (!fkey(d.giftFrom) || (d.free !== 'gift' && d.free !== 'family')) return;
                const f = at(d.giftFrom);
                f.items.push({ g, kind: d.free, dlc: d.title || 'Дополнение' }); f.n.dlc = (f.n.dlc || 0) + 1;
            });
        });
        Object.entries(data.friends || {}).forEach(([k, v]) => { if (v && (map.has(k) || v.avatar || v.note || v.link)) at(v.name || k); });
        return map;
    }
    const info = k => (data.friends && data.friends[k]) || {};
    const ava = (f, cls) => {
        const src = imgSafe(info(f.key).avatar);
        const hue = [...f.key].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
        return `<span class="fr-ava ${cls || ''}" style="--h:${hue}">${src ? `<img src="${E(src)}" alt="">` : E(Array.from(f.name)[0]?.toUpperCase() || '?')}</span>`;
    };
    const chips = f => Object.keys(KIND).filter(k => f.n[k]).map(k => `<span>${KIND[k]}: ${f.n[k]}</span>`).join('') + (f.n.dlc ? `<span>🧩 Дополнения: ${f.n.dlc}</span>` : '');
    const thumb = g => imgSafe(g.img) ? `<img src="${E(g.img)}" alt="" style="${window.mhFitCss(g.imgFit && g.imgFit.sq)}">` : '🎮';
    const uniqueGames = f => [...new Map(f.items.map(x => [x.g.id, x.g])).values()];
    const hoursTxt = h => h % 1 ? h.toFixed(1) : String(h);

    let pop = null, popTimer = 0, popEl = null;
    function hidePop() { clearTimeout(popTimer); popEl = null; if (pop) pop.classList.remove('is-in'); }
    function showPop(el) {
        const f = friendsMap().get(fkey(el.dataset.friend)); if (!f || !el.isConnected) return;
        if (!pop) { pop = document.createElement('div'); pop.id = 'fr-pop'; document.body.appendChild(pop); }
        const games = uniqueGames(f), more = games.length - 5;
        const note = info(f.key).note;
        pop.innerHTML = `<div class="fr-top">${ava(f)}<div><b>${E(f.name)}</b><small>Друг · игр от него: ${games.length}</small></div></div>
            <div class="fr-chips">${chips(f)}${f.hours ? `<span>⏱ ${hoursTxt(f.hours)} ч сыграно</span>` : ''}${f.done ? `<span>✅ Пройдено: ${f.done}</span>` : ''}</div>
            ${note ? `<p class="fr-note">${E(note)}</p>` : ''}
            <div class="fr-strip">${games.slice(0, 5).map(g => `<span title="${E(g.title)}">${thumb(g)}</span>`).join('')}${more > 0 ? `<span class="fr-more">+${more}</span>` : ''}</div>
            <p class="fr-hint">Нажми — открыть профиль</p>`;
        const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
        let top = r.bottom + 10; if (top + h > innerHeight - 8) top = r.top - h - 10;
        pop.style.left = clamp(r.left - 20, 8, innerWidth - w - 8) + 'px';
        pop.style.top = Math.max(8, top) + 'px';
        pop.classList.add('is-in');
    }
    document.addEventListener('mouseover', e => {
        if (!matchMedia('(hover:hover)').matches) return;
        const el = e.target.closest && e.target.closest('.mh-friend');
        if (el === popEl) return;
        hidePop(); if (!el) return;
        popEl = el; popTimer = setTimeout(() => showPop(el), 180);
    }, { passive: true });
    ['scroll', 'wheel'].forEach(ev => document.addEventListener(ev, hidePop, { passive: true, capture: true }));
    document.addEventListener('click', e => {
        const el = e.target.closest && e.target.closest('.mh-friend, [data-open-friend]');
        if (!el) return;
        e.preventDefault(); e.stopPropagation();
        openFriend(fkey(el.dataset.friend || el.dataset.openFriend));
    }, true);

    let curFriend = '';
    function rec() {
        if (!data.friends || typeof data.friends !== 'object') data.friends = {};
        return data.friends[curFriend] || (data.friends[curFriend] = { name: friendsMap().get(curFriend)?.name || curFriend });
    }
    async function setAvatar(file) {
        try {
            const src = await compressImage(file, 'avatar');
            const r = rec(), prev = r.avatar; r.avatar = src;
            if (!commit()) { r.avatar = prev; return; }
            paintFriend(); paintFriendsCard(); toast('Аватарка друга сохранена 📷', 'success');
        } catch (_) { toast('Не удалось прочитать картинку', 'error'); }
    }
    function friendModal() {
        let m = $('friend-modal'); if (m) return m;
        m = document.createElement('div'); m.id = 'friend-modal'; m.className = 'sl-modal hidden';
        m.innerHTML = '<div class="sl-box fr-box" role="dialog" aria-label="Профиль друга"></div><input type="file" id="fr-file" accept="image/*" class="hidden">';
        document.body.appendChild(m);
        m.addEventListener('click', e => {
            if (e.target === m || e.target.closest('[data-a="close"]')) { m.classList.add('hidden'); if (isOpen('game-modal')) mountFrom('pf-game-from'); return; }
            if (e.target.closest('[data-a="ava"]')) { $('fr-file').click(); return; }
            if (e.target.closest('[data-a="noava"]')) { delete rec().avatar; commit(); paintFriend(); paintFriendsCard(); return; }
            const g = e.target.closest('[data-g]');
            if (g && !isOpen('game-modal') && typeof window.openGameDetail === 'function') { m.classList.add('hidden'); showPage('games'); window.openGameDetail(Number(g.dataset.g)); }
        });
        m.addEventListener('change', e => {
            if (e.target.id === 'fr-file') { const f = e.target.files[0]; e.target.value = ''; if (f) setAvatar(f); return; }
            const k = e.target.dataset.f; if (!k) return;
            const v = e.target.value.trim(), r = rec();
            if (v) r[k] = v; else delete r[k];
            commit(); paintFriendsCard();
        });
        return m;
    }
    function paintFriend() {
        const box = friendModal().querySelector('.fr-box');
        const f = friendsMap().get(curFriend) || { key: curFriend, name: rec().name, items: [], n: {}, hours: 0, done: 0 };
        const i = info(curFriend), games = uniqueGames(f);
        const link = /^https?:\/\//i.test(i.link || '') ? i.link : '';
        box.innerHTML = `<div class="sl-head"><h3>👥 Профиль друга</h3><button type="button" data-a="close" aria-label="Закрыть">✕</button></div>
            <div class="fr-scroll">
            <div class="fr-hero"><button type="button" data-a="ava" title="Выбрать аватарку (или Ctrl+V)">${ava(f, 'is-big')}<em>📷</em></button>
                <div><b>${E(f.name)}</b><div class="fr-chips">${chips(f)}</div>${i.avatar ? '<button type="button" class="fr-link" data-a="noava">Убрать аватарку</button>' : ''}</div></div>
            <div class="fr-stats"><div><b>${games.length}</b><small>игр от него</small></div><div><b>${hoursTxt(f.hours)}</b><small>часов сыграно</small></div><div><b>${f.done}</b><small>пройдено</small></div></div>
            <textarea data-f="note" maxlength="300" placeholder="Заметка: кто это, во что играете вместе…">${E(i.note || '')}</textarea>
            <div class="fr-linkrow"><input data-f="link" maxlength="300" value="${E(i.link || '')}" placeholder="Ссылка на профиль (Steam, Discord…)">${link ? `<a class="sl-btn" href="${E(link)}" target="_blank" rel="noopener noreferrer">Открыть</a>` : ''}</div>
            <div class="fr-games">${f.items.map(x => `<button type="button" data-g="${x.g.id}"><span>${thumb(x.g)}</span><b>${E(x.g.title)}</b><small>${x.dlc ? '🧩 ' + E(x.dlc) : KIND[x.kind]}</small></button>`).join('') || '<p class="sl-sub">Игр от него пока нет.</p>'}</div>
            </div>`;
    }
    function openFriend(k, name) {
        if (!k) return;
        hidePop(); curFriend = k;
        if (name && !friendsMap().has(k)) rec().name = name;      // новый друг: запоминаем имя, как его написали
        paintFriend(); friendModal().classList.remove('hidden');
    }

    function paintFriendsCard() {
        const body = $('friends-body'); if (!body) return;
        const list = [...friendsMap().values()].sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
        const html = list.map(f => `<button type="button" class="fr-tile" data-open-friend="${E(f.key)}">${ava(f)}<b>${E(f.name)}</b><small>игр: ${uniqueGames(f).length}</small></button>`).join('')
            || '<p class="sl-sub">Друзья появятся сами: отметь у игры «Семья» или «Подарок» и впиши, от кого.</p>';
        if (body.dataset.sig !== html) { body.dataset.sig = html; body.innerHTML = html; }
    }

    /* ---------- поле «От кого»: кнопка профиля и быстрый выбор друга ---------- */
    function paintFrom(input) {
        const box = input.closest('.fr-from'); if (!box) return;
        const name = input.value.trim(), k = fkey(name), map = friendsMap();
        const f = map.get(k) || { key: k, name: name || '?' };
        const btn = box.querySelector('.fr-open');
        btn.innerHTML = (name ? ava(f, 'is-mini') : '👤') + '<span>Профиль</span>';
        const q = map.has(k) ? '' : k;                       // выбран существующий — показываем всех остальных
        box.querySelector('.fr-pick').innerHTML = [...map.values()].filter(x => x.key !== k && x.key.includes(q)).slice(0, 8)
            .map(x => `<button type="button" data-name="${E(x.name)}">${ava(x, 'is-mini')}<span>${E(x.name)}</span></button>`).join('');
    }
    function mountFrom(id) {
        const input = $(id); if (!input) return;
        if (!input.closest('.fr-from')) {
            const box = document.createElement('div'); box.className = 'fr-from';
            box.innerHTML = '<div class="fr-row"><button type="button" class="fr-open" title="Заполнить профиль друга: фото, заметка, ссылка"></button></div><div class="fr-pick"></div>';
            input.before(box);
            box.querySelector('.fr-row').prepend(input);
            input.setAttribute('autocomplete', 'off');
            input.addEventListener('input', () => paintFrom(input));
            box.addEventListener('click', e => {
                const pick = e.target.closest('[data-name]');
                if (pick) { e.preventDefault(); input.value = pick.dataset.name; input.dispatchEvent(new Event('input', { bubbles: true })); return; }
                if (e.target.closest('.fr-open')) {
                    e.preventDefault();
                    const name = input.value.trim();
                    if (!name) { input.focus(); toast('Сначала впиши имя друга'); return; }
                    openFriend(fkey(name), name);
                }
            });
        }
        paintFrom(input);
    }
    document.addEventListener('focusin', e => { if ((e.target.id === 'pf-game-from' || e.target.id === 'gdx-giftfrom') && !e.target.closest('.fr-from')) { mountFrom(e.target.id); e.target.focus(); } });

    /* ---------- Ctrl+V: обложка игры / релиза, аватарка друга ---------- */
    document.addEventListener('paste', e => {
        const file = clipImage(e); if (!file) return;
        if (isOpen('friend-modal')) { e.preventDefault(); setAvatar(file); return; }
        if (isOpen('cvfit-modal')) { e.preventDefault(); loadBanner(file); return; }
        const target = isOpen('game-modal') ? 'game' : isOpen('modal') ? 'item' : '';
        if (!target) return;
        e.preventDefault();
        processImage({ target: { files: [file], value: '' } }, target);
        if (target === 'game') setTimeout(mountCoverButton, 300);
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const id = ['cvfit-modal', 'friend-modal'].find(isOpen);
        if (id) { e.stopImmediatePropagation(); e.preventDefault(); $(id).classList.add('hidden'); }
    }, true);

    /* ================= 3. АККАУНТ ================= */
    function buildAccount() {
        if ($('ac-hero')) return true;
        const name = $('profile-name'), desc = $('profile-desc'), arts = $('profile-artists');
        const card = name && name.closest('.glass');
        if (!card || !desc || !arts) return false;
        card.id = 'account-card';
        const btnAv = card.querySelector('[onclick*="avatar-input"]');
        const hero = document.createElement('div'); hero.id = 'ac-hero';
        hero.innerHTML = `<button type="button" class="ac-banner" data-pick="banner-input"><span class="ac-pill">🖼️ Сменить баннер</span></button>
            <div class="ac-id"><button type="button" class="ac-ava" data-pick="avatar-input" aria-label="Сменить аватар"><span></span><em>📷</em></button>
            <div class="ac-who"><b></b><small></small></div></div>`;
        hero.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) $(b.dataset.pick).click(); });
        btnAv?.parentElement.replaceWith(hero);
        const fields = document.createElement('div'); fields.className = 'ac-fields';
        [[name, '✏️'], [desc, '💬'], [arts, '🎤']].forEach(([el, ico]) => {
            const box = el.parentElement; box.className = 'ac-field';
            box.querySelector('label').dataset.ico = ico;
            fields.appendChild(box);
        });
        arts.parentElement.insertAdjacentHTML('beforeend', '<div id="ac-arts"></div>');
        hero.after(fields);

        // аудит опыта и экспорт/импорт — на вкладку «Данные»
        const saveBtn = card.querySelector('[onclick="saveProfile()"]');
        const tail = saveBtn.parentElement;
        const audit = tail.querySelector('[onclick="auditAndSyncXP()"]')?.parentElement;
        const backup = tail.querySelector('#import-file')?.parentElement;
        const storage = $('storage-meter-bar')?.closest('.glass');
        if (backup && storage) storage.appendChild(backup);
        if (audit) {
            const x = document.createElement('div'); x.id = 'audit-card'; x.className = 'glass p-8 rounded-3xl space-y-4';
            x.innerHTML = '<h3 class="font-bold text-xl">🛡️ Проверка опыта</h3>';
            audit.querySelector('p')?.remove();
            x.appendChild(audit);
            (storage || card).after(x);
        }
        tail.className = 'ac-save';
        card.addEventListener('input', paintAccount);
        paintAccount();
        return true;
    }
    function paintAccount() {
        const hero = $('ac-hero'); if (!hero) return;
        const nm = $('profile-name').value || 'Без ника';
        const ban = imgSafe(data.bannerImg), av = imgSafe(data.avatar);
        const list = splitArtists($('profile-artists').value);
        const sig = [nm, $('profile-desc').value, list.join('|'), ban.length, ban.slice(-40), av.length, av.slice(-40)].join('~');
        if (hero.dataset.sig === sig) return;
        hero.dataset.sig = sig;
        hero.querySelector('.ac-banner').style.backgroundImage = ban ? `url("${ban.replace(/["\\]/g, '')}")` : '';
        hero.querySelector('.ac-ava span').innerHTML = av ? `<img src="${E(av)}" alt="">` : E(Array.from(nm)[0].toUpperCase());
        hero.querySelector('.ac-who b').textContent = nm;
        hero.querySelector('.ac-who small').textContent = $('profile-desc').value;
        $('ac-arts').innerHTML = list.map(a => `<span>${E(a)}</span>`).join('');
    }

    /* ================= карточки в настройках ================= */
    const MAG = [['deck', '📻 Атмосфера плеера', 'Пластинка в правом нижнем углу'], ['add', '＋ Быстрое добавление', 'Кнопка с плюсом'], ['notes', '📝 Заметки', 'Кнопка заметок']];
    const magOn = k => !(data.magnet && data.magnet[k] === false);
    function buildCards() {
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return;
        if (!$('friends-card')) {
            const c = document.createElement('div'); c.id = 'friends-card'; c.className = 'glass p-8 rounded-3xl space-y-4'; c.dataset.stab = 'profile';
            c.innerHTML = '<h3 class="font-bold text-xl">👥 Друзья и семья</h3><div id="friends-body" class="fr-list"></div>';
            host.prepend(c);
        }
        if (!$('magnet-card')) {
            const c = document.createElement('div'); c.id = 'magnet-card'; c.className = 'glass p-8 rounded-3xl space-y-4'; c.dataset.stab = 'look';
            c.innerHTML = '<h3 class="font-bold text-xl">🧲 Примагничивать к курсору</h3><p class="sl-sub">Кнопка тянется к мышке, когда курсор рядом.</p><div class="mg-list">'
                + MAG.map(([k, t, d]) => `<label><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-mg="${k}"${magOn(k) ? ' checked' : ''}><i></i></label>`).join('') + '</div>';
            c.addEventListener('change', e => {
                const k = e.target.dataset.mg; if (!k) return;
                data.magnet = Object.assign({}, data.magnet, { [k]: e.target.checked }); commit();
            });
            host.appendChild(c);
        }
    }

    function tick() {
        if (typeof data === 'undefined' || !data) return;
        buildCards();
        if (buildAccount()) paintAccount();
        paintFriendsCard();
    }
    const start = () => {
        tick();
        setInterval(() => { if (!document.hidden && !$('profile')?.classList.contains('hidden')) tick(); }, 800);
    };
    if (window.MirvelStore && window.MirvelStore.booting) document.addEventListener('mirvel-ready', () => setTimeout(start, 50), { once: true });
    else start();

    /* ================= стили ================= */
    const css = document.createElement('style');
    css.textContent = `
    .cvfit-hint{font-size:11px;color:#6b7280}
    #cvfit-open[hidden]{display:none!important}
    #gxm-thumb{cursor:pointer}
    .sl-modal{position:fixed;inset:0;z-index:310;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,3,9,.68);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .sl-modal.hidden{display:none}
    .sl-box{width:100%;max-height:92vh;display:flex;flex-direction:column;overflow:auto;border-radius:28px;padding:20px 22px;color:#e5e7eb;
        background:linear-gradient(145deg,rgba(255,255,255,.11),rgba(255,255,255,.025) 60%),rgba(15,15,26,.94);border:1px solid rgba(255,255,255,.16);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 30px 70px rgba(0,0,0,.6),0 0 60px -20px rgba(var(--theme-rgb),.7);animation:slIn .35s cubic-bezier(.34,1.4,.64,1)}
    @keyframes slIn{from{opacity:0;transform:translateY(14px) scale(.96)}}
    .sl-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
    .sl-head h3{font-size:1.15rem;font-weight:900;color:#fff}
    .sl-head button{color:#9ca3af;padding:4px 10px;border-radius:10px;cursor:pointer}
    .sl-head button:hover{background:rgba(255,255,255,.1);color:#fff}
    .sl-sub{font-size:12px;color:#8b93a1;margin:4px 0}
    .sl-btn{padding:9px 16px;border-radius:12px;font-size:13px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#e5e7eb}
    .sl-btn:hover{background:rgba(255,255,255,.16)}
    .sl-btn.go{background:linear-gradient(90deg,#7c3aed,#06b6d4);border-color:transparent;color:#fff}
    .sl-foot{display:flex;gap:8px;margin-top:16px}
    .sl-foot span{flex:1}

    .cvf-box{max-width:760px;overflow-x:hidden}
    .cvf-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:12px;align-items:start}
    .cvf-col{min-width:0}
    .cvf-card{min-width:0}
    .cvf-zoom input{min-width:0}
    @media(max-width:700px){.cvf-grid{grid-template-columns:minmax(0,1fr)}}
    .cvf-t{font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#67e8f9;margin-bottom:8px}
    .cvf-card{display:flex;gap:14px;padding:16px;border-radius:24px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
    .cvf-peek{width:300px;max-width:100%;border-radius:16px;overflow:hidden;background:rgb(14,14,22);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 44px rgba(0,0,0,.55)}
    .cvf-stage{position:relative;overflow:hidden;cursor:grab;touch-action:none;background:#08080f;outline:1px dashed rgba(103,232,249,.45);outline-offset:-1px}
    .cvf-stage:active{cursor:grabbing}
    .cvf-stage img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;user-select:none}
    .cvf-sq{width:144px;height:144px;border-radius:22px;flex:0 0 auto}
    .cvf-bn{width:100%;aspect-ratio:300/78;filter:saturate(1.2)}
    .cvf-bn::after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 30%,rgba(14,14,22,1))}
    .cvf-meta{min-width:0;flex:1;display:flex;flex-direction:column;gap:7px}
    .cvf-meta b{font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cvf-meta span{font-size:11px;color:#c4b5fd}
    .cvf-meta i{height:8px;border-radius:9px;background:rgba(255,255,255,.07)}
    .cvf-meta i:last-child{width:60%}
    .cvf-pbody{padding:0 14px 14px;margin-top:-20px;position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
    .cvf-pbody b{font-weight:900;font-size:16px;color:#fff}
    .cvf-pbody span{font-size:11px;font-weight:700;padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.08)}
    .cvf-own{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}
    .cvf-own button[hidden]{display:none}
    .cvf-own small{font-size:11px;color:#6b7280}
    .cvf-zoom > span{flex:0 0 82px}
    .cvf-zoom{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:#9ca3af}
    .cvf-zoom input{flex:1}
    .cvf-zoom b{min-width:42px;text-align:right;color:#e5e7eb}

    .mh-friend{cursor:pointer;text-decoration:underline dotted rgba(255,255,255,.45);text-underline-offset:3px;transition:color .2s,text-shadow .2s}
    .mh-friend:hover{color:#fff;text-shadow:0 0 12px rgba(var(--theme-rgb),1)}
    .fr-ava{--s:44px;width:var(--s);height:var(--s);flex:0 0 auto;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:calc(var(--s) * .42);color:#fff;
        background:linear-gradient(140deg,hsl(var(--h) 75% 58%),hsl(calc(var(--h) + 70) 70% 38%));box-shadow:0 0 0 2px rgba(255,255,255,.18),0 8px 18px rgba(0,0,0,.4)}
    .fr-ava.is-big{--s:84px}
    .fr-ava.is-mini{--s:22px;box-shadow:none}
    .fr-from .fr-row{display:flex;gap:8px;align-items:stretch}
    /* v21.11: блок «От кого» в форме игры — карточка, а не «пилюля» от .price-flags label (текст вылезал за поле) */
    .price-flags > .pf-from-card{flex:1 1 100%;box-sizing:border-box;min-width:0;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09)}
    .pf-from-card .pf-from-t{display:flex;align-items:baseline;gap:8px;font-size:12px;font-weight:800;color:#e5e7eb;line-height:1.2}
    .pf-from-card .pf-from-t em{font-style:normal;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6b7280}
    .pf-from-card .pf-from-h{margin:2px 0 8px;font-size:11px;line-height:1.35;color:#6b7280}
    .pf-from-card .fr-row input{height:38px;min-width:0;text-overflow:ellipsis}
    .pf-from-card .fr-open{white-space:nowrap}
    @media(max-width:480px){.pf-from-card .fr-row{flex-wrap:wrap}.pf-from-card .fr-open{flex:1 1 100%;justify-content:center}}
    .fr-from .fr-row input{flex:1;min-width:0}
    .fr-open,.fr-pick button{display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-size:12px;font-weight:800;color:#e5e7eb;border:1px solid rgba(255,255,255,.14);transition:transform .25s cubic-bezier(.34,1.56,.64,1),background .2s}
    .fr-open{flex:0 0 auto;padding:6px 13px;border-radius:12px;background:rgba(var(--theme-rgb),.3)}
    .fr-pick{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
    .fr-pick:empty{display:none}
    .fr-pick button{padding:3px 10px 3px 4px;border-radius:99px;background:rgba(255,255,255,.06)}
    .fr-open:hover,.fr-pick button:hover{transform:translateY(-2px);background:rgba(var(--theme-rgb),.5)}
    .fr-ava img{width:100%;height:100%;object-fit:cover}
    #fr-pop{position:fixed;z-index:320;width:272px;padding:14px;border-radius:20px;pointer-events:none;color:#e5e7eb;
        background:linear-gradient(145deg,rgba(255,255,255,.13),rgba(255,255,255,.03) 60%),rgba(15,15,26,.95);border:1px solid rgba(255,255,255,.17);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 22px 50px rgba(0,0,0,.65);opacity:0;visibility:hidden;transform:translateY(8px) scale(.95);
        transition:opacity .2s,transform .3s cubic-bezier(.34,1.5,.64,1),visibility .2s}
    #fr-pop.is-in{opacity:1;visibility:visible;transform:none}
    .fr-top{display:flex;align-items:center;gap:12px}
    .fr-top b{display:block;font-weight:900;font-size:15px;color:#fff}
    .fr-top small,.fr-hint{font-size:11px;color:#8b93a1}
    .fr-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px;font-size:11px;font-weight:700;color:#cbd5e1}
    .fr-chips span{padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09)}
    .fr-note{font-size:12px;color:#c4b5fd;margin-top:8px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .fr-strip{display:flex;gap:6px;margin-top:10px}
    .fr-strip span{width:43px;height:43px;border-radius:11px;overflow:hidden;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800}
    .fr-strip img,.fr-games img{width:100%;height:100%;object-fit:cover}
    .fr-hint{margin-top:8px}
    .fr-box{max-width:520px;overflow:hidden}
    .fr-scroll{overflow-y:auto;min-height:0;padding:4px 2px 2px;display:flex;flex-direction:column;gap:12px}
    .fr-scroll > *{flex:0 0 auto}
    .fr-hero{display:flex;align-items:center;gap:16px;margin-top:8px}
    .fr-hero > button{position:relative;cursor:pointer;border-radius:50%}
    .fr-hero em{position:absolute;right:-2px;bottom:-2px;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;background:#171728;border:1px solid rgba(255,255,255,.2)}
    .fr-hero b{font-size:1.35rem;font-weight:900;color:#fff}
    .fr-link{font-size:11px;color:#8b93a1;text-decoration:underline;margin-top:6px;cursor:pointer}
    .fr-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
    .fr-stats div{padding:10px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
    .fr-stats b{display:block;font-size:1.25rem;font-weight:900;color:#fff}
    .fr-stats small{font-size:11px;color:#8b93a1}
    .fr-scroll textarea,.fr-scroll input{width:100%;padding:11px 13px;border-radius:14px;font-size:13px;color:#fff;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);outline:none}
    .fr-scroll textarea{resize:vertical;min-height:62px}
    .fr-scroll textarea:focus,.fr-scroll input:focus{border-color:rgba(var(--theme-rgb),.7)}
    .fr-linkrow{display:flex;gap:8px}
    .fr-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
    .fr-games button{text-align:left;min-width:0;cursor:pointer;transition:transform .25s cubic-bezier(.34,1.56,.64,1)}
    .fr-games button:hover{transform:translateY(-4px)}
    .fr-games span{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:16px;overflow:hidden;background:rgba(255,255,255,.07);font-size:26px}
    .fr-games b{display:block;margin-top:5px;font-size:12px;font-weight:800;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-games small{display:block;font-size:10px;color:#8b93a1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-list{display:flex;flex-wrap:wrap;gap:10px}
    #profile .fr-tile{width:108px;display:flex;flex-direction:column;align-items:center;gap:5px;padding:12px 8px;border-radius:18px;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}
    #profile .fr-tile:hover{border-color:rgba(var(--theme-rgb),.7);background:rgba(var(--theme-rgb),.14)}
    .fr-tile b{max-width:100%;font-size:12px;font-weight:800;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .fr-tile small{font-size:10px;color:#8b93a1}

    #account-card #ac-hero{border-radius:24px;overflow:hidden;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 16px 40px rgba(0,0,0,.3)}
    #account-card .ac-banner{display:block;width:100%;height:170px;border-radius:0;position:relative;cursor:pointer;background:linear-gradient(120deg,rgba(var(--theme-rgb),.75),rgba(6,182,212,.5)) center/cover}
    #account-card .ac-banner:hover{transform:none;filter:brightness(1.1)}
    .ac-pill{position:absolute;right:12px;top:12px;padding:7px 13px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;background:rgba(10,10,18,.55);border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .ac-id{display:flex;gap:16px;align-items:flex-start;padding:0 20px 16px}
    #account-card .ac-ava{position:relative;margin-top:-46px;flex:0 0 auto;width:96px;height:96px;border-radius:50%;cursor:pointer;z-index:1}
    #account-card .ac-ava span{width:100%;height:100%;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;color:#fff;background:linear-gradient(140deg,#8b5cf6,#06b6d4);border:4px solid #14141f}
    #account-card .ac-ava img{width:100%;height:100%;object-fit:cover}
    .ac-ava em{position:absolute;right:0;bottom:2px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;background:#1b1b2c;border:1px solid rgba(255,255,255,.22);transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
    .ac-ava:hover em{transform:scale(1.18) rotate(-10deg)}
    .ac-who{min-width:0;padding-top:10px}
    .ac-who b{display:block;font-size:1.35rem;font-weight:900;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ac-who small{display:block;font-size:13px;color:#9ca3af;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .ac-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    @media(max-width:700px){.ac-fields{grid-template-columns:1fr}}
    .ac-field{padding:12px 14px;border-radius:20px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);transition:border-color .25s,background .25s}
    .ac-field:focus-within{border-color:rgba(var(--theme-rgb),.65);background:rgba(var(--theme-rgb),.09)}
    .ac-field label::before{content:attr(data-ico) ' '}
    .ac-field:last-child{grid-column:1/-1}
    .ac-field textarea{resize:vertical}
    #ac-arts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    #ac-arts span{font-size:12px;font-weight:700;padding:4px 11px;border-radius:999px;background:rgba(var(--theme-rgb),.2);border:1px solid rgba(var(--theme-rgb),.4)}

    .mg-list{display:flex;flex-direction:column;gap:8px}
    .mg-list label{display:flex;align-items:center;gap:12px;padding:11px 14px;border-radius:16px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);cursor:pointer;position:relative}
    .mg-list span{flex:1}
    .mg-list b{display:block;font-size:13px}
    .mg-list small{font-size:11px;color:#8b93a1}
    .mg-list input{position:absolute;opacity:0}
    .mg-list i{width:42px;height:24px;border-radius:99px;background:rgba(255,255,255,.14);position:relative;transition:background .25s;flex:0 0 auto}
    .mg-list i::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
    .mg-list input:checked + i{background:var(--theme-btn,#8b5cf6)}
    .mg-list input:checked + i::after{transform:translateX(18px)}
    .mg-list input:focus-visible + i{outline:2px solid #fff;outline-offset:2px}
    `;
    document.head.appendChild(css);
})();
