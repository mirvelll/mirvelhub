function copyTextToClipboard(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
        const successful = document.execCommand('copy');
        if (successful) {
            showToast("Промпт скопирован! Вставьте его в ИИ (ChatGPT/Claude/Gemini) 📋");
        } else {
            showToast("Ошибка копирования. Выделите текст вручную.");
        }
    } catch (err) {
        showToast("Ошибка при копировании.");
    }
    document.body.removeChild(textarea);
}

function updateQuoteUI() {
    const quoteTextEl = document.getElementById('quote-text');
    const quoteAuthorEl = document.getElementById('quote-author');
    const langBtnText = document.getElementById('quote-lang-btn-text');
    if (!quoteTextEl || !quoteAuthorEl) return;

    const list = data.quotes || [];
    if (list.length === 0) {
        quoteTextEl.innerText = "У вас нет сохраненных цитат. Перейдите в Управление, чтобы добавить!";
        quoteAuthorEl.innerText = "-";
        return;
    }

    let current = list.find(q => q.id === data.currentQuoteId);
    if (!current) {
        current = list[0];
        data.currentQuoteId = current.id;
    }

    const isRu = (data.quoteLanguage === 'ru');
    let textToDisplay = isRu ? current.textTranslation : current.textOriginal;
    if (!textToDisplay) {
        textToDisplay = current.textOriginal || current.textTranslation || "Пустая цитата";
    }

    quoteTextEl.innerText = textToDisplay;

    let authorStr = current.author || "Артист";
    if (current.song) {
        authorStr += ` (трек: «${current.song}»)`;
    }
    quoteAuthorEl.innerText = `— ${authorStr}`;

    if (langBtnText) {
        langBtnText.innerText = isRu ? "Оригинал (EN)" : "Перевод (RU)";
    }
}

window.toggleQuoteLanguage = () => {
    data.quoteLanguage = (data.quoteLanguage === 'ru') ? 'en' : 'ru';
    save();
    const card = document.getElementById('quote-card-container');
    if (card) {
        card.classList.add('scale-[0.98]', 'opacity-85');
        setTimeout(() => {
            updateQuoteUI();
            card.classList.remove('scale-[0.98]', 'opacity-85');
        }, 120);
    }
};

window.getRandomQuote = () => {
    const list = data.quotes || [];
    if (list.length === 0) return;

    let filtered = list;
    if (list.length > 1) {
        filtered = list.filter(q => q.id !== data.currentQuoteId);
    }

    const randomQuote = filtered[Math.floor(Math.random() * filtered.length)];
    data.currentQuoteId = randomQuote.id;
    save();

    const card = document.getElementById('quote-card-container');
    if (card) {
        card.classList.add('opacity-0', 'translate-y-1');
        setTimeout(() => {
            updateQuoteUI();
            card.classList.remove('opacity-0', 'translate-y-1');
        }, 150);
    }
    if (window.qtRestart) window.qtRestart();
};

window.openQuotePromptModal = () => {
    const artistsInput = document.getElementById('prompt-artists-input');
    const profileArtists = (data.favoriteArtists || "").trim();
    artistsInput.value = profileArtists ? profileArtists : "Tyler, The Creator, Lana Del Rey, Kanye West, Nirvana";
    generatePromptText();
    document.getElementById('quote-prompt-modal').classList.remove('hidden');
};

window.generatePromptText = () => {
    const artists = document.getElementById('prompt-artists-input').value.trim();
    const cnt = Math.max(1, Math.min(50, parseInt(document.getElementById('prompt-count-input')?.value, 10) || 10));
    const textarea = document.getElementById('ai-prompt-textarea');

    textarea.value = `Подбери ${cnt} коротких цитат этих исполнителей: ${artists ? artists : 'мои любимые исполнители'}.

ВАЖНЫЕ ПРАВИЛА:
- Только КОРОТКИЕ цитаты: одна фраза или строчка, не длиннее ~15 слов. Не пиши куплеты, припевы и тексты песен целиком (авторские права).
- Это могут быть короткие строчки из песен, а также слова исполнителя из интервью или выступлений.
- Цитаты должны быть настоящими. Если не уверен в точной формулировке — пропусти, ничего не выдумывай.
- Распределяй цитаты между исполнителями и разными песнями, без повторов.
- К каждой цитате дай свой перевод на русский.

ФОРМАТ ОТВЕТА — только строки, без нумерации, без markdown и без пояснений. Одна строка = одна цитата, поля через « | »:
Исполнитель | Цитата на языке оригинала | Перевод на русский | Название трека (можно оставить пустым)

Пример формата (выдуманный, не используй его):
Some Artist | I'm still here | Я всё ещё здесь | Song Title`;
};

window.copyAIPrompt = () => {
    copyTextToClipboard(document.getElementById('ai-prompt-textarea').value);
};

window.switchQuoteTab = (tab) => {
    ['list', 'add', 'import'].forEach(s => {
        const btn = document.getElementById(`tab-quote-${s}`);
        const sec = document.getElementById(`quote-section-${s}`);
        if (s === tab) {
            btn.className = "flex-1 py-2 text-sm font-bold border-b-2 border-purple-500 text-white";
            sec.classList.remove('hidden');
        } else {
            btn.className = "flex-1 py-2 text-sm font-bold border-b-2 border-transparent text-gray-400 hover:text-white transition";
            sec.classList.add('hidden');
        }
    });
    if (tab === 'list') renderQuotesList();
};

window.openQuotesManager = () => {
    switchQuoteTab('list');
    document.getElementById('quotes-manager-modal').classList.remove('hidden');
};

window.renderQuotesList = () => {
    const container = document.getElementById('quotes-list-container');
    const list = data.quotes || [];

    if (list.length === 0) {
        container.innerHTML = `<p class="text-center text-gray-500 py-8 text-sm italic">Список цитат пуст. Добавьте вручную или импортируйте через ИИ!</p>`;
        return;
    }

    container.innerHTML = list.map(q => `
        <div class="bg-white/5 p-4 rounded-xl border border-white/5 flex justify-between items-start gap-3 hover:bg-white/10 transition-colors text-xs">
            <div class="space-y-1 w-11/12">
                <p class="font-bold text-purple-300">${esc(q.author)} ${q.song ? `<span class="text-gray-500 font-normal">(трек: ${esc(q.song)})</span>` : ''}</p>
                <p class="text-gray-200 italic">🇬🇧 "${esc(q.textOriginal || '-')}"</p>
                <p data-no-i18n class="text-gray-400 italic">🇷🇺 "${esc(q.textTranslation || '-')}"</p>
            </div>
            <button onclick="deleteQuote(${q.id})" class="text-red-400 hover:text-red-300 p-1 shrink-0 transition">✕</button>
        </div>
    `).join('');
};

window.deleteQuote = (id) => {
    data.quotes = (data.quotes || []).filter(q => q.id !== id);
    if (data.currentQuoteId === id) {
        data.currentQuoteId = data.quotes.length > 0 ? data.quotes[0].id : null;
    }
    save();
    renderQuotesList();
    showToast("Цитата удалена");
};

window.saveManualQuote = () => {
    const author = document.getElementById('manual-quote-author').value.trim();
    const song = document.getElementById('manual-quote-song').value.trim();
    const original = document.getElementById('manual-quote-original').value.trim();
    const translation = document.getElementById('manual-quote-translation').value.trim();

    if (!original && !translation) {
        showToast("Заполните тело цитаты!");
        return;
    }

    const newQuote = {
        id: Date.now(),
        author: author || "Артист",
        song: song,
        textOriginal: original,
        textTranslation: translation
    };

    data.quotes.push(newQuote);
    data.currentQuoteId = newQuote.id;
    save();

    document.getElementById('manual-quote-author').value = '';
    document.getElementById('manual-quote-song').value = '';
    document.getElementById('manual-quote-original').value = '';
    document.getElementById('manual-quote-translation').value = '';

    showToast("Цитата успешно добавлена!");
    switchQuoteTab('list');
};

/* ---- массовый импорт: JSON-массив ИЛИ список строк «Автор | Оригинал | Перевод | Трек» ---- */
function parseQuoteLines(text) {
    const unq = t => String(t || '').trim().replace(/^[«"“„'‘]+|[»"”'’]+$/g, '').trim();
    const hasCyr = t => /[А-Яа-яЁёІіЇїЄє]/.test(t);
    const out = [];
    String(text).split(/\r?\n/).forEach(raw => {
        const line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim();
        if (!line || /^(#|```)/.test(line)) return;
        let author = '', orig = '', tr = '', song = '';
        if (line.includes('|')) {
            const p = line.split('|').map(unq);
            author = p[0];
            if (p.length === 2) { if (hasCyr(p[1])) tr = p[1]; else orig = p[1]; }
            else { orig = p[1] || ''; tr = p[2] || ''; song = p[3] || ''; }
        } else {
            const m = line.match(/^(.{1,60}?)\s+[—–]\s+(.+)$/) || line.match(/^([^:]{1,60}):\s+(.+)$/);
            if (m) { author = unq(m[1]); const t = unq(m[2]); if (hasCyr(t)) tr = t; else orig = t; }
            else { const t = unq(line); if (hasCyr(t)) tr = t; else orig = t; }
        }
        if (orig || tr) out.push({ author: author || 'Артист', textOriginal: orig, textTranslation: tr, song });
    });
    return out;
}

window.importQuotesFromAI = () => {
    const value = document.getElementById('ai-import-textarea').value.trim();
    if (!value) { showToast('Вставьте список цитат'); return; }

    let items;
    const cleaned = value.replace(/^```(?:json|text)?\s*/i, '').replace(/```$/, '').trim();
    if (/^[\[{]/.test(cleaned)) {
        try {
            const parsed = JSON.parse(cleaned);
            items = Array.isArray(parsed) ? parsed : [parsed];
        } catch (err) { showToast('Не получилось прочитать JSON. Проверьте формат или вставьте обычный список строк.'); return; }
    } else {
        items = parseQuoteLines(cleaned);
    }

    if (!Array.isArray(data.quotes)) data.quotes = [];
    const key = q => (String(q.author || '').toLowerCase() + '|' + String(q.textOriginal || q.textTranslation || '').toLowerCase()).replace(/\s+/g, ' ');
    const seen = new Set(data.quotes.map(key));
    let count = 0, dup = 0, base = Date.now();
    items.forEach(item => {
        if (!item || !(item.textOriginal || item.textTranslation)) return;
        const q = {
            id: base + count,
            author: String(item.author || 'Артист'),
            textOriginal: String(item.textOriginal || ''),
            textTranslation: String(item.textTranslation || ''),
            song: String(item.song || '')
        };
        if (seen.has(key(q))) { dup++; return; }
        seen.add(key(q));
        data.quotes.push(q);
        count++;
    });

    if (count > 0) {
        save();
        document.getElementById('ai-import-textarea').value = '';
        showToast(`Добавлено цитат: ${count}` + (dup ? ` (повторов пропущено: ${dup})` : '') + ' ✨');
        switchQuoteTab('list');
    } else {
        showToast(dup ? 'Все эти цитаты уже есть' : 'Не нашёл ни одной цитаты. Формат: Автор | Оригинал | Перевод | Трек');
    }
};

/* ---- автосмена цитаты раз в 30 секунд (как «игра дня»: полоска таймера, пауза при наведении) ---- */
(() => {
    const MS = 30000;
    let timer = null, hover = false;
    const card = () => document.getElementById('quote-card-container');
    function restartBar() {
        const c = card(); if (!c) return;
        const old = c.querySelector('.qt-bar');
        if (old) old.replaceWith(old.cloneNode()); else { const b = document.createElement('span'); b.className = 'qt-bar'; b.setAttribute('aria-hidden', 'true'); c.appendChild(b); }
    }
    function modalOpen() {
        return ['quotes-manager-modal', 'quote-prompt-modal'].some(id => { const m = document.getElementById(id); return m && !m.classList.contains('hidden'); });
    }
    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const c = card(), list = data.quotes || [];
            if (!c || hover || document.hidden || !c.offsetParent || modalOpen() || list.length < 2) { restartBar(); schedule(); return; }
            const rest = list.filter(q => q.id !== data.currentQuoteId);
            data.currentQuoteId = rest[Math.floor(Math.random() * rest.length)].id;
            persistData();
            c.classList.add('opacity-0', 'translate-y-1');
            setTimeout(() => { updateQuoteUI(); c.classList.remove('opacity-0', 'translate-y-1'); }, 150);
            restartBar(); schedule();
        }, MS);
    }
    window.qtRestart = () => { restartBar(); schedule(); };
    function start() {
        const c = card(); if (!c) return;
        const st = document.createElement('style');
        st.textContent = '#quote-card-container{overflow:hidden}.qt-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;transform-origin:left;pointer-events:none;background:linear-gradient(90deg,rgba(6,182,212,.9),rgba(var(--theme-rgb),.9));opacity:.6;animation:qt-bar 30s linear forwards}#quote-card-container.is-paused .qt-bar{animation-play-state:paused}@keyframes qt-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}@media(prefers-reduced-motion:reduce){.qt-bar{animation:none}}';
        document.head.appendChild(st);
        c.addEventListener('mouseenter', () => { hover = true; c.classList.add('is-paused'); });
        c.addEventListener('mouseleave', () => { hover = false; c.classList.remove('is-paused'); restartBar(); schedule(); });
        restartBar(); schedule();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
