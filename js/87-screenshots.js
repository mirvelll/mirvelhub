/* =========================================================
   MIRVEL HUB — 87-screenshots.js: скриншоты на странице игры
   • game.shots = [{ id, src, note, fav, ts }] — необязательное поле
   • фото с меткой «Скриншот» (game.photos) показываются здесь же, без копирования
   • data.shotsOn === false — выключено («Настройки → Игры»)
   Откат: убрать '87-screenshots.js' из SCRIPTS (00-storage.js).
   ========================================================= */
(() => {
    const MAX = 30;
    const $ = id => document.getElementById(id);
    const isOn = () => data.shotsOn !== false;
    const gameById = id => (data.games || []).find(g => g.id === Number(id));
    const arr = v => (Array.isArray(v) ? v : []);
    const srcOf = s => (/^data:image\//i.test(String(s || '')) ? String(s) : safeUrl(String(s || '')));
    const openId = () => (window.mhDetailGameId ? window.mhDetailGameId() : null);

    /* свои снимки + фото с меткой «Скриншот»; key = откуда и что */
    const items = g => [
        ...arr(g?.shots).map(p => ({ p, from: 'shots' })),
        ...arr(g?.photos).filter(p => p.label === 'Скриншот').map(p => ({ p, from: 'photos' }))
    ].map(x => ({ ...x, key: `${x.from}:${x.p.id}` }));

    let removed = null;   // { gameId, from, photo, idx } — для «Вернуть»
    let busy = false;

    const style = document.createElement('style');
    style.textContent = `
    .sh-fav{position:relative;margin:0 0 12px;border-radius:16px;overflow:hidden;border:1px solid rgba(250,204,21,.45);background:#05050a}
    .sh-fav>button{display:block;width:100%;aspect-ratio:16/9;max-height:360px;cursor:zoom-in}
    .sh-fav img{width:100%;height:100%;object-fit:contain}
    .sh-fav figcaption{display:flex;gap:8px;padding:8px 12px;font-size:12px;color:#d1d5db}
    .sh-fav figcaption b{color:#facc15;white-space:nowrap}
    .sh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .sh-item{position:relative;margin:0;min-width:0}
    .sh-open{display:block;width:100%;aspect-ratio:16/9;border-radius:10px;overflow:hidden;background:#05050a;border:1px solid rgba(255,255,255,.08);cursor:zoom-in}
    .sh-open img{width:100%;height:100%;object-fit:cover}
    .sh-item.is-fav .sh-open{border-color:#facc15}
    .sh-star{position:absolute;top:6px;right:6px;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:16px;line-height:1}
    .sh-star[aria-pressed="true"]{color:#facc15}
    .sh-cap{font-size:11px;color:#9ca3af;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .sh-add{aspect-ratio:16/9;border:1px dashed rgba(255,255,255,.2);border-radius:10px;font-size:12px;font-weight:700;color:#9ca3af}
    .sh-add:hover{border-color:rgba(255,255,255,.45);color:#fff}
    #shots-lightbox-modal{position:fixed;inset:0;z-index:75;background:#000;display:flex;flex-direction:column}
    #shots-lightbox-modal.hidden{display:none}
    #shots-lightbox-modal:not(.hidden){align-items:stretch!important;justify-content:flex-start!important;padding:0!important}
    .sh-stage{flex:1;min-height:0;position:relative;touch-action:pan-y}
    .sh-stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
    .sh-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:72px;border-radius:12px;background:rgba(0,0,0,.55);color:#fff;font-size:30px}
    .sh-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:#0b0b12;color:#d1d5db}
    .sh-bar input{flex:1 1 240px;max-width:520px;background:#16161f;border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:8px 12px;font-size:13px;color:#fff}
    .sh-sw{display:flex;justify-content:space-between;align-items:center;gap:16px;font-weight:700}
    .sh-sw small{display:block;font-weight:400;color:#9ca3af}
    .sh-sw input{width:22px;height:22px;flex:0 0 auto}`;
    document.head.appendChild(style);

    /* ---------- блок на странице игры ---------- */
    function detailSec(g) {
        if (!isOn()) return '';
        const list = items(g);
        const own = arr(g.shots).length;
        const fav = list.find(x => x.p.fav);
        return `<div class="gd-sec mt-5" id="gd-shots-sec">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">Скриншоты (${list.length})</p>
                ${removed && removed.gameId === g.id ? '<button type="button" class="gd-tool" data-shot="undo">↩ Вернуть снимок</button>' : ''}
            </div>
            ${fav ? `<figure class="sh-fav"><button type="button" data-shot="open" data-key="${esc(fav.key)}" aria-label="Открыть любимый скриншот"><img src="${esc(srcOf(fav.p.src))}" alt="Любимый скриншот"></button>
                <figcaption><b>★ Любимый скриншот</b><span data-no-i18n>${esc(fav.p.note || '')}</span></figcaption></figure>` : ''}
            <div class="sh-grid">
                ${list.map(x => `<figure class="sh-item${x.p.fav ? ' is-fav' : ''}">
                    <button type="button" class="sh-open" data-shot="open" data-key="${esc(x.key)}" aria-label="Открыть скриншот"><img src="${esc(srcOf(x.p.src))}" alt="Скриншот" loading="lazy"></button>
                    <button type="button" class="sh-star" data-shot="fav" data-key="${esc(x.key)}" aria-pressed="${!!x.p.fav}" title="Любимый скриншот" aria-label="Любимый скриншот">${x.p.fav ? '★' : '☆'}</button>
                    <figcaption class="sh-cap" data-no-i18n>${esc(x.p.note || '')}</figcaption></figure>`).join('')}
                ${own < MAX ? '<button type="button" class="sh-add" data-shot="add">📸 Добавить скриншоты</button>' : ''}
            </div>
            ${list.length ? '' : '<p class="text-[11px] text-gray-500 mt-2">Добавьте снимки из игры: можно выбрать сразу несколько, перетащить сюда или вставить через Ctrl+V.</p>'}
        </div>`;
    }

    function redraw() {
        const sec = $('gd-shots-sec'), g = gameById(openId());
        if (sec && g) sec.outerHTML = detailSec(g);
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.multiple = true; fileInput.hidden = true;
    fileInput.id = 'sh-file';
    document.body.appendChild(fileInput);
    let targetId = null;

    async function addShots(files, gameId) {
        const list = [...files].filter(f => f.type.startsWith('image/'));
        if (!list.length || busy) return;
        busy = true;
        let added = 0, full = false, failed = 0;
        for (const file of list) {
            let src;
            try { src = await compressImage(file, 'photo'); } catch (_) { failed++; continue; }
            const g = gameById(gameId);
            if (!g) break;
            const before = arr(g.shots);
            if (before.length >= MAX) { full = true; break; }
            g.shots = [...before, { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), src, ts: Date.now() }];
            if (!persistData()) { g.shots = before; break; }   // память кончилась — о причине скажет хранилище
            added++;
        }
        busy = false;
        redraw();
        if (full) showToast(`Максимум ${MAX} скриншотов на игру`, 'error');
        else if (failed) showToast('Не удалось обработать картинку', 'error');
        else if (added) showToast(`Скриншоты добавлены: ${added}`, 'success');
    }
    fileInput.addEventListener('change', () => { addShots(fileInput.files, targetId); fileInput.value = ''; });

    function toggleFav(g, key) {
        const list = items(g);
        const cur = list.find(x => x.key === key);
        if (!cur) return;
        const on = !cur.p.fav;
        list.forEach(x => delete x.p.fav);
        if (on) cur.p.fav = true;   // любимый — один на игру
        persistData(); redraw();
    }

    function remove(g, key) {
        const x = items(g).find(i => i.key === key);
        if (!x) return;
        const idx = g[x.from].indexOf(x.p);
        removed = { gameId: g.id, from: x.from, photo: x.p, idx };
        g[x.from] = g[x.from].filter(p => p !== x.p);
        persistData(); refreshDetail(x.from);
    }

    function undo(g) {
        if (!removed || removed.gameId !== g.id) return;
        const { from, photo, idx } = removed;
        const list = [...arr(g[from])];
        if (from === 'shots' && list.length >= MAX) { showToast(`Максимум ${MAX} скриншотов на игру`, 'error'); return; }
        list.splice(Math.min(idx, list.length), 0, photo);
        if (photo.fav) items(g).forEach(x => delete x.p.fav);
        g[from] = list; removed = null;
        persistData(); refreshDetail(from);
    }

    // менялись обычные фото — перерисовать всю страницу игры, иначе только свой блок
    function refreshDetail(from) {
        if (from === 'photos' && window.openGameDetail) window.openGameDetail(openId());
        else redraw();
    }

    /* ---------- лайтбокс ---------- */
    const box = document.createElement('div');
    box.id = 'shots-lightbox-modal';
    box.className = 'hidden';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Просмотр скриншота');
    box.innerHTML = `
        <div class="sh-stage"><img id="sh-img" alt="Скриншот">
            <button type="button" class="sh-nav" data-lb="prev" style="left:10px" aria-label="Предыдущее">‹</button>
            <button type="button" class="sh-nav" data-lb="next" style="right:10px" aria-label="Следующее">›</button></div>
        <div class="sh-bar">
            <span id="sh-count" class="text-xs" data-no-i18n></span>
            <input id="sh-note" maxlength="140" placeholder="Подпись к снимку…" autocomplete="off">
            <button type="button" class="gd-tool" data-lb="fav"></button>
            <button type="button" class="gd-tool" data-lb="full">⛶ Весь экран</button>
            <button type="button" class="gd-tool is-danger" data-lb="del">🗑 Удалить</button>
            <button type="button" class="gd-tool" data-lb="close">✕ Закрыть</button>
        </div>`;
    document.body.appendChild(box);

    let gid = null, pos = 0, shown = null;
    const current = () => items(gameById(gid))[pos];

    function saveNote() {
        if (!shown) return;
        const v = $('sh-note').value.trim();
        if ((shown.p.note || '') === v) return;
        if (v) shown.p.note = v; else delete shown.p.note;
        persistData();
        if (openId() === gid) refreshDetail(shown.from);
    }

    function show() {
        const list = items(gameById(gid));
        if (!list.length) { close(); return; }
        pos = (pos + list.length) % list.length;
        shown = list[pos];
        $('sh-img').src = srcOf(shown.p.src);
        $('sh-note').value = shown.p.note || '';
        $('sh-count').textContent = `${pos + 1} / ${list.length}`;
        box.querySelector('[data-lb="fav"]').textContent = shown.p.fav ? '★ Любимый' : '☆ В любимые';
        box.querySelectorAll('.sh-nav').forEach(b => { b.hidden = list.length < 2; });
    }
    const step = d => { saveNote(); pos += d; show(); };
    function close() { box.classList.add('hidden'); }

    new MutationObserver(() => {
        if (!box.classList.contains('hidden') || !shown) return;
        saveNote(); shown = null;
        $('sh-img').removeAttribute('src');
        if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {});
    }).observe(box, { attributes: true, attributeFilter: ['class'] });

    box.addEventListener('click', e => {
        const b = e.target.closest('[data-lb]');
        if (!b) return;
        const act = b.dataset.lb;
        if (act === 'prev') step(-1);
        else if (act === 'next') step(1);
        else if (act === 'close') close();
        else if (act === 'full') {
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            else box.requestFullscreen?.().catch(() => {});
        } else if (act === 'fav') { saveNote(); toggleFav(gameById(gid), shown.key); show(); }
        else if (act === 'del') {
            saveNote();
            remove(gameById(gid), shown.key);
            shown = null; show();
            showToast('Снимок удалён. Вернуть можно в блоке «Скриншоты»');
        }
    });
    $('sh-note').addEventListener('change', saveNote);
    $('sh-note').addEventListener('keydown', e => { if (e.key === 'Enter') { saveNote(); e.target.blur(); } });
    document.addEventListener('keydown', e => {
        if (box.classList.contains('hidden') || e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
    });
    let touchX = null;
    const stage = box.querySelector('.sh-stage');
    stage.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => {
        if (touchX == null) return;
        const dx = e.changedTouches[0].clientX - touchX; touchX = null;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    }, { passive: true });

    /* ---------- события блока ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('#gd-shots-sec [data-shot]');
        if (!b) return;
        const g = gameById(openId());
        if (!g) return;
        const act = b.dataset.shot, key = b.dataset.key;
        if (act === 'add') { targetId = g.id; fileInput.click(); }
        else if (act === 'fav') toggleFav(g, key);
        else if (act === 'undo') undo(g);
        else if (act === 'open') {
            gid = g.id; pos = Math.max(0, items(g).findIndex(x => x.key === key));
            show(); box.classList.remove('hidden');
        }
    });
    ['dragover', 'drop'].forEach(type => document.addEventListener(type, e => {
        if (!e.target.closest?.('#gd-shots-sec') || !e.dataTransfer?.types.includes('Files')) return;
        e.preventDefault(); e.stopPropagation();
        if (type === 'drop') addShots(e.dataTransfer.files, openId());
    }, true));

    // Ctrl+V на странице игры: снимок из буфера обмена (только если поверх неё нет других окон)
    document.addEventListener('paste', e => {
        if (!$('gd-shots-sec') || e.target.closest?.('input, textarea, [contenteditable]')) return;
        const top = openModals();
        if (top.length !== 1 || top[0].id !== 'game-detail-modal') return;
        const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
        if (!files.length) return;
        e.preventDefault();
        addShots(files, openId());
    });

    window.mhShots = { on: isOn, detailSec };

    /* ---------- «Настройки → Игры» ---------- */
    function addSettings() {
        if ($('shots-card')) return true;
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        const card = document.createElement('div');
        card.id = 'shots-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">📸 Скриншоты игр</h3>
            <label class="sh-sw"><span>Галерея на странице игры<small>Если выключить, блок пропадёт, а снимки останутся в данных</small></span><input type="checkbox" id="sh-on" ${isOn() ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('sh-on').addEventListener('change', e => {
            data.shotsOn = e.target.checked; persistData();
            showToast(e.target.checked ? 'Скриншоты включены' : 'Скриншоты выключены');
        });
        return true;
    }
    function boot() {
        if (addSettings()) return;
        const prof = $('profile');
        if (!prof) return;
        const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); });
        mo.observe(prof, { childList: true, subtree: true });
    }
    document.addEventListener('mirvel-ready', () => setTimeout(boot, 0), { once: true });
})();
