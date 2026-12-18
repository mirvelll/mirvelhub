
;/* 00-utils.js */
const STORAGE_KEY = 'mirvel_data';

/** Экранирование пользовательского текста для вставки в innerHTML / атрибуты */
const _ESC_TEST = /[&<>"']/;
function esc(value) {
    const str = String(value ?? '');
    // быстрый путь: в большинстве строк (в том числе в base64-обложках на десятки КБ) нечего экранировать — пять проходов по строке не нужны
    if (!_ESC_TEST.test(str)) return str;
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Разрешает только http(s)/mailto-ссылки (защита от javascript: в импортированных данных) */
function safeUrl(url) {
    const value = String(url ?? '').trim();
    if (!value) return '';
    try {
        const parsed = new URL(value, location.href);
        return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? value : '';
    } catch (e) {
        return '';
    }
}

function debounce(fn, delay = 150) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

/** Данные при запуске. Их уже прочитал 00-storage.js (IndexedDB, старые данные из localStorage переносятся автоматически).
 *  Если файл по какой-то причине не подключён — читаем localStorage, как раньше. */
function loadStoredData() {
    if (window.MirvelStore) return window.MirvelStore.boot || {};
    let raw = null;
    try {
        raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
        console.warn('[MIRVEL] Не удалось прочитать данные, делаю резервную копию:', e);
        try { localStorage.setItem(`${STORAGE_KEY}_corrupt_${Date.now()}`, raw || ''); } catch (_) {}
        return {};
    }
}

/* ---------- Фото: автоматическое сжатие ----------
   Любая картинка (хоть 4K / 20 МБ) уменьшается в браузере до нужного размера и сохраняется как JPEG.
   Размеры можно поменять здесь: max — длинная сторона в пикселях, quality — качество JPEG (0–1). */
const IMG_PRESETS = {
    cover:     { max: 480,  quality: 0.8 },   // обложки CD / винила / вещей / игр
    avatar:    { max: 480,  quality: 0.8 },   // аватар профиля
    spotlight: { max: 480,  quality: 0.8 },   // любимый артист / альбом
    banner:    { max: 1280, quality: 0.75 },  // баннер профиля (широкий)
    photo:     { max: 1100, quality: 0.66 }   // фото в галерее игры
};

function fmtBytes(n) {
    n = Number(n) || 0;
    if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} МБ`;
    return `${Math.max(1, Math.round(n / 1024))} КБ`;
}

async function decodeImageFile(file) {
    if (window.createImageBitmap) {
        try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
        try { return await createImageBitmap(file); } catch (e) {}
    }
    const url = URL.createObjectURL(file);
    try {
        return await new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = () => reject(new Error('Не удалось прочитать картинку'));
            im.src = url;
        });
    } finally { setTimeout(() => URL.revokeObjectURL(url), 3000); }
}

/** File → JPEG data-URL нужного размера. preset: имя из IMG_PRESETS или { max, quality }. */
async function compressImage(file, preset = 'cover') {
    const { max, quality } = typeof preset === 'string' ? (IMG_PRESETS[preset] || IMG_PRESETS.cover) : preset;
    const src = await decodeImageFile(file);
    const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
    if (!sw || !sh) throw new Error('Пустая картинка');

    const scale = Math.min(1, max / Math.max(sw, sh));
    const tw = Math.max(1, Math.round(sw * scale)), th = Math.max(1, Math.round(sh * scale));

    // уменьшаем ступенями (вдвое за шаг) — так 4K → 480 получается чётким, а не «лесенкой»
    let cur = src, cw = sw, ch = sh;
    while (cw / 2 >= tw && ch / 2 >= th && cw > 1 && ch > 1) {
        const nw = Math.ceil(cw / 2), nh = Math.ceil(ch / 2);
        const step = document.createElement('canvas');
        step.width = nw; step.height = nh;
        const sctx = step.getContext('2d');
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(cur, 0, 0, nw, nh);
        if (cur !== src) { cur.width = 0; cur.height = 0; }
        cur = step; cw = nw; ch = nh;
    }

    const out = document.createElement('canvas');
    out.width = tw; out.height = th;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#0d0d14';          // у PNG с прозрачностью фон станет тёмным, а не чёрным пятном
    ctx.fillRect(0, 0, tw, th);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, 0, 0, tw, th);
    const result = out.toDataURL('image/jpeg', quality);

    if (cur !== src) { cur.width = 0; cur.height = 0; }
    out.width = 0; out.height = 0;
    if (src.close) src.close();
    return result;
}

/** Единый AudioContext — браузеры ограничивают их количество (~6), раньше создавался новый на каждый звук */
function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function downloadFile(filename, content, type = 'application/json') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function todayStamp() {
    return new Date().toISOString().slice(0, 10);
}

/** I: самодельный диск без цены: не «0 ₴», в суммы и «халяву» не идёт, цену можно указать по клику */
function isNoPrice(item) {
    return !!(item && item.isCustom && !(Number(item.price) > 0) && !item.isGift && !item.priceUnknown && !item.priceBundle
        && !item.priceFree && !item.priceGift && !item.priceCode && !item.priceFamily && !item.psPlus);
}

/** Цена за час игры: цена / часы. null — если нечего считать (нет цены или часов, бесплатно, подарок, набор…) */
function perHour(item) {
    if (!item) return null;
    const p = Number(item.price) || 0, h = Number(item.hours) || 0;
    if (!(p > 0) || !(h > 0) || item.bundleId != null || item.priceFree || item.priceGift || item.priceFamily || item.priceCode || item.priceBundle || item.priceUnknown || item.psPlus) return null;
    return p / h;
}
const fmtPerHour = v => (v < 10 ? (Math.round(v * 10) / 10) : Math.round(v)) + ' ₴/ч';
/** Плашка «цена за час». where: 'card' | 'page'. Режим — data.perHourMode: 'cards' (по умолчанию) | 'page' | 'off' */
function perHourTag(item, where) {
    const mode = (typeof data !== 'undefined' && data && data.perHourMode) || 'cards';
    if (mode === 'off' || (mode === 'page' && where !== 'page')) return '';
    const v = perHour(item); if (v == null) return '';
    const cls = v <= 10 ? 'ph-good' : v <= 50 ? 'ph-mid' : 'ph-high';
    const hint = v <= 10 ? 'отлично окупилась' : v <= 50 ? 'нормально' : 'пока дорого за час';
    return `<span class="ph-chip ${cls}" title="Цена игры ÷ сыгранные часы — ${hint}">💸 ${fmtPerHour(v)}</span>`;
}

/** Подсказка «от кого» (необязательное поле priceFrom) для подарка / семьи / кода: атрибуты title для тега с ценой */
function priceTip(item) {
    if (!item || !item.priceFrom || !(item.priceGift || item.priceFamily || item.priceCode || item.priceFree)) return '';
    const who = (item.priceGift ? 'Подарок от: ' : item.priceFamily ? 'Семья — от: ' : 'От: ') + String(item.priceFrom).replace(/[<>&"']/g, '');
    // у кого указано имя — вместо системной подсказки показываем мини-профиль друга (78-social-look.js)
    return ` class="mh-friend" data-friend="${String(item.priceFrom).trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}" aria-label="${who}"`;
}

/** Кадрирование обложки (game.imgFit.sq / .bn): сдвиг и масштаб без изменения самой картинки */
window.mhFitCss = f => {
    if (!f) return '';
    const x = Math.max(0, Math.min(100, Number(f.x))), y = Math.max(0, Math.min(100, Number(f.y))), z = Math.max(1, Math.min(3, Number(f.z) || 1));
    if (!isFinite(x) || !isFinite(y)) return '';
    return `object-position:${x}% ${y}%;transform:scale(${z});transform-origin:${x}% ${y}%`;
};

/** Цена для показа: «PS Plus» (игра из подписки), «650 ₴», «~650 ₴» (примерная),
 *  «Бесплатно», «Подарок», «Семья», «Активировано кодом», «В наборе» или «Не помню» (цену не помню) */
function fmtPrice(item) {
    if (!item) return '0 ₴';
    // игра из набора (data.gameBundles): цена общая на весь набор, у игры показываем набор
    if (item.bundleId != null && typeof data !== 'undefined') {
        const b = (data.gameBundles || []).find(x => x.id === item.bundleId);
        if (b) {
            const nm = String(b.name || 'Набор').replace(/[<>&"']/g, '');
            const kinds = { free: 'Бесплатно', gift: 'Подарок', family: 'Семья', code: 'Активировано кодом' };
            if (kinds[b.kind]) return `📦 Из набора «${nm}» · ${kinds[b.kind]}`;
            if (b.unknown || !(Number(b.price) > 0)) return `📦 Из набора «${nm}»`;
            return `📦 «${nm}» · ${b.approx ? '~' : ''}${Number(b.price)} ₴ за набор`;
        }
    }
    if (item.psPlus) return 'PS Plus';
    if (item.priceFree) return 'Бесплатно';
    if (item.priceGift) return 'Подарок';
    if (item.priceCode) return 'Активировано кодом';
    if (item.priceFamily) return 'Семья';
    if (item.priceBundle) return 'В наборе';
    if (item.priceUnknown) return 'Не помню';
    const n = Number(item.price) || 0;
    if (item.isGift && !n) return 'Подарок';
    if (isNoPrice(item)) return 'самодельный';
    return `${item.priceApprox ? '~' : ''}${n} ₴`;
}

/** Список исполнителей из строки профиля. Разделители: «;», перенос строки или запятая.
 *  Известные имена с запятой внутри («Tyler, The Creator») не режутся. */
const COMMA_ARTISTS = ['Tyler, The Creator', 'Earth, Wind & Fire', 'Crosby, Stills, Nash & Young', 'Crosby, Stills & Nash', 'Emerson, Lake & Palmer', 'Florence, The Machine', 'Mike, The Situation'];
function splitArtists(str) {
    let s = String(str ?? '');
    const keep = [];
    COMMA_ARTISTS.forEach(name => {
        const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/, /g, ',\\s*'), 'gi');
        s = s.replace(re, () => { keep.push(name); return `\u0000${keep.length - 1}\u0000`; });
    });
    const sep = /[;\n]/.test(s) ? /[;\n]+/ : /,/;
    return s.split(sep)
        .map(x => x.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]).trim())
        .filter(Boolean);
}

/* Скрытые игры: у игры поле hidden = true. Пока не включён фильтр «Показывать скрытые» (33-hidden-games.js),
   такие игры не попадают в списки, счётчики, поиск и карточки для шеринга. Данные при этом остаются на месте и в бэкапе. */
window.mhShowHidden = false;
function isGameHidden(item) { return !!(item && item.hidden) && !window.mhShowHidden; }

;/* 01-state.js */
// Категории «Желаемого» (общий список: фильтр, бюджет, карточки). 'music' — диски, остальное — вещи.
const WISH_CATS = [
    { id: 'cd', ico: '💿', name: 'CD', hex: '#a855f7' },
    { id: 'vinyl', ico: '💽', name: 'Винил', hex: '#6366f1' },
    { id: 'burn', ico: '📀', name: 'Записать на CD', hex: '#22d3ee' },
    { id: 'merch', ico: '🎤', name: 'Мерч', hex: '#ec4899' },
    { id: 'clothing', ico: '👕', name: 'Одежда', hex: '#14b8a6' },
    { id: 'gear', ico: '🔌', name: 'Техника', hex: '#f59e0b' },
    { id: 'collectible', ico: '🗿', name: 'Коллекционки', hex: '#38bdf8' },
    { id: 'event', ico: '🎟', name: 'Концерты', hex: '#84cc16' },
    { id: 'book', ico: '📚', name: 'Книги', hex: '#fb923c' },
    { id: 'other', ico: '🎁', name: 'Другое', hex: '#94a3b8' }
];
const WISH_CAT_IDS = WISH_CATS.map(c => c.id);
// «Музыка» в желаемом разделена на CD и Винил. Старое значение 'music' (или пусто) определяем так: в формате написано «винил» или цена ≥ 1000 ₴ → винил, иначе CD.
const WISH_VINYL_FROM = 1000;
function wishCat(i) {
    const c = i && i.category;
    if (c && c !== 'music') return c;
    return /винил|vinyl/i.test(String((i && i.formatDetails) || '')) || (Number(i && i.price) || 0) >= WISH_VINYL_FROM ? 'vinyl' : 'cd';
}
// Приоритет покупки (поле priority — строка как раньше; старые значения продолжают работать, пустое = «без приоритета»)
const WISH_PRIOS = [
    { v: '🚨 Очень нужно', ico: '🚨', short: 'Очень нужно', hex: '#ef4444' },
    { v: '🔥 Высокий', ico: '🔥', short: 'Высокий', hex: '#f97316' },
    { v: '⚡ Средний', ico: '⚡', short: 'Средний', hex: '#eab308' },
    { v: '⏳ Низкий', ico: '⏳', short: 'Низкий', hex: '#38bdf8' },
    { v: '🤷 Не обязательно', ico: '🤷', short: 'Не обязательно', hex: '#94a3b8' }
];
function wishPrioRank(i) { const k = WISH_PRIOS.findIndex(p => p.v === (i && i.priority)); return k < 0 ? WISH_PRIOS.length : k; }
const isMusCat = c => c === 'music' || c === 'cd' || c === 'vinyl';
const defaultQuotes = [
    { id: 1, author: "Kurt Cobain", textOriginal: "Wanting to be someone else is a waste of the person you are.", textTranslation: "Желание быть кем-то другим — это растрата того, кто ты есть.", song: "" },
    { id: 2, author: "Lana Del Rey", textOriginal: "Live fast. Die young. Be wild. And have fun.", textTranslation: "Живи быстро. Умри молодым. Будь диким. И веселись.", song: "Ride" },
    { id: 3, author: "Tyler, The Creator", textOriginal: "I'm a step-by-step person.", textTranslation: "Я человек, который идет шаг за шагом.", song: "" },
    { id: 4, author: "Eminem", textOriginal: "You only get one shot, do not miss your chance to blow.", textTranslation: "У тебя есть только один шанс, не упусти возможность заявить о себе.", song: "Lose Yourself" },
    { id: 5, author: "Kanye West", textOriginal: "My greatest pain in life is that I will never be able to see myself perform live.", textTranslation: "Моя самая большая боль в жизни заключается в том, что я никогда не смогу увидеть свое собственное живое выступление.", song: "" }
];

// Default structures
const defaults = {
    cds: [],
    vinyls: [],
    games: [],
    stuff: [],
    wishlists: [],
    availableTags: [],
    name: 'Коллекционер',
    description: '',
    favoriteArtists: '',
    xp: 0,
    avatar: '',
    bannerImg: '',
    favArtist: {name:'', url:'', img:''},
    favAlbum: {name:'', url:'', img:''},
    quickNotes: [],
    selectedTheme: '',
    musicSites: [],
    unlockedAchievements: [],
    achievementDates: {},
    quotes: defaultQuotes,
    quoteLanguage: 'ru',
    currentQuoteId: 1,
    cozyAtmosphereMode: 'vinyl',
    hobbyBudget: 2500,
    sortMode: {
        cds: 'title',
        vinyls: 'title',
        stuff: 'title',
        wishlists: 'priority'
    },
    viewMode: {
        cds: 'grid',
        vinyls: 'grid'
    },
    gameViewMode: 'grid'
};

let data = { ...structuredClone(defaults), ...loadStoredData() };

// Safety Fallbacks
if (!data.stuff) data.stuff = [];
if (!Array.isArray(data.games)) data.games = [];
if (!data.sortMode) data.sortMode = { ...defaults.sortMode };
if (!data.viewMode) data.viewMode = { ...defaults.viewMode };
if (!data.gameViewMode) data.gameViewMode = 'grid';
if (!data.hobbyBudget) data.hobbyBudget = 2500;
if (!data.quotes || data.quotes.length === 0) {
    data.quotes = [...defaultQuotes];
    data.currentQuoteId = 1;
}
if (!data.cozyAtmosphereMode) data.cozyAtmosphereMode = 'vinyl';

// Принудительное очищение от исторических дублей в массиве достижений при запуске
if (data.unlockedAchievements) {
    data.unlockedAchievements = [...new Set(data.unlockedAchievements)];
} else {
    data.unlockedAchievements = [];
}

let tempTags = [];
let currentFilter = null;
let editingNoteId = null;

let audioCtx = null;
let isSoundPlaying = false;
let cozyNodes = [];

;/* 02-audio.js */
function createCrackleBuffer(ctx, density = 0.00018, crackleAmp = 0.22) {
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * 2.5;
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const dataArr = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        let rand = Math.random() * 2 - 1;
        dataArr[i] = rand * 0.008;

        if (Math.random() < density) {
            dataArr[i] += (Math.random() > 0.5 ? 1 : -1) * crackleAmp;
        }
    }
    return buffer;
}

function initCozyAudio() {
    getAudioCtx();

    stopCozyAudio();

    const mode = data.cozyAtmosphereMode || 'vinyl';

    if (mode === 'vinyl' || mode === 'vinyl_pure' || mode === 'vinyl_old') {
        const crackleSource = audioCtx.createBufferSource();
        let density = mode === 'vinyl_old' ? 0.00045 : 0.00018;
        let crackleVol = mode === 'vinyl_old' ? 0.35 : 0.22;

        crackleSource.buffer = createCrackleBuffer(audioCtx, density, crackleVol);
        crackleSource.loop = true;

        const crackleGain = audioCtx.createGain();
        const crackleFilter = audioCtx.createBiquadFilter();

        if (mode === 'vinyl_old') {
            crackleFilter.type = 'bandpass';
            crackleFilter.frequency.value = 1000;
            crackleFilter.Q.value = 1.0;
        } else {
            crackleFilter.type = 'lowpass';
            crackleFilter.frequency.value = 1200;
        }

        crackleSource.connect(crackleFilter);
        crackleFilter.connect(crackleGain);
        crackleGain.connect(audioCtx.destination);
        crackleGain.gain.setValueAtTime(mode === 'vinyl_old' ? 0.22 : 0.18, audioCtx.currentTime);

        crackleSource.start(0);
        cozyNodes.push(crackleSource);

        if (mode === 'vinyl') {
            const humOsc1 = audioCtx.createOscillator();
            humOsc1.type = 'sine';
            humOsc1.frequency.value = 50;

            const humOsc2 = audioCtx.createOscillator();
            humOsc2.type = 'sine';
            humOsc2.frequency.value = 100;

            const humGain = audioCtx.createGain();
            const humLP = audioCtx.createBiquadFilter();
            humLP.type = 'lowpass';
            humLP.frequency.value = 75;

            humOsc1.connect(humLP);
            humOsc2.connect(humLP);
            humLP.connect(humGain);
            humGain.connect(audioCtx.destination);
            humGain.gain.setValueAtTime(0.015, audioCtx.currentTime);

            humOsc1.start(0);
            humOsc2.start(0);
            cozyNodes.push(humOsc1, humOsc2);
        }

    } else if (mode === 'rain') {
        const bufferSize = audioCtx.sampleRate * 2;
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = noiseBuffer;
        noiseSource.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(450, audioCtx.currentTime);
        filter.Q.setValueAtTime(1, audioCtx.currentTime);

        const rainGain = audioCtx.createGain();
        rainGain.gain.setValueAtTime(0.25, audioCtx.currentTime);

        noiseSource.connect(filter);
        filter.connect(rainGain);
        rainGain.connect(audioCtx.destination);

        noiseSource.start(0);
        cozyNodes.push(noiseSource);

        const lfo = audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.08, audioCtx.currentTime);

        const lfoGain = audioCtx.createGain();
        lfoGain.gain.setValueAtTime(180, audioCtx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        lfo.start(0);
        cozyNodes.push(lfo);

    } else if (mode === 'space') {
        const osc1 = audioCtx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(55, audioCtx.currentTime);

        const osc2 = audioCtx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(55.4, audioCtx.currentTime);

        const osc3 = audioCtx.createOscillator();
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(110, audioCtx.currentTime);

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(90, audioCtx.currentTime);

        const spaceGain = audioCtx.createGain();
        spaceGain.gain.setValueAtTime(0.08, audioCtx.currentTime);

        osc1.connect(filter);
        osc2.connect(filter);
        osc3.connect(filter);
        filter.connect(spaceGain);
        spaceGain.connect(audioCtx.destination);

        osc1.start(0);
        osc2.start(0);
        osc3.start(0);
        cozyNodes.push(osc1, osc2, osc3);

        const sweepLfo = audioCtx.createOscillator();
        sweepLfo.type = 'sine';
        sweepLfo.frequency.setValueAtTime(0.05, audioCtx.currentTime);

        const sweepGain = audioCtx.createGain();
        sweepGain.gain.setValueAtTime(35, audioCtx.currentTime);

        sweepLfo.connect(sweepGain);
        sweepGain.connect(filter.frequency);

        sweepLfo.start(0);
        cozyNodes.push(sweepLfo);

    } else if (mode === 'tape') {
        const bufferSize = audioCtx.sampleRate * 2;
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const hissSource = audioCtx.createBufferSource();
        hissSource.buffer = noiseBuffer;
        hissSource.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(5500, audioCtx.currentTime);
        filter.Q.setValueAtTime(0.7, audioCtx.currentTime);

        const hissGain = audioCtx.createGain();
        hissGain.gain.setValueAtTime(0.04, audioCtx.currentTime);

        hissSource.connect(filter);
        filter.connect(hissGain);
        hissGain.connect(audioCtx.destination);

        hissSource.start(0);
        cozyNodes.push(hissSource);

        const flutterLfo = audioCtx.createOscillator();
        flutterLfo.type = 'sine';
        flutterLfo.frequency.setValueAtTime(6, audioCtx.currentTime);

        const flutterGain = audioCtx.createGain();
        flutterGain.gain.setValueAtTime(0.006, audioCtx.currentTime);

        flutterLfo.connect(flutterGain);
        flutterGain.connect(hissGain.gain);

        flutterLfo.start(0);
        cozyNodes.push(flutterLfo);

        const hum = audioCtx.createOscillator();
        hum.type = 'sine';
        hum.frequency.setValueAtTime(60, audioCtx.currentTime);

        const humGainNode = audioCtx.createGain();
        humGainNode.gain.setValueAtTime(0.008, audioCtx.currentTime);

        hum.connect(humGainNode);
        humGainNode.connect(audioCtx.destination);

        hum.start(0);
        cozyNodes.push(hum);
    }
}

function setAtmosphereMode(mode) {
    data.cozyAtmosphereMode = mode;
    save();
    if (isSoundPlaying) {
        initCozyAudio();
    }
    updateUI();
    showToast(`Атмосфера проигрывателя изменена: <strong>${getAtmosphereName(mode)}</strong>!`);
}

function getAtmosphereName(mode) {
    if (mode === 'vinyl') return 'Виниловый треск (+Гул) 💽';
    if (mode === 'vinyl_pure') return 'Винил (Без баса) ✨';
    if (mode === 'vinyl_old') return 'Ретро патефон (78s) 📻';
    if (mode === 'rain') return 'Летний дождь 🌧️';
    if (mode === 'space') return 'Космический гул 🌌';
    if (mode === 'tape') return 'Кассетный шум 📻';
    return 'Виниловый треск 💽';
}

function toggleCozyAtmosphere() {
    const btn = document.getElementById('cozy-turntable-deck');
    const plate = document.getElementById('turntable-vinyl-plate');
    const arm = document.getElementById('turntable-tonearm');
    const statusText = document.getElementById('mini-player-status');

    if (isSoundPlaying) {
        stopCozyAudio();
        isSoundPlaying = false;
        plate.classList.remove('spin-slow');
        arm.classList.remove('tonearm-active');
        if (statusText) statusText.innerText = 'Выключено';
        showToast("Ламповая атмосфера выключена 🔇");
    } else {
        try {
            initCozyAudio();
            isSoundPlaying = true;
            plate.classList.add('spin-slow');
            arm.classList.add('tonearm-active');
            if (statusText) statusText.innerText = getAtmosphereName(data.cozyAtmosphereMode).split(' ')[0];
            showToast(`Атмосфера «${getAtmosphereName(data.cozyAtmosphereMode)}» запущена! 🌧️🎧`);
        } catch(e) {
            console.error('AudioContext error:', e);
            showToast("Нажмите еще раз для активации звука.");
        }
    }
}

function stopCozyAudio() {
    cozyNodes.forEach(node => {
        try { node.stop(); } catch(e){}
        try { node.disconnect(); } catch(e){}
    });
    cozyNodes = [];
}

;/* 03-achievements.js */
/** Мелкие помощники для условий достижений (чтобы условие и прогресс считались одинаково). */
const AchHelpers = {
    music: d => [...(d.cds || []), ...(d.vinyls || [])],
    artistSet(d) {
        const s = new Set();
        AchHelpers.music(d).forEach(i => {
            const a = String(i.artist || '').trim().toLowerCase();
            if (a && a !== 'неизвестный исполнитель') s.add(a);
        });
        return s;
    },
    topArtistCount(d) {
        const m = new Map();
        AchHelpers.music(d).forEach(i => {
            const a = String(i.artist || '').trim().toLowerCase();
            if (a && a !== 'неизвестный исполнитель') m.set(a, (m.get(a) || 0) + 1);
        });
        return m.size ? Math.max(...m.values()) : 0;
    },
    tagged: d => [...(d.cds || []), ...(d.vinyls || []), ...(d.stuff || []), ...(d.wishlists || [])]
        .filter(i => Array.isArray(i.tags) && i.tags.length > 0).length,
    stuffCats: d => new Set((d.stuff || []).map(i => i.category).filter(c => ['clothing', 'music', 'gear', 'other'].includes(c))).size,
    ownQuotes: d => (d.quotes || []).filter(q => !(typeof defaultQuotes !== 'undefined' && defaultQuotes.some(x => x.id === q.id))).length,
    decades(d) {
        const s = new Set();
        AchHelpers.music(d).forEach(i => { const y = parseInt(i.year); if (y > 1900 && y < 2100) s.add(Math.floor(y / 10) * 10); });
        return s.size;
    }
};

const ACHIEVEMENTS_LIST = [
    {
        id: 'cd_collector',
        title: 'CD-Магнат',
        icon: '💿',
        isTiered: true,
        getVal: d => d.cds?.length || 0,
        tiers: [
            { req: 3, label: 'Lvl 1', xp: 50, desc: 'Собрать 3 CD диска в коллекции' },
            { req: 7, label: 'Lvl 2', xp: 100, desc: 'Собрать 7 CD дисков в коллекции' },
            { req: 15, label: 'Lvl 3', xp: 200, desc: 'Собрать 15 CD дисков в коллекции' },
            { req: 30, label: 'Lvl 4', xp: 350, desc: 'Собрать 30 CD дисков в коллекции' }
        ]
    },
    {
        id: 'vinyl_collector',
        title: 'Виниловый Эстет',
        icon: '💽',
        isTiered: true,
        getVal: d => d.vinyls?.length || 0,
        tiers: [
            { req: 2, label: 'Lvl 1', xp: 50, desc: 'Собрать 2 виниловые пластинки' },
            { req: 5, label: 'Lvl 2', xp: 120, desc: 'Собрать 5 виниловых пластинок' },
            { req: 10, label: 'Lvl 3', xp: 220, desc: 'Собрать 10 виниловых пластинок' },
            { req: 20, label: 'Lvl 4', xp: 380, desc: 'Собрать 20 виниловых пластинок' }
        ]
    },
    {
        id: 'stuff_collector',
        title: 'Ценитель Вещей',
        icon: '📦',
        isTiered: true,
        getVal: d => d.stuff?.length || 0,
        tiers: [
            { req: 1, label: 'Lvl 1', xp: 40, desc: 'Собрать 1 предмет мерча или техники' },
            { req: 4, label: 'Lvl 2', xp: 100, desc: 'Собрать 4 предмета мерча или девайсов' },
            { req: 10, label: 'Lvl 3', xp: 200, desc: 'Собрать 10 предметов мерча в коллекции' }
        ]
    },
    {
        id: 'rich_collector',
        title: 'Драгоценный Стек',
        icon: '💎',
        isTiered: true,
        getVal: d => [...(d.cds || []), ...(d.vinyls || []), ...(d.stuff || [])].reduce((s, i) => s + (Number(i.price) || 0), 0),
        tiers: [
            { req: 1500, label: 'Lvl 1', xp: 50, desc: 'Общая стоимость коллекции превышает 1 500 ₴' },
            { req: 5000, label: 'Lvl 2', xp: 150, desc: 'Общая стоимость коллекции превышает 5 000 ₴' },
            { req: 12000, label: 'Lvl 3', xp: 300, desc: 'Общая стоимость коллекции превышает 12 000 ₴' }
        ]
    },
    {
        id: 'music_listener',
        title: 'Аудиофил-Практик',
        icon: '🎧',
        isTiered: true,
        getVal: d => [...(d.cds || []), ...(d.vinyls || [])].reduce((acc, i) => acc + (i.playCount || 0), 0),
        tiers: [
            { req: 5, label: 'Lvl 1', xp: 40, desc: 'Запустить проигрывание релиза 5 раз' },
            { req: 20, label: 'Lvl 2', xp: 100, desc: 'Запустить проигрывание релиза 20 раз' },
            { req: 50, label: 'Lvl 3', xp: 250, desc: 'Запустить проигрывание релиза 50 раз' }
        ]
    },
    {
        id: 'merch_lord',
        title: 'Властелин Мерча',
        icon: '👕',
        isTiered: true,
        getVal: d => (d.stuff || []).filter(i => i.category === 'clothing' || i.category === 'music').length,
        tiers: [
            { req: 1, label: 'Lvl 1', xp: 40, desc: 'Добавить 1 предмет одежды или музыкального мерча' },
            { req: 3, label: 'Lvl 2', xp: 80, desc: 'Собрать 3 предмета одежды или музыкального мерча' },
            { req: 6, label: 'Lvl 3', xp: 150, desc: 'Собрать 6 предметов одежды или музыкального мерча' }
        ]
    },
    { id: 'first_item', title: 'Первая игла / Луч', desc: 'Добавьте ваш первый музыкальный релиз в коллекцию (CD или Винил)', icon: '⭐', xp: 50, cond: d => ((d.cds?.length || 0) + (d.vinyls?.length || 0)) >= 1 },
    { id: 'dream_come_true', title: 'Мечта сбылась', desc: 'Купить предмет из списка «Желаемое» (кнопка покупки в Wishlist)', icon: '🎯', xp: 100, cond: d => [...(d.cds || []), ...(d.vinyls || []), ...(d.stuff || [])].some(i => i.fromWish || i.whereBought === FROM_WISH_MARK) },
    { id: 'theme_customizer', title: 'Стиляга', desc: 'Переключите стандартную цветовую тему хаба на любую другую', icon: '🎨', xp: 30, cond: d => !!d.selectedTheme },
    { id: 'custom_cd', title: 'Особый ценитель', desc: 'Добавьте в хаб хотя бы один кастомный CD диск ✨', icon: '✨', xp: 75, cond: d => (d.cds || []).some(c => c.isCustom) },
    { id: 'free_music', title: 'Сладкая халява', desc: 'Добавьте бесплатный релиз (0 ₴) или подарок в коллекцию', icon: '🎈', xp: 50, cond: d => [...(d.cds || []), ...(d.vinyls || [])].some(i => (i.price === 0 && !i.priceUnknown && !i.priceBundle && !i.isCustom) || i.isGift) },
    { id: 'super_wish', title: 'Элитное желание', desc: 'Добавьте в Wishlist вещь стоимостью 5000 ₴ или выше', icon: '💸', xp: 100, cond: d => (d.wishlists || []).some(i => i.price >= 5000) },
    { id: 'decade_hopper', title: 'Эпоха за эпохой', desc: 'Собрать релизы как минимум из 3 разных десятилетий (например, 80-е, 90-е, 00-е)', icon: '🕰️', xp: 80, cond: d => {
        const decades = new Set();
        [...(d.cds || []), ...(d.vinyls || [])].forEach(i => {
            const y = parseInt(i.year);
            if (y && y > 1900 && y < 2100) decades.add(Math.floor(y / 10) * 10);
        });
        return decades.size >= 3;
    }},
    { id: 'rating_critic', title: 'Строгий критик', desc: 'Поставить оценку 5 звёзд как минимум 5 вашим релизам', icon: '🌟', xp: 60, cond: d => [...(d.cds || []), ...(d.vinyls || [])].filter(i => (i.rating || 0) === 5).length >= 5 },
    { id: 'budget_master', title: 'Инвестор в хобби', desc: 'Настроить планировщик бюджета в Wishlist на сумму более 5000 ₴', icon: '📈', xp: 40, cond: d => (d.hobbyBudget || 0) > 5000 },
    { id: 'social_collector', title: 'Цифровой меломан', desc: 'Добавить ссылки на маркетплейсы/источники (URL) как минимум к 3 релизам или желаниям', icon: '🌐', xp: 50, cond: d => [...(d.cds || []), ...(d.vinyls || []), ...(d.stuff || []), ...(d.wishlists || [])].filter(i => (i.url || '').trim().length > 0).length >= 3 },
    { id: 'high_fidelity', title: 'Hi-Fi Аудиофил', desc: 'Добавить хотя бы одно устройство в категорию аудиотехники/девайсов (gear)', icon: '🔌', xp: 60, cond: d => (d.stuff || []).some(i => i.category === 'gear') },

    /* ================= НОВЫЕ ДОСТИЖЕНИЯ (v2) ================= */
    // ---- Музыка ----
    { id: 'both_formats', title: 'Два формата', desc: 'Иметь в коллекции хотя бы 1 CD и 1 виниловую пластинку', icon: '🔀', xp: 40,
      prog: d => [Math.min(1, (d.cds || []).length) + Math.min(1, (d.vinyls || []).length), 2],
      cond: d => (d.cds || []).length >= 1 && (d.vinyls || []).length >= 1 },
    { id: 'artist_fan', title: 'Преданный фанат', desc: 'Собрать 5 релизов одного исполнителя', icon: '🎤', xp: 70,
      prog: d => [AchHelpers.topArtistCount(d), 5], cond: d => AchHelpers.topArtistCount(d) >= 5 },
    { id: 'diverse_artists', title: 'Всеядный слушатель', desc: 'Собрать релизы 10 разных исполнителей', icon: '🌍', xp: 70,
      prog: d => [AchHelpers.artistSet(d).size, 10], cond: d => AchHelpers.artistSet(d).size >= 10 },
    { id: 'rare_vintage', title: 'Старая школа', desc: 'Добавить релиз, выпущенный до 1980 года', icon: '📻', xp: 60,
      cond: d => AchHelpers.music(d).some(i => { const y = parseInt(i.year); return y > 1900 && y < 1980; }) },
    { id: 'gift_receiver', title: 'Подарок судьбы', desc: 'Получить 3 релиза в подарок (отметка «Подарок» в карточке)', icon: '🎁', xp: 50,
      prog: d => [AchHelpers.music(d).filter(i => i.isGift).length, 3], cond: d => AchHelpers.music(d).filter(i => i.isGift).length >= 3 },
    { id: 'tag_master', title: 'Мастер тегов', desc: 'Проставить теги минимум у 5 предметов', icon: '🏷️', xp: 40,
      prog: d => [AchHelpers.tagged(d), 5], cond: d => AchHelpers.tagged(d) >= 5 },
    { id: 'top_lot', title: 'Королевский лот', desc: 'Иметь в коллекции релиз стоимостью от 3 000 ₴', icon: '👑', xp: 80,
      cond: d => AchHelpers.music(d).some(i => (Number(i.price) || 0) >= 3000) },
    { id: 'worn_record', title: 'Заезженная пластинка', desc: 'Поставить релизу 5★ и прослушать его 10 раз', icon: '🔥', xp: 90, secret: true,
      hint: 'Любимый релиз заслуживает много прослушиваний…',
      cond: d => AchHelpers.music(d).some(i => (i.rating || 0) === 5 && (i.playCount || 0) >= 10) },

    // ---- Коллекция ----
    { id: 'archive_keeper', title: 'Хранитель Архива', icon: '🗄️', isTiered: true,
      getVal: d => (d.cds || []).length + (d.vinyls || []).length + (d.stuff || []).length + (d.games || []).length,
      tiers: [
        { req: 10, label: 'Lvl 1', xp: 40, desc: 'Собрать 10 предметов в хабе (музыка, вещи и игры вместе)' },
        { req: 25, label: 'Lvl 2', xp: 80, desc: 'Собрать 25 предметов в хабе (музыка, вещи и игры вместе)' },
        { req: 50, label: 'Lvl 3', xp: 150, desc: 'Собрать 50 предметов в хабе (музыка, вещи и игры вместе)' },
        { req: 100, label: 'Lvl 4', xp: 260, desc: 'Собрать 100 предметов в хабе (музыка, вещи и игры вместе)' },
        { req: 250, label: 'Lvl 5', xp: 450, desc: 'Собрать 250 предметов в хабе (музыка, вещи и игры вместе)' }
      ] },
    { id: 'wish_dreamer', title: 'Мечтатель', icon: '🌠', isTiered: true, getVal: d => (d.wishlists || []).length,
      tiers: [
        { req: 3, label: 'Lvl 1', xp: 30, desc: 'Добавить 3 вещи в «Желаемое»' },
        { req: 10, label: 'Lvl 2', xp: 70, desc: 'Добавить 10 вещей в «Желаемое»' },
        { req: 25, label: 'Lvl 3', xp: 140, desc: 'Добавить 25 вещей в «Желаемое»' }
      ] },
    { id: 'stuff_variety', title: 'Всего понемногу', desc: 'Иметь вещи во всех трёх категориях: мерч, техника и «другое»', icon: '🧩', xp: 60,
      prog: d => [AchHelpers.stuffCats(d), 3], cond: d => AchHelpers.stuffCats(d) >= 3 },
    { id: 'note_keeper', title: 'Блокнот коллекционера', icon: '📝', isTiered: true, getVal: d => (d.quickNotes || []).length,
      tiers: [
        { req: 1, label: 'Lvl 1', xp: 20, desc: 'Создать первую быструю заметку' },
        { req: 5, label: 'Lvl 2', xp: 50, desc: 'Создать 5 быстрых заметок' },
        { req: 15, label: 'Lvl 3', xp: 100, desc: 'Создать 15 быстрых заметок' }
      ] },
    { id: 'quote_collector', title: 'Цитатник', desc: 'Добавить 3 собственные цитаты', icon: '💬', xp: 40,
      prog: d => [AchHelpers.ownQuotes(d), 3], cond: d => AchHelpers.ownQuotes(d) >= 3 },

    // ---- Игры ----
    { id: 'hours_played', title: 'Часы за экраном', icon: '⏱️', isTiered: true,
      getVal: d => Math.floor((d.games || []).reduce((s, g) => s + (Number(g.hours) || 0), 0)),
      tiers: [
        { req: 25, label: 'Lvl 1', xp: 40, desc: 'Наиграть 25 часов в играх из коллекции' },
        { req: 100, label: 'Lvl 2', xp: 100, desc: 'Наиграть 100 часов в играх из коллекции' },
        { req: 300, label: 'Lvl 3', xp: 220, desc: 'Наиграть 300 часов в играх из коллекции' },
        { req: 1000, label: 'Lvl 4', xp: 400, desc: 'Наиграть 1000 часов в играх из коллекции' }
      ] },
    { id: 'dlc_collector', title: 'Охотник за DLC', icon: '🧩', isTiered: true,
      getVal: d => (d.games || []).reduce((s, g) => s + (Array.isArray(g.dlcs) ? g.dlcs.filter(x => x && x.owned).length : 0), 0),
      tiers: [
        { req: 1, label: 'Lvl 1', xp: 40, desc: 'Иметь 1 дополнение (DLC) к играм' },
        { req: 5, label: 'Lvl 2', xp: 100, desc: 'Иметь 5 дополнений (DLC) к играм' },
        { req: 15, label: 'Lvl 3', xp: 220, desc: 'Иметь 15 дополнений (DLC) к играм' }
      ] },
    { id: 'digital_native', title: 'Цифровой житель', desc: 'Иметь 5 цифровых игр', icon: '☁️', xp: 40,
      prog: d => [(d.games || []).filter(g => g.digital).length, 5], cond: d => (d.games || []).filter(g => g.digital).length >= 5 },
    { id: 'physical_fan', title: 'Любитель дисков', desc: 'Иметь 5 физических игр (диск или картридж)', icon: '📀', xp: 40,
      prog: d => [(d.games || []).filter(g => !g.digital).length, 5], cond: d => (d.games || []).filter(g => !g.digital).length >= 5 },
    { id: 'edition_collector', title: 'Коллекционное издание', desc: 'Иметь 3 игры с особым изданием (поле «Издание»)', icon: '🏆', xp: 60,
      prog: d => [(d.games || []).filter(g => String(g.edition || '').trim()).length, 3], cond: d => (d.games || []).filter(g => String(g.edition || '').trim()).length >= 3 },
    { id: 'game_critic', title: 'Игровой критик', desc: 'Поставить 5★ трём играм', icon: '🧐', xp: 50,
      prog: d => [(d.games || []).filter(g => (g.rating || 0) === 5).length, 3], cond: d => (d.games || []).filter(g => (g.rating || 0) === 5).length >= 3 },
    { id: 'online_player', title: 'Онлайн-боец', desc: 'Отметить игру как имеющую онлайн-режим', icon: '🛰️', xp: 30,
      cond: d => (d.games || []).some(g => g.hasOnline || g.status === 'online') },
    { id: 'bundle_buyer', title: 'Выгодный набор', desc: 'Добавить набор игр (бандл) с общей ценой', icon: '🛍️', xp: 50,
      cond: d => (d.gameBundles || []).length >= 1 },

    // ---- Хаб ----
    { id: 'level_up', title: 'Прокачка', icon: '⚡', isTiered: true, getVal: d => Math.floor((Number(d.xp) || 0) / 500) + 1,
      tiers: [
        { req: 3, label: 'Lvl 1', xp: 50, desc: 'Достичь 3 уровня коллекционера' },
        { req: 5, label: 'Lvl 2', xp: 100, desc: 'Достичь 5 уровня коллекционера' },
        { req: 10, label: 'Lvl 3', xp: 200, desc: 'Достичь 10 уровня коллекционера' },
        { req: 20, label: 'Lvl 4', xp: 400, desc: 'Достичь 20 уровня коллекционера' }
      ] },
    { id: 'veteran', title: 'Стаж', icon: '📅', isTiered: true,
      getVal: d => d.since ? Math.max(0, Math.floor((Date.now() - Number(d.since)) / 864e5)) : 0,
      tiers: [
        { req: 7, label: 'Lvl 1', xp: 30, desc: 'Пользоваться хабом 7 дней' },
        { req: 30, label: 'Lvl 2', xp: 80, desc: 'Пользоваться хабом 30 дней' },
        { req: 100, label: 'Lvl 3', xp: 160, desc: 'Пользоваться хабом 100 дней' },
        { req: 365, label: 'Lvl 4', xp: 300, desc: 'Пользоваться хабом целый год' }
      ] },
    { id: 'backup_hero', title: 'Страховка', desc: 'Сделать резервную копию (экспорт в .json)', icon: '🛟', xp: 40, cond: d => !!d.lastBackup },
    { id: 'profile_set', title: 'Визитка', desc: 'Указать своё имя и описание в профиле', icon: '🪪', xp: 40,
      cond: d => !!(d.name && d.name !== 'Коллекционер' && String(d.description || '').trim()) },
    { id: 'avatar_set', title: 'Лицо хаба', desc: 'Загрузить аватар и баннер профиля', icon: '🖼️', xp: 50, cond: d => !!(d.avatar && d.bannerImg) },
    { id: 'fav_set', title: 'Любимчики', desc: 'Выбрать любимого исполнителя и любимый альбом', icon: '❤️', xp: 40,
      cond: d => !!((d.favArtist?.name && d.favAlbum?.name) || (d.spotlights || []).length >= 2) },
    { id: 'tier_maker', title: 'Тир-мейкер', desc: 'Создать свой первый тир-лист', icon: '🏅', xp: 60, cond: d => (d.tierLists || []).length >= 1 },

    // ---- Секретные ----
    { id: 'night_owl', title: 'Ночная сова', desc: 'Зайти в хаб глубокой ночью (с 00:00 до 05:00)', icon: '🦉', xp: 50, secret: true,
      hint: 'Некоторые коллекционеры не спят по ночам…', cond: () => new Date().getHours() < 5 },

    // ---- Платина: открывается, когда получено всё остальное ----
    { id: 'platinum_hub', title: 'ПЛАТИНА ХАБА', desc: 'Получить абсолютно все достижения хаба', icon: '💠', xp: 500, meta: 'platinum',
      cond: () => false }

];


const defaultSites = [
    { id: 1, name: 'Discogs', url: 'https://www.discogs.com', emoji: '💿' },
    { id: 2, name: 'Bandcamp', url: 'https://www.bandcamp.com', emoji: '🎸' },
    { id: 3, name: 'eBay', url: 'https://www.ebay.com', emoji: '📦' },
    { id: 4, name: 'MusicStack', url: 'https://www.musicstack.com', emoji: '🛒' }
];
if (!data.musicSites || data.musicSites.length === 0) {
    data.musicSites = [...defaultSites];
}

function playUnlockSound() {
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        osc.frequency.setValueAtTime(1046.50, now + 0.24);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

        osc.start(now);
        osc.stop(now + 0.5);
    } catch (e) { console.error('AudioContext error:', e); }
}

function playLevelUpSound() {
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(261.63, now);
        osc.frequency.setValueAtTime(329.63, now + 0.1);
        osc.frequency.setValueAtTime(392.00, now + 0.2);
        osc.frequency.setValueAtTime(523.25, now + 0.3);
        osc.frequency.setValueAtTime(659.25, now + 0.4);
        osc.frequency.setValueAtTime(783.99, now + 0.5);
        osc.frequency.setValueAtTime(1046.50, now + 0.6);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

        osc.start(now);
        osc.stop(now + 1.2);
    } catch (e) { console.error(e); }
}


/* ---------- Категории, редкость, прогресс ---------- */
const ACH_CATS = [
    { id: 'all', label: 'Все', icon: '🏆' },
    { id: 'music', label: 'Музыка', icon: '🎧' },
    { id: 'collection', label: 'Коллекция', icon: '📦' },
    { id: 'games', label: 'Игры', icon: '🎮' },
    { id: 'hub', label: 'Хаб', icon: '⚙️' },
    { id: 'secret', label: 'Секретные', icon: '🕵️' }
];
const ACH_CAT = {
    music: ['cd_collector', 'vinyl_collector', 'music_listener', 'first_item', 'free_music', 'decade_hopper', 'rating_critic', 'custom_cd',
            'both_formats', 'artist_fan', 'diverse_artists', 'rare_vintage', 'gift_receiver', 'tag_master', 'top_lot'],
    collection: ['stuff_collector', 'rich_collector', 'merch_lord', 'high_fidelity', 'super_wish', 'social_collector',
                 'archive_keeper', 'wish_dreamer', 'stuff_variety', 'dream_come_true'],
    games: ['game_shelf', 'game_finisher', 'trophy_hunter', 'platform_hopper', 'photo_archivist', 'cib_keeper',
            'hours_played', 'dlc_collector', 'digital_native', 'physical_fan', 'edition_collector', 'game_critic', 'online_player', 'bundle_buyer'],
    hub: ['theme_customizer', 'budget_master', 'note_keeper', 'quote_collector', 'level_up', 'veteran', 'backup_hero', 'profile_set', 'avatar_set', 'fav_set', 'tier_maker']
};
const achCatOf = ach => {
    if (ach.meta) return 'platinum';
    if (ach.secret) return 'secret';
    for (const k in ACH_CAT) if (ACH_CAT[k].includes(ach.id)) return k;
    return 'hub';
};
// достижения, которые имеют смысл только при включённом скробблинге (подсчёте прослушиваний)
const ACH_SCROBBLE_ONLY = new Set(['music_listener', 'worn_record']);
const isAchVisible = ach => data.showScrobble || !ACH_SCROBBLE_ONLY.has(ach.id);
const visibleAchievements = () => ACHIEVEMENTS_LIST.filter(isAchVisible);

// прогресс для обычных достижений, у которых он считается (иначе — просто «есть/нет»)
const ACH_PROG = {
    rating_critic: d => [AchHelpers.music(d).filter(i => (i.rating || 0) === 5).length, 5],
    decade_hopper: d => [AchHelpers.decades(d), 3],
    social_collector: d => [[...(d.cds || []), ...(d.vinyls || []), ...(d.stuff || []), ...(d.wishlists || [])].filter(i => (i.url || '').trim().length > 0).length, 3],
    platform_hopper: d => [new Set((d.games || []).map(g => g.platform).filter(Boolean)).size, 4],
    photo_archivist: d => [(d.games || []).reduce((n, g) => n + (Array.isArray(g.photos) ? g.photos.length : 0), 0), 5],
    cib_keeper: d => [(d.games || []).filter(g => !g.digital && g.parts && g.parts.box && g.parts.disc && g.parts.manual).length, 3]
};

const ACH_RARITY = {
    common: 'Обычное', uncommon: 'Необычное', rare: 'Редкое', epic: 'Эпическое', legendary: 'Легендарное', platinum: 'Платина'
};
const achRarityByXp = xp => xp < 50 ? 'common' : xp < 100 ? 'uncommon' : xp < 200 ? 'rare' : xp < 350 ? 'epic' : 'legendary';
const achRarity = ach => ach.meta === 'platinum' ? 'platinum'
    : achRarityByXp(ach.isTiered ? Math.max(...ach.tiers.map(t => t.xp)) : ach.xp);

const achLevel = xp => Math.floor((Number(xp) || 0) / 500) + 1;
const isAchFullyUnlocked = (ach, set) => ach.isTiered ? set.has(`${ach.id}_${ach.tiers.length - 1}`) : set.has(ach.id);

/** Состояние одного достижения для отрисовки: done / progress / locked + числа прогресса. */
function achState(ach, set) {
    const clamp = n => Math.max(0, Math.min(100, n));
    if (ach.meta === 'platinum') {
        const others = visibleAchievements().filter(a => !a.meta);
        const got = others.filter(a => isAchFullyUnlocked(a, set)).length;
        const done = set.has(ach.id);
        return { kind: 'static', done, cur: done ? others.length : got, target: others.length, pct: done ? 100 : clamp(got / Math.max(1, others.length) * 100),
                 state: done ? 'done' : (got > 0 ? 'progress' : 'locked') };
    }
    if (ach.isTiered) {
        const val = Number(ach.getVal(data)) || 0;
        let active = -1;
        ach.tiers.forEach((t, i) => { if (set.has(`${ach.id}_${i}`)) active = i; });
        const maxed = active === ach.tiers.length - 1;
        const next = maxed ? null : ach.tiers[active + 1];
        return { kind: 'tiered', val, active, maxed, next,
                 cur: maxed ? ach.tiers[active].req : val, target: maxed ? ach.tiers[active].req : next.req,
                 pct: maxed ? 100 : clamp(val / next.req * 100),
                 state: maxed ? 'done' : (active >= 0 || val > 0 ? 'progress' : 'locked') };
    }
    const open = set.has(ach.id);
    const pf = ach.prog || ACH_PROG[ach.id];
    let cur = null, target = null, pct = open ? 100 : 0;
    if (pf) {
        try { const r = pf(data); target = r[1]; cur = Math.min(Number(r[0]) || 0, target); if (!open) pct = clamp(cur / target * 100); } catch (_) {}
    }
    return { kind: 'static', done: open, cur, target, pct, state: open ? 'done' : (pct > 0 ? 'progress' : 'locked') };
}

/** Сводка для счётчиков: считаются только видимые достижения (раньше скрытый «Аудиофил-Практик» ломал «38 / 23»). */
function getAchievementStats() {
    const set = new Set(data.unlockedAchievements || []);
    const vis = visibleAchievements();
    let total = 0, count = 0, xpEarned = 0, xpTotal = 0;
    vis.forEach(ach => {
        const tiers = ach.isTiered ? ach.tiers.map((t, i) => ({ id: `${ach.id}_${i}`, xp: t.xp })) : [{ id: ach.id, xp: ach.xp }];
        tiers.forEach(t => { total++; xpTotal += t.xp; if (set.has(t.id)) { count++; xpEarned += t.xp; } });
    });
    return { total, count, xpEarned, xpTotal, percent: total ? Math.min(100, Math.round(count / total * 100)) : 0 };
}

function getTotalAchievementsCount() { return getAchievementStats().total; }

function getValidAchievementIDs() {
    const valid = new Set();
    ACHIEVEMENTS_LIST.forEach(ach => {
        if (ach.isTiered) {
            ach.tiers.forEach((tier, idx) => {
                valid.add(`${ach.id}_${idx}`);
            });
        } else {
            valid.add(ach.id);
        }
    });
    return valid;
}

function sanitizeUnlockedAchievements() {
    if (!data.unlockedAchievements) data.unlockedAchievements = [];
    const valid = getValidAchievementIDs();
    // Отбрасываем ID, которых нет в текущей версии Achievements List
    data.unlockedAchievements = data.unlockedAchievements.filter(id => valid.has(id));
    // Исключаем дубликаты
    data.unlockedAchievements = [...new Set(data.unlockedAchievements)];
}

/* ---------- Награды за действия (единая таблица: аудит считает ровно то, что начисляется) ---------- */
const XP_RULES = {
    ITEM: 25,            // новый CD / винил / вещь (форма, быстрое добавление, массовый ввод)
    WISH_PURCHASE: 150,  // покупка из «Желаемого» (вместо награды за новый предмет)
    PLAY: 10,            // прослушивание релиза
    GAME_FINISHED: 100   // игра пройдена (один раз на игру)
};
const FROM_WISH_MARK = 'Перенос из Желаемого'; // так подписывались покупки до появления флага fromWish

/** Пересчёт опыта «с нуля» по текущим данным хаба. Возвращает итог и разбивку по источникам. */
function computeAuditedXP() {
    const unlocked = new Set(data.unlockedAchievements || []);
    let achievements = 0;
    ACHIEVEMENTS_LIST.forEach(ach => {
        if (ach.isTiered) ach.tiers.forEach((tier, idx) => { if (unlocked.has(`${ach.id}_${idx}`)) achievements += tier.xp; });
        else if (unlocked.has(ach.id)) achievements += ach.xp;
    });

    const music = [...(data.cds || []), ...(data.vinyls || [])];
    const plays = music.reduce((n, i) => n + (Number(i.playCount) || 0), 0) * XP_RULES.PLAY;

    let items = 0;
    [...music, ...(data.stuff || [])].forEach(i => {
        items += (i.fromWish || i.whereBought === FROM_WISH_MARK) ? XP_RULES.WISH_PURCHASE : XP_RULES.ITEM;
    });

    const games = (data.games || []).filter(g => g.xpFinished || g.status === 'completed').length * XP_RULES.GAME_FINISHED;

    return { total: achievements + plays + items + games, achievements, plays, items, games };
}

window.auditAndSyncXP = () => {
    const oldXP = Number(data.xp) || 0;
    const oldAch = (data.unlockedAchievements || []).length;

    // 1–2. чистим устаревшие ID, затем повторяем «пересчёт XP → проверка достижений», пока что-то открывается:
    //      часть достижений зависит от самого опыта/уровня, поэтому одного прохода мало (иначе они открывались бы со 2-го нажатия).
    //      XP всегда считается заново из текущего состояния, а не «добавлением» — дублей начислений не бывает.
    sanitizeUnlockedAchievements();
    let r = computeAuditedXP();
    for (let pass = 0; pass < 6; pass++) {
        data.xp = r.total;
        const before = (data.unlockedAchievements || []).length;
        checkAchievements();
        sanitizeUnlockedAchievements();
        r = computeAuditedXP();
        if ((data.unlockedAchievements || []).length === before) break;
    }
    data.xp = r.total;
    const newAch = data.unlockedAchievements.length - oldAch;

    // 3. сохраняем напрямую (save() снова запускал бы проверку достижений поверх уже посчитанного)
    persistData();
    updateUI();

    const lvl = Math.floor(r.total / 500) + 1;
    const diff = r.total - oldXP;
    const diffText = diff === 0 ? 'без изменений' : `${diff > 0 ? '+' : ''}${diff} XP`;
    showToast(`🔄 Синхронизировано: <strong>${r.total} XP</strong> (${diffText}), уровень <strong>${lvl}</strong>` +
        (newAch > 0 ? `<br>🏆 Открыто достижений: <strong>${newAch}</strong>` : ''));
};

function addXP(amount, reason) {
    if (!amount || amount <= 0) return;
    const oldLvl = achLevel(data.xp);
    data.xp = (data.xp || 0) + amount;
    const newLvl = achLevel(data.xp);

    if (newLvl > oldLvl) {
        playLevelUpSound();
        showToast(`🎉 <strong>УРОВЕНЬ ПОВЫШЕН!</strong> Теперь вы на <strong>${newLvl} уровне</strong>! 🚀`);
    } else if (reason) {
        showToast(`✨ Получено <strong>+${amount} XP</strong> (${reason})`);
    }
    save();
}

/* ---------- Проверка и выдача ---------- */
let isCheckingAchievements = false;
function checkAchievements() {
    if (isCheckingAchievements) return;
    isCheckingAchievements = true;
    try {
        sanitizeUnlockedAchievements();
        if (!data.achievementDates || typeof data.achievementDates !== 'object') data.achievementDates = {};
        const unlocked = data.unlockedAchievements;
        const lvlBefore = achLevel(data.xp);
        const fresh = [];

        const grant = (id, ach, xp, title, tierLabel) => {
            unlocked.push(id);
            data.achievementDates[id] = Date.now();
            data.xp = (data.xp || 0) + xp;
            fresh.push({ ach, xp, title, tierLabel, icon: ach.icon, rarity: ach.meta ? 'platinum' : achRarityByXp(xp), platinum: ach.meta === 'platinum' });
        };

        // несколько проходов: награда за один уровень («Прокачка» зависит от XP) может открыть следующий
        for (let pass = 0; pass < 4; pass++) {
            const before = unlocked.length;
            ACHIEVEMENTS_LIST.forEach(ach => {
                if (ach.meta) return;
                try {
                    if (ach.isTiered) {
                        const val = Number(ach.getVal(data)) || 0;
                        ach.tiers.forEach((tier, idx) => {
                            const tid = `${ach.id}_${idx}`;
                            if (!unlocked.includes(tid) && val >= tier.req) grant(tid, ach, tier.xp, ach.title, `${idx + 1} / ${ach.tiers.length}`);
                        });
                    } else if (!unlocked.includes(ach.id) && ach.cond(data)) {
                        grant(ach.id, ach, ach.xp, ach.title, '');
                    }
                } catch (e) { console.warn('[achievements]', ach.id, e); }
            });
            if (unlocked.length === before) break;
        }

        // Платина — когда получено всё остальное (скрытые без скробблинга не требуются)
        const plat = ACHIEVEMENTS_LIST.find(a => a.meta === 'platinum');
        if (plat && !unlocked.includes(plat.id)) {
            const need = visibleAchievements().filter(a => !a.meta);
            const set = new Set(unlocked);
            if (need.length && need.every(a => isAchFullyUnlocked(a, set))) grant(plat.id, plat, plat.xp, plat.title, '');
        }

        if (fresh.length) {
            const normal = fresh.filter(f => !f.platinum);
            const gold = fresh.filter(f => f.platinum);
            playUnlockSound();
            if (normal.length <= 3) normal.forEach(showAchievementPopup);
            else showAchievementPopup({ summary: true, count: normal.length, xp: normal.reduce((s, f) => s + f.xp, 0), icon: '🏆', rarity: 'epic' });
            gold.forEach(showAchievementPopup);
            if (gold.length) setTimeout(playLevelUpSound, 500);
            const lvlAfter = achLevel(data.xp);
            if (lvlAfter > lvlBefore) {
                setTimeout(playLevelUpSound, gold.length ? 1400 : 300);
                showToast(`🎉 <strong>УРОВЕНЬ ПОВЫШЕН!</strong> Теперь вы на <strong>${lvlAfter} уровне</strong>! 🚀`);
            }
            // сохраняем сразу: при запуске приложения проверка идёт без save(), и награды иначе выдавались бы повторно
            try { if (typeof persistData === 'function') persistData(); } catch (_) {}
        }
    } finally {
        sanitizeUnlockedAchievements();
        isCheckingAchievements = false;
    }
}

/* ---------- Всплывающая карточка «Достижение получено» ---------- */
const achPop = { queue: [], busy: false };
function showAchievementPopup(o) {
    achPop.queue.push(o);
    if (!achPop.busy) achPopNext();
}
function achPopNext() {
    const o = achPop.queue.shift();
    if (!o) { achPop.busy = false; return; }
    achPop.busy = true;
    let host = document.getElementById('ach-pop-host');
    if (!host) { host = document.createElement('div'); host.id = 'ach-pop-host'; document.body.appendChild(host); }
    const el = document.createElement('div');
    el.className = `ach-pop rar-${o.rarity || 'common'}${o.platinum ? ' is-platinum' : ''}`;
    el.setAttribute('role', 'status');
    const head = o.platinum ? '💠 Платина получена!' : (o.summary ? '🏆 Новые достижения' : 'Достижение получено');
    const title = o.summary ? `Открыто достижений: ${o.count}` : esc(o.title);
    const sub = o.summary ? '' : (o.tierLabel ? `Уровень ${o.tierLabel}` : ACH_RARITY[o.rarity] || '');
    el.innerHTML = `<div class="ach-pop-medal">${o.icon || '🏆'}</div>
        <div class="ach-pop-body">
            <div class="ach-pop-head">${head}</div>
            <div class="ach-pop-title">${title}</div>
            <div class="ach-pop-sub">${sub ? `<span>${sub}</span>` : ''}<b>+${o.xp} XP</b></div>
        </div>`;
    host.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
    let done = false;
    const close = () => {
        if (done) return; done = true;
        el.classList.remove('is-in'); el.classList.add('is-out');
        setTimeout(() => { el.remove(); achPopNext(); }, 380);
    };
    el.addEventListener('click', () => { try { showPage('achievements'); } catch (_) {} close(); });
    setTimeout(close, o.platinum ? 7000 : 4200);
}

/* ---------- Страница «Достижения» ---------- */
window.achUI = window.achUI || { cat: 'all', status: 'all' };
window.setAchFilter = (kind, val) => { window.achUI[kind] = val; renderAchievementsPage(); };

function achDateText(id) {
    const ts = data.achievementDates && data.achievementDates[id];
    if (!ts) return '';
    try { return new Date(ts).toLocaleDateString(window.mirvelLocale ? mirvelLocale() : 'ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (_) { return ''; }
}

function achCardHTML(ach, set) {
    const st = achState(ach, set);
    const rar = achRarity(ach);
    const secretLocked = ach.secret && !st.done;
    const icon = secretLocked ? '❓' : ach.icon;
    const title = secretLocked ? 'Секретное достижение' : ach.title;

    let desc, xpText, dateId;
    if (st.kind === 'tiered') {
        desc = secretLocked ? '' : (st.maxed ? 'Все уровни этого испытания успешно выполнены!' : `Текущая цель: ${st.next.desc}`);
        xpText = st.maxed ? ach.tiers.reduce((s, t) => s + t.xp, 0) : st.next.xp;
        dateId = st.active >= 0 ? `${ach.id}_${st.active}` : '';
    } else {
        desc = secretLocked ? (ach.hint || 'Условие скрыто. Продолжайте пользоваться хабом…') : ach.desc;
        xpText = ach.xp;
        dateId = ach.id;
    }

    let pips = '';
    if (st.kind === 'tiered') {
        pips = '<div class="ach-pips">' + ach.tiers.map((t, i) => `<i class="${i <= st.active ? 'on' : ''}"></i>`).join('') + '</div>';
    }

    let bar = '';
    if (!secretLocked && (st.kind === 'tiered' || (st.target != null && !st.done))) {
        const txt = st.kind === 'tiered' && st.maxed ? 'Максимум!' : `${st.cur} / ${st.target}`;
        bar = `<div class="ach-prog"><div class="ach-prog-row"><span>Прогресс</span><b>${txt}</b></div><div class="ach-bar"><i style="width:${st.pct}%"></i></div></div>`;
    }

    const badge = st.kind === 'tiered'
        ? (st.maxed ? '<span class="ach-tag is-max">👑 МАКС</span>' : `<span class="ach-tag">${st.active + 1} / ${ach.tiers.length} Ур.</span>`)
        : (st.done ? '<span class="ach-tag is-done">✓ Получено</span>' : '');
    const date = st.state !== 'locked' || st.done ? achDateText(dateId) : '';

    return `<div class="ach-card rar-${rar} is-${st.state}${secretLocked ? ' is-secret' : ''}">
        <div class="ach-medal">${icon}</div>
        <div class="ach-main">
            <div class="ach-top"><h4 class="ach-title">${esc(title)}</h4>${badge}</div>
            ${pips}
            <p class="ach-desc">${esc(desc)}</p>
            ${bar}
            <div class="ach-foot"><span class="ach-rar">${ACH_RARITY[rar]}</span><span class="ach-xp">+${xpText} XP</span>${date ? `<span class="ach-date">${date}</span>` : ''}</div>
        </div>
    </div>`;
}

function renderAchievementsPage() {
    if (document.getElementById('achievements')?.classList.contains('hidden')) return;
    const grid = document.getElementById('achievements-grid');
    if (!grid) return;
    sanitizeUnlockedAchievements();
    const set = new Set(data.unlockedAchievements || []);
    const stats = getAchievementStats();

    const txt = document.getElementById('achievements-progress-text');
    const bar = document.getElementById('achievements-progress-bar');
    if (txt) txt.innerText = `${stats.count} / ${stats.total} (${stats.percent}%)`;
    if (bar) bar.style.width = `${stats.percent}%`;

    const vis = visibleAchievements();
    const items = vis.filter(a => !a.meta).map(a => ({ a, st: achState(a, set), cat: achCatOf(a) }));
    const plat = vis.find(a => a.meta === 'platinum');

    /* --- сводка: платина + «почти у цели» --- */
    const sum = document.getElementById('achievements-summary');
    if (sum) {
        let html = '';
        if (plat) {
            const ps = achState(plat, set);
            html += `<div class="ach-plat ${ps.done ? 'is-done' : ''}">
                <div class="ach-plat-medal">${plat.icon}</div>
                <div class="ach-plat-main">
                    <div class="ach-plat-title">${ps.done ? 'Платина хаба получена!' : 'Платина хаба'}</div>
                    <p>${ps.done ? `Вы открыли абсолютно все достижения. Легенда! ${achDateText(plat.id)}` : 'Откройте все достижения хаба — и получите главный трофей (+500 XP).'}</p>
                    <div class="ach-bar"><i style="width:${ps.pct}%"></i></div>
                    <div class="ach-plat-count">${ps.done ? '100%' : `${ps.cur} / ${ps.target}`}</div>
                </div>
            </div>`;
        }
        const near = items.filter(x => x.st.state === 'progress' && x.st.target != null && x.st.pct >= 40).sort((x, y) => y.st.pct - x.st.pct).slice(0, 3);
        html += `<div class="ach-stats">
            <div class="ach-stat"><b>${stats.xpEarned}</b><span>XP за достижения</span></div>
            <div class="ach-stat"><b>${items.filter(x => x.st.done).length}</b><span>Полностью выполнено</span></div>
            <div class="ach-stat"><b>${items.filter(x => x.st.state === 'progress').length}</b><span>В процессе</span></div>
        </div>`;
        if (near.length) {
            html += `<div class="ach-near"><div class="ach-near-title">🎯 Почти у цели</div>` + near.map(x => {
                const t = x.a.title;
                return `<div class="ach-near-item"><span class="ach-near-ico">${x.a.icon}</span><div><div class="ach-near-name">${esc(t)}</div>
                    <div class="ach-bar"><i style="width:${x.st.pct}%"></i></div></div><b>${x.st.cur} / ${x.st.target}</b></div>`;
            }).join('') + `</div>`;
        }
        sum.innerHTML = html;
    }

    /* --- фильтры --- */
    const flt = document.getElementById('achievements-filters');
    const ui = window.achUI;
    if (flt) {
        const cnt = id => items.filter(x => id === 'all' || x.cat === id).length;
        const catChips = ACH_CATS.map(c => `<button type="button" class="ach-chip${ui.cat === c.id ? ' is-on' : ''}" onclick="setAchFilter('cat','${c.id}')">${c.icon} ${c.label} <em>${cnt(c.id)}</em></button>`).join('');
        const STATUSES = [['all', 'Все'], ['done', 'Получены'], ['progress', 'В процессе'], ['locked', 'Закрыты']];
        const stChips = STATUSES.map(([id, l]) => `<button type="button" class="ach-chip is-sm${ui.status === id ? ' is-on' : ''}" onclick="setAchFilter('status','${id}')">${l}</button>`).join('');
        flt.innerHTML = `<div class="ach-chips">${catChips}</div><div class="ach-chips">${stChips}</div>`;
    }

    /* --- сетка --- */
    const order = ACH_CATS.map(c => c.id);
    const shown = items
        .filter(x => (ui.cat === 'all' || x.cat === ui.cat) && (ui.status === 'all' || x.st.state === ui.status))
        .sort((x, y) => order.indexOf(x.cat) - order.indexOf(y.cat));
    grid.innerHTML = shown.length
        ? shown.map(x => achCardHTML(x.a, set)).join('')
        : '<div class="ach-empty">Здесь пока пусто — попробуйте другой фильтр 🔎</div>';
}
