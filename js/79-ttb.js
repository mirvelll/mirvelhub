/* =========================================================
   MIRVEL HUB — 79-ttb.js (v21.08)
   «⏳ Время прохождения» на странице игры.
   • game.ttb — часы (число, необязательно), game.ttbSrc = 'rawg' — если взято автоматически.
     Само поле ввода (#gd-ttb) рисует 16-games.js и сохраняет flushFields.
   • «🔎 Найти (RAWG)» — берёт среднее время игроков из RAWG (нужен тот же бесплатный ключ, что и для обложек:
     Настройки → Игры → «Обложки игр»). Это НЕ HowLongToBeat: у HLTB нет открытого API, из браузера он недоступен.
   • «HowLongToBeat ↗» — открывает поиск по названию в новой вкладке, число вписываешь сам.
   • Очередь прохождения (72-play-queue.js) использует ttb как оценку «сколько осталось» (ttb − наиграно).
   Откат: убрать '79-ttb.js' из SCRIPTS (поле ttb продолжит работать, пропадут только кнопки).
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[™®©:’'"\-–—_.,!?&/\\]+/g, ' ')
        .replace(/\b(goty|game of the year|definitive|complete|ultimate|deluxe|gold|standard|remastered|remaster|edition|the|a|an|of|and)\b/g, ' ').replace(/\s+/g, ' ').trim();
    function sim(a, b) {
        const x = norm(a), y = norm(b);
        if (!x || !y) return 0;
        if (x === y) return 1;
        const ta = new Set(x.split(' ')), tb = new Set(y.split(' '));
        let c = 0; ta.forEach(t => { if (tb.has(t)) c++; });
        return (2 * c) / (ta.size + tb.size);
    }
    const gameNow = () => {
        const id = typeof window.mhDetailGameId === 'function' ? window.mhDetailGameId() : null;
        return id == null ? null : (data.games || []).find(g => g.id === Number(id));
    };
    async function viaRawg(title) {
        const key = String((data.coverPrefs && data.coverPrefs.rawg) || '').trim();
        if (!key) return { noKey: true };
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
        try {
            const r = await fetch(`https://api.rawg.io/api/games?key=${encodeURIComponent(key)}&page_size=8&search=${encodeURIComponent(title)}`, { signal: ac.signal });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const j = await r.json();
            const list = ((j && j.results) || []).map(x => ({ name: x.name, h: Number(x.playtime) || 0, s: sim(title, x.name) }))
                .filter(x => x.h > 0 && x.s >= 0.5).sort((a, b) => b.s - a.s);
            return list[0] || null;
        } finally { clearTimeout(t); }
    }
    document.addEventListener('click', async e => {
        const b = e.target.closest && e.target.closest('[data-ttb]');
        if (!b) return;
        const g = gameNow();
        if (!g) return;
        if (b.dataset.ttb === 'hltb') {
            window.open('https://howlongtobeat.com/?q=' + encodeURIComponent(g.title || ''), '_blank', 'noopener');
            toast('Нашёл время на HowLongToBeat — впиши число в поле «Время прохождения» ⏳');
            return;
        }
        if (b.dataset.ttb !== 'rawg') return;
        if (b.disabled) return;
        b.disabled = true; const label = b.textContent; b.textContent = '⏳ Ищу…';
        try {
            const r = await viaRawg(g.title || '');
            if (r && r.noKey) { toast('Нужен бесплатный ключ RAWG: Настройки → Игры → «Обложки игр». Или впиши время вручную / найди на HowLongToBeat.', 'error'); return; }
            if (!r) { toast('В RAWG нет времени для этой игры — впиши вручную или посмотри на HowLongToBeat.', 'error'); return; }
            g.ttb = r.h; g.ttbSrc = 'rawg';
            try { persistData(); } catch (_) {}
            const inp = $('gd-ttb'); if (inp) inp.value = r.h;
            toast(`⏳ ${r.name}: ≈ ${r.h} ч (среднее по RAWG)`, 'success');
            try { if (typeof window.mhRenderPlayQueue === 'function') window.mhRenderPlayQueue(); } catch (_) {}
        } catch (err) {
            toast('Не получилось связаться с RAWG: ' + (err && err.message || 'ошибка сети'), 'error');
        } finally { b.disabled = false; b.textContent = label; }
    });

    const css = document.createElement('style');
    css.textContent = `
    .mh-ttb{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px}
    .mh-ttb label{flex:1 1 220px}
    .mh-ttb-btns{display:flex;flex-wrap:wrap;gap:8px}
    .mh-ttb-btns .gx-status{font-size:12px;padding:9px 12px}
    .mq-total{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 12px;padding:9px 14px;border-radius:14px;
        background:linear-gradient(90deg,rgba(99,102,241,.16),rgba(34,211,238,.1));border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700;color:#e5e7eb}
    .mq-total b{color:#fff}
    .mq-total button{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:4px 10px;font-size:12px;font-weight:700;color:#cbd5e1;cursor:pointer;transition:background .2s}
    .mq-total button:hover{background:rgba(255,255,255,.14)}
    .mq-total small{color:#94a3b8;font-weight:600}
    `;
    document.head.appendChild(css);
})();
