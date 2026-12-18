/* MIRVEL HUB — 88-cards.js: карточки за ачивки и значки из них.
   data.cards = { used:[ключи ачивок], got:{ id: сколько } } — необязательное; data.cardsOn === false — выключено.
   Другие данные модуль только читает. Откат: убрать '88-cards.js' из SCRIPTS. */
(() => {
    const SETS = [
        ['vin', 'Виниловая полка', '#7c3aed', [['💿', 'Первый оттиск'], ['🎚️', 'Тёплый звук'], ['🪡', 'Алмазная игла'], ['📀', 'Цветной пресс'], ['👑', 'Тестовый тираж']]],
        ['arc', 'Зал автоматов', '#db2777', [['🪙', 'Счастливый жетон'], ['🕹️', 'Верный джойстик'], ['👾', 'Пиксельный гость'], ['⚡', 'Комбо'], ['🏆', 'Рекорд зала']]],
        ['ret', 'Ретро-вечер', '#ea580c', [['📺', 'Тёплый кинескоп'], ['💾', 'Сохранение'], ['📼', 'Старая кассета'], ['🔌', 'Второй игрок'], ['🌟', 'Запечатанная копия']]],
        ['air', 'Ночной эфир', '#0891b2', [['📻', 'Волна'], ['🎧', 'Наушники'], ['🌙', 'Полночь'], ['🎙️', 'Прямой эфир'], ['🌌', 'Скрытый трек']]],
        ['col', 'Коллекционер', '#16a34a', [['🔍', 'Находка'], ['📦', 'Посылка'], ['🧾', 'Старый чек'], ['🗝️', 'Ключ от полки'], ['💎', 'Грааль']]]
    ].map(([id, name, color, cards]) => ({ id, name, color, cards: cards.map(([ico, t], i) => ({ id: id + i, ico, name: t, rare: i === 4 })) }));
    const ALL = SETS.flatMap(s => s.cards.map(c => ({ ...c, set: s })));
    const $ = id => document.getElementById(id);
    const isOn = () => data.cardsOn !== false;
    const store = () => ({ used: data.cards?.used || [], got: data.cards?.got || {} });

    function earned() {
        const keys = (data.unlockedAchievements || []).map(id => 'a:' + id);
        (data.games || []).forEach(g => (g.achList || []).forEach((a, i) => { if (a.done) keys.push(`g:${g.id}:${a.id || a.api || a.name || a.title || i}`); }));
        return [...new Set(keys)];
    }
    const pending = () => { const used = new Set(store().used); return earned().filter(k => !used.has(k)); };

    // 75% — карточка, которой ещё нет; редкая выпадает втрое реже обычной
    function pick(got) {
        const missing = ALL.filter(c => !got[c.id]);
        const pool = missing.length && Math.random() < .75 ? missing : ALL;
        const bag = pool.flatMap(c => (c.rare ? [c] : [c, c, c]));
        return bag[Math.floor(Math.random() * bag.length)];
    }

    function open(n) {
        const keys = pending().slice(0, n);
        if (!keys.length) return;
        const before = data.cards, s = store(), got = { ...s.got };
        const drop = keys.map(() => { const c = pick(got); const fresh = !got[c.id]; got[c.id] = (got[c.id] || 0) + 1; return { c, fresh }; });
        data.cards = { used: [...s.used, ...keys], got };
        if (!persistData()) { data.cards = before; return; }
        render();
        $('cd-list').innerHTML = drop.map(({ c, fresh }, i) => `<div class="cd-flip" style="--d:${Math.min(i, 12) * .12}s"><div>${face(c, got[c.id])}<span class="cd-back">🃏</span></div><p>${fresh ? '✨ Новая' : 'Повтор'}</p></div>`).join('');
        modal.classList.remove('hidden');
    }

    const face = (c, count) => `<figure class="cd-card${count ? '' : ' is-off'}${c.rare ? ' is-rare' : ''}" style="--c:${c.set.color}">
        <b>${count ? c.ico : '?'}</b><figcaption>${count ? c.name : 'Не выпала'}</figcaption>${count > 1 ? `<i data-no-i18n>×${count}</i>` : ''}</figure>`;

    function render() {
        const box = $('cards-block');
        if (!box) return;
        box.hidden = !isOn();
        if (!isOn()) return;
        const { got } = store(), left = pending().length;
        const badges = SETS.filter(s => s.cards.every(c => got[c.id])).length;
        const html = `<div class="cd-head"><div><h3 class="text-2xl font-bold">🃏 Карточки и значки</h3>
            <p class="text-sm text-gray-500">Каждая ачивка даёт одну карточку. Значков: ${badges} из ${SETS.length}</p></div>
            ${left ? `<div class="cd-btns"><button type="button" class="gd-tool" data-cd="1">Открыть карточку</button>${left > 1 ? `<button type="button" class="gd-tool" data-cd="all">Открыть все (${left})</button>` : ''}</div>` : '<span class="text-sm text-gray-500">Новых карточек пока нет</span>'}</div>
            ${SETS.map(s => {
                const have = s.cards.filter(c => got[c.id]).length, lvl = Math.min(...s.cards.map(c => got[c.id] || 0));
                return `<div class="cd-set${lvl ? ' is-done' : ''}" style="--c:${s.color}"><div class="cd-title"><span class="cd-badge">${lvl ? s.cards[4].ico : '🔒'}</span>
                    <div><b>${s.name}</b><small>${lvl ? `Значок получен, уровень ${lvl}` : `Собрано ${have} из 5`}</small><span class="cd-bar"><i style="width:${have * 20}%"></i></span></div></div>
                    <div class="cd-row">${s.cards.map(c => face({ ...c, set: s }, got[c.id])).join('')}</div></div>`;
            }).join('')}`;
        if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
    }

    const style = document.createElement('style');
    style.textContent = `#cards-block{margin-top:32px}.cd-head,.cd-btns,.cd-title{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.cd-head{justify-content:space-between;margin-bottom:16px}
    .cd-set{border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:14px;margin-bottom:12px}.cd-set.is-done{border-color:var(--c)}
    .cd-title{margin-bottom:10px;flex-wrap:nowrap}.cd-title small{display:block;color:#9ca3af}.cd-badge{font-size:30px}
    .cd-bar{display:block;width:160px;height:5px;border-radius:5px;background:rgba(255,255,255,.1)}.cd-bar i{display:block;height:100%;border-radius:5px;background:var(--c)}
    .cd-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;max-width:620px}
    .cd-card{position:relative;margin:0;aspect-ratio:3/4;border-radius:12px;border:2px solid var(--c);background:linear-gradient(160deg,var(--c),#111118 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:4px;color:#fff;text-align:center}
    .cd-card b{font-size:clamp(22px,5vw,40px)}.cd-card figcaption{font-size:10px;line-height:1.2;max-width:100%;overflow-wrap:anywhere}.cd-card i{position:absolute;top:3px;right:6px;font-size:11px}
    .cd-card.is-rare{border-color:#facc15;box-shadow:0 0 16px rgba(250,204,21,.4)}.cd-card.is-off{opacity:.3;box-shadow:none}
    #cards-drop-modal{position:fixed;inset:0;z-index:75;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;gap:16px;padding:24px;overflow:auto}#cards-drop-modal.hidden{display:none}#cards-drop-modal:not(.hidden){align-items:center!important;justify-content:flex-start!important;padding:24px!important}
    #cd-list{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin:auto 0}.cd-flip{width:140px;perspective:800px;text-align:center;color:#d1d5db;font-size:12px}
    .cd-flip>div{position:relative;transform-style:preserve-3d;animation:cdFlip .8s var(--d) both}.cd-flip .cd-card,.cd-back{backface-visibility:hidden}
    .cd-back{position:absolute;inset:0;transform:rotateY(180deg);border-radius:12px;background:#1e1b4b;display:flex;align-items:center;justify-content:center;font-size:44px}
    @keyframes cdFlip{from{transform:translateY(-60px) scale(.6) rotateY(180deg)}to{transform:none}}
    @media (prefers-reduced-motion:reduce){.cd-flip>div{animation:none}}`;
    document.head.appendChild(style);

    const modal = document.createElement('div');
    modal.id = 'cards-drop-modal'; modal.className = 'hidden';
    modal.innerHTML = '<div id="cd-list"></div><button type="button" class="gd-tool" data-cd="close">Забрать</button>';
    document.body.appendChild(modal);
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-cd]');
        if (!b) return;
        if (b.dataset.cd === 'close') modal.classList.add('hidden');
        else open(b.dataset.cd === 'all' ? Infinity : 1);
    });

    function addSettings() {
        const host = document.querySelector('#profile .grid > div.space-y-6:not(.glass)');
        if (!host) return false;
        if ($('cards-card')) return true;
        const card = document.createElement('div');
        card.id = 'cards-card'; card.className = 'glass p-8 rounded-3xl space-y-4'; card.dataset.stab = 'games';
        card.innerHTML = `<h3 class="font-bold text-xl">🃏 Карточки и значки</h3><label class="sh-sw"><span>Карточки за ачивки<small>Если выключить, блок в «Достижениях» пропадёт, а карточки сохранятся</small></span><input type="checkbox" id="cd-on" ${isOn() ? 'checked' : ''}></label>`;
        host.appendChild(card);
        $('cd-on').addEventListener('change', e => { data.cardsOn = e.target.checked; persistData(); known = null; refresh(); });
        return true;
    }

    let known = null;
    function refresh() {
        const n = isOn() ? pending().length : 0;
        if (known !== null && n > known) showToast('🃏 Выпала карточка: откройте в «Достижениях»', 'success');
        known = n;
        if (pageShown('achievements')) render();
    }
    if (typeof renderAll === 'function') {
        const base = renderAll;
        renderAll = function () { const r = base.apply(this, arguments); refresh(); return r; };
    }
    document.addEventListener('mirvel-ready', () => setTimeout(() => {
        const page = $('achievements');
        if (page && !$('cards-block')) { const d = document.createElement('div'); d.id = 'cards-block'; page.appendChild(d); }
        if (!addSettings()) { const mo = new MutationObserver(() => { if (addSettings()) mo.disconnect(); }); mo.observe($('profile'), { childList: true, subtree: true }); }
        refresh();
    }, 0), { once: true });
})();
