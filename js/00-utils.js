/* =========================================================
   MIRVEL HUB — утилиты (загружается первым)
   ========================================================= */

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
