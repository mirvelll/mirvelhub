
;/* 04-quick-add.js */
// Функция быстрого бесшовного добавления (БЕЗ ИИ)
function handleQuickAdd(targetKey) {
    const inputEl = document.getElementById(`quick-add-${targetKey}-input`);
    if (!inputEl) return;
    const rawText = inputEl.value.trim();
    if (!rawText) {
        showToast("Пожалуйста, введите текст для добавления!");
        return;
    }

    // Парсим строку: Исполнитель - Альбом, Цена
    let artist = "";
    let album = "";
    let price = 0;

    // Ищем запятую для цены
    const parts = rawText.split(',');
    if (parts.length > 1) {
        price = parseFloat(parts[parts.length - 1].replace(/[^\d.]/g, '')) || 0;
        // Все что до запятой - исполнитель и альбом
        const musicPart = parts.slice(0, -1).join(',');
        const hyphenIndex = musicPart.indexOf('-');
        if (hyphenIndex > -1) {
            artist = musicPart.substring(0, hyphenIndex).trim();
            album = musicPart.substring(hyphenIndex + 1).trim();
        } else {
            album = musicPart.trim();
        }
    } else {
        // Если запятой нет, пробуем искать просто дефис
        const hyphenIndex = rawText.indexOf('-');
        if (hyphenIndex > -1) {
            artist = rawText.substring(0, hyphenIndex).trim();
            album = rawText.substring(hyphenIndex + 1).trim();
        } else {
            album = rawText.trim();
        }
    }

    if (!album) {
        showToast("Ошибка разбора! Не указано название альбома.");
        return;
    }

    const newItem = {
        id: Date.now(),
        category: 'music',
        title: album,
        artist: artist || 'Неизвестный исполнитель',
        price: price,
        whereBought: 'Быстрое добавление ⚡',
year: '',
        label: '',
        condition: 'NM',
        formatDetails: targetKey === 'cds' ? 'CD диск' : 'Виниловая пластинка',
        size: '',
        style: '',
        brand: '',
        priority: '',
        url: '',
        isGift: false,
        isCustom: false,
        rating: 0,
        playCount: 0,
        lastPlayed: '',
        tags: [],
        img: '',
        imgPos: 'center',
        note: ''
    };

    data[targetKey].push(newItem);
    inputEl.value = "";
    save();
    addXP(25, "Быстрое добавление релиза ⚡");
    showToast(`Успешно добавлено: <strong>${esc(newItem.artist)} - ${esc(newItem.title)}</strong> (${price} ₴)`);
}

// Прямой переключатель приоритетов из карточек в Wishlist
function cyclePriority(id) {
    const item = data.wishlists.find(x => x.id === id);
    if (!item) return;

    const priorities = [...WISH_PRIOS.map(p => p.v), ""];
    let currentIdx = priorities.indexOf(item.priority || "");
    let nextIdx = (currentIdx + 1) % priorities.length;
    item.priority = priorities[nextIdx];

    save();
    showToast(`Приоритет изменен на: <strong>${item.priority || 'Не указан'}</strong>`);
}

// Фильтрация коллекций по десятилетию при клике на графике статистики
function filterCollectionByDecade(decade) {
    currentFilter = null; // сбрасываем теги
    const decString = decade.toString().substring(0, 3); // "199" для "1990"

    // Задаем строку поиска на обеих вкладках компакт-дисков и винила
    const cdsSearch = document.getElementById('search-cds');
    if (cdsSearch) cdsSearch.value = decString;

    const vinylSearch = document.getElementById('search-vinyls');
    if (vinylSearch) vinylSearch.value = decString;

    showPage('cds'); // Открываем вкладку CD
    showToast(`Показана музыка из эпохи: <strong>${decade}-х</strong> 🕰️`);
}

;/* 05-quotes.js */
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

;/* 06-crate-digger.js */
let crateItems = [];
let crateCurrentIndex = 0;
let isCrateCardFlipped = false;

function openCrateDigger() {
    crateItems = [...data.cds, ...data.vinyls];
    if (crateItems.length === 0) {
        showToast("В вашей коллекции пока нет компакт-дисков или пластинок!");
        return;
    }
    crateCurrentIndex = 0;
    isCrateCardFlipped = false;
    document.getElementById('crate-modal').classList.remove('hidden');
    renderCrateCards();
    updateCrateDetails();
}

function closeCrateDigger() {
    document.getElementById('crate-modal').classList.add('hidden');
}

function renderCrateCards() {
    const container = document.getElementById('crate-cards-container');
    container.innerHTML = '';

    const maxVisible = 5;
    for (let i = 0; i < maxVisible; i++) {
        const itemIndex = (crateCurrentIndex + i) % crateItems.length;
        const item = crateItems[itemIndex];
        if (!item) continue;

        const card = document.createElement('div');
        card.className = "crate-card absolute w-64 h-64 rounded-3xl overflow-hidden glass shadow-2xl border border-white/10 flex flex-col justify-center items-center p-2 cursor-pointer";

        const offset = i;
        const scale = 1 - (offset * 0.06);
        const translateY = -offset * 12;
        const translateZ = -offset * 40;
        const rotateX = -offset * 2;
        const opacity = 1 - (offset * 0.2);

        card.style.transform = `translate3d(0, ${translateY}px, ${translateZ}px) rotateX(${rotateX}deg) scale(${scale})`;
        card.style.opacity = opacity;
        card.style.zIndex = 100 - offset;

        const inner = document.createElement('div');
        inner.className = "w-full h-full relative transition-transform duration-500 ease-out preserve-3d";
        inner.style.transformStyle = "preserve-3d";

        if (i === 0 && isCrateCardFlipped) {
            inner.style.transform = "rotateY(180deg)";
        }

        const front = document.createElement('div');
        front.className = "absolute inset-0 w-full h-full rounded-2xl overflow-hidden backface-hidden bg-black/50";
        front.style.backfaceVisibility = "hidden";
        if (item.img) {
            front.innerHTML = `<img src="${esc(item.img)}" class="w-full h-full object-cover rounded-2xl">`;
        } else {
            front.innerHTML = `
                <div class="w-full h-full bg-gradient-to-tr from-purple-900/30 to-cyan-900/20 flex flex-col items-center justify-center text-center p-4">
                    <span class="text-4xl mb-2">${crateItems[crateCurrentIndex] === item && data.cds.includes(item) ? '💿' : '💽'}</span>
                    <span class="text-xs text-gray-400 font-bold truncate w-full">${esc(item.artist || 'Разные')}</span>
                    <span class="text-sm font-black text-white w-full leading-tight mt-1 line-clamp-2">${esc(item.title)}</span>
                </div>
            `;
        }

        const back = document.createElement('div');
        back.className = "absolute inset-0 w-full h-full rounded-2xl glass border border-white/10 p-5 flex flex-col justify-between backface-hidden bg-[#0d0d14]";
        back.style.backfaceVisibility = "hidden";
        back.style.transform = "rotateY(180deg)";

        const stars = "⭐".repeat(item.rating || 0);
        back.innerHTML = `
            <div class="space-y-1.5 min-w-0 flex-1 flex flex-col justify-between h-full">
                <div>
                    <p class="text-[9px] uppercase font-bold text-cyan-400 truncate">${esc(item.artist || 'Разные исполнители')}</p>
                    <h4 class="font-black text-sm text-white truncate">${esc(item.title)}</h4>
                    <div class="text-yellow-400 text-xs mt-0.5">${stars || 'Без оценки'}</div>
                </div>
                <div class="text-[10px] text-gray-500 font-medium space-y-0.5 pt-1">
                    ${item.year ? `<div>📅 Год: <span class="text-gray-300 font-bold">${item.year}</span></div>` : ''}
                    ${item.label ? `<div>🏷️ Лейбл: <span class="text-gray-300 font-bold">${esc(item.label)}</span></div>` : ''}
                    ${item.condition ? `<div>🎨 Состояние: <span class="text-cyan-400 font-bold">${esc(item.condition)}</span></div>` : ''}
                    ${item.whereBought ? `<div>🏪 Куплено: <span class="text-purple-300 font-bold">${item.whereBought}</span></div>` : ''}
                </div>
                <p class="text-[11px] text-gray-400 italic line-clamp-3 mt-1 border-t border-white/5 pt-1 leading-relaxed">
                    ${item.note ? `💬 ${esc(item.note)}` : 'Нет рецензии.'}
                </p>
            </div>
        `;

        inner.appendChild(front);
        inner.appendChild(back);
        card.appendChild(inner);

        if (i === 0) {
            card.onclick = () => flipCrateCard();
        }

        container.appendChild(card);
    }
}

function updateCrateDetails() {
    const item = crateItems[crateCurrentIndex];
    if (!item) return;

    const labelEl = document.getElementById('crate-item-details');
    labelEl.innerHTML = `
        <h3 class="text-2xl font-black text-white truncate">${esc(item.title)}</h3>
        <p class="text-purple-400 font-bold tracking-wide italic text-sm truncate">${esc(item.artist || 'Разные исполнители')}</p>
        <div class="flex justify-center gap-2 mt-2">
            <span class="text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/5 text-gray-300">
                ${data.cds.includes(item) ? '💿 CD' : '💽 Винил'}
            </span>
            ${item.condition ? `
                <span class="text-xs px-2.5 py-1 rounded-full bg-cyan-900/20 border border-cyan-500/20 text-cyan-300 font-bold">
                    Состояние: ${esc(item.condition)}
                </span>
            ` : ''}
        </div>
    `;

    document.getElementById('crate-index-tracker').innerText = `${crateCurrentIndex + 1} / ${crateItems.length}`;
}

function shiftCrate(direction) {
    isCrateCardFlipped = false;
    crateCurrentIndex = (crateCurrentIndex + direction + crateItems.length) % crateItems.length;
    renderCrateCards();
    updateCrateDetails();
}

function flipCrateCard() {
    isCrateCardFlipped = !isCrateCardFlipped;
    renderCrateCards();
}

window.addEventListener('keydown', (e) => {
    const modal = document.getElementById('crate-modal');
    if (modal && !modal.classList.contains('hidden')) {
        if (e.key === 'ArrowRight') {
            shiftCrate(1);
        } else if (e.key === 'ArrowLeft') {
            shiftCrate(-1);
        } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            flipCrateCard();
        }
    }
});

;/* 07-purchase.js */
window.openPurchaseMoveModal = (id) => {
    const item = data.wishlists.find(w => w.id === id);
    if (!item) return;

    document.getElementById('buy-confirm-id').value = id;
    document.getElementById('buy-confirm-price').value = item.price || 0;
    document.getElementById('buy-confirm-where').value = item.whereBought || '';

    const selectEl = document.getElementById('buy-confirm-format');
    if (['clothing', 'gear', 'other', 'merch', 'collectible', 'event', 'book'].includes(item.category)) {
        selectEl.value = 'stuff';
    } else if (wishCat(item) === 'vinyl') {
        selectEl.value = 'vinyls';
    } else {
        selectEl.value = 'cds';
    }

    document.getElementById('buy-confirm-modal').classList.remove('hidden');
};

window.confirmPurchaseMove = () => {
    const id = parseInt(document.getElementById('buy-confirm-id').value);
    const targetFormat = document.getElementById('buy-confirm-format').value;
    const price = parseFloat(document.getElementById('buy-confirm-price').value) || 0;
    const where = document.getElementById('buy-confirm-where').value.trim();

    const idx = data.wishlists.findIndex(w => w.id === id);
    if (idx === -1) return;

    const wishItem = data.wishlists[idx];

    data.wishlists.splice(idx, 1);

    const newItem = {
        id: Date.now(),
        // в «Вещах» музыкальный мерч хранится как 'music', коллекционки и билеты — в «Другом»
        category: ({ merch: 'music', cd: 'music', vinyl: 'music', burn: 'music', collectible: 'other', event: 'other', book: 'book' })[wishItem.category] || wishItem.category || 'music',
        title: wishItem.title,
        artist: wishItem.artist || '',
        price: price,
        whereBought: where || 'Перенос из Желаемого',
year: wishItem.year || '',
        label: wishItem.label || '',
        condition: wishItem.condition || 'NM',
        formatDetails: wishItem.formatDetails || (targetFormat === 'vinyls' ? 'Черный винил' : 'Standart CD'),
        size: wishItem.size || '',
        style: wishItem.style || '',
        brand: wishItem.brand || '',
        priority: '',
        url: '',
        fromWish: true,
        isGift: wishItem.isGift || false,
        isCustom: wishItem.isCustom || wishItem.category === 'burn',
        rating: wishItem.rating || 0,
        playCount: 0,
        lastPlayed: '',
        tags: wishItem.tags || [],
        img: wishItem.img || '',
        imgPos: 'center',
        note: wishItem.note || ''
    };
    // «Записать на CD»: треклист из хотелки превращаем в треки релиза (формат «1. Название 3:45»)
    if (wishItem.category === 'burn' && wishItem.wishTracks && !newItem.tracks) {
        const tr = String(wishItem.wishTracks).split('\n').map(s => s.trim()).filter(Boolean).map((s, k) => {
            const m = s.match(/\s(\d{1,3}:\d{2})\s*$/);
            const t = s.replace(/\s(\d{1,3}:\d{2})\s*$/, '').replace(/^\s*\d+\s*[.)\-]\s*/, '').trim();
            return { id: Date.now() + k + 1, t: t || s, d: m ? m[1] : '', r: 0, f: false };
        });
        if (tr.length) newItem.tracks = tr;
    }

    data[targetFormat].push(newItem);

    closeModal('buy-confirm-modal');
    addXP(150, "покупка из желаемого 📥");
};

;/* 08-core.js */
let currentModalRating = 0;
function setRatingValue(val) {
    currentModalRating = val;
    document.getElementById('item-rating').value = val;
    const stars = document.querySelectorAll('.star-rating');
    stars.forEach((star, idx) => {
        if (idx < val) {
            star.className = "star-rating text-yellow-400 hover:scale-110 transition";
        } else {
            star.className = "star-rating text-gray-600 hover:scale-110 transition";
        }
    });
}

window.logPlay = (type, id) => {
    const item = data[type].find(x => x.id === id);
    if (!item) return;

    item.playCount = (item.playCount || 0) + 1;
    item.lastPlayed = new Date().toLocaleDateString('ru-RU', { hour: '2-digit', minute: '2-digit' });

    const cardEl = document.querySelector(`[data-play-id="${id}"]`);
    if (cardEl) {
        const anim = document.createElement('div');
        anim.className = "absolute inset-0 bg-[radial-gradient(circle,_var(--theme-btn)_0%,_transparent_70%)] pointer-events-none rounded-2xl z-30 opacity-0 play-animation-layer";
        anim.innerHTML = `
            <div class="absolute inset-0 flex items-center justify-center">
                <span class="text-6xl text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.8)] spin-slow">💿</span>
            </div>
        `;
        cardEl.appendChild(anim);
        setTimeout(() => anim.remove(), 900);
    }

    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
    } catch(e) {}

    addXP(10, "прослушивание альбома 🎧");
};

window.toggleViewMode = (type) => {
    const current = data.viewMode[type] || 'grid';
    data.viewMode[type] = (current === 'grid') ? 'covers' : 'grid';
    save();
    showToast(`Изменен вид на: <strong>${data.viewMode[type] === 'covers' ? 'Только обложки' : 'Подробный список'}</strong> 🖼️`);
};

window.setSortMode = (type, mode) => {
    if (!data.sortMode) data.sortMode = {};
    data.sortMode[type] = mode;
    save();
    showToast(`Сортировка обновлена! 📊`);
};

window.updateHobbyBudget = () => {
    const slider = document.getElementById('hobby-budget-slider');
    const display = document.getElementById('hobby-budget-display');
    if (slider && display) {
        data.hobbyBudget = parseInt(slider.value);
        display.innerText = `${data.hobbyBudget} ₴`;
        updateHobbyBudgetPlanner();
    }
};

function updateHobbyBudgetPlanner() {
    const timeEl = document.getElementById('wishlist-completion-time');
    const itemsEl = document.getElementById('items-per-month-est');
    const breakdownEl = document.getElementById('category-budget-breakdown');
    if (!timeEl || !itemsEl || !breakdownEl) return;

    const wishlists = data.wishlists || [];
    const wishVal = wishlists.reduce((s, i) => s + i.price, 0);
    const budget = data.hobbyBudget || 2500;

    if (wishVal === 0) {
        timeEl.innerText = "0 мес.";
        itemsEl.innerText = "0 шт.";
        breakdownEl.innerHTML = `<p class="col-span-full text-center text-[11px] text-gray-500 italic py-2">Ваш список желаний пуст</p>`;
        return;
    }

    const totalMonths = (wishVal / budget).toFixed(1);
    timeEl.innerText = `${totalMonths} мес.`;

    const averageItemPrice = wishVal / (wishlists.length || 1);
    const itemsPerMonth = (budget / (averageItemPrice || 1)).toFixed(1);
    itemsEl.innerText = `~${itemsPerMonth} шт.`;

    // Расчет стоимости хотелок покатегорийно
    const categories = WISH_CATS.map(c => ({ id: c.id, label: `${c.ico} ${c.name}`, hex: c.hex }));

    const breakdownHTML = categories.map(cat => {
        // Отбираем элементы конкретной категории из Wishlist
        const catItems = wishlists.filter(i => {
            // Если категория не прописана, по умолчанию "music"
            const itemCat = wishCat(i);
            return itemCat === cat.id;
        });

        const catSum = catItems.reduce((s, i) => s + i.price, 0);
        const catCount = catItems.length;

        // Сколько месяцев копить только на эту категорию
        const soloMonths = catSum > 0 ? (catSum / budget).toFixed(1) : 0;

        // Пропорциональная доля (сколько от месячного бюджета уходит на категорию относительно её веса)
        const sharePercent = wishVal > 0 ? Math.round((catSum / wishVal) * 100) : 0;

        return `
            <div data-cat="${cat.id}" class="glass p-3 rounded-2xl border border-white/5 flex flex-col justify-between hover:border-white/10 transition-colors">
                <div>
                    <div class="flex justify-between items-center text-[10px] font-black uppercase tracking-wider mb-1">
                        <span style="color:${cat.hex}">${cat.label}</span>
                        <span class="text-gray-500">${catCount} шт.</span>
                    </div>
                    <p class="font-mono text-xs font-bold text-white">${catSum} ₴</p>
                </div>
                <div class="mt-3 pt-2 border-t border-white/5 space-y-1">
                    <div class="flex justify-between text-[9px] text-gray-500">
                        <span>Доля в списке:</span>
                        <span class="font-bold text-gray-300">${sharePercent}%</span>
                    </div>
                    <div class="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mb-1">
                        <div class="h-full" style="width: ${sharePercent}%;background:${cat.hex}"></div>
                    </div>
                    <div class="text-[9px] text-gray-400 leading-tight">
                        ⏱️ Копить соло: <span class="text-white font-mono font-bold">${soloMonths} мес.</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    breakdownEl.innerHTML = breakdownHTML;
}

window.toggleCategoryFields = () => {
    const category = document.getElementById('item-category').value;
    const musicContainer = document.getElementById('music-fields-container');
    const clothingContainer = document.getElementById('clothing-fields-container');
    const gearContainer = document.getElementById('gear-fields-container');
    const ratingStarsWrapper = document.getElementById('rating-stars-wrapper');

    musicContainer.classList.add('hidden');
    clothingContainer.classList.add('hidden');
    gearContainer.classList.add('hidden');
    ratingStarsWrapper.classList.add('hidden');

    if (category === 'music' || category === 'cd' || category === 'vinyl') {
        musicContainer.classList.remove('hidden');
        ratingStarsWrapper.classList.remove('hidden');
    } else if (category === 'clothing') {
        clothingContainer.classList.remove('hidden');
    } else if (category === 'gear') {
        gearContainer.classList.remove('hidden');
    }
};

function persistData() {
    // IndexedDB (00-storage.js): запись уходит на диск через ~250 мс, пачка быстрых изменений = одна запись
    if (window.MirvelStore) return MirvelStore.save(data);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    } catch (e) {
        console.error('[MIRVEL] localStorage error:', e);
        showToast('Память браузера заполнена — данные НЕ сохранены. Сделайте экспорт (.json) и уберите тяжёлые обложки.', 'error');
        return false;
    }
}

if (window.MirvelStore) {
    MirvelStore.onError = e => {
        const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message)));
        showToast(full
            ? 'Память браузера заполнена — данные НЕ сохранены. Сделайте экспорт (.json) и освободите место.'
            : 'Не удалось сохранить данные в браузере. Сделайте экспорт (.json) на всякий случай.', 'error');
    };
}

function save() {
    checkAchievements();
    persistData();
    updateUI();
}

function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

const VALID_PAGES = ['home', 'cds', 'vinyls', 'games', 'stuff', 'wishlists', 'analytics', 'achievements', 'profile'];

function showPage(id, { fromHash = false } = {}) {
    if (!VALID_PAGES.includes(id)) id = 'home';

    document.querySelectorAll('main > section').forEach(s => {
        const isTarget = s.id === id;
        s.classList.toggle('hidden', !isTarget);
        s.classList.remove('page-enter');
        if (isTarget) {
            void s.offsetWidth; // перезапуск CSS-анимации
            s.classList.add('page-enter');
        }
    });

    document.querySelectorAll('.nav-btn').forEach(btn => {
        const active = btn.id === `nav-${id}`;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });

    if (!fromHash && location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
    document.title = `${PAGE_TITLES[id] || 'MIRVEL HUB'} · MIRVEL HUB`;
    document.querySelector('main')?.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0 });
    updateUI();
}

const PAGE_TITLES = {
    home: 'Главная', cds: 'CD', vinyls: 'Винил', games: 'Игры', stuff: 'Вещи',
    wishlists: 'Желаемое', analytics: 'Статистика', achievements: 'Достижения', profile: 'Настройки'
};

const TOAST_ICONS = { info: 'ℹ️', success: '✅', error: '⚠️' };

/** message — HTML-строка; пользовательские данные внутри должны быть пропущены через esc() */
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    // не плодим больше 4 уведомлений одновременно
    while (container.children.length >= 4) container.firstElementChild.remove();

    const toast = document.createElement('div');
    toast.className = 'toast glass';
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    if (type === 'error') toast.classList.add('toast-error');
    toast.innerHTML = `<span class="toast-icon">${TOAST_ICONS[type] || TOAST_ICONS.info}</span><span>${message}</span>`;
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));
    const ttl = type === 'error' ? 6000 : 3000;
    let gone = false, timer = 0;
    const dismiss = () => {
        if (gone) return;
        gone = true; clearTimeout(timer);
        toast.classList.remove('is-visible');
        setTimeout(() => toast.remove(), 300);
    };
    const arm = ms => { clearTimeout(timer); timer = setTimeout(dismiss, ms); };
    arm(ttl);
    // клик по уведомлению закрывает его сразу (кнопки внутри — например «Вернуть» — работают как раньше)
    toast.style.cursor = 'pointer';
    toast.addEventListener('click', e => { if (!e.target.closest('button,a,input')) dismiss(); });
    toast.addEventListener('mouseenter', () => clearTimeout(timer));
    toast.addEventListener('mouseleave', () => { if (!gone) arm(1500); });
}

function getRandomRelease() {
    const all = [...data.cds, ...data.vinyls];
    if (all.length === 0) {
        showToast("У вас пока нет релизов в коллекции!");
        return;
    }
    const randomItem = all[Math.floor(Math.random() * all.length)];
    document.getElementById('random-artist').innerText = randomItem.artist || 'Разные исполнители';
    document.getElementById('random-title').innerText = randomItem.title || 'Без названия';
    document.getElementById('random-modal').classList.remove('hidden');
}

const THEMES = ['theme-blue', 'theme-green', 'theme-pink'];

function applyTheme(theme) {
    document.body.classList.remove(...THEMES);
    if (theme && THEMES.includes(theme)) document.body.classList.add(theme);
    const color = { 'theme-blue': '#3b82f6', 'theme-green': '#22c55e', 'theme-pink': '#ec4899' }[theme] || '#8b5cf6';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    document.querySelectorAll('[data-theme-btn]').forEach(b => {
        b.classList.toggle('is-selected', (b.dataset.themeBtn || '') === (theme || ''));
        b.setAttribute('aria-pressed', String((b.dataset.themeBtn || '') === (theme || '')));
    });
}

function setTheme(theme) {
    applyTheme(theme);
    data.selectedTheme = theme;
    save();
}

window.exportData = () => {
    downloadFile(`mirvel_backup_${todayStamp()}.json`, JSON.stringify(data, null, 2));
    data.lastBackup = Date.now();
    persistData();
    showToast('Бэкап скачан 💾', 'success');
};

window.exportCSV = () => {
    const rows = [['Раздел', 'Исполнитель/Платформа', 'Название', 'Год', 'Цена', 'Оценка', 'Прослушиваний', 'Состояние']];
    const sections = { cds: 'CD', vinyls: 'Винил', games: 'Игры', stuff: 'Вещи', wishlists: 'Желаемое' };
    Object.entries(sections).forEach(([key, label]) => {
        (data[key] || []).forEach(i => rows.push([
            label, i.artist || i.platform || i.brand || '', i.title || '', i.year || '',
            Number(i.price) || 0, i.rating || '', i.playCount || '', i.condition || ''
        ]));
    });
    const cell = v => `"${String(v).replace(/"/g, '""')}"`;
    // BOM — чтобы Excel правильно открыл кириллицу
    downloadFile(`mirvel_collection_${todayStamp()}.csv`, '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    showToast('Коллекция выгружена в CSV 📊', 'success');
};

window.importData = (e) => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        try {
            const parsed = JSON.parse(ev.target.result);
            if (typeof parsed !== 'object' || parsed === null) {
                throw new Error("Неверный формат JSON");
            }

            data = { ...structuredClone(defaults), ...parsed };

            if (!Array.isArray(data.cds)) data.cds = [];
            if (!Array.isArray(data.vinyls)) data.vinyls = [];
            if (!Array.isArray(data.stuff)) data.stuff = [];
            if (!Array.isArray(data.games)) data.games = [];
            if (!Array.isArray(data.wishlists)) data.wishlists = [];
            if (!Array.isArray(data.availableTags)) data.availableTags = [];
            if (!Array.isArray(data.quotes)) data.quotes = [...defaultQuotes];
            if (!Array.isArray(data.quickNotes)) data.quickNotes = [];
            if (!Array.isArray(data.unlockedAchievements)) data.unlockedAchievements = [];
            if (!Array.isArray(data.musicSites)) data.musicSites = [...defaultSites];

            data.xp = Number(data.xp) || 0;
            if (!data.gameViewMode) data.gameViewMode = 'grid';

            // Санируем дубликаты при импорте сторонних данных
            data.unlockedAchievements = [...new Set(data.unlockedAchievements)];

            save();
            updateUI();
            showToast("Коллекция успешно импортирована! 📥");
        } catch(err) {
            showToast("Ошибка при импорте бэкапа: убедитесь в корректности JSON.");
        } finally {
            e.target.value = '';
        }
    };
    reader.readAsText(file);
};

/** Какой размер нужен для какого поля */
const IMG_TARGET_PRESET = { avatar: 'avatar', banner: 'banner', 'fav-artist': 'spotlight', 'fav-album': 'spotlight', game: 'cover' };

async function processImage(e, target) {
    const file = e.target.files[0]; if (!file) return;
    let base64;
    try {
        base64 = await compressImage(file, IMG_TARGET_PRESET[target] || 'cover');
    } catch (err) {
        console.warn('[MIRVEL] processImage:', err);
        showToast('Не удалось прочитать картинку. Подойдут JPG, PNG, WebP.', 'error');
        const itemStatus = document.getElementById('item-img-status');
        if (target === 'item' && itemStatus) itemStatus.innerText = 'Не удалось обработать файл';
        e.target.value = '';
        return;
    }
    e.target.value = '';
    const sizeNote = `${fmtBytes(file.size)} → ${fmtBytes(base64.length * 0.75)}`;

    if (target === 'avatar') { data.avatar = base64; }
    else if (target === 'banner') { data.bannerImg = base64; }
    else if (target === 'fav-artist') { data.favArtist.img = base64; }
    else if (target === 'fav-album') { data.favAlbum.img = base64; }
    else if (target === 'game') {
        window.tempGameImg = base64;
        const gameImgStatus = document.getElementById('game-img-status');
        if (gameImgStatus) { gameImgStatus.innerText = `Обложка готова! ✨ (${sizeNote})`; gameImgStatus.classList.remove('hidden'); }
        const gxThumb = document.getElementById('gxm-thumb');   // превью в карточке «Обложка» редактора игры
        if (gxThumb) { const im = document.createElement('img'); im.alt = ''; im.src = base64; gxThumb.replaceChildren(im); }
    }
    else {
        window.tempImg = base64;
        const itemStatus = document.getElementById('item-img-status');
        itemStatus.innerText = `Изображение готово! ✨ (${sizeNote})`;
        itemStatus.classList.remove('hidden');
    }
    if (file.size > 400 * 1024) showToast(`Фото уменьшено: <strong>${sizeNote}</strong> 🗜️`);
    save(); updateUI();
}


// =========================
// Игровая коллекция
// =========================
let gamePlatformFilter = '';
let gameSortMode = 'title';

const GAME_PLATFORM_GROUPS = [
    'PlayStation 1','PlayStation 2','PlayStation 3','PlayStation 4','PlayStation 5',
    'Xbox','Xbox 360','Xbox One','Xbox Series',
    'Nintendo GameCube','Nintendo Wii','Nintendo Wii U','Nintendo Switch','PC CD/DVD','Другое'
];

window.openGameModal = (id = null) => {
    document.getElementById('game-edit-id').value = id || '';
    document.getElementById('game-modal-title').innerText = id ? 'Редактировать игру 🎮' : 'Игровой диск 🎮';
    window.tempGameImg = '';
    const gameImgStatus = document.getElementById('game-img-status');
    if (gameImgStatus) { gameImgStatus.classList.add('hidden'); gameImgStatus.innerText = ''; }

    const fields = ['game-title','game-developer','game-publisher','game-year','game-price','game-edition','game-url'];
    fields.forEach(id => document.getElementById(id).value = '');
    document.getElementById('game-platform').value = 'PlayStation 2';
    document.getElementById('game-region').value = '';
    document.getElementById('game-condition').value = '';
    document.getElementById('game-rating').value = 0;
    document.getElementById('game-digital').checked = false;
    setGameRating(0);

    if (id) {
        const item = data.games.find(x => x.id === Number(id));
        if (!item) return;
        document.getElementById('game-platform').value = item.platform || 'PlayStation 2';
        document.getElementById('game-region').value = item.region || '';
        document.getElementById('game-title').value = item.title || '';
        document.getElementById('game-developer').value = item.developer || '';
        document.getElementById('game-publisher').value = item.publisher || '';
        document.getElementById('game-year').value = item.year || '';
        document.getElementById('game-price').value = item.price || 0;
        document.getElementById('game-condition').value = item.condition || '';
        document.getElementById('game-edition').value = item.edition || '';
document.getElementById('game-url').value = item.url || '';
        document.getElementById('game-rating').value = item.rating || 0;
        document.getElementById('game-digital').checked = !!item.digital;
        setGameRating(item.rating || 0);
    }
    document.getElementById('game-modal').classList.remove('hidden');
};

window.setGameRating = (value) => {
    document.getElementById('game-rating').value = value;
    document.querySelectorAll('.game-star').forEach((s, i) => {
        s.className = `game-star ${i < value ? 'text-yellow-400' : 'text-gray-600'} hover:scale-110 transition`;
    });
};

window.saveGameItem = () => {
    const id = Number(document.getElementById('game-edit-id').value) || null;
    const item = {
        id: id || Date.now(),
        platform: document.getElementById('game-platform').value,
        region: document.getElementById('game-region').value,
        title: document.getElementById('game-title').value.trim(),
        developer: document.getElementById('game-developer').value.trim(),
        publisher: document.getElementById('game-publisher').value.trim(),
        year: parseInt(document.getElementById('game-year').value) || '',
        price: Math.max(0, parseFloat(document.getElementById('game-price').value) || 0),
        condition: document.getElementById('game-condition').value,
        edition: document.getElementById('game-edition').value.trim(),
url: document.getElementById('game-url').value.trim(),
        rating: parseInt(document.getElementById('game-rating').value) || 0,
        digital: document.getElementById('game-digital').checked,
        img: window.tempGameImg || ''
    };
    if (!item.title) {
        showToast('Название игры обязательно к заполнению!');
        return;
    }
    if (id) {
        const index = data.games.findIndex(x => x.id === id);
        if (index >= 0) {
            item.img = window.tempGameImg || data.games[index].img || '';
            data.games[index] = {...data.games[index], ...item};
        }
    } else {
        data.games.push(item);
    }
    save();
    closeModal('game-modal');
    showToast(id ? 'Игра обновлена 🎮' : 'Игра добавлена в коллекцию 🎮');
};

window.deleteGame = (id) => {
    data.games = (data.games || []).filter(x => x.id !== id);
    save();
    showToast('Игра удалена');
};

window.setGamePlatformFilter = (platform) => {
    gamePlatformFilter = platform || '';
    updateUI();
};

window.setGameSort = (mode) => {
    gameSortMode = mode;
    updateUI();
};

window.toggleGameView = () => {
    data.gameViewMode = data.gameViewMode === 'covers' ? 'grid' : 'covers';
    save();
};

function renderGames() {
    const grid = document.getElementById('games-grid');
    if (!grid) return;
    let items = [...(data.games || [])];
    const q = (document.getElementById('search-games')?.value || '').toLowerCase().trim();

    if (gamePlatformFilter) items = items.filter(i => i.platform === gamePlatformFilter);
    if (q) items = items.filter(i =>
        [i.title, i.platform, i.developer, i.publisher, i.edition, i.region, i.year]
        .some(v => String(v || '').toLowerCase().includes(q))
    );

    items.sort((a,b) => {
        if (gameSortMode === 'price_desc') return (b.price||0)-(a.price||0);
        if (gameSortMode === 'year_desc') return (b.year||0)-(a.year||0);
        if (gameSortMode === 'rating') return (b.rating||0)-(a.rating||0);
        return (a.title||'').localeCompare(b.title||'', 'ru');
    });

    const platformCounts = {};
    (data.games || []).forEach(i => platformCounts[i.platform] = (platformCounts[i.platform] || 0) + 1);
    const filterBar = document.getElementById('game-platform-filters');
    if (filterBar) {
        filterBar.innerHTML = '';
        const allBtn = document.createElement('button');
        allBtn.className = `px-3 py-1.5 rounded-full text-xs font-bold border ${!gamePlatformFilter ? 'border-purple-500 bg-purple-500/20 text-white' : 'border-white/10 bg-white/5 text-gray-400'}`;
        allBtn.innerText = `Все (${data.games.length})`;
        allBtn.onclick = () => setGamePlatformFilter('');
        filterBar.appendChild(allBtn);
        Object.entries(platformCounts).sort().forEach(([platform,count]) => {
            const btn = document.createElement('button');
            btn.className = `px-3 py-1.5 rounded-full text-xs font-bold border ${gamePlatformFilter===platform ? 'border-cyan-500 bg-cyan-500/20 text-white' : 'border-white/10 bg-white/5 text-gray-400'}`;
            btn.innerText = `${platform} (${count})`;
            btn.onclick = () => setGamePlatformFilter(platform);
            filterBar.appendChild(btn);
        });
    }

    ['title','price_desc','year_desc','rating'].forEach(m => {
        const b = document.getElementById(`game-sort-${m}`);
        if (b) b.className = `text-xs px-3 py-1.5 rounded-lg border ${gameSortMode===m ? 'border-purple-500 bg-purple-500/20 text-white font-bold' : 'border-white/10 bg-white/5 text-gray-400'}`;
    });

    const isCovers = data.gameViewMode === 'covers';
    grid.className = isCovers
        ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4 p-2'
        : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-2';
    grid.innerHTML = '';

    if (!items.length) {
        grid.innerHTML = `<div class="col-span-full glass rounded-3xl p-12 text-center text-gray-500 italic">Пока нет подходящих игр. Самое время добавить первый диск 🎮</div>`;
        return;
    }

    items.forEach(i => {
        const card = document.createElement('div');
        if (isCovers) {
            card.className = 'relative aspect-square group rounded-2xl overflow-hidden glass border border-white/10 hover:border-[var(--theme-btn)] hover:scale-105 transition-all';
            card.innerHTML = i.img
                ? `<img src="${esc(i.img)}" class="w-full h-full object-cover">`
                : `<div class="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-purple-900/40 to-cyan-900/40 p-2 text-center"><span class="text-3xl">🎮</span><span class="text-[9px] text-cyan-300 mt-2 truncate w-full">${esc(i.platform)}</span><span class="text-[10px] font-black truncate w-full">${esc(i.title)}</span></div>`;
            const overlay=document.createElement('div');
            overlay.className='absolute inset-0 bg-black/85 opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-between text-[9px]';
            overlay.innerHTML=`<div><p class="text-cyan-400 font-bold">${esc(i.platform)}</p><p class="font-black truncate">${esc(i.title)}</p><p>${fmtPrice(i)}</p></div><div class="flex gap-1 justify-end"><button class="bg-white/10 rounded p-1">✏️</button><button class="bg-red-500/20 text-red-300 rounded p-1">✕</button></div>`;
            overlay.children[1].children[0].onclick=(e)=>{e.stopPropagation();openGameModal(i.id)};
            overlay.children[1].children[1].onclick=(e)=>{e.stopPropagation();deleteGame(i.id)};
            card.appendChild(overlay);
        } else {
            card.className='glass p-4 rounded-3xl relative group border border-white/5 hover:border-[var(--theme-btn)] transition-all';
            const img=i.img ? `<img src="${esc(i.img)}" class="w-24 h-24 rounded-2xl object-cover border border-white/10 shrink-0">` : `<div class="w-24 h-24 rounded-2xl bg-gradient-to-tr from-purple-900/40 to-cyan-900/40 flex items-center justify-center text-3xl shrink-0">🎮</div>`;
            card.innerHTML=`
                <div class="flex gap-4">
                    ${img}
                    <div class="min-w-0 flex-1">
                        <p class="text-[10px] uppercase font-black text-cyan-400">${esc(i.platform || 'Другое')}${i.region ? ' • '+esc(i.region) : ''}</p>
                        <h3 class="font-black text-white text-base truncate mt-1" title="${esc(i.title)}">${esc(i.title)}</h3>
                        <p class="text-purple-300 text-xs mt-1">${fmtPrice(i)}</p>
                        <p class="text-[10px] text-gray-500 mt-1 truncate">${esc(i.developer || 'Разработчик не указан')}${i.publisher ? ' • '+esc(i.publisher) : ''}</p>
                    </div>
                </div>
                <div class="mt-3 pt-3 border-t border-white/5 text-[10px] text-gray-400 space-y-1">
                    ${i.year ? `<div>📅 ${esc(i.year)}${i.edition ? ' • '+esc(i.edition) : ''}</div>` : (i.edition ? `<div>💿 ${esc(i.edition)}</div>` : '')}
                    ${i.condition ? `<span class="inline-block bg-cyan-950/40 text-cyan-400 border border-cyan-500/20 px-1.5 py-0.5 rounded">Состояние: ${esc(i.condition)}</span>` : ''}
                    <div class="text-yellow-400">${i.rating ? '⭐ '.repeat(Math.max(0, Math.min(5, Number(i.rating) || 0))) : 'Без оценки'}</div>
                </div>
                <div class="absolute right-3 top-3 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                    <button class="bg-black/80 p-1.5 rounded-xl border border-white/10">✏️</button>
                    <button class="bg-red-950/80 text-red-300 p-1.5 rounded-xl border border-red-500/20">✕</button>
                </div>`;
            const buttons=card.querySelectorAll('button');
            buttons[0].onclick=()=>openGameModal(i.id);
            buttons[1].onclick=()=>deleteGame(i.id);
        }
        grid.appendChild(card);
    });
}

window.openModal = (type, id = null) => {
    document.getElementById('edit-type').value = type; document.getElementById('edit-id').value = id || '';
    document.getElementById('item-url').classList.toggle('hidden', type !== 'wishlists');
    document.getElementById('gift-container').classList.toggle('hidden', type === 'wishlists');
    document.getElementById('custom-cd-container').classList.toggle('hidden', type !== 'cds');
    document.getElementById('tags-selector').classList.toggle('hidden', type !== 'wishlists');

    document.getElementById('item-priority').classList.toggle('hidden', type !== 'wishlists');
    document.getElementById('item-img-status').classList.add('hidden');
    document.getElementById('item-img-status').innerText = '';
    window.tempImg = ''; tempTags = [];

    if(id) {
        const item = data[type].find(x => x.id === parseInt(id));
        document.getElementById('item-category').value = type === 'wishlists' ? wishCat(item) : (item.category || 'music');
        document.getElementById('item-title').value = item.title;
        document.getElementById('item-artist').value = item.artist || '';
        document.getElementById('item-price').value = item.price;
        document.getElementById('item-where-bought').value = item.whereBought || '';
document.getElementById('item-year').value = item.year || '';
        document.getElementById('item-label').value = item.label || '';
        document.getElementById('item-condition').value = item.condition || '';
        document.getElementById('item-format-details').value = item.formatDetails || '';
        document.getElementById('item-discs').value = item.discs || '';
        document.getElementById('item-edition-name').value = item.editionName || '';

        document.getElementById('item-size').value = item.size || '';
        document.getElementById('item-style').value = item.style || '';
        document.getElementById('item-brand').value = item.brand || '';

        document.getElementById('item-priority').value = item.priority || '';
        document.getElementById('item-url').value = item.url || '';
        document.getElementById('item-gift').checked = !!item.isGift;
        document.getElementById('item-custom-cd').checked = !!item.isCustom;
        setRatingValue(item.rating || 0);
        { const rs = document.getElementById('item-read-status'); if (rs) rs.value = item.readStatus || ''; }
        tempTags = item.tags || [];
        if (item.img) {
            document.getElementById('item-img-status').innerText = 'Установлена кастомная обложка';
            document.getElementById('item-img-status').classList.remove('hidden');
        }
    } else {
        if (type === 'stuff') {
            document.getElementById('item-category').value = 'clothing';
        } else {
            document.getElementById('item-category').value = type === 'wishlists' ? 'cd' : 'music';
        }

        { const rs = document.getElementById('item-read-status'); if (rs) rs.value = ''; }
        document.getElementById('item-title').value = '';
        document.getElementById('item-artist').value = '';
        document.getElementById('item-price').value = '';
        document.getElementById('item-where-bought').value = '';
document.getElementById('item-year').value = '';
        document.getElementById('item-label').value = '';
        document.getElementById('item-condition').value = '';
        document.getElementById('item-format-details').value = '';
        document.getElementById('item-discs').value = '';
        document.getElementById('item-edition-name').value = '';
        document.getElementById('item-size').value = '';
        document.getElementById('item-style').value = '';
        document.getElementById('item-brand').value = '';

        document.getElementById('item-priority').value = '';
        document.getElementById('item-url').value = '';
        document.getElementById('item-gift').checked = false;
        document.getElementById('item-custom-cd').checked = false;
        setRatingValue(0);
    }
    toggleCategoryFields();
    renderModalTags();
    document.getElementById('modal').classList.remove('hidden');
};

window.saveItem = async () => {
    const type = document.getElementById('edit-type').value;
    const idStr = document.getElementById('edit-id').value;

    const category = document.getElementById('item-category').value;
    const title = document.getElementById('item-title').value.trim();
    const artist = document.getElementById('item-artist').value.trim();
    const price = Math.max(0, parseFloat(document.getElementById('item-price').value) || 0);
    const whereBought = document.getElementById('item-where-bought').value.trim();
const year = parseInt(document.getElementById('item-year').value) || '';
    const label = document.getElementById('item-label').value.trim();
    const condition = document.getElementById('item-condition').value;
    const formatDetails = document.getElementById('item-format-details').value.trim();
    const discs = Math.min(99, Math.max(0, parseInt(document.getElementById('item-discs').value) || 0)) || '';
    const editionName = document.getElementById('item-edition-name').value.trim();

    const size = document.getElementById('item-size').value.trim();
    const style = document.getElementById('item-style').value.trim();
    const brand = document.getElementById('item-brand').value.trim();

    const priority = document.getElementById('item-priority').value;
    const url = document.getElementById('item-url').value.trim();
    const isGift = document.getElementById('item-gift').checked;
    const isCustom = document.getElementById('item-custom-cd').checked;
    const rating = parseInt(document.getElementById('item-rating').value) || 0;
    const readStatus = category === 'book' ? ((document.getElementById('item-read-status') || {}).value || '') : undefined;

    if (!title) {
        showToast("Название обязательно к заполнению!");
        return;
    }

    if(idStr) {
        const item = data[type].find(x => x.id === parseInt(idStr));
        if (!item) {
            showToast('Не удалось найти этот предмет.');
            return;
        }
        Object.assign(item, {
            category, title, artist, price, whereBought,
year, label, condition, formatDetails, discs, editionName,
            size, style, brand, priority, url, isGift, isCustom, rating, readStatus,
            tags: [...tempTags], img: window.tempImg || item.img
        });
        save(); closeModal('modal');
    } else {
        data[type].push({
            id: Date.now(), category, title, artist, price, whereBought,
year, label, condition, formatDetails, discs, editionName,
            size, style, brand, priority, url, isGift, isCustom, rating, readStatus,
            playCount: 0, lastPlayed: '',
            tags: [...tempTags], img: window.tempImg, imgPos: 'center', note: ''
        });
        closeModal('modal');
        save();
        if (type !== 'wishlists') {
            addXP(typeof XP_RULES !== 'undefined' ? XP_RULES.ITEM : 25, "новый предмет в коллекции ✨");
        }
    }
};

;/* 09-collections.js */
window.openMusicSiteModal = () => {
    document.getElementById('site-name').value = '';
    document.getElementById('site-url').value = '';
    document.getElementById('site-emoji').value = '🌐';
    const bulk = document.getElementById('site-bulk'); if (bulk) bulk.value = '';
    const fav = document.getElementById('site-fav'); if (fav) fav.checked = true;
    document.getElementById('music-site-modal').classList.remove('hidden');
};

window.saveMusicSite = () => {
    const useFav = document.getElementById('site-fav')?.checked !== false;
    const emoji = document.getElementById('site-emoji').value.trim() || '🌐';
    const fixUrl = u => { u = String(u || '').trim(); if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u; return u; };
    const nameFromUrl = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); const w = h.split('.')[0] || h; return w.charAt(0).toUpperCase() + w.slice(1); } catch (e) { return u; } };
    const items = [];
    const name = document.getElementById('site-name').value.trim();
    const url = fixUrl(document.getElementById('site-url').value);
    if (url) items.push({ name: name || nameFromUrl(url), url });
    String(document.getElementById('site-bulk')?.value || '').split(/\r?\n/).forEach(line => {
        line = line.trim(); if (!line) return;
        const p = line.split('|').map(x => x.trim());
        const u = fixUrl(p.length > 1 ? p[p.length - 1] : p[0]);
        if (u && safeUrl(u) && /\.[a-z]{2,}/i.test(u)) items.push({ name: p.length > 1 && p[0] ? p[0] : nameFromUrl(u), url: u });
    });
    if (!items.length) { showToast('Укажите ссылку на сайт'); return; }

    if (!data.musicSites) data.musicSites = [];
    const base = Date.now();
    items.forEach((it, i) => data.musicSites.push({ id: base + i, name: it.name, url: it.url, emoji, fav: useFav }));
    save();
    closeModal('music-site-modal');
    showToast(items.length > 1 ? `Добавлено сайтов: ${items.length}` : 'Сайт добавлен!');
};

window.deleteMusicSite = (id, event) => {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    data.musicSites = (data.musicSites || []).filter(s => s.id !== id);
    save();
    showToast("Сайт удалён");
};

window.addGlobalTag = () => {
    const text = document.getElementById('new-tag-text').value; const color = document.getElementById('new-tag-color').value;
    if(!text) return; data.availableTags.push({ text, color }); renderManageTagsList(); renderModalTags(); save();
};

window.deleteTag = (text) => {
    data.availableTags = data.availableTags.filter(t => t.text !== text);
    data.wishlists.forEach(item => { if(item.tags) item.tags = item.tags.filter(t => t.text !== text); });
    save(); renderManageTagsList(); updateUI();
};

window.toggleTag = (tag) => {
    const idx = tempTags.findIndex(t => t.text === tag.text);
    if(idx > -1) tempTags.splice(idx, 1); else tempTags.push(tag); renderModalTags();
};

window.renderModalTags = () => {
    const listEl = document.getElementById('available-tags-list');
    listEl.innerHTML = '';
    data.availableTags.forEach(t => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `px-2 py-1 rounded text-xs border ${tempTags.find(x => x.text === t.text) ? 'opacity-100 ring-2 ring-white' : 'opacity-40'}`;
        btn.style.backgroundColor = t.color;
        btn.innerText = t.text;
        btn.onclick = () => { toggleTag(t); };
        listEl.appendChild(btn);
    });
};

window.openTagsManager = () => { renderManageTagsList(); document.getElementById('tags-manager-modal').classList.remove('hidden'); };

window.renderManageTagsList = () => {
    const listEl = document.getElementById('manage-tags-list');
    listEl.innerHTML = '';
    data.availableTags.forEach(t => {
        const row = document.createElement('div');
        row.className = "flex justify-between items-center p-2 rounded-lg bg-white/5";

        const span = document.createElement('span');
        span.className = "px-2 py-1 rounded text-xs";
        span.style.backgroundColor = t.color;
        span.innerText = t.text;

        const delBtn = document.createElement('button');
        delBtn.className = "text-red-500 hover:text-red-400";
        delBtn.innerHTML = "✕";
        delBtn.onclick = () => deleteTag(t.text);

        row.appendChild(span);
        row.appendChild(delBtn);
        listEl.appendChild(row);
    });
};

window.openNote = (type, id) => {
    document.getElementById('note-text').dataset.type = type;
    document.getElementById('note-text').dataset.id = id;
    document.getElementById('note-text').value = data[type].find(x => x.id === id).note || '';
    document.getElementById('note-modal').classList.remove('hidden');
};

window.showArtistStats = (artistName) => {
    const artistCds = (data.cds || []).filter(i => (i.artist || '').trim().toLowerCase() === artistName.trim().toLowerCase());
    const artistVinyls = (data.vinyls || []).filter(i => (i.artist || '').trim().toLowerCase() === artistName.trim().toLowerCase());
    const allReleases = [...artistCds, ...artistVinyls];
    const totalSpent = allReleases.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);

    document.getElementById('artist-stats-title').innerText = artistName;
    document.getElementById('artist-stats-count').innerText = allReleases.length;
    document.getElementById('artist-stats-cds').innerText = artistCds.length;
    document.getElementById('artist-stats-vinyls').innerText = artistVinyls.length;
    document.getElementById('artist-stats-spent').innerText = totalSpent + ' ₴';

    const listEl = document.getElementById('artist-releases-list');
    if (allReleases.length === 0) {
        listEl.innerHTML = '<p class="text-gray-500 text-xs italic">Релизов нет</p>';
    } else {
        listEl.innerHTML = '';
        allReleases.forEach(i => {
            const icon = artistCds.includes(i) ? '💿' : '💽';
            const customBadge = (artistCds.includes(i) && i.isCustom) ? ' ✨' : '';

            const itemRow = document.createElement('div');
            itemRow.className = "bg-white/5 p-3 rounded-xl text-xs flex justify-between items-center border border-white/5";

            const titleSpan = document.createElement('span');
            titleSpan.className = "truncate font-medium text-gray-200";
            titleSpan.innerText = `${icon} ${i.title}${customBadge}`;

            const priceSpan = document.createElement('span');
            priceSpan.className = "text-cyan-400 font-mono font-bold shrink-0";
            priceSpan.innerText = fmtPrice(i);

            itemRow.appendChild(titleSpan);
            itemRow.appendChild(priceSpan);
            listEl.appendChild(itemRow);
        });
    }
    document.getElementById('artist-stats-modal').classList.remove('hidden');
};

window.saveNote = () => {
    const type = document.getElementById('note-text').dataset.type;
    const id = parseInt(document.getElementById('note-text').dataset.id);
    data[type].find(x => x.id === id).note = document.getElementById('note-text').value;
    save(); closeModal('note-modal');
};
window.saveQuickNote = () => {
    const val = document.getElementById('new-quick-note').value;
    if(!val) return;
    if (editingNoteId) { data.quickNotes.find(n => n.id === editingNoteId).text = val; editingNoteId = null; }
    else { data.quickNotes.push({ id: Date.now(), text: val }); }
    document.getElementById('new-quick-note').value = ''; save();
};
window.editQuickNote = (id) => { editingNoteId = id; document.getElementById('new-quick-note').value = data.quickNotes.find(n => n.id === id).text; };
window.deleteQuickNote = (id) => { data.quickNotes = data.quickNotes.filter(n => n.id !== id); save(); };
window.renderQuickNotes = () => {
    document.getElementById('quick-notes-list').innerHTML = data.quickNotes.map(n => `
        <div class="bg-white/5 p-3 rounded-xl text-sm flex justify-between items-start gap-2">
            <span class="break-words w-full text-gray-200">${esc(n.text)}</span>
            <div class="flex gap-1 shrink-0"><button onclick="editQuickNote(${n.id})" class="text-gray-400">✏️</button><button onclick="deleteQuickNote(${n.id})" class="text-red-400">✕</button></div>
        </div>
    `).join('');
};

window.saveProfile = () => {
    data.name = document.getElementById('profile-name').value;
    data.description = document.getElementById('profile-desc').value;
    data.favoriteArtists = document.getElementById('profile-artists').value;
    data.favArtist.name = document.getElementById('fav-input-artist').value;
    data.favArtist.url = document.getElementById('fav-input-artist-url').value;
    data.favAlbum.name = document.getElementById('fav-input-album').value;
    data.favAlbum.url = document.getElementById('fav-input-album-url').value;
    save();
    showToast("Данные профиля обновлены!");
};

window.setFilter = (tagText) => { currentFilter = tagText; updateUI(); };

;/* 10-analytics.js */
function renderAnalyticsTab() {
    const totalCdsPrice = (data.cds || []).reduce((s, i) => s + i.price, 0);
    const totalVinylsPrice = (data.vinyls || []).reduce((s, i) => s + i.price, 0);
    const totalStuffPrice = (data.stuff || []).reduce((s, i) => s + i.price, 0);

    const categoriesCost = {
        music: totalCdsPrice + totalVinylsPrice,
        clothing: (data.stuff || []).filter(i => i.category === 'clothing').reduce((s, i) => s + i.price, 0),
        gear: (data.stuff || []).filter(i => i.category === 'gear').reduce((s, i) => s + i.price, 0),
        book: (data.stuff || []).filter(i => i.category === 'book').reduce((s, i) => s + i.price, 0),
        other: (data.stuff || []).filter(i => i.category === 'other').reduce((s, i) => s + i.price, 0),
    };

    const maxBudget = Math.max(...Object.values(categoriesCost), 1);
    const categoriesHTML = [
        { id: 'music', name: '💿 Музыкальная полка', cost: categoriesCost.music, barColor: 'from-purple-500 to-indigo-500' },
        { id: 'clothing', name: '👕 Коллекция Одежды & Мерча', cost: categoriesCost.clothing, barColor: 'from-teal-500 to-emerald-500' },
        { id: 'gear', name: '🔌 Аудиотехника & Девайсы', cost: categoriesCost.gear, barColor: 'from-amber-500 to-orange-500' },
        { id: 'book', name: '📚 Книги', cost: categoriesCost.book, barColor: 'from-orange-400 to-amber-500' },
        { id: 'other', name: '🎁 Другие предметы коллекции', cost: categoriesCost.other, barColor: 'from-pink-500 to-rose-500' }
    ].map(cat => {
        const pct = Math.round((cat.cost / maxBudget) * 100);
        return `
            <div class="space-y-1.5">
                <div class="flex justify-between items-center text-xs">
                    <span class="text-gray-300 font-medium">${cat.name}</span>
                    <span class="font-bold font-mono text-white">${cat.cost} ₴</span>
                </div>
                <div class="w-full bg-white/5 h-3 rounded-full overflow-hidden p-0.5 border border-white/5">
                    <div class="bg-gradient-to-r ${cat.barColor} h-full rounded-full transition-all duration-700" style="width: ${pct}%"></div>
                </div>
            </div>
        `;
    }).join('');

    const catContainer = document.getElementById('analytics-categories');
    if (catContainer) catContainer.innerHTML = categoriesHTML;

    const totalMusicCount = (data.cds?.length || 0) + (data.vinyls?.length || 0);
    const cdPct = totalMusicCount > 0 ? Math.round((data.cds?.length || 0) / totalMusicCount * 100) : 0;
    const vinylPct = totalMusicCount > 0 ? Math.round((data.vinyls?.length || 0) / totalMusicCount * 100) : 0;

    const totalMusEl = document.getElementById('analytics-total-music');
    if (totalMusEl) totalMusEl.innerText = totalMusicCount;
    const cdPctEl = document.getElementById('analytics-cd-pct');
    if (cdPctEl) cdPctEl.innerText = `${cdPct}% (${data.cds?.length || 0} шт.)`;
    const vinylPctEl = document.getElementById('analytics-vinyl-pct');
    if (vinylPctEl) vinylPctEl.innerText = `${vinylPct}% (${data.vinyls?.length || 0} шт.)`;

    // Улучшенные показатели ширины/веса полок
    const totalCds = data.cds?.length || 0;
    const totalVinyls = data.vinyls?.length || 0;
    const shelfWidth = (totalCds * 1.0) + (totalVinyls * 0.4); // CD ~ 1см, винил ~ 0.4см
    const totalWeight = (totalCds * 0.1) + (totalVinyls * 0.23); // CD ~ 100г, винил ~ 230г

    document.getElementById('shelf-width-est').innerText = `${shelfWidth.toFixed(1)} см`;
    document.getElementById('shelf-weight-est').innerText = `${totalWeight.toFixed(1)} кг`;

    // Анализ десятилетий выхода релизов
    const decades = {};
    [...(data.cds || []), ...(data.vinyls || [])].forEach(i => {
        const year = parseInt(i.year);
        if (year && year > 1900 && year < 2100) {
            const decade = Math.floor(year / 10) * 10;
            decades[decade] = (decades[decade] || 0) + 1;
        }
    });

    const maxDecadeCount = Math.max(...Object.values(decades), 1);
    const sortedDecades = Object.keys(decades).sort();
    const decadesChartContainer = document.getElementById('analytics-decades-chart');
    if (decadesChartContainer) {
        if (sortedDecades.length === 0) {
            decadesChartContainer.innerHTML = `<p class="text-gray-500 text-xs italic w-full text-center py-10">Добавьте года релизов в коллекцию для построения графика...</p>`;
        } else {
            decadesChartContainer.innerHTML = sortedDecades.map(dec => {
                const val = decades[dec];
                const pctHeight = Math.max(10, Math.round((val / maxDecadeCount) * 100));
                return `
                    <div class="flex-grow flex flex-col items-center group relative h-full justify-end cursor-pointer" onclick="filterCollectionByDecade(${dec})">
                        <span class="absolute -top-6 text-[10px] font-bold text-cyan-400 opacity-0 group-hover:opacity-100 transition duration-300">${val} шт.</span>
                        <div class="w-8 bg-gradient-to-t from-purple-600 to-cyan-400 rounded-t-lg transition-all duration-1000 group-hover:brightness-125" style="height: ${pctHeight}%"></div>
                        <span class="text-[10px] text-gray-400 mt-2 font-bold font-mono group-hover:text-white">${dec.toString().substring(2)}s</span>
                    </div>
                `;
            }).join('');
        }
    }

    const allAcquisitions = [...(data.cds || []), ...(data.vinyls || []), ...(data.stuff || [])];
    const topExpensive = [...allAcquisitions].sort((a, b) => b.price - a.price).slice(0, 5);

    const expensiveContainer = document.getElementById('analytics-top-expensive');
    if (expensiveContainer) {
        expensiveContainer.innerHTML = topExpensive.map((item, idx) => `
            <div class="flex justify-between items-center bg-white/5 p-3 rounded-2xl border border-white/5 text-xs">
                <div class="flex items-center gap-3 truncate">
                    <span class="font-bold text-yellow-500 font-mono w-4">${idx + 1}.</span>
                    <div class="truncate">
                        <p class="font-bold text-white truncate">${esc(item.title)}</p>
                        <p class="text-gray-400 text-[10px] truncate">${esc(item.artist || 'Мерч / Девайс')}</p>
                    </div>
                </div>
                <span class="text-cyan-400 font-black font-mono ml-2 shrink-0">${fmtPrice(item)}</span>
            </div>
        `).join('') || `<p class="text-gray-500 text-xs italic py-4">Нет приобретенных предметов</p>`;
    }

    const topPlayed = [...(data.cds || []), ...(data.vinyls || [])]
        .filter(i => (i.playCount || 0) > 0)
        .sort((a, b) => b.playCount - a.playCount)
        .slice(0, 5);

    const playedContainer = document.getElementById('analytics-top-played');
    if (playedContainer) {
        playedContainer.innerHTML = topPlayed.map((item, idx) => `
            <div class="flex justify-between items-center bg-white/5 p-3 rounded-2xl border border-white/5 text-xs">
                <div class="flex items-center gap-3 truncate">
                    <span class="font-bold text-purple-400 font-mono w-4">${idx + 1}.</span>
                    <div class="truncate">
                        <p class="font-bold text-white truncate">${esc(item.title)}</p>
                        <p class="text-gray-400 text-[10px] truncate">${esc(item.artist || 'Вещь / Одежда')}</p>
                    </div>
                </div>
                <div class="text-right ml-2 shrink-0">
                    <span class="bg-purple-500/10 text-purple-300 font-bold px-2 py-1 rounded-lg font-mono">${item.playCount} 🎧</span>
                </div>
            </div>
        `).join('') || `<p class="text-gray-500 text-xs italic py-4">Статистика активности пуста.</p>`;
    }
}

;/* 11-render.js */
const fmtMoney = n => { const r = Math.round((Number(n) || 0) * 100) / 100; return Number.isInteger(r) ? String(r) : r.toFixed(2); };

const pageShown = id => !document.getElementById(id)?.classList.contains('hidden');

function renderAll() {
    // Суммы и счётчики получаем без промежуточных копий коллекции.
    // Порядок сложения цен тот же, в том числе для дробных сумм.
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const since = Math.max(1.4e12, monthStart.getTime());
    let totalCollectionValue = 0, totalPlays = 0, addedThisMonth = 0;
    let countableGames = 0, doneGames = 0, ratingSum = 0, ratingCount = 0, latest = null;
    const platforms = new Set();
    function subtotal(items, kind) {
        let value = 0;
        for (const item of items || []) {
            const price = Number(item.price) || 0;
            value += price;
            totalCollectionValue += price;
            if (Number(item.id) >= since) addedThisMonth++;
            if (kind === 'music') totalPlays += Number(item.playCount) || 0;
            if (kind === 'games') {
                if (!['online', 'sandbox', 'skipped', 'app'].includes(item.status)) countableGames++;
                if (item.status === 'completed') doneGames++;
                if ((item.rating || 0) > 0) { ratingCount++; ratingSum += item.rating; }
                if (item.platform) platforms.add(item.platform);
                if (!latest || (Number(item.year) || 0) > (Number(latest.year) || 0)) latest = item;
            }
        }
        return value;
    }
    const cdsVal = subtotal(data.cds, 'music'), vinylsVal = subtotal(data.vinyls, 'music');
    const gamesVal = subtotal(data.games, 'games'), stuffVal = subtotal(data.stuff, 'stuff');
    const wishVal = (data.wishlists || []).reduce((s, i) => s + (Number(i.price) || 0), 0);

    document.getElementById('display-name').innerText = data.name || 'Коллекционер';
    document.getElementById('display-desc').innerText = data.description || '';
    document.getElementById('display-artists').innerText = data.favoriteArtists || '-';

    setFieldValue('profile-name', data.name || '');
    setFieldValue('profile-desc', data.description || '');
    setFieldValue('profile-artists', data.favoriteArtists || '');

    setFieldValue('fav-input-artist', data.favArtist.name || '');
    setFieldValue('fav-input-artist-url', data.favArtist.url || '');
    setFieldValue('fav-input-album', data.favAlbum.name || '');
    setFieldValue('fav-input-album-url', data.favAlbum.url || '');

    const xpVal = data.xp || 0;
    const lvl = Math.floor(xpVal / 500) + 1;
    const currentLvlXP = xpVal % 500;
    const progressPercent = (currentLvlXP / 500) * 100;

    document.getElementById('user-lvl').innerText = lvl;
    document.getElementById('user-xp-display').innerText = currentLvlXP;
    document.getElementById('xp-progress-bar').style.width = `${progressPercent}%`;

    document.getElementById('stat-music-col-val').innerText = fmtMoney(cdsVal + vinylsVal) + ' ₴';
    document.getElementById('stat-stuff-col-val').innerText = fmtMoney(stuffVal) + ' ₴';
    const gamesStatEl = document.getElementById('stat-games-col-val');
    if (gamesStatEl) gamesStatEl.innerText = fmtMoney(gamesVal) + ' ₴';
    document.getElementById('stat-wish-val').innerText = fmtMoney(wishVal) + ' ₴';
    document.getElementById('stat-count-val').innerText = (data.cds?.length || 0) + (data.vinyls?.length || 0) + (data.games?.length || 0) + (data.stuff?.length || 0);

    const addedEl = document.getElementById('stat-added-month');
    if (addedEl) addedEl.innerText = addedThisMonth;
    document.getElementById('stat-total-value').innerText = fmtMoney(totalCollectionValue) + ' ₴';
    document.getElementById('stat-total-plays').innerText = totalPlays;
    // «Игр пройдено»: онлайн-игры и «не в планах» в зачёт не идут (как на странице игр)
    const gamesDoneEl = document.getElementById('stat-games-done');
    if (gamesDoneEl) gamesDoneEl.innerText = countableGames ? `${doneGames} / ${countableGames}` : '—';

    document.getElementById('total-cds').innerText = cdsVal;
    document.getElementById('count-cds').innerText = data.cds.length;
    document.getElementById('total-vinyls').innerText = vinylsVal;
    document.getElementById('count-vinyls').innerText = data.vinyls.length;
    document.getElementById('total-stuff').innerText = stuffVal;
    document.getElementById('count-stuff').innerText = data.stuff.length;
    const totalGamesEl = document.getElementById('total-games');
    const countGamesEl = document.getElementById('count-games');
    if (totalGamesEl) totalGamesEl.innerText = gamesVal;
    if (countGamesEl) countGamesEl.innerText = data.games.length;
    const gameAvgEl = document.getElementById('games-avg-rating');
    if (gameAvgEl) gameAvgEl.innerText = ratingCount ? (ratingSum / ratingCount).toFixed(1) : '0.0';
    const gamePlatformCountEl = document.getElementById('games-platform-count');
    if (gamePlatformCountEl) gamePlatformCountEl.innerText = platforms.size;
    const latestPlatformEl = document.getElementById('games-latest-platform');
    if (latestPlatformEl) latestPlatformEl.innerText = latest?.platform || '—';

    document.getElementById('total-wishlists').innerText = wishVal;
    document.getElementById('count-wishlists').innerText = data.wishlists.length;

    // Бюджет и планировщик
    const budgetSlider = document.getElementById('hobby-budget-slider');
    const budgetDisplay = document.getElementById('hobby-budget-display');
    if (budgetSlider && budgetDisplay) {
        budgetSlider.value = data.hobbyBudget || 2500;
        budgetDisplay.innerText = `${data.hobbyBudget || 2500} ₴`;
    }
    if (pageShown('wishlists')) updateHobbyBudgetPlanner();

    renderAnalyticsTab();

    const currentMode = data.cozyAtmosphereMode || 'vinyl';

    ['vinyl', 'vinyl_pure', 'vinyl_old', 'rain', 'space', 'tape'].forEach(m => {
        const btn = document.getElementById(`atm-btn-${m}`);
        if (btn) {
            if (m === currentMode) {
                btn.className = "p-3 rounded-xl border border-purple-500 bg-purple-600/20 text-white font-bold transition duration-300 ring-2 ring-purple-500/50 scale-105 shadow-[0_0_15px_rgba(139,92,246,0.3)]";
            } else {
                btn.className = "p-3 rounded-xl border border-white/5 bg-white/5 text-gray-400 font-bold hover:bg-white/10 hover:text-white hover:scale-102 transition duration-300";
            }
        }
    });

    // Рендер достижений (вся логика — в 03-achievements.js)
    if (typeof renderAchievementsPage === 'function') renderAchievementsPage();

    const artImg = document.getElementById('fav-artist-img');
    const artPlc = document.getElementById('fav-artist-placeholder');
    document.getElementById('fav-artist-text').innerText = data.favArtist.name || 'Нажмите, чтобы настроить';
    { const link = document.getElementById('fav-link-artist'); const url = safeUrl(data.favArtist.url); link.href = url || '#profile'; link.target = url ? '_blank' : '_self'; }
    if (data.favArtist.img) {
        artImg.src = data.favArtist.img;
        artImg.classList.remove('hidden');
        artPlc.classList.add('hidden');
    } else {
        artImg.classList.add('hidden');
        artPlc.classList.remove('hidden');
    }

    const albImg = document.getElementById('fav-album-img');
    const albPlc = document.getElementById('fav-album-placeholder');
    document.getElementById('fav-album-text').innerText = data.favAlbum.name || 'Нажмите, чтобы настроить';
    { const link = document.getElementById('fav-link-album'); const url = safeUrl(data.favAlbum.url); link.href = url || '#profile'; link.target = url ? '_blank' : '_self'; }
    if (data.favAlbum.img) {
        albImg.src = data.favAlbum.img;
        albImg.classList.remove('hidden');
        albPlc.classList.add('hidden');
    } else {
        albImg.classList.add('hidden');
        albPlc.classList.remove('hidden');
    }

    const banner = document.getElementById('banner-bg');
    if(data.bannerImg) { banner.style.backgroundImage = `url(${data.bannerImg})`; }

    ['all', ...WISH_CAT_IDS].forEach(cat => {
        const btn = document.getElementById(`filter-cat-${cat}`);
        if (btn) {
            if (currentFilter === cat || (cat === 'all' && currentFilter === null)) {
                btn.className = "px-3 py-1 rounded-full border border-purple-500 text-xs bg-purple-500/20 text-white transition-all ring-1 ring-purple-500/50";
            } else {
                btn.className = "px-3 py-1 rounded-full border border-white/10 text-xs bg-white/5 hover:bg-white/10 text-gray-300 transition-all";
            }
        }
    });

    document.getElementById('filter-tags').innerHTML = (data.availableTags || []).map(t => {
        const isSelected = currentFilter === t.text;
        return `<button onclick="setFilter(${esc(JSON.stringify(t.text))})" class="px-3 py-1 rounded-full text-xs transition-all ${isSelected ? 'ring-2 ring-white scale-105 font-bold' : 'opacity-70 hover:opacity-100'}" style="background-color: ${esc(t.color)}">${esc(t.text)}</button>`;
    }).join('');

    const realSpentReleases = [...(data.cds || []), ...(data.vinyls || []), ...(data.stuff || [])];
    let mostExpensive = null;
    if (realSpentReleases.length > 0) {
        mostExpensive = realSpentReleases.reduce((max, item) => (item.price > max.price) ? item : max, realSpentReleases[0]);
    }
    const expEl = document.getElementById('stat-most-expensive');
    if (expEl) {
        if (mostExpensive) {
            expEl.innerHTML = `
                <span class="text-xs text-gray-400 block truncate" title="${esc(mostExpensive.artist || 'Вещь / Девайс')} — ${esc(mostExpensive.title)}">${esc(mostExpensive.artist || 'Вещь')} — ${esc(mostExpensive.title)}</span>
                <span class="text-xl font-black text-yellow-400 font-mono block mt-1">${fmtPrice(mostExpensive)}</span>
            `;
        } else {
            expEl.innerText = 'Нет релизов';
        }
    }

    /* Скрытые страницы не перерисовываем: карточки появятся при переходе (showPage → updateUI → renderAll).
       Раньше при старте по 300+ карточек строились на всех страницах разом, хотя видна одна. */
    if (pageShown('cds')) renderGrid('cds', 'cd-grid');
    if (pageShown('vinyls')) renderGrid('vinyls', 'vinyl-grid');
    if (pageShown('stuff')) {
        if (window.mhRenderStuff) window.mhRenderStuff();
        else renderGrid('stuff', 'stuff-grid');
    }
    if (pageShown('wishlists')) renderGrid('wishlists', 'wishlist-grid');
    if (pageShown('games')) renderGames();
    renderQuickNotes();
    if (pageShown('home')) updateQuoteUI();

    const avatar = document.getElementById('main-avatar');
    if(data.avatar) { avatar.src = data.avatar; avatar.classList.remove('hidden'); }

    if (!pageShown('home')) return;
    // 18-hub2 выводит собственную статистику артистов. Запасной вариант нужен только без этого модуля.
    if (!window.mhArtistList) renderBasicArtists();

    const sitesGrid = document.getElementById('music-sites-grid');
    if (sitesGrid) {
        sitesGrid.innerHTML = '';
        const sitesList = data.musicSites || [];
        if (sitesList.length === 0) {
            sitesGrid.innerHTML = `<p class="text-gray-500 text-sm italic col-span-full">Добавьте сайты для быстрого перехода...</p>`;
        } else {
            sitesList.forEach(s => {
                const card = document.createElement('div');
                card.className = "glass p-5 rounded-3xl border border-white/5 flex flex-col justify-between hover:border-[var(--theme-btn)] hover:bg-white/10 hover:scale-[1.02] transition-all relative group h-28";

                const link = document.createElement('a');
                link.href = safeUrl(s.url) || '#';
                    link.rel = 'noopener noreferrer';
                link.target = "_blank";
                link.className = "flex items-center gap-4 h-full w-full";

                const emojiSpan = document.createElement('span');
                emojiSpan.className = "text-3xl filter drop-shadow-[0_0_8px_rgba(255,255,255,0.2)] select-none shrink-0 w-10 h-10 flex items-center justify-center";
                let favHost = '';
                try { favHost = new URL(safeUrl(s.url)).hostname; } catch (e) {}
                if (s.fav !== false && favHost) {
                    // иконка сайта; если не загрузилась — остаётся эмодзи
                    const fi = new Image(); fi.alt = ''; fi.loading = 'lazy'; fi.className = 'w-9 h-9 rounded-lg object-contain';
                    fi.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(favHost) + '&sz=64';
                    fi.onerror = () => { fi.remove(); emojiSpan.innerText = s.emoji || '🌐'; };
                    emojiSpan.appendChild(fi);
                } else {
                    emojiSpan.innerText = s.emoji || '🌐';
                }

                const infoDiv = document.createElement('div');
                infoDiv.className = "truncate";

                const title = document.createElement('h4');
                title.className = "font-black text-white text-base truncate";
                title.innerText = s.name;

                const subtitle = document.createElement('p');
                subtitle.className = "text-[10px] text-gray-500 truncate mt-0.5";
                subtitle.innerText = s.url.replace(/^https?:\/\/(www\.)?/, '');

                infoDiv.appendChild(title);
                infoDiv.appendChild(subtitle);

                link.appendChild(emojiSpan);
                link.appendChild(infoDiv);

                const delBtn = document.createElement('button');
                delBtn.className = "absolute top-4 right-4 bg-red-500/10 text-red-400 p-1.5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/30";
                delBtn.innerText = "✕";
                delBtn.onclick = (event) => { deleteMusicSite(s.id, event); };

                card.appendChild(link);
                card.appendChild(delBtn);
                sitesGrid.appendChild(card);
            });
        }
    }
}

function renderBasicArtists() {
    const stats = {};
    [...data.cds, ...data.vinyls].forEach(item => {
        const artistName = (item.artist || '').trim();
        if (artistName) {
            stats[artistName] = (stats[artistName] || 0) + 1;
        }
    });

    const sortedStats = Object.entries(stats).sort((a, b) => b[1] - a[1]);
    const statsEl = document.getElementById('artist-stats-grid');
    if (statsEl) {
        statsEl.innerHTML = '';
        if (sortedStats.length === 0) {
            statsEl.innerHTML = `<p class="text-gray-500 text-sm italic col-span-full text-center py-4">Укажите исполнителей ваших релизов...</p>`;
        } else {
            sortedStats.forEach(stat => {
                const artist = stat[0];
                const count = stat[1];

                const div = document.createElement('div');
                div.className = "bg-white/5 p-4 rounded-2xl border border-white/5 flex justify-between items-center cursor-pointer hover:border-[var(--theme-btn)] hover:bg-white/10 hover:scale-[1.02] transition-all";
                div.onclick = () => showArtistStats(artist);

                const nameSpan = document.createElement('span');
                nameSpan.className = "font-medium truncate mr-2 text-sm";
                nameSpan.innerText = artist;

                const countSpan = document.createElement('span');
                countSpan.className = "bg-purple-500/20 text-purple-300 text-xs font-bold px-2 py-0.5 rounded-lg shrink-0";
                countSpan.innerText = `${count} рел.`;

                div.appendChild(nameSpan);
                div.appendChild(countSpan);
                statsEl.appendChild(div);
            });
        }
    }
}

function renderGrid(key, id) {
        let items = [...(data[key] || [])];

        // Фильтрация
        if(key === 'wishlists' && currentFilter) {
            if (WISH_CAT_IDS.includes(currentFilter)) {
                items = items.filter(i => wishCat(i) === currentFilter);
            } else {
                items = items.filter(i => (i.tags || []).find(t => t.text === currentFilter));
            }
        }
        const searchInput = document.getElementById(`search-${key}`);
        const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
        if (query) {
            items = items.filter(i =>
                (i.title || '').toLowerCase().includes(query) ||
                (i.artist || '').toLowerCase().includes(query) ||
                (i.label || '').toLowerCase().includes(query) ||
                (i.whereBought || '').toLowerCase().includes(query) ||
                (i.formatDetails || '').toLowerCase().includes(query) ||
                (i.editionName || '').toLowerCase().includes(query) ||
                (Array.isArray(i.tracks) && i.tracks.some(t => !t.sep && (t.t || '').toLowerCase().includes(query))) ||
                (i.tags || []).some(t => (t.text || '').toLowerCase().includes(query)) ||
                (i.year || '').toString().includes(query)
            );
        }

        // Логика Сортировки
        let activeSort = (data.sortMode && data.sortMode[key]) || 'title';
        if (activeSort === 'playCount' && !data.showScrobble) activeSort = 'title';

        // Стили подсветки активной кнопки сортировки
        ['title', 'artist', 'priority', 'recent', 'year_desc', 'price_desc', 'price_asc', 'rating', 'playCount'].forEach(sOpt => {
            const btn = document.getElementById(`sort-${key}-${sOpt}`);
            if (btn) {
                if (activeSort === sOpt) {
                    btn.className = "text-xs px-3 py-1.5 rounded-lg border border-purple-500 bg-purple-500/20 text-white font-bold";
                } else {
                    btn.className = "text-xs px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 text-gray-400 hover:text-white";
                }
            }
        });

        items.sort((a, b) => {
            if (activeSort === 'title') {
                return (a.title || '').localeCompare(b.title || '');
            } else if (activeSort === 'price_desc') {
                return (b.price || 0) - (a.price || 0);
            } else if (activeSort === 'price_asc') {
                return (a.price || 0) - (b.price || 0);
            } else if (activeSort === 'rating') {
                return (b.rating || 0) - (a.rating || 0);
            } else if (activeSort === 'playCount') {
                return (b.playCount || 0) - (a.playCount || 0);
            } else if (activeSort === 'artist') {
                return (a.artist || '\uffff').localeCompare(b.artist || '\uffff', 'ru') || (a.title || '').localeCompare(b.title || '', 'ru');
            } else if (activeSort === 'recent') {
                return (b.id || 0) - (a.id || 0);
            } else if (activeSort === 'year_desc') {
                return (parseInt(b.year) || 0) - (parseInt(a.year) || 0);
            } else if (activeSort === 'priority') {
                // 🚨 Очень нужно → 🔥 Высокий → ⚡ Средний → ⏳ Низкий → 🤷 Не обязательно → без приоритета; внутри — дешёвые первыми
                return wishPrioRank(a) - wishPrioRank(b) || (a.price || 0) - (b.price || 0);
            }
            return 0;
        });

        const gridEl = document.getElementById(id);
        const fragment = document.createDocumentFragment();

        const isCoversMode = data.viewMode && data.viewMode[key] === 'covers';

        // Настройка сетки для разных видов
        if (isCoversMode) {
            gridEl.className = "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4 overflow-visible p-2";
        } else {
            gridEl.className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10 overflow-visible p-2";
        }

        // Идентификаторы остаются для навигации, списка и массового выбора.
        // В «Желаемом» группы меняют порядок уже после отрисовки, поэтому там оставляем полную разметку.
        const images = key === 'wishlists' && window.MirvelLazy?.imageBatch?.(gridEl, items.length);
        const lazy = key === 'cds' || key === 'vinyls' ? window.MirvelLazy : null;
        const limit = lazy?.defer && lazy.plan(id, items.slice(0, 6).map(i => i.id).join('|'), items.length);
        items.forEach((i, index) => {
            const el = document.createElement('div');
            el.dataset.mid = i.id;
            el.dataset.mkey = key;
            if (isCoversMode) {
                el.className = "relative aspect-square group rounded-2xl overflow-hidden glass border border-white/10 cursor-pointer hover:border-[var(--theme-btn)] hover:scale-105 transition-all duration-300";
                el.title = `${i.artist || 'Разные'} - ${i.title}`;
            } else {
                el.className = "release-container relative w-full min-h-[220px] overflow-visible mb-6 group";
                el.setAttribute('data-play-id', i.id);
            }
            if (limit && index >= limit) lazy.defer(el, () => fill(el, i));
            else fill(el, i, index);
            fragment.appendChild(el);
        });
        gridEl.replaceChildren(fragment);
        if (key === 'cds' || key === 'vinyls') document.dispatchEvent(new CustomEvent('mh-music-cards-ready', { detail: gridEl }));

        function fill(wrap, i, index) {
            if (isCoversMode) {
                const coverWrap = wrap;
                if (i.img) {
                    const image = document.createElement('img');
                    image.alt = ''; image.loading = 'lazy'; image.decoding = 'async';
                    image.className = 'w-full h-full object-cover';
                    if (images) images(wrap, image, i.img, index); else image.src = i.img;
                    coverWrap.prepend(image);
                } else {
                    coverWrap.insertAdjacentHTML('afterbegin', `
                        <div class="w-full h-full bg-gradient-to-tr from-purple-900/40 to-cyan-900/40 flex flex-col items-center justify-center text-center p-2">
                            <span class="text-2xl">${key === 'cds' ? '💿' : '💽'}</span>
                            <span class="text-[9px] text-gray-400 truncate w-full mt-1">${esc(i.artist || '')}</span>
                            <span class="text-[10px] text-white font-black truncate w-full mt-0.5">${esc(i.title)}</span>
                        </div>
                    `);
                }

                // Тонкий полупрозрачный оверлей с кнопками
                const overlay = document.createElement('div');
                overlay.className = "absolute inset-0 bg-black/80 flex flex-col justify-between p-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20 text-[9px]";

                overlay.innerHTML = `
                    <div class="truncate">
                        <p class="text-[8px] font-bold text-purple-400 truncate uppercase">${esc(i.artist || 'Разные')}</p>
                        <p class="font-black text-white truncate leading-tight">${esc(i.title)}</p>
                        <p class="text-cyan-400 font-mono font-bold mt-0.5">${fmtPrice(i)}</p>
                    </div>
                    <div class="flex gap-1 justify-end">
                        <button onclick="event.stopPropagation(); logPlay('${key}', ${i.id})" class="scrobble-ui bg-purple-600 hover:bg-purple-500 text-white rounded p-1" title="Скробблинг">🎧</button>
                        <button onclick="event.stopPropagation(); openModal('${key}', ${i.id})" class="bg-white/10 hover:bg-white/25 text-white rounded p-1">✏️</button>
                    </div>
                `;
                coverWrap.appendChild(overlay);
            } else {
                const disc = document.createElement('div');
                disc.className = "media-disc absolute left-4 top-4 w-36 h-36 rounded-full flex items-center justify-center pointer-events-none z-0 shadow-2xl spin-slow";

                const itemCat = key === 'wishlists' ? wishCat(i) : (i.category || 'music');

                if (key === 'cds' || (key === 'wishlists' && itemCat === 'cd')) {
                    disc.className += " bg-gradient-to-tr from-zinc-850 via-zinc-200 to-zinc-650 border-4 border-zinc-900";
                    disc.innerHTML = `
                        <div class="w-12 h-12 rounded-full bg-zinc-900 border border-white/20 flex items-center justify-center">
                            <div class="w-4 h-4 rounded-full bg-black"></div>
                        </div>
                    `;
                } else if (key === 'vinyls' || (key === 'wishlists' && itemCat === 'vinyl')) {
                    disc.className += " bg-zinc-950 border-4 border-zinc-900";
                    disc.innerHTML = `
                        <div class="w-14 h-14 rounded-full bg-purple-500/20 border border-purple-500/40 flex items-center justify-center">
                            <div class="w-4 h-4 rounded-full bg-black"></div>
                        </div>
                    `;
                } else if (itemCat === 'clothing') {
                    disc.className += " bg-teal-900 border-2 border-teal-500/30 flex items-center justify-center";
                    disc.innerHTML = `<span class="text-3xl">👕</span>`;
                } else if (itemCat === 'gear') {
                    disc.className += " bg-amber-900 border-2 border-amber-500/30 flex items-center justify-center";
                    disc.innerHTML = `<span class="text-3xl">🔌</span>`;
                } else if (['merch', 'collectible', 'event', 'book', 'burn'].includes(itemCat)) {
                    const wc = WISH_CATS.find(c => c.id === itemCat);
                    disc.className += " border-2 flex items-center justify-center";
                    disc.style.background = wc.hex + '33'; disc.style.borderColor = wc.hex + '4d';
                    disc.innerHTML = `<span class="text-3xl">${wc.ico}</span>`;
                } else {
                    disc.className += " bg-zinc-900 border-2 border-white/10";
                    disc.innerHTML = `<span class="text-xs text-gray-500">Wish</span>`;
                }

                const card = document.createElement('div');
                card.className = "release-card glass p-4 rounded-3xl relative z-10 w-full h-full hover:border-[var(--theme-btn)] transition-all duration-300 flex flex-col justify-between overflow-hidden min-h-[200px]";

                const headerRow = document.createElement('div');
                headerRow.className = "flex gap-4 items-start";

                const imgContainer = document.createElement('div');
                imgContainer.className = "w-24 h-24 bg-white/5 rounded-2xl overflow-hidden shrink-0 border border-white/5 relative";
                if (i.img) {
                    const img = document.createElement('img');
                    img.loading = 'lazy';
                    img.decoding = 'async';
                    if (images) images(wrap, img, i.img, index); else img.src = i.img;
                    img.className = "w-full h-full object-cover object-center";
                    imgContainer.appendChild(img);
                } else {
                    const noPhoto = document.createElement('div');
                    noPhoto.className = "h-full flex items-center justify-center opacity-30 text-[10px]";
                    noPhoto.innerText = "Без фото";
                    imgContainer.appendChild(noPhoto);
                }

                if (isMusCat(itemCat) && i.rating > 0) {
                    const ratingBadge = document.createElement('div');
                    ratingBadge.className = "absolute bottom-1 right-1 bg-black/75 px-1.5 py-0.5 rounded text-[9px] text-yellow-400 font-bold border border-yellow-500/20";
                    ratingBadge.innerText = `⭐ ${i.rating}`;
                    imgContainer.appendChild(ratingBadge);
                }

                const infoContainer = document.createElement('div');
                infoContainer.className = "flex-grow min-w-0";

                if (i.artist) {
                    const artistEl = document.createElement('p');
                    artistEl.className = "text-[10px] uppercase font-bold text-purple-400 truncate";
                    artistEl.innerText = i.artist;
                    infoContainer.appendChild(artistEl);
                }

                const titleEl = document.createElement('h3');
                titleEl.className = i.artist ? "font-bold text-sm truncate text-white mt-0.5" : "font-black text-base truncate text-white mt-2 leading-tight";
                titleEl.title = i.title;
                titleEl.innerText = i.title + (i.isGift ? ' 🎁' : '') + (i.isCustom ? ' ✨' : '');
                infoContainer.appendChild(titleEl);

                const priceEl = document.createElement('p');
                priceEl.className = "text-cyan-400 font-mono text-sm mt-1 font-bold";
                priceEl.innerText = `${fmtPrice(i)}`;
                if (typeof isNoPrice === 'function' && isNoPrice(i)) { priceEl.dataset.customPrice = key + ':' + i.id; priceEl.classList.add('custom-price-hint'); priceEl.title = 'Нажми, чтобы указать цену'; }
                infoContainer.appendChild(priceEl);

                if (i.whereBought) {
                    const boughtEl = document.createElement('p');
                    boughtEl.className = "text-[10px] text-purple-300 font-medium truncate mt-0.5";
                    boughtEl.innerText = (key === 'wishlists' ? `🏪 Где: ${i.whereBought}` : `🏪 Куплено в: ${i.whereBought}`);
                    infoContainer.appendChild(boughtEl);
                }

                const metaDetails = document.createElement('div');
                metaDetails.className = "text-[10px] text-gray-500 mt-2 space-y-0.5 font-medium";

                if (isMusCat(itemCat)) {
                    if (i.year || i.label || i.condition || i.formatDetails || i.priority || i.discs || i.editionName) {
                        let metaString = '';
                        if (i.year) metaString += `📅 ${i.year} `;
                        if (i.label) metaString += `• 🏷️ ${i.label}`;

                        if (metaString) {
                            const mainMeta = document.createElement('div');
                            mainMeta.className = "truncate text-gray-400";
                            mainMeta.innerText = metaString;
                            metaDetails.appendChild(mainMeta);
                        }

                        if (i.editionName || i.discs) {
                            const edLine = document.createElement('div');
                            edLine.className = "truncate text-amber-300";
                            edLine.innerText = '✨ ' + [i.editionName, i.discs ? `${i.discs} ${key === 'vinyls' ? 'LP' : 'CD'}` : ''].filter(Boolean).join(' • ');
                            metaDetails.appendChild(edLine);
                        }

                        if (i.formatDetails) {
                            const fmtDetails = document.createElement('div');
                            fmtDetails.className = "truncate text-purple-300";
                            fmtDetails.innerText = `🎨 ${i.formatDetails}`;
                            metaDetails.appendChild(fmtDetails);
                        }

                        if (i.condition) {
                            const condDetails = document.createElement('span');
                            condDetails.className = "inline-block bg-cyan-950/40 text-cyan-400 border border-cyan-500/20 px-1.5 py-0.5 rounded text-[8px] font-bold mt-1";
                            condDetails.innerText = `Состояние: ${i.condition}`;
                            metaDetails.appendChild(condDetails);
                        }
                    }
                } else if (itemCat === 'clothing') {
                    if (i.size || i.style) {
                        const clothDetails = document.createElement('div');
                        clothDetails.className = "text-teal-400 font-semibold";
                        clothDetails.innerText = `👕 Размер: ${i.size || 'Не указан'} ${i.style ? `(${i.style})` : ''}`;
                        metaDetails.appendChild(clothDetails);
                    }
                } else if (itemCat === 'gear') {
                    if (i.brand) {
                        const gearDetails = document.createElement('div');
                        gearDetails.className = "text-amber-400 font-semibold truncate";
                        gearDetails.innerText = `🔌 Девайс: ${i.brand}`;
                        metaDetails.appendChild(gearDetails);
                    }
                }
if (key === 'wishlists') {
                    // Приоритет — крупная цветная плашка; по нажатию открывается меню выбора (56-wish-groups.js)
                    const wp = WISH_PRIOS.find(p => p.v === i.priority);
                    const prioBtn = document.createElement('button');
                    prioBtn.type = 'button';
                    prioBtn.className = 'wl-prio' + (wp ? '' : ' is-empty');
                    prioBtn.dataset.wlPrio = i.id;
                    if (wp) prioBtn.style.setProperty('--pc', wp.hex);
                    prioBtn.title = 'Приоритет покупки — нажмите, чтобы выбрать';
                    prioBtn.setAttribute('aria-haspopup', 'true');
                    prioBtn.innerHTML = wp ? `<span class="wl-prio-ico">${wp.ico}</span>${esc(wp.short)}<span class="wl-prio-car">▾</span>` : `＋ Приоритет<span class="wl-prio-car">▾</span>`;
                    metaDetails.appendChild(prioBtn);

                    // хочу к дате / дата события, место, заметка, «дороже бюджета месяца»
                    const chips = [];
                    if (i.wantBy) {
                        const d = new Date(i.wantBy + 'T00:00:00');
                        if (!isNaN(d)) {
                            const t0 = new Date(); t0.setHours(0, 0, 0, 0);
                            const days = Math.round((d - t0) / 864e5);
                            const ev = itemCat === 'event';
                            const when = days > 1 ? `через ${days} дн.` : days === 1 ? 'завтра' : days === 0 ? 'сегодня' : (ev ? 'уже прошло' : `просрочено на ${-days} дн.`);
                            const cls = days < 0 ? 'is-past' : days <= 7 ? 'is-soon' : '';
                            chips.push(`<span class="wl-chip ${cls}" title="${esc(d.toLocaleDateString(window.mirvelLocale ? window.mirvelLocale() : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }))}">${ev ? '🎟' : '📅'} ${ev ? '' : '<span>к</span> '}${esc(d.toLocaleDateString(window.mirvelLocale ? window.mirvelLocale() : 'ru-RU', { day: 'numeric', month: 'short' }))} · <span>${when}</span></span>`);
                        }
                    }
                    if (itemCat === 'burn') {
                        const BS = { search: '🔎 ищу', have: '📂 файлы есть', done: '✅ записано' };
                        if (i.wishBurn && BS[i.wishBurn]) chips.push(`<span class="wl-chip wl-b-${esc(i.wishBurn)}" title="Статус">${BS[i.wishBurn]}</span>`);
                        if (i.wishFmt) chips.push(`<span class="wl-chip" title="Формат файлов">🎚 ${esc(i.wishFmt)}</span>`);
                        if (i.wishSource) chips.push(`<span class="wl-chip" title="Источник">🌐 ${esc(i.wishSource)}</span>`);
                        if (i.wishFolder) chips.push(`<button type="button" class="wl-chip wl-copy" data-wl-copy="${esc(i.wishFolder)}" title="Скопировать путь: ${esc(i.wishFolder)}">📁 путь · копировать</button>`);
                        const nTr = String(i.wishTracks || '').split('\n').filter(s => s.trim()).length;
                        if (nTr) chips.push(`<button type="button" class="wl-chip wl-tr" data-wl-tracks="${esc(i.id)}" title="Показать треклист">🎼 ${nTr} трек.</button>`);
                    }
                    if (i.eventPlace) chips.push(`<span class="wl-chip" title="Место">📍 ${esc(i.eventPlace)}</span>`);
                    if ((Number(i.price) || 0) > (data.hobbyBudget || 2500)) chips.push(`<span class="wl-chip is-over" title="Цена выше месячного бюджета на хобби (${esc(data.hobbyBudget || 2500)} ₴)">💸 дороже бюджета месяца</span>`);
                    if (chips.length) {
                        const chipRow = document.createElement('div');
                        chipRow.className = 'wl-chips';
                        chipRow.innerHTML = chips.join('');
                        metaDetails.appendChild(chipRow);
                    }
                    if (i.wishNote) {
                        const wn = document.createElement('div');
                        wn.className = 'wl-note';
                        wn.title = i.wishNote;
                        wn.innerText = `📝 ${i.wishNote}`;
                        metaDetails.appendChild(wn);
                    }
                }

                infoContainer.appendChild(metaDetails);

                if (i.url) {
                    const linkEl = document.createElement('a');
                    linkEl.href = safeUrl(i.url) || '#';
                    linkEl.rel = 'noopener noreferrer';
                    linkEl.target = "_blank";
                    linkEl.className = "text-[10px] text-blue-400 hover:underline inline-block mt-2 font-bold";
                    linkEl.innerText = "🔗 Посмотреть на сайте";
                    infoContainer.appendChild(linkEl);
                }

                headerRow.appendChild(imgContainer);
                headerRow.appendChild(infoContainer);
                card.appendChild(headerRow);

                const footerContainer = document.createElement('div');
                footerContainer.className = "mt-3 space-y-1.5";

                const badgesRow = document.createElement('div');
                badgesRow.className = "flex flex-wrap gap-1 items-center";

                if (key === 'wishlists' || key === 'stuff') {
                    const catBadge = document.createElement('span');
                    catBadge.className = "px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider";
                    if (isMusCat(itemCat)) {
                        catBadge.className += " bg-purple-500/20 text-purple-300 border border-purple-500/20";
                        catBadge.innerText = itemCat === 'cd' ? "💿 CD" : itemCat === 'vinyl' ? "💽 Винил" : "💿 Музыка";
                    } else if (itemCat === 'clothing') {
                        catBadge.className += " bg-teal-500/20 text-teal-300 border border-teal-500/20";
                        catBadge.innerText = "👕 Одежда";
                    } else if (itemCat === 'gear') {
                        catBadge.className += " bg-amber-500/20 text-amber-300 border border-amber-500/20";
                        catBadge.innerText = "🔌 Техника";
                    } else if (['merch', 'collectible', 'event', 'book', 'burn'].includes(itemCat)) {
                        const wc = WISH_CATS.find(c => c.id === itemCat);
                        catBadge.style.cssText = `background:${wc.hex}33;color:${wc.hex};border:1px solid ${wc.hex}33`;
                        catBadge.innerText = `${wc.ico} ${wc.name}`;
                    } else {
                        catBadge.className += " bg-gray-500/20 text-gray-300 border border-gray-500/20";
                        catBadge.innerText = "🎁 Другое";
                    }
                    badgesRow.appendChild(catBadge);
                }

                if (i.tags && i.tags.length > 0) {
                    i.tags.forEach(t => {
                        const tagSpan = document.createElement('span');
                        tagSpan.className = "px-1.5 py-0.5 rounded text-[8px]";
                        tagSpan.style.backgroundColor = t.color;
                        tagSpan.innerText = t.text;
                        badgesRow.appendChild(tagSpan);
                    });
                }
                footerContainer.appendChild(badgesRow);

                if (key !== 'wishlists' && key !== 'stuff' && itemCat === 'music') {
                    const listenerRow = document.createElement('div');
                    listenerRow.className = "scrobble-ui flex justify-between items-center bg-white/5 p-2 rounded-2xl border border-white/5 text-[10px] text-gray-400 font-medium";

                    const statsDiv = document.createElement('div');
                    statsDiv.className = "space-y-0.5";

                    statsDiv.innerHTML = `
                        <div>Прослушано: <span class="text-purple-300 font-black font-mono">${i.playCount || 0}</span> раз(а)</div>
                        ${i.lastPlayed ? `<div class="text-[9px] text-gray-500">Последний: ${esc(i.lastPlayed)}</div>` : ''}
                    `;
                    const playBtn = document.createElement('button');
                    playBtn.className = "bg-purple-600/30 hover:bg-purple-600/70 border border-purple-500/30 text-purple-200 px-2.5 py-1 rounded-xl transition font-black flex items-center gap-1 active:scale-95";
                    playBtn.innerHTML = "🎧 Скробблинг";
                    playBtn.onclick = (e) => { e.stopPropagation(); logPlay(key, i.id); };

                    listenerRow.appendChild(statsDiv);
                    listenerRow.appendChild(playBtn);
                    footerContainer.appendChild(listenerRow);
                }

                if (key === 'wishlists') {
                    const buyMoveBtn = document.createElement('button');
                    buyMoveBtn.className = "w-full bg-green-600/20 hover:bg-green-600/40 border border-green-500/30 text-green-300 text-xs py-2 rounded-xl transition-all font-bold mt-1 flex items-center justify-center gap-1.5 active:scale-95";
                    buyMoveBtn.innerHTML = "📥 В коллекцию (Куплено)";
                    buyMoveBtn.onclick = (e) => { e.stopPropagation(); openPurchaseMoveModal(i.id); };
                    footerContainer.appendChild(buyMoveBtn);
                }

                if (i.note && key !== 'wishlists') {
                    const notePreview = document.createElement('div');
                    notePreview.className = "text-[11px] text-gray-400 italic bg-white/5 p-2 rounded-xl border border-white/5 line-clamp-2 mt-1 leading-relaxed relative overflow-hidden";
                    notePreview.innerText = `💬 ${i.note}`;
                    footerContainer.appendChild(notePreview);
                }

                card.appendChild(footerContainer);

                const actionsContainer = document.createElement('div');
                actionsContainer.className = key === 'wishlists' ? 'wl-acts' : "absolute right-3 top-3 flex gap-1 opacity-0 group-hover:opacity-100 transition duration-350 z-20";

                const openNoteBtn = document.createElement('button');
                openNoteBtn.className = "bg-black/80 hover:bg-black p-1.5 rounded-xl text-xs border border-white/10";
                openNoteBtn.title = "Рецензия";
                openNoteBtn.innerText = "💬";
                openNoteBtn.onclick = (e) => { e.stopPropagation(); openNote(key, i.id); };

                const editBtn = document.createElement('button');
                editBtn.className = "bg-black/80 hover:bg-black p-1.5 rounded-xl text-xs border border-white/10";
                editBtn.title = "Редактировать";
                editBtn.innerText = "✏️";
                if (key === 'wishlists') { editBtn.className = 'wl-edit'; editBtn.type = 'button'; editBtn.title = 'Изменить'; editBtn.dataset.tip = 'Изменить'; editBtn.setAttribute('aria-label', 'Изменить'); }
                editBtn.onclick = (e) => { e.stopPropagation(); openModal(key, i.id); };

                const delBtn = document.createElement('button');
                delBtn.className = "bg-red-950/80 hover:bg-red-900 p-1.5 rounded-xl text-red-400 text-xs border border-red-500/25";
                delBtn.title = "Удалить";
                delBtn.innerText = "✕";
                if (key === 'wishlists') { delBtn.className = 'wl-del'; delBtn.type = 'button'; delBtn.title = 'Удалить (можно вернуть кнопкой «↩ Вернуть»)'; delBtn.setAttribute('aria-label', 'Удалить'); }
                delBtn.onclick = (e) => {
                    e.stopPropagation();
                    data[key] = data[key].filter(x => x.id !== i.id);
                    save();
                };

                // у CD и винила заметки живут на странице релиза (клик по карточке) — там кнопка 💬 не нужна
                if (key !== 'cds' && key !== 'vinyls' && key !== 'wishlists') actionsContainer.appendChild(openNoteBtn);
                actionsContainer.appendChild(editBtn);
                actionsContainer.appendChild(delBtn);
                card.appendChild(actionsContainer);

                wrap.prepend(disc, card);
            }
        }
}

/** Не затираем поле, пока пользователь в нём печатает */
function setFieldValue(id, value) {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = value;
}

/* updateUI() можно вызывать сколько угодно раз подряд — перерисовка выполняется один раз за кадр */
let uiRenderQueued = false;
let uiRenderDeferred = false;
let searchFrame = 0;
// Ввод меняет только результаты. Если в том же кадре менялись данные, побеждает полная отрисовка.
function updateCollectionSearch(input) {
    if (window.MirvelStore?.booting) { updateUI(); return; }
    if (uiRenderQueued || searchFrame) return;
    searchFrame = requestAnimationFrame(() => {
        searchFrame = 0;
        const key = input.id.slice('search-'.length);
        if (!pageShown(key)) return;
        if (key === 'games' && window.mhSearchGames) window.mhSearchGames();
        else if (key === 'stuff' && window.mhRenderStuff) window.mhRenderStuff();
        else if (key === 'cds') renderGrid(key, 'cd-grid');
        else if (key === 'vinyls') renderGrid(key, 'vinyl-grid');
        else if (key === 'wishlists') renderGrid(key, 'wishlist-grid');
        else renderAll();
    });
}
function updateUI() {
    /* Пока грузятся модули (MirvelStore.booting), каждый из них в конце зовёт updateUI() — раньше это давало 5–9 полных
       перерисовок подряд. Теперь откладываем: одна перерисовка, когда всё загружено (событие mirvel-ready). */
    if (window.MirvelStore && window.MirvelStore.booting) { uiRenderDeferred = true; return; }
    if (searchFrame) { cancelAnimationFrame(searchFrame); searchFrame = 0; }
    if (uiRenderQueued) return;
    uiRenderQueued = true;
    requestAnimationFrame(() => {
        uiRenderQueued = false;
        renderAll();
    });
}
document.addEventListener('mirvel-ready', () => { if (uiRenderDeferred) { uiRenderDeferred = false; updateUI(); } });

;/* 12-app.js */
/* ---------- Хранилище: индикатор, бэкап, сброс ---------- */
const MB = 1024 * 1024;

/** Занято / лимит. Данные лежат в IndexedDB (00-storage.js); лимит в счётчике — 200 МБ
 *  (или меньше, если браузер выдал меньше места). */
function getStorageUsage() {
    const S = window.MirvelStore;
    const used = S ? S.size : 0;
    const limit = S ? S.limit : 5 * MB;
    return { used, limit, percent: Math.min(100, (used / limit) * 100) };
}

function countAllItems() {
    return ['cds', 'vinyls', 'games', 'stuff', 'wishlists'].reduce((n, k) => n + (data[k]?.length || 0), 0);
}

function updateStorageMeter() {
    const bar = document.getElementById('storage-meter-bar');
    const text = document.getElementById('storage-meter-text');
    const backup = document.getElementById('last-backup-text');
    if (!bar || !text) return;

    const { used, limit, percent } = getStorageUsage();
    bar.style.width = `${Math.max(percent, used ? 1.5 : 0)}%`;
    bar.classList.toggle('is-warn', percent > 80);
    text.textContent = `${(used / MB).toFixed(1)} МБ из ${Math.round(limit / MB)} МБ (${percent.toFixed(0)}%)`;

    if (backup) {
        backup.textContent = data.lastBackup
            ? `Последний бэкап: ${new Date(data.lastBackup).toLocaleString(window.mirvelLocale ? mirvelLocale() : 'ru-RU', { dateStyle: 'medium', timeStyle: 'short' })}`
            : 'Бэкап ещё не делали';
    }
}

// updateStorageMeter() вызывается после каждой перерисовки
const renderAllCore = renderAll;
renderAll = function () {
    renderAllCore();
    updateStorageMeter();
};

window.resetAllData = async () => {
    const ok = await mhConfirm('Удалить ВСЮ коллекцию, заметки и настройки?\n\nЭто действие нельзя отменить. Сначала сделайте экспорт (.json), если данные нужны.', { title: 'Удалить все данные?', okText: 'Удалить всё', danger: true });
    if (!ok) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    data = { ...structuredClone(defaults) };
    applyTheme('');
    save();
    showPage('home');
    showToast('Все данные сброшены', 'success');
};

function nudgeBackup() {
    if (countAllItems() < 10) return;
    // авто-бэкап (65-auto-backup.js) сам делает копию или напоминает; старое напоминание — только если он выключен или не загрузился
    if (window.runAutoBackup && !(data.autoBackup && data.autoBackup.on === false)) return;
    const DAY = 86400000;
    if (!data.lastBackup || Date.now() - data.lastBackup > 30 * DAY) {
        // напоминаем не чаще раза в неделю, а не при каждом открытии
        try { if (Date.now() - Number(localStorage.getItem('mirvel_nudge') || 0) < 7 * DAY) return; localStorage.setItem('mirvel_nudge', String(Date.now())); } catch (_) {}
        setTimeout(() => showToast('Давно не делали бэкап. Настройки → «Экспорт (.json)» 💾'), 1800);
    }
}

// Синхронизация между вкладками: если данные изменили в другой вкладке — подхватываем
if (window.MirvelStore) {
    MirvelStore.onExternal = (incoming) => {
        data = { ...structuredClone(defaults), ...incoming };
        document.dispatchEvent(new Event('mirvel-external'));
        updateUI();
    };
}

/* ---------- Модальные окна: Esc, клик по фону, a11y ---------- */
const MODAL_SELECTOR = '[id="modal"], [id$="-modal"]';
// окна, которые не закрываются кликом по фону (сейчас таких нет — редакторы тоже закрываются)
const NO_BACKDROP_CLOSE = [];

function openModals() {
    return [...document.querySelectorAll(MODAL_SELECTOR)].filter(m => !m.classList.contains('hidden'));
}

function setupModals() {
    document.querySelectorAll(MODAL_SELECTOR).forEach(m => {
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
    });

    let downTarget = null;
    document.addEventListener('mousedown', e => { downTarget = e.target; });
    document.addEventListener('click', e => {
        const el = e.target;
        if (el === downTarget && el.matches?.(MODAL_SELECTOR) && !NO_BACKDROP_CLOSE.includes(el.id)) {
            el.classList.add('hidden');
        }
    });
}

/* ---------- Глобальный поиск (Ctrl/⌘ + K) ---------- */
const SEARCH_SECTIONS = [
    { key: 'cds', page: 'cds', icon: '💿', label: 'CD' },
    { key: 'vinyls', page: 'vinyls', icon: '💽', label: 'Винил' },
    { key: 'games', page: 'games', icon: '🎮', label: 'Игры' },
    { key: 'stuff', page: 'stuff', icon: '📦', label: 'Вещи' },
    { key: 'wishlists', page: 'wishlists', icon: '🎁', label: 'Желаемое' }
];

const PALETTE_ACTIONS = [
    { icon: '🎲', title: 'Что послушать?', hint: 'Случайный релиз', run: () => getRandomRelease() },
    { icon: '📦', title: 'Перебрать полки', hint: 'Режим Crate Digger', run: () => openCrateDigger() },
    { icon: '💾', title: 'Скачать бэкап', hint: 'Экспорт .json', run: () => exportData() },
    { icon: '📊', title: 'Экспорт в CSV', hint: 'Таблица для Excel', run: () => exportCSV() },
    { icon: '📝', title: 'Быстрые заметки', hint: '', run: () => document.getElementById('quick-notes-modal').classList.remove('hidden') }
];

let paletteEntries = [];
let paletteIndex = 0;

/** трек релиза, чьё название содержит запрос (для поиска по трек-листу) */
function trackHit(item, q) {
    return Array.isArray(item.tracks) ? item.tracks.find(t => t && !t.sep && String(t.t || '').toLowerCase().includes(q)) : null;
}

function buildPaletteEntries(query) {
    const q = query.trim().toLowerCase();
    const entries = [];

    const pages = VALID_PAGES
        .map(p => ({ icon: '↗', title: PAGE_TITLES[p], hint: 'Перейти на страницу', group: 'Страницы', run: () => showPage(p), hay: PAGE_TITLES[p].toLowerCase() }))
        .filter(p => !q || p.hay.includes(q));
    const actions = PALETTE_ACTIONS
        .map(a => ({ ...a, group: 'Действия', hay: a.title.toLowerCase() }))
        .filter(a => !q || a.hay.includes(q));

    if (q) {
        SEARCH_SECTIONS.forEach(sec => {
            // Сохраняем порядок и лимит результатов, не просматриваем хвост после шестого совпадения.
            let found = 0;
            for (const i of data[sec.key] || []) {
                if (sec.key === 'games' && isGameHidden(i)) continue;
                const track = trackHit(i, q);
                if (!track && ![i.title, i.artist, i.platform, i.brand, i.label, i.year, i.developer]
                    .some(v => String(v ?? '').toLowerCase().includes(q))) continue;
                entries.push({
                    icon: sec.icon,
                    title: i.title || 'Без названия',
                    hint: `${sec.label}${i.artist || i.platform ? ' · ' + (i.artist || i.platform) : ''}${i.price ? ' · ' + i.price + ' ₴' : ''}${track ? ' · 🎵 ' + track.t : ''}`,
                    group: 'Коллекция',
                    run: () => jumpToItem(sec, i)
                });
                if (++found === 6) break;
            }
        });
    }
    return [...entries, ...pages, ...actions];
}

function jumpToItem(sec, item) {
    showPage(sec.page);
    const input = document.getElementById(`search-${sec.key}`);
    if (input) {
        input.value = item.title || '';
        updateUI();
    }
}

function renderPalette() {
    const box = document.getElementById('palette-results');
    const query = document.getElementById('palette-input').value;
    paletteEntries = buildPaletteEntries(query);
    paletteIndex = Math.min(paletteIndex, Math.max(0, paletteEntries.length - 1));

    if (!paletteEntries.length) {
        box.innerHTML = '<div class="palette-empty">Ничего не найдено</div>';
        return;
    }

    let lastGroup = '';
    box.innerHTML = paletteEntries.map((e, idx) => {
        const head = e.group !== lastGroup ? `<div class="palette-group">${esc(e.group)}</div>` : '';
        lastGroup = e.group;
        return `${head}<button type="button" role="option" class="palette-item${idx === paletteIndex ? ' is-selected' : ''}" data-idx="${idx}">
            <span class="p-ico" aria-hidden="true">${esc(e.icon)}</span>
            <span class="p-main"><span>${esc(e.title)}</span>${e.hint ? `<small>${esc(e.hint)}</small>` : ''}</span>
        </button>`;
    }).join('');
    box.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
}

function runPaletteEntry(idx) {
    const entry = paletteEntries[idx];
    if (!entry) return;
    closeCommandPalette();
    entry.run();
}

window.openCommandPalette = () => {
    const palette = document.getElementById('command-palette');
    const input = document.getElementById('palette-input');
    palette.classList.remove('hidden');
    input.value = '';
    paletteIndex = 0;
    renderPalette();
    input.focus();
};

function closeCommandPalette() {
    document.getElementById('command-palette').classList.add('hidden');
}

function setupPalette() {
    const palette = document.getElementById('command-palette');
    const input = document.getElementById('palette-input');
    const results = document.getElementById('palette-results');

    input.addEventListener('input', debounce(() => { paletteIndex = 0; renderPalette(); }, 80));
    results.addEventListener('click', e => {
        const btn = e.target.closest('.palette-item');
        if (btn) runPaletteEntry(Number(btn.dataset.idx));
    });
    results.addEventListener('mousemove', e => {
        const btn = e.target.closest('.palette-item');
        if (btn && Number(btn.dataset.idx) !== paletteIndex) {
            paletteIndex = Number(btn.dataset.idx);
            results.querySelectorAll('.palette-item').forEach(el => el.classList.toggle('is-selected', el === btn));
        }
    });
    palette.addEventListener('click', e => { if (e.target === palette) closeCommandPalette(); });

    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const n = paletteEntries.length;
            if (!n) return;
            paletteIndex = (paletteIndex + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
            renderPalette();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            runPaletteEntry(paletteIndex);
        }
    });
}

/* ---------- Горячие клавиши ---------- */
function isTyping(el) {
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function setupShortcuts() {
    document.addEventListener('keydown', e => {
        const palette = document.getElementById('command-palette');
        const paletteOpen = !palette.classList.contains('hidden');

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            paletteOpen ? closeCommandPalette() : openCommandPalette();
            return;
        }

        if (e.key === 'Escape') {
            if (paletteOpen) { closeCommandPalette(); return; }
            const opened = openModals();
            if (opened.length) opened[opened.length - 1].classList.add('hidden');
            else if (!e.defaultPrevented && !e.isComposing && e.target.matches?.('main > section input[type="search"][id^="search-"]') && e.target.value) {
                e.preventDefault();
                e.target.value = '';
                e.target.dispatchEvent(new Event('input', { bubbles: true }));
            }
            return;
        }

        // «/» — фокус на поиск текущей страницы
        if (e.key === '/' && !isTyping(e.target) && !paletteOpen && !openModals().length) {
            const page = VALID_PAGES.find(p => !document.getElementById(p).classList.contains('hidden'));
            const input = document.getElementById(`search-${page}`);
            if (input) { e.preventDefault(); input.focus(); input.select(); }
            else { e.preventDefault(); openCommandPalette(); }
        }
    });
}

/* ---------- Запуск ---------- */
function initApp() {
    applyTheme(data.selectedTheme || '');
    setupModals();
    setupPalette();
    setupShortcuts();

    sanitizeUnlockedAchievements();
    checkAchievements();

    const start = location.hash.slice(1);
    showPage(VALID_PAGES.includes(start) ? start : 'home', { fromHash: true });

    // кнопки «Назад/Вперёд» и ссылки вида #profile
    window.addEventListener('hashchange', () => {
        const id = location.hash.slice(1);
        if (VALID_PAGES.includes(id)) showPage(id, { fromHash: true });
    });

    nudgeBackup();
}

// Скрипты подгружает 00-storage.js (сначала читает данные из IndexedDB, потом грузит файлы по порядку)
// и в конце шлёт «mirvel-ready». Ждём его: иначе достижения, добавленные поздними файлами (игры), «забывались» при старте.
if (window.MirvelStore) {
    document.addEventListener('mirvel-ready', initApp, { once: true });
} else if (document.readyState === 'complete') {
    initApp();
} else {
    document.addEventListener('DOMContentLoaded', initApp);
}
