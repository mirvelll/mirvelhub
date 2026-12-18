
;/* 13-extras.js */
try {
(() => {
    /* ---------- Быстрое добавление ---------- */
    const QA_TYPES = [
        { id: 'auto', label: 'Авто', icon: '✨' },
        { id: 'cds', label: 'CD', icon: '💿' },
        { id: 'vinyls', label: 'Винил', icon: '💽' },
        { id: 'games', label: 'Игра', icon: '🎮' },
        { id: 'stuff', label: 'Вещь', icon: '📦' },
        { id: 'wishlists', label: 'Желаемое', icon: '🎁' }
    ];
    const ICON = Object.fromEntries(QA_TYPES.map(t => [t.id, t.icon]));
    const W = src => new RegExp(`(?<![\\p{L}\\d])(?:${src})(?![\\p{L}\\d])`, 'iu');
    const VINYL = W('2?lp|vinyl|винил\\p{L}*|пластинк\\p{L}*');
    const CD = W('cd|сд|компакт\\p{L}*');
    // [шаблон, название, надёжно ли определять в режиме «Авто»] — «ds», «gb», «gba», «dc» слишком похожи на обычные слова
    const PLATFORMS = [
        [W('ps ?1|psx|playstation ?1'), 'PlayStation 1', 1], [W('ps ?2|playstation ?2'), 'PlayStation 2', 1],
        [W('ps ?3|playstation ?3'), 'PlayStation 3', 1], [W('ps ?4|playstation ?4'), 'PlayStation 4', 1],
        [W('ps ?5|playstation ?5'), 'PlayStation 5', 1], [W('psp'), 'PSP', 1], [W('ps ?vita|vita'), 'PS Vita', 1],
        [W('android|андроид|apk'), 'Android', 1], [W('ios|iphone|ipad|айфон|app ?store'), 'iOS', 1],
        [W('battle\\.?net|бнет|blizzard'), 'Battle.net', 1], [W('ea ?app|origin'), 'EA App', 1],
        [W('ubisoft(?: connect)?|uplay'), 'Ubisoft Connect', 1], [W('rockstar(?: launcher)?'), 'Rockstar Launcher', 1],
        [W('itch\\.?io'), 'itch.io', 1], [W('xbox ?app|xbox ?pc|microsoft ?store|game ?pass ?pc'), 'Xbox App', 1],
        [W('xbox ?360'), 'Xbox 360', 1], [W('xbox ?one'), 'Xbox One', 1], [W('xbox ?series'), 'Xbox Series', 1], [W('xbox'), 'Xbox', 1],
        [W('gc|gamecube'), 'Nintendo GameCube', 1], [W('wii ?u'), 'Nintendo Wii U', 1], [W('wii'), 'Nintendo Wii', 1],
        [W('switch ?2'), 'Nintendo Switch 2', 1], [W('switch'), 'Nintendo Switch', 1],
        [W('3ds'), 'Nintendo 3DS', 1], [W('ds'), 'Nintendo DS', 0], [W('n64|nintendo ?64'), 'Nintendo 64', 1], [W('snes'), 'SNES', 1],
        [W('gba'), 'Game Boy Advance', 0], [W('gb'), 'Game Boy', 0],
        [W('dreamcast'), 'Sega Dreamcast', 1], [W('dc'), 'Sega Dreamcast', 0], [W('mega ?drive|genesis'), 'Sega Mega Drive', 1], [W('saturn'), 'Sega Saturn', 1],
        [W('steam'), 'Steam', 1], [W('epic( games)?'), 'Epic Games', 0], [W('gog'), 'GOG', 1],
        [W('pc'), 'PC CD/DVD', 1]
    ];
    const REGION_RE = W('region ?free|ntsc-?j|ntsc-?u|ntsc|pal');
    const REGION_MAP = { pal: 'PAL', ntscu: 'NTSC-U', ntscj: 'NTSC-J', ntsc: 'NTSC', regionfree: 'Region Free' };
    const DIGITAL_RE = W('digital|цифр\\p{L}*|eshop|psn');
    const DIGITAL_PLATFORMS = ['Steam', 'Epic Games', 'GOG', 'Battle.net', 'EA App', 'Ubisoft Connect', 'Xbox App', 'Rockstar Launcher', 'itch.io', 'iOS', 'Android'];
    const NO_REGION = ['Steam'];                       // у Steam региона нет — поле «Регион» не показываем и в игру не пишем
    const PS_RE = /playstation|^ps\d?\b|\bpsp\b|vita/i;
    /* Что можно написать вместо цены (в конце строки): бесплатно, подарок, код, не помню, в наборе, PS Plus */
    const KIND_WORDS = {
        free: 'бесплатно|free',
        gift: 'подарок|подарил\\p{L}*|подарен\\p{L}*|gift',
        family: 'семья|семейн\\p{L}*|в\\s+семье|family(?:\\s+sharing)?|шеринг|аккаунт\\s+друга|у\\s+друга',
        code: 'активирован\\p{L}*(?:\\s+(?:по\\s+)?код\\p{L}*)?|по\\s+коду|кодом|activated(?:\\s+by)?\\s+code|redeemed',
        unknown: 'не\\s+помню',
        bundle: 'в\\s+наборе|в\\s+бандле|bundle',
        psplus: 'ps\\s*plus|psplus'
    };
    /* Статус и «кооператив» — тоже можно написать в конце строки (только в режиме «Игра») */
    const STATUS_WORDS = {
        skipped: 'не\\s+в\\s+планах',
        completed: 'пройден\\p{L}*|прошёл|прошел|completed|beaten',
        playing: 'играю|в\\s+процессе|playing',
        backlog: 'в\\s+планах|бэклог|backlog',
        unfinished: 'недопройден\\p{L}*|не\\s+доигра\\p{L}*|unfinished',
        dropped: 'заброшен\\p{L}*|бросил\\p{L}*|dropped',
        online: 'онлайн(?:[\\s-]игра)?|online',
        sandbox: 'песочниц\\p{L}*|sandbox',
        app: 'приложение'
    };
    /* Колонка очереди прохождения: «сначала / потом / когда-нибудь» в конце строки */
    const TIER_WORDS = { first: 'сначала|в\\s+первую\\s+очередь', later: 'потом|позже', someday: 'когда-?нибудь|на\\s+потом' };
    const COOP_WORD = 'коп|коопер\\p{L}*|co-?op';
    const SEP = '(?:\\s*[,;|]\\s*|\\s+)';
    const KIND_END = Object.fromEntries(Object.entries(KIND_WORDS).map(([k, src]) => [k, new RegExp(`${SEP}(?:${src})\\s*$`, 'iu')]));
    const STATUS_END = Object.fromEntries(Object.entries(STATUS_WORDS).map(([k, src]) => [k, new RegExp(`${SEP}(?:${src})\\s*$`, 'iu')]));
    const TIER_END = Object.fromEntries(Object.entries(TIER_WORDS).map(([k, src]) => [k, new RegExp(`${SEP}(?:${src})\\s*$`, 'iu')]));
    const COOP_END = new RegExp(`${SEP}(?:${COOP_WORD})\\s*$`, 'iu');
    /* часы: «2.1 часа», «10 ч», «5h», «сыграно 3.5», «2 часа сыграно» — любые дроби, не только .5 */
    const HOURS_END = new RegExp(`${SEP}(?:(?:сыграно|наиграно)\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(?:ч(?![\\p{L}\\d])|час\\p{L}*|h(?![\\p{L}\\d])|hrs?(?![\\p{L}\\d])|hours?(?![\\p{L}\\d]))(?:\\s*(?:сыграно|наиграно))?\\s*$`, 'iu');
    const HOURS_WORD_END = new RegExp(`${SEP}(?:сыграно|наиграно)\\s*(\\d+(?:[.,]\\d+)?)\\s*$`, 'iu');
    /* «16/17» (получено/всего), по желанию со словом «ачивки / трофеи / достижения» перед числом. Даты вроде 12/05/2024 не трогаем */
    const TROPHY_RE = /(?:(?:ачивк\p{L}*|трофе\p{L}*|достижен\p{L}*|achievements?|trophies)\s*[:\-]?\s*)?(?<![\d\/.])(\d{1,4})\s*\/\s*(\d{1,4})(?![\d\/])(?:\s*(?:ачивк\p{L}*|трофе\p{L}*|достижен\p{L}*|achievements?|trophies))?/iu;
    const PLATINUM_RE = W('платин\\p{L}*|platinum|100%\\s*ачивок');
    /* Набор: строка «Набор: Название платформа, цена», ниже — игры набора по одной в строке, пустая строка завершает набор */
    const BUNDLE_RE = /^\s*(?:набор|пак|бандл|комплект|сет|bundle|pack)\s*[:：]\s*(.+?)\s*$/iu;
    const BULLET_RE = /^\s*(?:[-–—•*+]|\d{1,2}[.)])\s+/;
    const SET_KINDS = ['free', 'gift', 'family', 'code'];     // как получен весь набор (вместо цены)
    const SET_KIND_LABEL = { free: '🆓 Бесплатно', gift: '🎁 Подарок', family: '👨‍👩‍👧 Семья', code: '🔑 Кодом' };
    const setPriceText = b => b.kind ? SET_KIND_LABEL[b.kind] : b.unknown ? 'цена неизвестна' : `${b.approx ? '~' : ''}${b.price} ₴`;
    const KIND_OPTIONS = [['', 'Из текста строки'], ['free', '🆓 Бесплатно'], ['gift', '🎁 Подарок'], ['family', '👨‍👩‍👧 Семья'], ['code', '🔑 Активировано кодом'], ['unknown', 'Не помню'], ['bundle', 'В наборе']];
    const kindFlags = p => ({ priceFree: p.kind === 'free', priceGift: p.kind === 'gift', priceFamily: p.kind === 'family', priceCode: p.kind === 'code', priceUnknown: p.kind === 'unknown', priceBundle: p.kind === 'bundle', psPlus: p.kind === 'psplus' });
    const GAME_STATUSES = [['', 'Без статуса'], ['backlog', '🗓️ В планах'], ['playing', '▶ В процессе'], ['unfinished', '⏸ Недопройдено'], ['completed', '✔ Пройдено'],
        ['online', '🌐 Онлайн-игра'], ['sandbox', '🏖 Песочница'], ['dropped', '⏸ Заброшено'], ['skipped', '💤 Не в планах'], ['app', '🧩 Приложение']];
    const STATUS_LABEL = Object.fromEntries(GAME_STATUSES);
    const REGIONS = ['PAL', 'NTSC-U', 'NTSC-J', 'NTSC', 'Region Free'];
    const CONDITIONS = ['M', 'NM', 'VG+', 'VG', 'G+', 'G', 'F', 'P'];
    const PRIORITIES = [['', 'Без приоритета'], ['🚨 Очень нужно', '🚨 Очень нужно'], ['🔥 Высокий', '🔥 Высокий'], ['⚡ Средний', '⚡ Средний'], ['⏳ Низкий', '⏳ Низкий'], ['🤷 Не обязательно', '🤷 Не обязательно']];
    const HELP = {
        auto: 'Одна строка — одна позиция: «Исполнитель - Название, цена». «Авто» — это не ИИ, а простой разбор текста прямо в браузере, поэтому работает без интернета и на GitHub Pages. Слова LP, винил, PS2, Switch сами определяют тип. Год — в скобках: (1991). Цена: «650», «~650» (примерная), «бесплатно», «подарок», «не помню», «в наборе».',
        games: 'Одна строка — одна игра: «Название платформа (год), цена». Платформа, регион и «digital» читаются из текста: «Silent Hill 2 ps2 PAL (2001), 900». Что не указано в строке — берётся из полей выше. Цена: «900», «~900» (примерная). Вместо цены можно написать «бесплатно», «подарок», «семья», «активировано кодом», «не помню» или «в наборе». Часы: «2.1 часа», «10 ч». Ачивки: «16/17» (получено/всего) или «платина». Набор: строка «Набор: Сталкер Трилогия steam, 95», под ней игры набора по одной в строке, пустая строка — конец набора. Цена набора считается один раз; если цены не помнишь — просто не пиши её.',
        other: 'Одна строка — одна позиция: «Исполнитель - Название, цена». Год — в скобках: (1991). Цена: «650», «~650» (примерная), «бесплатно», «подарок», «не помню», «в наборе».'
    };
    /* Памятка для режима «Игра»: показывается в окне (её удобно скринить и отправлять ИИ) и копируется текстом одной кнопкой */
    const CHEAT = {
        title: 'Формат списка игр',
        intro: 'Одна строка — одна игра. Всё, что не указано в строке, берётся из полей выше.',
        pattern: 'Название платформа регион (год), цена, часы, ачивки, статус, коп',
        plats: [
            ['PlayStation', 'ps1 (psx), ps2, ps3, ps4, ps5, psp, vita'],
            ['Xbox', 'xbox, xbox 360, xbox one, xbox series, xbox app (xbox pc, microsoft store)'],
            ['Nintendo', 'switch, switch 2, wii, wii u, gc, ds, 3ds, n64, snes, gb, gba'],
            ['Sega', 'dreamcast, mega drive, saturn'],
            ['ПК', 'pc (диск), steam, epic, gog, battle.net, ea app, ubisoft, rockstar, itch.io'],
            ['Телефон', 'android (андроид), ios (iphone, айфон)']
        ],
        rows: [
            ['Регион', 'PAL, NTSC-U, NTSC-J, NTSC, region free (у Steam и телефона региона нет)'],
            ['Год', 'в скобках: (2001)'],
            ['Цена', '900 или ~900 (примерная). Вместо цены: бесплатно, подарок, семья, активировано кодом, не помню, в наборе, ps plus'],
            ['Часы', '2.1 часа, 10 ч, 5h'],
            ['Ачивки', '16/17 (получено/всего) или платина'],
            ['Статус', 'в конце строки: пройдено, играю, в планах, недопройдено, заброшено, онлайн, песочница, не в планах, приложение'],
            ['Кооператив', 'в конце строки: коп (или coop)'],
            ['Очередь', 'в конце строки, колонка очереди прохождения: сначала, потом, когда-нибудь (не писать, если не сказано)'],
            ['Digital', 'слово digital / цифровая (для Steam, Epic, GOG, телефона и т.п. ставится само)']
        ],
        set: 'Набор: строка «Набор: Сталкер Трилогия steam, 95», под ней игры набора по одной в строке, пустая строка — конец набора. Цена набора считается один раз; если цену не помнишь — не пиши её.',
        examples: 'Silent Hill 2 ps2 PAL (2001), 900\nHades steam, бесплатно, 2.1 ч, 16/17, пройдено\nGenshin Impact android, бесплатно, онлайн\nIt Takes Two ps5, ~1200, коп, в планах, сначала\n\nНабор: Сталкер Трилогия steam, 95\nS.T.A.L.K.E.R.: Shadow of Chernobyl\nS.T.A.L.K.E.R.: Call of Pripyat'
    };
    const cheatText = () => [
        'Преврати мой список игр в строки такого формата. Ответь только строками, без нумерации, markdown и пояснений.',
        CHEAT.intro, 'Шаблон: ' + CHEAT.pattern,
        'Платформы (пиши одним из этих слов): ' + CHEAT.plats.map(([n, v]) => n + ': ' + v).join('; ') + '.',
        ...CHEAT.rows.map(([n, v]) => n + ': ' + v + '.'),
        CHEAT.set, 'Примеры:\n' + CHEAT.examples
    ].join('\n');
    const CHEAT_KEY = 'mh_qa_cheat_open';
    const cheatOpen = () => { try { return localStorage.getItem(CHEAT_KEY) === '1'; } catch (_) { return false; } };   // по умолчанию свёрнута — занимает меньше места
    const cheatHTML = () => `<div class="qa-cheat${cheatOpen() ? '' : ' is-collapsed'}">
        <div class="qa-cheat-h"><button type="button" class="qa-fold" id="qa-fold" aria-expanded="${cheatOpen()}" title="Свернуть / развернуть памятку"><span class="qa-arr" aria-hidden="true">▾</span><b>📋 ${esc(CHEAT.title)}</b></button><button type="button" id="qa-copy-help" class="qa-copy">Скопировать для ИИ</button></div>
        <div class="qa-cheat-body"><p>${esc(CHEAT.intro)}</p>
        <p class="qa-pattern">${esc(CHEAT.pattern)}</p>
        <dl><dt>Платформа</dt><dd>${CHEAT.plats.map(([n, v]) => `<span class="qa-pl"><i>${esc(n)}</i> ${esc(v)}</span>`).join('')}<span class="qa-pl">не нашлось → «Другое» (или то, что выбрано в поле выше)</span></dd>
        ${CHEAT.rows.map(([n, v]) => `<dt>${esc(n)}</dt><dd>${esc(v)}</dd>`).join('')}
        <dt>Набор</dt><dd>${esc(CHEAT.set)}</dd></dl>
        <pre class="qa-ex">${esc(CHEAT.examples)}</pre></div></div>`;
    const HOLDER = {
        auto: 'Nirvana - Nevermind, 650\nKendrick Lamar - GNX LP, 1800\nSilent Hill 2 ps2, 900',
        games: 'Silent Hill 2 ps2 PAL (2001), 900, 12/48\nZelda: Tears of the Kingdom switch, ~1800\nHades steam, бесплатно, 2.1 ч, 16/17\nPortal 2 steam, семья, 51/51\n\nНабор: Сталкер Трилогия steam, 95\nS.T.A.L.K.E.R.: Shadow of Chernobyl\nS.T.A.L.K.E.R.: Clear Sky\nS.T.A.L.K.E.R.: Call of Pripyat',
        other: 'Nirvana - Nevermind, 650\nRadiohead - OK Computer (1997), ~900\nPink Floyd - The Wall, подарок'
    };
    const OPTS_KEY = 'mirvel_qa_opts';
    // поля над строками: запоминаем только то, что обычно не меняется (платформа, регион, состояние)
    const qaOpts = { platform: '', region: '', condition: 'NM', status: '', digital: false, priority: '', kind: '' };
    try { const o = JSON.parse(localStorage.getItem(OPTS_KEY) || '{}'); ['platform', 'region', 'condition'].forEach(k => { if (typeof o[k] === 'string') qaOpts[k] = o[k]; }); } catch (e) {}
    const saveOpts = () => { try { localStorage.setItem(OPTS_KEY, JSON.stringify({ platform: qaOpts.platform, region: qaOpts.region, condition: qaOpts.condition })); } catch (e) {} };
    const SHOP_KEY = 'mirvel_qa_shop';
    let qaMode = 'auto';
    let lastAdded = [], lastBundles = [], lastXp = 0;

    function parseLine(raw, mode, isSetName) {
        let s = raw.trim();
        if (!s) return null;
        let url = '', price = 0, year = '', approx = false, kind = '', region = '', digital = false, hours = 0, hadPrice = false, status = '', coop = false, tier = '';
        s = s.replace(/https?:\/\/\S+/i, m => { url = m; return ' '; });

        /* ачивки / трофеи: «16/17», «ачивки 16/17», «трофеи 3/50», «платина» — в любом месте строки (только для игр) */
        let trophy = '', trophyDone = 0, trophyTotal = 0;
        if (mode === 'auto' || mode === 'games') {
            const tm = s.match(TROPHY_RE);
            if (tm) {
                trophyDone = parseInt(tm[1], 10); trophyTotal = parseInt(tm[2], 10);
                trophy = trophyTotal > 0 && trophyDone >= trophyTotal ? 'full' : 'some';
                s = s.replace(tm[0], ' ');
            } else if (PLATINUM_RE.test(s)) {
                trophy = 'full';
                s = s.replace(PLATINUM_RE, ' ');
            }
            // после вырезания не должно остаться «висячих» запятых — иначе цена и пометки в конце строки не распознаются
            if (trophy) s = s.replace(/\s*[,;|]\s*(?:[,;|]\s*)+/g, ', ').replace(/[\s,;|]+$/, '');
        }

        const takePrice = re => {
            const m = s.match(re);
            if (!m) return false;
            approx = !!m[1];   // «~650» / «≈650»
            price = parseFloat(m[2].replace(/\s/g, '').replace(',', '.')) || 0;
            hadPrice = true;
            s = s.slice(0, m.index);
            return true;
        };
        // с конца строки по одной снимаем «хвосты» в любом порядке: пометка (бесплатно / подарок / код / не помню / в наборе), часы, цена
        for (let guard = 0; guard < 8; guard++) {
            let hit = false;
            if (!kind) {
                for (const k in KIND_END) {
                    const m = s.match(KIND_END[k]);
                    if (m) { kind = k; s = s.slice(0, m.index); hit = true; break; }
                }
            }
            if (hit) continue;
            if (mode === 'games') {
                if (!status) for (const k in STATUS_END) { const m = s.match(STATUS_END[k]); if (m) { status = k; s = s.slice(0, m.index); hit = true; break; } }
                if (!hit && !tier) for (const k in TIER_END) { const m = s.match(TIER_END[k]); if (m) { tier = k; s = s.slice(0, m.index); hit = true; break; } }
                if (!hit && !coop) { const m = s.match(COOP_END); if (m) { coop = true; s = s.slice(0, m.index); hit = true; } }
            }
            if (hit) continue;
            if (!hours && (mode === 'auto' || mode === 'games')) {
                const m = s.match(HOURS_END) || s.match(HOURS_WORD_END);
                if (m) { hours = parseFloat(m[1].replace(',', '.')) || 0; s = s.slice(0, m.index); continue; }
            }
            if (!hadPrice && (
                takePrice(/\s*[,;|]\s*([~≈])?\s*(\d[\d ]*(?:[.,]\d+)?)\s*(?:₴|грн\.?|uah)?\s*$/i) ||
                takePrice(/\s+([~≈])?\s*(\d[\d ]*(?:[.,]\d+)?)\s*(?:₴|грн\.?|uah)\s*$/i))) continue;
            break;
        }
        if (kind) { price = 0; approx = false; }

        const ym = s.match(/\((\d{4})\)/);
        if (ym && +ym[1] > 1900 && +ym[1] < 2100) { year = +ym[1]; s = s.replace(ym[0], ' '); }

        let type = mode, platform = '';
        if (mode === 'auto' || mode === 'games') {
            let found = false;
            if (isSetName) {   // название набора: платформа убирается, только если стоит в конце («… steam»); «PS4 игры» остаётся названием
                for (const [re, name] of PLATFORMS) {
                    const endRe = new RegExp(`(?:${re.source})\\s*$`, re.flags);
                    if (endRe.test(s)) { platform = name; s = s.replace(endRe, ' '); found = true; break; }
                }
                if (!found) for (const [re, name] of PLATFORMS) { if (re.test(s)) { platform = name; found = true; break; } }
            }
            if (!found) for (const [re, name, sure] of PLATFORMS) {
                if (mode === 'auto' && !sure) continue;
                if (re.test(s)) { platform = name; s = s.replace(re, ' '); if (mode === 'auto') type = 'games'; break; }
            }
        }
        if (type === 'games') {
            const rm = s.match(REGION_RE);
            if (rm) { region = REGION_MAP[rm[0].toLowerCase().replace(/[\s-]/g, '')] || ''; s = s.replace(rm[0], ' '); }
            if (DIGITAL_RE.test(s)) { digital = true; s = s.replace(DIGITAL_RE, ' '); }
        }
        if (type === 'auto') type = VINYL.test(s) ? 'vinyls' : 'cds';
        const vinylHint = VINYL.test(s);
        if (type === 'vinyls') s = s.replace(VINYL, ' ');
        if (type === 'cds') s = s.replace(CD, ' ');

        s = s.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;|\-–—]+|[\s,;|\-–—]+$/g, '').trim();

        let artist = '', title = s;
        if (['cds', 'vinyls', 'wishlists'].includes(type)) {
            const m = s.match(/\s[-–—]\s/);
            if (m) { artist = s.slice(0, m.index).trim(); title = s.slice(m.index + m[0].length).trim(); }
        }
        if (!title) return { error: true, raw };

        let category = type === 'wishlists' ? (vinylHint ? 'vinyl' : 'cd') : 'music';
        if (type === 'stuff') {
            const low = raw.toLowerCase();
            category = /худи|футболк|свитшот|кепк|куртк|толстовк|шапк|hoodie|shirt/.test(low) ? 'clothing'
                : /наушник|плеер|проигрыват|колонк|кабел|усилит|turntable|headphone|speaker/.test(low) ? 'gear' : 'other';
        }
        return { type, title, artist, price, year, url, platform, category, vinylHint, approx, kind, hadPrice, hours, region, digital, trophy, trophyDone, trophyTotal, status, coop, tier };
    }

    const isDuplicate = p => (data[p.type] || []).some(x =>
        (x.title || '').toLowerCase() === p.title.toLowerCase() && (x.artist || '').toLowerCase() === (p.artist || '').toLowerCase() &&
        (p.type !== 'games' || x.platform === p.platform));   // одна игра на разных платформах — не дубль

    const todayISO = () => new Date().toISOString().slice(0, 10);

    function makeItem(p, i, shop) {
        const id = Date.now() + i;
        if (p.type === 'games') {
            const g = { id, platform: p.platform || 'Другое', region: p.region || '', title: p.title, developer: '', publisher: '', year: p.year,
                price: p.price, condition: '', edition: '', url: p.url || '', rating: 0, digital: !!p.digital, img: '',
                priceApprox: !!p.approx, ...kindFlags(p) };
            if (p.hours) g.hours = p.hours;
            if (p.coop) g.coop = true;
            if (p.tier) { g.queueTier = p.tier; g.queueOrder = Date.now() + i; }     // в конец колонки очереди
            if (p.trophy) { g.trophy = p.trophy; g.trophyDone = p.trophyDone || 0; g.trophyTotal = p.trophyTotal || 0; }
            if (p.status) {
                g.status = p.status;
                if (p.status === 'playing') g.startedAt = todayISO();
                if (p.status === 'completed') { g.startedAt = g.finishedAt = todayISO(); g.xpFinished = true; }   // как при смене статуса вручную: +100 XP один раз
            }
            return g;
        }
        return {
            id, category: p.category, title: p.title, artist: p.artist, price: p.price, whereBought: shop, year: p.year,
            label: '', condition: p.condition || 'NM',
            formatDetails: p.type === 'vinyls' || p.vinylHint ? 'Виниловая пластинка' : p.type === 'cds' ? 'CD диск' : '',
            size: '', style: '', brand: '', priority: p.priority || '', url: p.url, isGift: p.type !== 'wishlists' && p.kind === 'gift', isCustom: false, rating: 0,
            priceApprox: !!p.approx, priceFree: p.kind === 'free', priceUnknown: p.kind === 'unknown', priceBundle: p.kind === 'bundle', priceCode: p.kind === 'code',
            playCount: 0, lastPlayed: '', tags: [], img: '', imgPos: 'center', note: ''
        };
    }

    /* Строки → позиции; то, чего нет в строке, берём из полей над ней (только в режиме «Игра»).
       Строка «Набор: …» открывает набор: следующие строки до пустой — его игры (цена у них общая, на набор). */
    function parseAll() {
        const useOpts = qaMode === 'games';
        const canBundle = qaMode === 'games' || qaMode === 'auto';
        const out = [];
        let cur = null;
        document.getElementById('qa-text').value.split('\n').forEach(rawLine => {
            if (!rawLine.trim()) { cur = null; return; }
            const hm = canBundle ? rawLine.match(BUNDLE_RE) : null;
            if (hm) {
                const h = parseLine(hm[1], 'games', true);
                if (!h || h.error) { out.push({ error: true, raw: rawLine }); cur = null; return; }
                let kind = h.kind || (!h.hadPrice && useOpts ? qaOpts.kind : '');
                if (!SET_KINDS.includes(kind)) kind = '';
                cur = { isBundle: true, type: 'bundle', title: h.title, platform: h.platform, price: kind ? 0 : h.price,
                        approx: !!h.approx && !kind, kind, unknown: !kind && !(h.price > 0) };
                out.push(cur);
                return;
            }
            const line = cur ? rawLine.replace(BULLET_RE, '') : rawLine;
            const p = parseLine(line, cur ? 'games' : qaMode);
            if (!p) return;
            if (!p.error && cur) p.bundle = cur;
            out.push(p);
        });
        return out.map(p => {
            if (p.error || p.isBundle) return p;
            if (p.type === 'games') {
                if (!p.platform && p.bundle && p.bundle.platform) p.platform = p.bundle.platform;   // платформа набора
                if (!p.platform) p.platform = (useOpts && qaOpts.platform) || 'Другое';
                if (useOpts) { p.region = p.region || qaOpts.region; p.status = p.status || qaOpts.status; }
                if (NO_REGION.includes(p.platform)) p.region = '';                       // Steam: региона нет
                if (useOpts && qaOpts.kind && !p.kind && !p.hadPrice) p.kind = qaOpts.kind;   // «Цена / как получена» из полей выше
                if (p.kind === 'psplus' && !PS_RE.test(p.platform)) p.kind = '';             // «PS Plus» — только для PlayStation
                p.digital = p.digital || DIGITAL_PLATFORMS.includes(p.platform) || (useOpts && qaOpts.digital);
                if (p.bundle) { p.price = 0; p.approx = false; p.kind = ''; }                // цену игры задаёт набор
            } else if (p.type === 'cds' || p.type === 'vinyls') p.condition = qaOpts.condition || 'NM';
            else if (p.type === 'wishlists') p.priority = qaOpts.priority;
            return p;
        });
    }

    /* Поля над строками — зависят от выбранного типа */
    function selectHTML(id, label, options, value) {
        return `<label class="block min-w-0"><span class="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-1">${label}</span>
            <select id="${id}" class="w-full bg-[#0d0d14] p-2.5 rounded-xl border border-white/10 text-white text-sm">${options.map(([v, t]) =>
                `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    }
    function renderOpts() {
        const box = document.getElementById('qa-opts');
        let html = '';
        if (qaMode === 'games') {
            const plats = [...document.getElementById('game-platform').options].map(o => o.value);
            html = selectHTML('qa-o-platform', 'Платформа', [['', 'Из текста строки (иначе «Другое»)'], ...plats.map(n => [n, n])], qaOpts.platform) +
                selectHTML('qa-o-status', 'Статус', GAME_STATUSES, qaOpts.status) +
                (NO_REGION.includes(qaOpts.platform) ? '' : selectHTML('qa-o-region', 'Регион', [['', 'Не указан'], ...REGIONS.map(r => [r, r])], qaOpts.region)) +
                selectHTML('qa-o-kind', 'Цена / как получена', KIND_OPTIONS, qaOpts.kind) +
                `<label class="flex items-center gap-2 text-sm text-gray-300 self-end pb-2.5 cursor-pointer"><input type="checkbox" id="qa-o-digital" class="accent-purple-500"${qaOpts.digital ? ' checked' : ''}> ☁️ Цифровые (не диск)</label>`;
        } else if (qaMode === 'cds' || qaMode === 'vinyls') {
            html = selectHTML('qa-o-condition', 'Состояние носителя', CONDITIONS.map(c => [c, c]), qaOpts.condition);
        } else if (qaMode === 'wishlists') {
            html = selectHTML('qa-o-priority', 'Приоритет', PRIORITIES, qaOpts.priority);
        }
        box.innerHTML = html;
        box.classList.toggle('hidden', !html);
        document.getElementById('qa-shop').classList.toggle('hidden', qaMode === 'games');   // у игр нет поля «где куплено»
        const kind = qaMode === 'games' ? 'games' : qaMode === 'auto' ? 'auto' : 'other';
        const helpEl = document.getElementById('qa-help');
        if (kind === 'games') helpEl.innerHTML = cheatHTML(); else helpEl.textContent = HELP[kind];
        document.getElementById('qa-text').placeholder = HOLDER[kind];
    }
    function readOpts() {
        const v = id => document.getElementById(id);
        if (v('qa-o-platform')) qaOpts.platform = v('qa-o-platform').value;
        if (v('qa-o-status')) qaOpts.status = v('qa-o-status').value;
        if (v('qa-o-region')) qaOpts.region = v('qa-o-region').value;
        if (v('qa-o-kind')) qaOpts.kind = v('qa-o-kind').value;
        if (v('qa-o-digital')) qaOpts.digital = v('qa-o-digital').checked;
        if (v('qa-o-condition')) qaOpts.condition = v('qa-o-condition').value;
        if (v('qa-o-priority')) qaOpts.priority = v('qa-o-priority').value;
        saveOpts();
    }

    function buildModal() {
        const m = document.createElement('div');
        m.id = 'quick-add-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[56] p-4';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.setAttribute('aria-labelledby', 'qa-title');
        m.innerHTML = `
        <div class="glass no-hover w-full max-w-xl rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between">
                <h3 id="qa-title" class="text-xl font-black">Быстро добавить</h3>
                <button type="button" class="text-gray-400 hover:text-white p-1" aria-label="Закрыть" onclick="closeModal('quick-add-modal')">✕</button>
            </div>
            <div id="qa-chips" class="flex flex-wrap gap-2" role="group" aria-label="Тип позиции"></div>
            <div id="qa-opts" class="hidden grid grid-cols-2 gap-3"></div>
            <textarea id="qa-text" rows="5" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm focus:outline-none"
                placeholder="Nirvana - Nevermind, 650&#10;Kendrick Lamar - GNX LP, 1800&#10;Silent Hill 2 ps2, 900"></textarea>
            <div id="qa-help" class="text-xs text-gray-500">Одна строка — одна позиция: «Исполнитель - Название, цена». «Авто» — это не ИИ, а простой разбор текста прямо в браузере, поэтому работает без интернета и на GitHub Pages. В этом режиме слова LP, винил, PS2, Switch сами определяют тип. Год — в скобках: (1991).</div>
            <div id="qa-preview" class="space-y-1.5" aria-live="polite"></div>
            <input id="qa-shop" placeholder="Где куплено (необязательно)" class="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-white text-sm focus:outline-none">
            <div class="flex gap-2">
                <button type="button" id="qa-undo" class="hidden bg-white/10 hover:bg-white/15 px-4 py-3 rounded-xl text-sm font-bold">↩ Отменить</button>
                <button type="button" id="qa-submit" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">Добавить</button>
            </div>
            <p class="text-[11px] text-gray-500 text-center"><kbd>Ctrl</kbd><kbd>Enter</kbd> — добавить, <kbd>Esc</kbd> — закрыть</p>
        </div>`;
        document.body.appendChild(m);

        m.querySelector('#qa-chips').addEventListener('click', e => {
            const b = e.target.closest('[data-mode]');
            if (b) { qaMode = b.dataset.mode; renderChips(); renderOpts(); renderPreview(); }
        });
        const text = m.querySelector('#qa-text');
        text.addEventListener('input', debounce(renderPreview, 80));
        text.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submit(); } });
        m.querySelector('#qa-help').addEventListener('click', e => {
            const fold = e.target.closest('#qa-fold');
            if (fold) {
                const box = fold.closest('.qa-cheat'), open = box.classList.contains('is-collapsed');
                box.classList.toggle('is-collapsed', !open); fold.setAttribute('aria-expanded', String(open));
                try { localStorage.setItem(CHEAT_KEY, open ? '1' : '0'); } catch (_) {}
                return;
            }
            if (!e.target.closest('#qa-copy-help')) return;
            const done = () => showToast('Памятка скопирована — вставь её ИИ вместе со своим списком', 'success');
            try { navigator.clipboard.writeText(cheatText()).then(done, () => showToast('Не удалось скопировать — сделай скриншот памятки', 'error')); }
            catch (_) { showToast('Не удалось скопировать — сделай скриншот памятки', 'error'); }
        });
        m.querySelector('#qa-submit').onclick = submit;
        m.querySelector('#qa-undo').onclick = undoLast;
        m.querySelector('#qa-opts').addEventListener('change', e => { readOpts(); if (e.target.id === 'qa-o-platform') renderOpts(); renderPreview(); });   // у Steam поле «Регион» пропадает
    }

    function renderChips() {
        document.getElementById('qa-chips').innerHTML = QA_TYPES.map(t =>
            `<button type="button" data-mode="${t.id}" class="qa-chip${t.id === qaMode ? ' is-on' : ''}" aria-pressed="${t.id === qaMode}">${t.icon} ${t.label}</button>`).join('');
    }

    function renderPreview() {
        const parsed = parseAll();
        const ok = parsed.filter(p => !p.error && !p.isBundle);
        document.getElementById('qa-preview').innerHTML = parsed.map(p => {
            if (p.isBundle) {
                const n = parsed.filter(x => x.bundle === p).length;
                return `<div class="qa-row" style="background:rgba(139,92,246,.14)"><span aria-hidden="true">📦</span>
                    <span class="truncate flex-1">Набор <b>${esc(p.title)}</b>${p.platform ? ' · ' + esc(p.platform) : ''} · ${n ? n + ' игр' : 'пока пусто'}</span>
                    <span class="font-mono text-cyan-400 shrink-0">${esc(setPriceText(p))}</span></div>`;
            }
            if (p.error) return `<div class="qa-row is-error">⚠️ Не удалось разобрать: ${esc(p.raw)}</div>`;
            const tags = [p.platform, p.region, p.digital ? '☁️' : '', p.status ? STATUS_LABEL[p.status] : '', p.coop ? '🤝 коп' : '', p.tier ? '🎯 ' + ({ first: 'сначала', later: 'потом', someday: 'когда-нибудь' })[p.tier] : '', p.year, p.hours ? p.hours + ' ч' : '', p.trophy ? (p.trophyTotal ? `🏆 ${p.trophyDone}/${p.trophyTotal}` : '🏆 100%') : ''].filter(Boolean).map(esc).join(' · ');
            return `<div class="qa-row"${p.bundle ? ' style="margin-left:14px"' : ''}><span aria-hidden="true">${ICON[p.type]}</span>
                 <span class="truncate flex-1">${esc(p.artist ? p.artist + ' — ' : '')}<b>${esc(p.title)}</b>${tags ? ' · ' + tags : ''}</span>
                 ${isDuplicate(p) ? '<span class="qa-dup">уже есть</span>' : ''}
                 ${p.bundle ? '<span class="font-mono text-gray-500 shrink-0">в наборе</span>' : `<span class="font-mono text-cyan-400 shrink-0">${fmtPrice({ price: p.price, priceApprox: p.approx, ...kindFlags(p) })}</span>`}</div>`;
        }).join('');
        document.getElementById('qa-submit').textContent = ok.length ? `Добавить (${ok.length})` : 'Добавить';
    }

    function submit() {
        const parsed = parseAll().filter(p => !p.error);
        const games = parsed.filter(p => !p.isBundle);
        if (!games.length) { showToast('Введите хотя бы одну позицию: «Исполнитель - Название, цена»', 'error'); return; }
        const shop = document.getElementById('qa-shop').value.trim();
        try { localStorage.setItem(SHOP_KEY, shop); } catch (e) {}

        const ITEM_XP = typeof XP_RULES !== 'undefined' ? XP_RULES.ITEM : 25;
        const FINISH_XP = typeof XP_RULES !== 'undefined' ? XP_RULES.GAME_FINISHED : 100;
        lastAdded = []; lastBundles = []; let xpItems = 0, finished = 0;
        const recs = new Map();                       // строка «Набор:» → запись набора в data.gameBundles
        parsed.forEach((p, i) => {
            if (p.isBundle) return;
            const item = makeItem(p, i, shop);
            if (p.bundle) {
                let rec = recs.get(p.bundle);
                if (!rec) {
                    rec = { id: Date.now() + 100000 + recs.size, name: p.bundle.title, price: p.bundle.price,
                            approx: p.bundle.approx, unknown: p.bundle.unknown, kind: p.bundle.kind };
                    recs.set(p.bundle, rec);
                    if (!Array.isArray(data.gameBundles)) data.gameBundles = [];
                    data.gameBundles.push(rec);
                    lastBundles.push(rec.id);
                }
                item.bundleId = rec.id;
            }
            data[p.type].push(item);
            lastAdded.push({ type: p.type, id: item.id });
            if (p.type === 'games') { if (item.xpFinished) finished++; }   // за добавление игры опыт не даётся — как в обычной форме
            else if (p.type !== 'wishlists') xpItems++;
        });
        lastXp = xpItems * ITEM_XP + finished * FINISH_XP;
        if (window.syncGameBundles) window.syncGameBundles();           // разложить цену набора по его играм

        document.getElementById('qa-text').value = '';
        renderPreview();
        document.getElementById('qa-undo').classList.remove('hidden');
        if (lastXp) addXP(lastXp, `добавлено: ${games.length}`); else save();
        showToast(`Добавлено позиций: <strong>${games.length}</strong>${recs.size ? `, наборов: <strong>${recs.size}</strong>` : ''}`, 'success');
        document.getElementById('qa-text').focus();
    }

    function undoLast() {
        if (!lastAdded.length) return;
        lastAdded.forEach(({ type, id }) => { data[type] = data[type].filter(x => x.id !== id); });
        if (lastBundles.length) data.gameBundles = (data.gameBundles || []).filter(b => !lastBundles.includes(b.id));
        data.xp = Math.max(0, (data.xp || 0) - lastXp);
        showToast(`Отменено: <strong>${lastAdded.length}</strong>`);
        lastAdded = []; lastBundles = []; lastXp = 0;
        document.getElementById('qa-undo').classList.add('hidden');
        save();
    }

    window.openQuickAdd = () => {
        const current = VALID_PAGES.find(p => !document.getElementById(p).classList.contains('hidden'));
        qaMode = QA_TYPES.some(t => t.id === current) ? current : 'auto';
        let shop = '';
        try { shop = localStorage.getItem(SHOP_KEY) || ''; } catch (e) {}
        document.getElementById('qa-shop').value = shop;
        document.getElementById('qa-undo').classList.toggle('hidden', !lastAdded.length);
        renderChips();
        renderOpts();
        renderPreview();
        document.getElementById('quick-add-modal').classList.remove('hidden');
        document.getElementById('qa-text').focus();
    };

    /* ---------- Пластинка дня ---------- */
    /* как у «Игры дня»: смена каждые 8 с, пауза при наведении / на скрытой вкладке, полоска-таймер */
    const POTD_MS = 8000;
    let potdCurrent = null, potdBag = [], potdTimer = null, potdHover = false;
    (() => { const st = document.createElement('style'); st.textContent = '.potd{position:relative}.potd.is-paused .gotd-bar{animation-play-state:paused}.potd.is-swapping > .potd-art,.potd.is-swapping > div.flex-1{animation:gotd-in .45s ease-out}@media(prefers-reduced-motion:reduce){.potd.is-swapping > *{animation:none!important}}'; document.head.appendChild(st); })();

    const potdKey = (t, i) => t + ':' + i.id;
    function potdPool() {
        return [...(data.cds || []).map(i => ['cds', i]), ...(data.vinyls || []).map(i => ['vinyls', i])];
    }
    function potdNext(pool) {
        const keys = new Set(pool.map(([t, i]) => potdKey(t, i)));
        potdBag = potdBag.filter(k => keys.has(k));
        if (!potdBag.length) {
            potdBag = [...keys];
            for (let i = potdBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [potdBag[i], potdBag[j]] = [potdBag[j], potdBag[i]]; }
            const cur = potdCurrent && potdKey(potdCurrent.type, { id: potdCurrent.id });
            if (potdBag.length > 1 && potdBag[potdBag.length - 1] === cur) potdBag.unshift(potdBag.pop());
        }
        return potdBag.pop();
    }
    function potdRestartBar(w) { const b = w.querySelector('.gotd-bar'); if (b) b.replaceWith(b.cloneNode()); }
    function potdSchedule() {
        clearTimeout(potdTimer);
        potdTimer = setTimeout(() => {
            const w = document.getElementById('potd-widget');
            if (!w || potdHover || document.hidden || !w.offsetParent || w.contains(document.activeElement)) { if (w) { potdRestartBar(w); potdSchedule(); } return; }
            renderPotd(true);
        }, POTD_MS);
    }

    function renderPotd(advance) {
        const banner = document.getElementById('greeting-banner');
        if (!banner) return;
        let el = document.getElementById('potd-widget');
        if (!el) {
            el = document.createElement('section');
            el.id = 'potd-widget';
            el.className = 'glass potd';
            el.setAttribute('aria-label', 'Пластинка дня');
            banner.insertAdjacentElement('afterend', el);
            el.addEventListener('mouseenter', () => { potdHover = true; el.classList.add('is-paused'); });
            el.addEventListener('mouseleave', () => { potdHover = false; el.classList.remove('is-paused'); potdRestartBar(el); potdSchedule(); });
        }
        const pool = potdPool();

        if (!pool.length) {
            potdCurrent = null; potdBag = [];
            clearTimeout(potdTimer); potdTimer = null;
            delete el.dataset.key;
            el.innerHTML = `<div class="potd-art" aria-hidden="true"><div class="potd-disc"></div><div class="potd-sleeve">💿</div></div>
                <div class="flex-1"><h3 class="font-black text-lg">Здесь появится пластинка дня</h3>
                <p class="text-gray-400 text-sm mt-1">Добавьте первые релизы — хаб будет предлагать один из них.</p>
                <button type="button" class="potd-btn is-primary mt-3" onclick="openQuickAdd()">＋ Добавить релизы</button></div>`;
            return;
        }
        let pick = advance || !potdCurrent ? null : pool.find(([t, i]) => t === potdCurrent.type && i.id === potdCurrent.id);
        const changed = !pick;
        if (!pick) {
            const k = potdNext(pool);
            pick = pool.find(([t, i]) => potdKey(t, i) === k) || pool[0];
        }
        const [type, item] = pick;
        potdCurrent = { type, id: item.id };
        const sig = potdKey(type, item) + '|' + item.title + '|' + (item.img || '').length + '|' + (item.artist || '') + '|' + (item.year || '');
        if (!changed && el.dataset.key === sig) { if (!potdTimer) potdSchedule(); return; }   // ничего не поменялось — не мигаем
        el.dataset.key = sig;
        el.innerHTML = `
            <div class="potd-art" aria-hidden="true"><div class="potd-disc"></div>
                <div class="potd-sleeve">${item.img ? `<img src="${esc(item.img)}" alt="">` : (type === 'cds' ? '💿' : '💽')}</div></div>
            <div class="min-w-0 flex-1">
                <p class="text-xs text-gray-400 flex items-center gap-2">Пластинка дня <span class="potd-fmt ${type === 'cds' ? 'is-cd' : 'is-vinyl'}" title="${type === 'cds' ? 'Компакт-диск' : 'Виниловая пластинка'}">${type === 'cds' ? '💿 CD' : '💽 Vinyl'}</span></p>
                <h3 class="font-black text-xl truncate" title="${esc(item.title)}">${esc(item.title)}</h3>
                <p class="text-purple-300 text-sm truncate">${esc(item.artist || 'Разные исполнители')}${item.year ? ' · ' + esc(item.year) : ''}</p>
                <div class="flex gap-2 mt-3 flex-wrap">
                    <button type="button" class="potd-btn is-primary" onclick="potdListen()">▶ Слушать</button>
                    <button type="button" class="potd-btn" onclick="potdShuffle()">🔀 Другую</button>
                </div>
            </div>
            <span class="gotd-bar" aria-hidden="true"></span>`;
        el.classList.remove('is-swapping'); void el.offsetWidth; el.classList.add('is-swapping');
        potdSchedule();
    }
    window.potdListen = () => {
        if (!potdCurrent) return;
        if (data.showScrobble) logPlay(potdCurrent.type, potdCurrent.id);   // скробблинг (сам запустит плеер, если есть ссылка)
        else window.listenTo?.(potdCurrent.id);                            // иначе просто плеер / окно ссылки
    };
    window.potdShuffle = () => { renderPotd(true); };

    /* ---------- Подключение ---------- */
    const renderAllBase = renderAll;
    renderAll = function () { renderAllBase(); renderPotd(false); };

    buildModal();
    PALETTE_ACTIONS.unshift({ icon: '⚡', title: 'Быстро добавить', hint: 'Список позиций (клавиша N)', run: () => openQuickAdd() });

    const notesBtn = document.querySelector('button[title="Быстрые заметки"]');
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'fab-add dk-btn';
    fab.dataset.tip = 'Быстро добавить · N';
    fab.title = 'Быстро добавить (N)';
    fab.setAttribute('aria-label', 'Быстро добавить');
    fab.innerHTML = '<span class="dk-ic">＋</span>';
    fab.onclick = () => openQuickAdd();
    notesBtn?.insertAdjacentElement('beforebegin', fab);

    document.addEventListener('keydown', e => {
        if (e.code !== 'KeyN' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
        if (openModals().length || !document.getElementById('command-palette').classList.contains('hidden')) return;
        e.preventDefault();
        openQuickAdd();
    });

    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 13-extras.js', err); }

;/* 14-listen.js */
try {
(() => {
    const findItem = id => {
        for (const type of ['cds', 'vinyls']) {
            const item = (data[type] || []).find(x => x.id === Number(id));
            if (item) return { type, item };
        }
        return null;
    };

    /* Ссылка → адрес для iframe (null — встроить нельзя) */
    function toEmbed(raw) {
        let u;
        try { u = new URL(String(raw).trim()); } catch (e) { return null; }
        const host = u.hostname.replace(/^www\.|^m\./, '');
        if (host === 'youtu.be' || host === 'youtube.com' || host === 'music.youtube.com') {
            const list = u.searchParams.get('list');
            const v = host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v');
            if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}?autoplay=1${list ? '&list=' + encodeURIComponent(list) : ''}`;
            if (list) return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}&autoplay=1`;
        }
        if (host === 'open.spotify.com') {
            const m = u.pathname.match(/\/(album|track|playlist|artist)\/([A-Za-z0-9]+)/);
            if (m) return `https://open.spotify.com/embed/${m[1]}/${m[2]}`;
        }
        if (host === 'soundcloud.com') {
            return `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.href)}&auto_play=true`;
        }
        return null;
    }

    const searchUrl = item =>
        'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${item.artist || ''} ${item.title} full album`.trim());

    /* ---------- Плеер ---------- */
    function buildDock() {
        const d = document.createElement('aside');
        d.id = 'listen-dock';
        d.className = 'listen-dock hidden glass no-hover';
        d.setAttribute('aria-label', 'Плеер');
        d.innerHTML = `
            <div class="flex items-center gap-2 px-3 pt-2">
                <div class="min-w-0 flex-1">
                    <p id="listen-title" class="text-sm font-bold truncate"></p>
                    <p id="listen-artist" class="text-xs text-gray-400 truncate"></p>
                </div>
                <button type="button" id="listen-edit" class="listen-x" title="Изменить ссылку" aria-label="Изменить ссылку">🔗</button>
                <button type="button" id="listen-close" class="listen-x" title="Закрыть" aria-label="Закрыть плеер">✕</button>
            </div>
            <div id="listen-frame" class="px-3 pb-3 pt-2"></div>`;
        document.body.appendChild(d);
        d.querySelector('#listen-close').onclick = closeDock;
        d.querySelector('#listen-edit').onclick = () => d.dataset.id && openLinkModal(d.dataset.id);
    }

    function closeDock() {
        const d = document.getElementById('listen-dock');
        d.classList.add('hidden');
        document.getElementById('listen-frame').innerHTML = ''; // останавливает звук
    }

    function playItem(id) {
        const found = findItem(id);
        if (!found) return;
        const { item } = found;
        const embed = item.listenUrl ? toEmbed(item.listenUrl) : null;
        if (!embed) { openLinkModal(id); return; }

        const d = document.getElementById('listen-dock');
        d.dataset.id = id;
        document.getElementById('listen-title').textContent = item.title;
        document.getElementById('listen-artist').textContent = item.artist || 'Разные исполнители';
        const spotify = embed.includes('open.spotify.com');
        document.getElementById('listen-frame').innerHTML =
            `<iframe src="${esc(embed)}" title="${esc(item.title)}" width="100%" height="${spotify ? 152 : 180}" frameborder="0"
              allow="autoplay; encrypted-media; clipboard-write; fullscreen" loading="lazy"></iframe>`;
        d.classList.remove('hidden');
    }
    window.listenTo = playItem;

    /* ---------- Окно ссылки ---------- */
    function buildLinkModal() {
        const m = document.createElement('div');
        m.id = 'listen-link-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[57] p-4';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.innerHTML = `
        <div class="glass no-hover w-full max-w-md rounded-3xl p-6 space-y-4">
            <h3 id="listen-link-title" class="text-lg font-black">Где слушать</h3>
            <p class="text-sm text-gray-400">Вставьте ссылку на альбом или трек: YouTube, YouTube Music, Spotify или SoundCloud. Она сохранится у этого релиза.</p>
            <input id="listen-link-input" type="url" placeholder="https://open.spotify.com/album/…" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm focus:outline-none">
            <p id="listen-link-err" class="text-xs text-red-300 hidden">Эту ссылку нельзя встроить. Подойдут YouTube, Spotify или SoundCloud.</p>
            <div class="flex gap-2">
                <a id="listen-search" target="_blank" rel="noopener" class="flex-1 text-center bg-white/10 hover:bg-white/15 py-3 rounded-xl text-sm font-bold">Найти на YouTube</a>
                <button type="button" id="listen-save" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">Сохранить и слушать</button>
            </div>
            <button type="button" class="w-full text-gray-400 hover:text-white text-sm py-1" onclick="closeModal('listen-link-modal')">Закрыть</button>
        </div>`;
        document.body.appendChild(m);
        m.querySelector('#listen-link-input').addEventListener('keydown', e => { if (e.key === 'Enter') m.querySelector('#listen-save').click(); });
        m.querySelector('#listen-save').onclick = () => {
            const id = m.dataset.id;
            const found = findItem(id);
            if (!found) return;
            const val = m.querySelector('#listen-link-input').value.trim();
            if (val && !toEmbed(val)) { m.querySelector('#listen-link-err').classList.remove('hidden'); return; }
            found.item.listenUrl = val;
            save();
            closeModal('listen-link-modal');
            if (val) playItem(id); else showToast('Ссылка удалена');
        };
    }

    function openLinkModal(id) {
        const found = findItem(id);
        if (!found) return;
        const m = document.getElementById('listen-link-modal');
        m.dataset.id = id;
        m.querySelector('#listen-link-title').textContent = `Где слушать: ${found.item.title}`;
        m.querySelector('#listen-link-input').value = found.item.listenUrl || '';
        m.querySelector('#listen-link-err').classList.add('hidden');
        m.querySelector('#listen-search').href = searchUrl(found.item);
        m.classList.remove('hidden');
        m.querySelector('#listen-link-input').focus();
    }

    /* ---------- Кнопка ▶ на карточках ---------- */
    function decorateCards(grid) {
        const key = grid.id === 'cd-grid' ? 'cds' : 'vinyls';
        const byId = new Map((data[key] || []).map(i => [String(i.id), i]));
        grid.querySelectorAll('[data-play-id]:not([data-lz])').forEach(card => {
            if (card.querySelector(':scope > .listen-btn')) return;
            const item = byId.get(card.dataset.playId);
            if (!item) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'listen-btn';
            b.textContent = '▶';
            b.title = item.listenUrl ? 'Слушать' : 'Добавить ссылку для прослушивания';
            b.setAttribute('aria-label', b.title);
            b.onclick = e => { e.stopPropagation(); playItem(card.dataset.playId); };
            card.appendChild(b);
        });
    }

    /* ---------- Подключение ---------- */
    document.addEventListener('mh-music-cards-ready', e => decorateCards(e.detail));

    // «🎧» в режиме обложек и «Пластинка дня» тоже запускают плеер, если ссылка уже есть
    const logPlayBase = window.logPlay;
    window.logPlay = (type, id) => {
        logPlayBase(type, id);
        const item = (data[type] || []).find(x => x.id === Number(id));
        if (item?.listenUrl) playItem(id);
    };

    buildDock();
    buildLinkModal();
    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 14-listen.js', err); }

;/* 15-price.js */
try {
(() => {
    const $ = id => document.getElementById(id);

    /* вид → [поле у позиции, подпись галочки, подсказка в поле цены] */
    const KIND = {
        unknown: ['priceUnknown', 'Не помню', 'Цена неизвестна'],
        bundle:  ['priceBundle',  'В наборе', 'В наборе'],
        free:    ['priceFree',    '🆓 Бесплатно', 'Бесплатно'],
        gift:    ['priceGift',    '🎁 Подарок', 'Подарок'],
        code:    ['priceCode',    '🔑 Активировано кодом', 'Активировано кодом'],
        family:  ['priceFamily',  '👨‍👩‍👧 Семья (Family Sharing / аккаунт друга)', 'Семья'],
        psplus:  ['psPlus',       '➕ PS Plus (игра из подписки)', 'PS Plus']
    };
    const FORMS = {};                              // key -> { priceId, kinds }

    const isPsPlatform = () => /playstation|^ps\d?\b|\bpsp\b|vita/i.test(($('game-platform')?.value || ''));
    const kindBox = (key, k) => $(`${key}-${k}`);

    /* Блок с галочками под полем цены */
    function injectControls(priceId, key, kinds) {
        const input = $(priceId);
        if (!input) return;
        FORMS[key] = { priceId, kinds };
        const box = document.createElement('div');
        box.className = 'price-flags';
        box.id = `${key}-flags`;
        box.innerHTML = `<label><input type="checkbox" id="${key}-approx" class="accent-purple-500"> ≈ Цена примерная</label>` +
            kinds.map(k => {
                const cb = `<input type="checkbox" id="${key}-${k}" class="accent-purple-500"> ${KIND[k][1]}`;
                return k === 'psplus' ? `<label id="${key}-psplus-wrap" class="hidden">${cb}</label>` : `<label>${cb}</label>`;
            }).join('');
        if (key === 'pf-game') {
            box.insertAdjacentHTML('beforeend', `<div id="${key}-from-wrap" class="hidden pf-from-card" style="flex-basis:100%;display:none!important"><div class="pf-from-t">От кого <em>необязательно</em></div><div class="pf-from-h">Покажется при наведении на цену</div><input type="text" id="${key}-from" maxlength="60" placeholder="Брат, Вася, друг из Steam" class="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm"></div>`);
        }
        // под строкой с полями цены (если поле лежит в сетке — после неё)
        const anchor = input.parentElement.tagName === 'DIV' && input.parentElement.children.length > 1
            ? input.parentElement : input;
        anchor.insertAdjacentElement('afterend', box);

        const approx = $(`${key}-approx`);
        kinds.forEach(k => kindBox(key, k).addEventListener('change', () => {
            if (kindBox(key, k).checked) {
                kinds.forEach(o => { if (o !== k) kindBox(key, o).checked = false; });
                approx.checked = false;
            }
            sync(key);
        }));
        approx.addEventListener('change', () => {
            if (approx.checked) kinds.forEach(k => { kindBox(key, k).checked = false; });
            sync(key);
        });
        if (kinds.includes('psplus')) {
            // «PS Plus» показываем только для PlayStation (название платформы обновляет renderPicker в 16-games.js)
            const gm = $('game-modal');
            if (gm) new MutationObserver(() => syncPs(key)).observe(gm, { childList: true, characterData: true, subtree: true });
        }
    }

    /* Выбрана любая пометка → поле цены очищается и блокируется */
    function sync(key) {
        const { priceId, kinds } = FORMS[key];
        const input = $(priceId), approx = $(`${key}-approx`);
        const active = kinds.find(k => kindBox(key, k).checked);
        if (active) { approx.checked = false; input.value = ''; }
        const fw = $(`${key}-from-wrap`);
        if (fw) { const show = ['gift', 'family', 'code', 'free'].includes(active); fw.style.setProperty('display', show ? 'block' : 'none', 'important'); fw.classList.toggle('hidden', !show); }
        input.disabled = !!active;
        input.placeholder = active ? KIND[active][2] : (input.dataset.ph || input.placeholder);
    }

    function syncPs(key) {
        const wrap = $(`${key}-psplus-wrap`), ps = kindBox(key, 'psplus');
        if (!wrap) return;
        const show = isPsPlatform();
        wrap.classList.toggle('hidden', !show);
        if (!show && ps.checked) { ps.checked = false; sync(key); }
    }

    function setFlags(key, item) {
        const { priceId, kinds } = FORMS[key];
        const input = $(priceId);
        if (!input.dataset.ph) input.dataset.ph = input.placeholder;
        $(`${key}-approx`).checked = !!item?.priceApprox;
        kinds.forEach(k => { kindBox(key, k).checked = !!item?.[KIND[k][0]]; });
        const fi = $(`${key}-from`); if (fi) fi.value = item?.priceFrom || '';
        sync(key);
        syncPs(key);
    }

    const readFlags = key => {
        const flags = { priceApprox: $(`${key}-approx`).checked };
        FORMS[key].kinds.forEach(k => {
            const on = kindBox(key, k).checked;
            flags[KIND[k][0]] = k === 'psplus' ? on && isPsPlatform() : on;
        });
        const fi = $(`${key}-from`);
        if (fi) flags.priceFrom = ['gift', 'family', 'code', 'free'].some(k => FORMS[key].kinds.includes(k) && kindBox(key, k).checked) ? fi.value.trim().slice(0, 60) : '';
        return flags;
    };

    function applyFlags(item, flags) {
        Object.assign(item, flags);
        if ('priceFrom' in flags && !flags.priceFrom) delete item.priceFrom;
        const any = Object.keys(KIND).some(k => item[KIND[k][0]]);
        if (any) { item.priceApprox = false; item.price = 0; }
        // пометки, которых нет в этой форме (например «Бесплатно» из быстрого добавления), снимаются, если задали обычную цену
        Object.keys(KIND).forEach(k => {
            const prop = KIND[k][0];
            if (!(prop in flags) && item[prop] && Number(item.price) > 0) delete item[prop];
        });
    }

    /* Пока базовое сохранение работает, проверку достижений откладываем:
       иначе позиция с ценой 0 успеет засчитаться как «бесплатная» до выставления флага */
    const checkBase = checkAchievements;
    let holdAchievements = false;
    checkAchievements = function () { if (!holdAchievements) checkBase(); };

    function wrapSave(name, { getList, getEditId, modalId, key }) {
        const base = window[name];
        window[name] = async (...args) => {
            const list = getList();
            const editId = getEditId();
            const before = new Set((data[list] || []).map(x => x.id));
            const flags = readFlags(key);
            holdAchievements = true;
            try { await base(...args); } finally { holdAchievements = false; }
            const item = editId
                ? (data[list] || []).find(x => x.id === editId)
                : (data[list] || []).find(x => !before.has(x.id));
            // форма осталась открытой — сохранение не прошло (например, нет названия)
            if (!item || !$(modalId).classList.contains('hidden')) return;
            applyFlags(item, flags);
            checkAchievements();
            persistData();
            updateUI();
        };
    }

    /* ---------- Подключение ---------- */
    injectControls('item-price', 'pf-item', ['unknown', 'bundle']);
    injectControls('game-price', 'pf-game', ['unknown', 'bundle', 'free', 'gift', 'family', 'code', 'psplus']);

    /* I: у самодельного CD цена по умолчанию не показывается (кнопка «Указать цену») */
    let priceOpen = false;
    const priceBtn = document.createElement('button');
    priceBtn.type = 'button'; priceBtn.id = 'item-price-show'; priceBtn.className = 'hidden w-full text-left p-3.5 rounded-xl border border-dashed border-white/15 text-gray-400 text-sm hover:text-white hover:border-white/30';
    priceBtn.textContent = '＋ Указать цену (необязательно)';
    $('item-price').insertAdjacentElement('afterend', priceBtn);
    function syncCustomPrice() {
        const cb = $('item-custom-cd'), inp = $('item-price'), flags = $('pf-item-flags'), wrap = $('custom-cd-container');
        if (!cb || !inp) return;
        const custom = cb.checked && wrap && !wrap.classList.contains('hidden');
        const flagOn = ['unknown', 'bundle'].some(k => kindBox('pf-item', k)?.checked);
        const hide = custom && !priceOpen && !(Number(inp.value) > 0) && !flagOn;
        inp.classList.toggle('hidden', hide);
        if (flags) flags.classList.toggle('hidden', hide);
        priceBtn.classList.toggle('hidden', !hide);
    }
    priceBtn.addEventListener('click', () => { priceOpen = true; syncCustomPrice(); $('item-price').focus(); });
    $('item-custom-cd')?.addEventListener('change', () => { priceOpen = false; syncCustomPrice(); });

    const openBase = window.openModal;
    window.openModal = (type, id = null) => {
        openBase(type, id);
        const item = id ? (data[type] || []).find(x => x.id === parseInt(id)) : null;
        setFlags('pf-item', item);
        priceOpen = false;
        syncCustomPrice();
    };

    /* I: клик по «самодельный» → вводим цену прямо на месте, дальше она считается как обычная */
    document.addEventListener('click', async e => {
        const el = e.target.closest && e.target.closest('[data-custom-price]');
        if (!el) return;
        e.preventDefault(); e.stopPropagation();
        const [list, rawId] = String(el.dataset.customPrice || '').split(':');
        const item = (data[list] || []).find(x => x.id === Number(rawId));
        if (!item) return;
        const v = await mhPrompt('Сколько стоил этот диск? Цена будет учитываться как обычная.', { title: 'Цена самодельного диска', placeholder: 'например 150', okText: 'Сохранить', maxLength: 9 });
        if (v === null || String(v).trim() === '') return;
        const n = parseFloat(String(v).replace(',', '.'));
        if (!(n > 0)) { try { showToast('Нужно число больше нуля', 'error'); } catch (_) {} return; }
        item.price = n;
        persistData(); updateUI();
        if (el.isConnected) { el.textContent = fmtPrice(item); el.removeAttribute('data-custom-price'); el.classList.remove('custom-price-hint'); el.removeAttribute('title'); }
    }, true);

    const openGameBase = window.openGameModal;
    window.openGameModal = (id = null) => {
        openGameBase(id);
        const item = id ? (data.games || []).find(x => x.id === Number(id)) : null;
        setFlags('pf-game', item);
    };

    wrapSave('saveItem', {
        getList: () => $('edit-type').value,
        getEditId: () => parseInt($('edit-id').value) || null,
        modalId: 'modal',
        key: 'pf-item'
    });
    wrapSave('saveGameItem', {
        getList: () => 'games',
        getEditId: () => Number($('game-edit-id').value) || null,
        modalId: 'game-modal',
        key: 'pf-game'
    });

    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 15-price.js', err); }

;/* 16-games.js */
try {
(() => {
    const $ = id => document.getElementById(id);

    /* =====================================================
       Платформы
       ===================================================== */
    const FAMILIES = {
        ps:    { color: '#3b82f6', glyph: '△', name: 'PlayStation' },
        xbox:  { color: '#22c55e', glyph: '✕', name: 'Xbox' },
        nin:   { color: '#ef4444', glyph: '◉', name: 'Nintendo' },
        sega:  { color: '#06b6d4', glyph: '◈', name: 'Sega' },
        pc:    { color: '#9ca3af', glyph: '▣', name: 'PC' },
        phone: { color: '#f59e0b', glyph: '📱', name: 'Телефон' },
        other: { color: '#a78bfa', glyph: '＋', name: 'Другое' }
    };
    const FAMILY_KEYS = ['ps', 'xbox', 'nin', 'sega', 'pc', 'phone', 'other'];
    // [название (= значение в селекте), короткий код, семейство]
    const PLATFORMS = [
        ['PlayStation 1', 'PS1', 'ps'], ['PlayStation 2', 'PS2', 'ps'], ['PlayStation 3', 'PS3', 'ps'],
        ['PlayStation 4', 'PS4', 'ps'], ['PlayStation 5', 'PS5', 'ps'], ['PSP', 'PSP', 'ps'], ['PS Vita', 'VITA', 'ps'],
        ['Xbox', 'XBOX', 'xbox'], ['Xbox 360', 'X360', 'xbox'], ['Xbox One', 'XONE', 'xbox'], ['Xbox Series', 'XSX', 'xbox'],
        ['Nintendo GameCube', 'GC', 'nin'], ['Nintendo Wii', 'WII', 'nin'], ['Nintendo Wii U', 'WIIU', 'nin'],
        ['Nintendo Switch', 'NSW', 'nin'], ['Nintendo Switch 2', 'NSW2', 'nin'], ['Nintendo DS', 'DS', 'nin'], ['Nintendo 3DS', '3DS', 'nin'],
        ['Nintendo 64', 'N64', 'nin'], ['SNES', 'SNES', 'nin'], ['Game Boy', 'GB', 'nin'], ['Game Boy Advance', 'GBA', 'nin'],
        ['Sega Dreamcast', 'DC', 'sega'], ['Sega Mega Drive', 'MD', 'sega'], ['Sega Saturn', 'SAT', 'sega'],
        ['PC CD/DVD', 'PC', 'pc'], ['Steam', 'STEAM', 'pc'], ['Epic Games', 'EPIC', 'pc'], ['GOG', 'GOG', 'pc'],
        ['Battle.net', 'BNET', 'pc'], ['EA App', 'EA', 'pc'], ['Ubisoft Connect', 'UBI', 'pc'], ['Xbox App', 'XAPP', 'pc'],
        ['Rockstar Launcher', 'RSG', 'pc'], ['itch.io', 'ITCH', 'pc'],
        ['iOS', 'IOS', 'phone'], ['Android', 'AND', 'phone'],
        ['Другое', '•••', 'other']
    ];
    // магазины, где игра по определению цифровая
    const DIGITAL_STORES = new Set(['Steam', 'Epic Games', 'GOG', 'Battle.net', 'EA App', 'Ubisoft Connect', 'Xbox App', 'Rockstar Launcher', 'itch.io', 'iOS', 'Android']);
    // доступ для настроек (42-platform-settings.js) и редактора (39-game-editor.js)
    window.mhGamePlat = { PLATFORMS, FAMILIES, FAMILY_KEYS, DIGITAL_STORES };
    // скрытые в настройках платформы / семейства (уже добавленные игры не трогаются)
    const prefs = () => data.platPrefs || {};
    const famHidden = f => f !== 'other' && (prefs().hiddenFams || []).includes(f);
    const platHidden = n => (prefs().hiddenPlats || []).includes(n) || famHidden(familyOf(n));
    // свои цвета / значки у отдельных платформ
    const PLAT_STYLE = {
        'Steam':      { color: '#1b9ad6', glyph: '♨' },
        'Epic Games': { color: '#e5e7eb', glyph: 'E' },
        'GOG':        { color: '#a855f7', glyph: 'G' }
    };
    const familyOf = name => (PLATFORMS.find(p => p[0] === name) || [])[2] || 'other';
    const platMeta = name => {
        const row = PLATFORMS.find(p => p[0] === name);
        const code = row ? row[1] : String(name || 'Другое').slice(0, 4).toUpperCase();
        return { code, ...FAMILIES[row ? row[2] : 'other'], ...(PLAT_STYLE[name] || {}) };
    };
    const platOrder = name => {
        const idx = PLATFORMS.findIndex(p => p[0] === name);
        return idx < 0 ? 999 : idx;
    };
    function platBadge(name, large = false) {
        const m = platMeta(name);
        return `<span class="plat-badge${large ? ' is-lg' : ''}" style="--pc:${m.color}" title="${esc(name || 'Другое')}"><span class="plat-ico" aria-hidden="true">${window.mhPlatLogo ? window.mhPlatLogo.svg(name, 24) : m.glyph}</span><span>${esc(m.code)}</span></span>`;
    }
    // доступ для очереди прохождения (72-play-queue.js)
    Object.assign(window.mhGamePlat, { familyOf, platMeta, platBadge });

    /* =====================================================
       Статусы, комплектность, сортировка
       ===================================================== */
    const STATUS = {
        backlog:   { label: 'В планах',   icon: '🗓️', rank: 1 },
        playing:   { label: 'В процессе', icon: '▶',  rank: 0 },
        unfinished:{ label: 'Недопройдено', icon: '⏸', rank: 0.5 },  // играли, но прервались (свет, дела…) — надо дойти до конца
        completed: { label: 'Пройдено',   icon: '✔',  rank: 2 },
        online:    { label: 'Онлайн-игра', icon: '🌐', rank: 2.5 },   // нет финала: Among Us, Crash Team Rumble…
        sandbox:   { label: 'Песочница',  icon: '🏖', rank: 2.6 },   // оффлайн-игры без финала: Playground, Minecraft, Teardown…
        dropped:   { label: 'Заброшено',  icon: '⏸',  rank: 3 },
        skipped:   { label: 'Не в планах', icon: '💤', rank: 3.5 },
        app:       { label: 'Приложение', icon: '🧩', rank: 3.7 }    // Soundpad, Wallpaper Engine и другие программы из Steam
    };
    const STATUS_KEYS = ['backlog', 'playing', 'unfinished', 'completed', 'online', 'sandbox', 'dropped', 'skipped', 'app'];
    const CORE_STATUS = ['backlog', 'playing', 'unfinished', 'completed', 'dropped']; // всегда видны в фильтрах и полосе
    const CYCLE = ['', ...STATUS_KEYS];
    // не участвуют в «% пройдено»: пройти их нельзя / не собираюсь
    const NOT_COUNTED = ['online', 'sandbox', 'skipped', 'app'];

    /* Трофеи / достижения (только там, где они есть и интересны) */
    const trophyInfo = platform => {
        const f = familyOf(platform);
        if (f === 'ps')   return { title: 'Трофеи',      full: '🏆 Платина',        fullShort: 'Платина',  hint: 'Платина = все трофеи собраны' };
        if (f === 'xbox') return { title: 'Достижения',  full: '🏅 Все 1000 G',     fullShort: '1000 G',   hint: 'Все достижения Xbox' };
        if (f === 'pc')   return { title: 'Достижения',  full: '🏅 100% ачивок',    fullShort: '100%',     hint: 'Steam / Epic / GOG' };
        return { title: 'Достижения', full: '🏅 100% выбито', fullShort: '100%', hint: 'Свои цели: коллекционки, 100% карты и т.п.' };
    };
    const trophyState = i => {
        if (!i || !i.trophy) return '';
        const total = Number(i.trophyTotal) || 0;
        return (i.trophy === 'full' || (total > 0 && (Number(i.trophyDone) || 0) >= total)) ? 'full' : 'some';
    };
    const stOf = i => (i && STATUS[i.status] ? i.status : '');
    const stRank = i => (stOf(i) ? STATUS[stOf(i)].rank : 4);
    /* «Где остановился»: показываем только у «Недопройдено» и «В процессе» (у старых игр поля нет — это нормально) */
    const RESUME_MAX = 120;
    const RESUME_ST = ['unfinished', 'playing'];
    const resumeOf = i => (i && RESUME_ST.includes(stOf(i)) && typeof i.resume === 'string') ? i.resume.trim().slice(0, RESUME_MAX) : '';
    window.mhResumeOf = resumeOf;

    const PARTS = [
        ['box', '📦', 'Коробка'], ['disc', '💿', 'Диск'], ['manual', '📖', 'Мануал'],
        ['inserts', '🖼️', 'Вкладыши'], ['slip', '🎴', 'Слипкейс / оби']
    ];
    const isCIB = i => !!(i && !i.digital && i.parts && i.parts.box && i.parts.disc && i.parts.manual);

    const REGIONS = ['PAL', 'NTSC-U', 'NTSC-J', 'NTSC', 'Region Free'];

    const PHOTO_LABELS = ['Фото', 'Диск', 'Коробка (перед)', 'Коробка (зад)', 'Корешок', 'Мануал', 'Вкладыш', 'Чек', 'Скриншот', 'Платина / ачивки', 'Другое'];
    const PHOTO_ICO = { 'Фото': '📷', 'Диск': '💿', 'Коробка (перед)': '📦', 'Коробка (зад)': '📦', 'Корешок': '📚', 'Мануал': '📖', 'Вкладыш': '📄', 'Чек': '🧾', 'Чек / скрин': '🧾', 'Скриншот': '🖼️', 'Платина / ачивки': '🏆', 'Другое': '🔹' };
    const phIco = l => PHOTO_ICO[l] || '🏷️';
    let photoFlt = 'all';   // фильтр по метке в блоке фото
    const MAX_PHOTOS = 10;

    const SORTS = [
        ['title', '🔤', 'Алфавиту'], ['platform', '🎮', 'Платформам'], ['status', '🚦', 'Статусу'],
        ['digital', '☁️', 'Цифровые'], ['price_desc', '💸', 'Дорогие'], ['year_desc', '📅', 'Новее'],
        ['rating', '⭐', 'Оценке'], ['fav', '💛', 'Любимые'], ['hours', '⏱', 'Часам'], ['perhour', '💸', 'Цене за час'], ['recent', '🕒', 'Недавно добавлены']
    ];
    const titleOrder = new Intl.Collator('ru');
    const byTitle = (a, b) => titleOrder.compare(a.title || '', b.title || '');
    const COMPARE = {
        title: byTitle,
        platform: (a, b) => platOrder(a.platform) - platOrder(b.platform) || (a.platform || '').localeCompare(b.platform || '', 'ru') || byTitle(a, b),
        status: (a, b) => stRank(a) - stRank(b) || byTitle(a, b),
        digital: (a, b) => (!!b.digital - !!a.digital) || byTitle(a, b),
        price_desc: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || byTitle(a, b),
        year_desc: (a, b) => (Number(b.year) || 0) - (Number(a.year) || 0) || byTitle(a, b),
        rating: (a, b) => (window.mhRv ? window.mhRv.score(b) - window.mhRv.score(a) : (b.rating || 0) - (a.rating || 0)) || byTitle(a, b),
        // ⭐ из избранного — сверху (или снизу при смене порядка); остальные остаются, внутри групп — по алфавиту
        fav: (a, b) => ((b.fav ? 1 : 0) - (a.fav ? 1 : 0)) * gs.dir || byTitle(a, b),
        hours: (a, b) => (Number(b.hours) || 0) - (Number(a.hours) || 0) || byTitle(a, b),
        perhour: (a, b) => { const x = perHour(a), y = perHour(b); return (x == null) - (y == null) || (x - y) || byTitle(a, b); },   // выгодные сверху, без расчёта — в конце
        recent: (a, b) => (b.id || 0) - (a.id || 0)
    };

    const gs = { platform: '', status: '', format: '', trophy: '', online: '', sort: 'hours', dir: 1 };
    /* крючки модуля отзывов (85-reviews.js): без него — звёзды как раньше */
    const rvCardRate = (i, s) => window.mhRv ? window.mhRv.cardRate(i, s) : `<span class="text-yellow-400">${s}</span>`;
    const rvDetailRate = (i, h) => window.mhRv ? window.mhRv.detailRate(i, h) : h;
    // сортировка запоминается (data.gameSort = { sort, dir }); пока не выбирал — по часам, а не по алфавиту
    try {
        const sv = data.gameSort;
        if (sv && typeof sv === 'object' && SORTS.some(x => x[0] === sv.sort)) { gs.sort = sv.sort; gs.dir = sv.dir < 0 ? -1 : 1; }
    } catch (_) {}
    const rememberSort = () => { try { data.gameSort = { sort: gs.sort, dir: gs.dir }; persistData(); } catch (_) {} };
    const hasOnlineMode = i => !!(i && (i.hasOnline || i.status === 'online')); // есть онлайн-режим (в том числе «чисто онлайн» игры)
    const totalHours = i => Number(i?.hours) || 0;
    // раньше часы онлайна вводились отдельно — переносим их в общие часы, чтобы ничего не потерялось
    (data.games || []).forEach(x => { if (Number(x.onlineHours) > 0) x.hours = (Number(x.hours) || 0) + Number(x.onlineHours); delete x.onlineHours; });
    let lastPhoto = null; // последнее удалённое фото — можно вернуть

    /* =====================================================
       Хелперы
       ===================================================== */
    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const photosOf = i => (Array.isArray(i?.photos) ? i.photos : []);
    const imgSrc = s => {
        const v = String(s || '');
        return /^data:image\//i.test(v) ? v : safeUrl(v);
    };
    const fmtDate = s => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
        return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
    };
    const todayISO = () => new Date().toISOString().slice(0, 10);
    const hoursText = h => `${Math.round((Number(h) || 0) * 10) / 10} ч`;

    /** то же, что save(), но сообщает, прошла ли запись (фото могут упереться в лимит памяти) */
    function commit() {
        checkAchievements();
        const ok = persistData();
        updateUI();
        return ok;
    }

    function setStatus(item, value) {
        const prev = stOf(item);
        if (prev === value) return;
        item.status = value;
        if (value === 'playing' && !item.startedAt) item.startedAt = todayISO();
        if (value === 'completed') {
            item.finishedAt = todayISO();
            if (!item.startedAt) item.startedAt = item.finishedAt;
        } else if (prev === 'completed') {
            item.finishedAt = '';
        }
        if (value === 'completed' && !item.xpFinished) {
            item.xpFinished = true;
            addXP(100, 'игра пройдена 🏁');
        }
    }

    function readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(r.error);
            r.readAsDataURL(file);
        });
    }
    function reencode(src, max, quality) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, max / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.width * scale));
                c.height = Math.max(1, Math.round(img.height * scale));
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#0d0d14';
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/jpeg', quality));
            };
            img.onerror = () => reject(new Error('bad image'));
            img.src = src;
        });
    }
    const compressFile = (file, max = IMG_PRESETS.photo.max, q = IMG_PRESETS.photo.quality) => compressImage(file, { max, quality: q });

    function onHidden(el, fn) {
        new MutationObserver(() => { if (el.classList.contains('hidden')) fn(); })
            .observe(el, { attributes: true, attributeFilter: ['class'] });
    }

    /* =====================================================
       Страница «Игры»: каркас (вставляем недостающие блоки)
       ===================================================== */
    function setupPage() {
        // Рулетка рядом с кнопкой «Вид»
        const viewBtn = $('game-view-btn');
        if (viewBtn && !$('game-roll-btn')) {
            const b = document.createElement('button');
            b.id = 'game-roll-btn';
            b.type = 'button';
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.textContent = '🎲 Во что поиграть?';
            b.onclick = () => rollGame();
            viewBtn.insertAdjacentElement('beforebegin', b);
        }

        // Полоса бэклога — над фильтрами платформ
        const platBar = $('game-platform-filters');
        if (platBar && !$('game-strip')) {
            const strip = document.createElement('div');
            strip.id = 'game-strip';
            strip.className = 'glass no-hover rounded-2xl p-5 mb-6';
            platBar.insertAdjacentElement('beforebegin', strip);
        }

        // Ряд «статус / формат» — под фильтрами платформ
        if (platBar && !$('game-filter-ext')) {
            const row = document.createElement('div');
            row.id = 'game-filter-ext';
            row.className = 'flex flex-wrap items-center gap-x-6 gap-y-3 mb-6 bg-white/5 p-3 rounded-2xl border border-white/5';
            row.innerHTML = `
                <div class="flex flex-wrap items-center gap-2"><span class="gf-label">Статус</span><span id="game-status-chips" class="contents"></span></div>
                <div class="flex flex-wrap items-center gap-2"><span class="gf-label">Формат</span><span id="game-format-chips" class="contents"></span></div>
                <div id="game-mode-group" class="hidden flex flex-wrap items-center gap-2"><span class="gf-label">Режим</span><span id="game-mode-chips" class="contents"></span></div>
                <div id="game-trophy-group" class="hidden flex flex-wrap items-center gap-2"><span class="gf-label">Ачивки</span><span id="game-trophy-chips" class="contents"></span></div>
                <button type="button" id="game-reset-filters" class="hidden text-xs font-bold text-gray-400 hover:text-white ml-auto">✕ Сбросить фильтры</button>`;
            platBar.insertAdjacentElement('afterend', row);
        }

        // Панель сортировки — перестраиваем старую
        let sortBar = $('game-sort-title')?.parentElement || $('game-sort-bar');
        if (!sortBar) {
            sortBar = document.createElement('div');
            $('games-grid').insertAdjacentElement('beforebegin', sortBar);
        }
        sortBar.id = 'game-sort-bar';
        sortBar.className = 'flex flex-wrap gap-2 items-center mb-6 bg-white/5 p-3 rounded-2xl border border-white/5';
        sortBar.innerHTML = `<span class="gf-label">Сортировка</span>
            <select id="game-sort-sel" class="gsort-sel" aria-label="Сортировать по">${SORTS.map(([k, ico, label]) => `<option value="${k}">${ico} ${esc(label)}</option>`).join('')}</select>
            <button type="button" class="gsort-dir" data-dir="1" id="game-sort-dir"></button>`;
        sortBar.addEventListener('change', e => { const sel = e.target.closest('#game-sort-sel'); if (sel) { gs.sort = sel.value; gs.dir = 1; rememberSort(); updateUI(); } });

        // Клики (делегирование — элементы пересоздаются при каждой отрисовке)
        sortBar.addEventListener('click', e => {
            if (e.target.closest('[data-dir]')) { gs.dir = -gs.dir; rememberSort(); updateUI(); }
        });
        platBar.addEventListener('click', e => {
            const b = e.target.closest('[data-plat]');
            if (b) { gs.platform = b.getAttribute('data-plat'); updateUI(); }
        });
        $('game-filter-ext').addEventListener('click', e => {
            const s = e.target.closest('[data-status]');
            const f = e.target.closest('[data-format]');
            const t = e.target.closest('[data-trophy]');
            const m = e.target.closest('[data-mode]');
            if (m) gs.online = m.getAttribute('data-mode');
            else if (s) gs.status = s.getAttribute('data-status');
            else if (f) gs.format = f.getAttribute('data-format');
            else if (t) gs.trophy = t.getAttribute('data-trophy');
            else if (e.target.closest('#game-reset-filters')) { gs.platform = ''; gs.status = ''; gs.format = ''; gs.trophy = ''; gs.online = ''; const q = $('search-games'); if (q) q.value = ''; }
            else return;
            updateUI();
        });

        const grid = $('games-grid');
        grid.addEventListener('click', e => {
            const card = e.target.closest('[data-gid]');
            if (!card) return;
            const id = Number(card.dataset.gid);
            const btn = e.target.closest('[data-act]');
            if (!btn) { openGameDetail(id); return; }
            e.stopPropagation();
            const item = gameById(id);
            if (!item) return;
            if (btn.dataset.act === 'edit') openGameModal(id);
            else if (btn.dataset.act === 'del') deleteGame(id);
            else if (btn.dataset.act === 'cycle') {
                setStatus(item, CYCLE[(CYCLE.indexOf(stOf(item)) + 1) % CYCLE.length]);
                commit();
                showToast(`<strong>${esc(item.title)}</strong>: ${stOf(item) ? STATUS[stOf(item)].icon + ' ' + STATUS[stOf(item)].label : 'статус снят'}`);
            }
        });
        grid.addEventListener('keydown', e => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-gid]')) {
                e.preventDefault();
                openGameDetail(e.target.dataset.gid);
            }
        });
        initStatusMenu(grid);
    }

    /* ПКМ (или долгий тап) по кнопке статуса — всплывающее меню с выбором любого статуса */
    function initStatusMenu(grid) {
        let menu = null, curId = null, opener = null;

        function close() {
            if (!menu) return;
            const m = menu;
            menu = null;
            m.classList.remove('is-open');
            m.classList.add('is-closing');
            const rm = () => m.remove();
            m.addEventListener('transitionend', rm, { once: true });
            setTimeout(rm, 260);
            if (opener && document.contains(opener)) opener.classList.remove('is-ctx');
            opener = null;
        }

        function pick(value) {
            const item = gameById(curId);
            close();
            if (!item) return;
            if (stOf(item) === value) return;
            setStatus(item, value);
            commit();
            showToast(`<strong>${esc(item.title)}</strong>: ${stOf(item) ? STATUS[stOf(item)].icon + ' ' + STATUS[stOf(item)].label : 'статус снят'}`);
        }

        function open(btn, x, y) {
            close();
            const card = btn.closest('[data-gid]');
            const item = card && gameById(Number(card.dataset.gid));
            if (!item) return;
            curId = item.id;
            opener = btn;
            btn.classList.add('is-ctx');
            const cur = stOf(item);

            const m = document.createElement('div');
            m.className = 'st-menu';
            m.setAttribute('role', 'menu');
            m.setAttribute('aria-label', 'Статус игры');
            m.innerHTML = `<div class="st-menu-h"><span class="st-menu-t">Статус игры</span><span class="st-menu-g">${esc(item.title)}</span></div><div class="st-menu-grid">` +
                STATUS_KEYS.concat(['']).map((k, n) => {
                    const S = k ? STATUS[k] : { icon: '⊘', label: 'Без статуса' };
                    return `<button type="button" role="menuitem" data-v="${k}" class="st-menu-it st-${k || 'none'}${(cur || '') === k ? ' is-cur' : ''}" style="--i:${n}"><i>${S.icon}</i><span>${S.label}</span>${(cur || '') === k ? '<b>✓</b>' : ''}</button>`;
                }).join('') + '</div>';
            document.body.appendChild(m);
            menu = m;

            // позиция: у курсора, но не за краем экрана; анимация растёт из точки клика
            const w = m.offsetWidth, h = m.offsetHeight, pad = 8;
            const left = Math.max(pad, Math.min(x, innerWidth - w - pad));
            const flipUp = y + h + pad > innerHeight;
            const top = Math.max(pad, flipUp ? y - h : y);
            m.style.left = left + 'px';
            m.style.top = top + 'px';
            m.style.transformOrigin = `${Math.min(Math.max(x - left, 0), w)}px ${flipUp ? '100%' : '0'}`;
            void m.offsetWidth;
            m.classList.add('is-open');
            (m.querySelector('.is-cur') || m.querySelector('.st-menu-it')).focus({ preventScroll: true });
        }

        grid.addEventListener('contextmenu', e => {
            const btn = e.target.closest('[data-act="cycle"]');
            if (!btn) return;
            e.preventDefault();
            e.stopPropagation();
            const r = btn.getBoundingClientRect();
            // при вызове с клавиатуры (Shift+F10) координат нет — открываем под кнопкой
            open(btn, e.clientX || r.left, e.clientY || r.bottom + 4);
        });
        // долгое нажатие на телефоне открывает меню само (contextmenu); клик после него не должен менять статус
        document.addEventListener('click', e => {
            if (menu && !menu.contains(e.target)) { close(); if (e.target.closest?.('[data-act="cycle"]')) e.stopPropagation(); }
        }, true);

        document.addEventListener('click', e => {
            const b = e.target.closest?.('.st-menu-it');
            if (b && menu && menu.contains(b)) pick(b.dataset.v);
        });
        document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) { if (!e.target.closest?.('[data-act="cycle"]')) close(); } }, true);
        document.addEventListener('contextmenu', e => { if (menu && !menu.contains(e.target) && !e.target.closest?.('[data-act="cycle"]')) close(); }, true);
        document.addEventListener('scroll', close, true);
        addEventListener('resize', close);
        document.addEventListener('keydown', e => {
            if (!menu) return;
            const items = [...menu.querySelectorAll('.st-menu-it')];
            const i = items.indexOf(document.activeElement);
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const o = opener; close(); o?.focus?.(); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(i + 3, items.length - 1)].focus(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(i - 3, 0)].focus(); }
            else if (e.key === 'Tab') close();
        }, true);
    }

    /* =====================================================
       Отрисовка списка
       ===================================================== */
    function filteredGames(all) {
        const q = ($('search-games')?.value || '').toLowerCase().trim();
        return all.filter(i => {
            if (gs.platform && (i.platform || 'Другое') !== gs.platform) return false;
            if (gs.status === 'none' ? stOf(i) : (gs.status && stOf(i) !== gs.status)) return false;
            if (gs.format === 'disc' && i.digital) return false;
            if (gs.format === 'digital' && !i.digital) return false;
            if (gs.trophy && trophyState(i) !== gs.trophy) return false;
            if (gs.online === 'coop' ? !i.coop : (gs.online && !hasOnlineMode(i))) return false;
            if (window.mhRv && !window.mhRv.pass(i)) return false;
            if (window.mhSim && !window.mhSim.pass(i)) return false;
            if (!q) return true;
            const st = stOf(i) ? STATUS[stOf(i)].label : '';
            return [i.title, i.platform, platMeta(i.platform).code, i.developer, i.publisher, i.edition, i.region,
                i.year, i.discCode, i.note, resumeOf(i), st, i.digital ? 'цифровая цифра digital' : 'диск', hasOnlineMode(i) ? 'онлайн online' : '', i.coop ? 'кооператив коп coop' : '', window.mhSim ? window.mhSim.text(i) : '']
                .some(v => String(v ?? '').toLowerCase().includes(q));
        });
    }

    // Одна сводка на одну отрисовку. При редактировании и импорте кэш сбрасывать не нужно.
    function gameSummary(all) {
        const cnt = Object.fromEntries(STATUS_KEYS.map(k => [k, 0]));
        const counts = Object.create(null);
        let none = 0, plat100 = 0, tSome = 0, digital = 0, hours = 0, pile = 0, cib = 0;
        let withOnline = 0, onlineCount = 0, coopCount = 0, dlcTotal = 0;
        for (const i of all) {
            const st = stOf(i), trophy = trophyState(i), platform = i.platform || 'Другое';
            counts[platform] = (counts[platform] || 0) + 1;
            if (!st) none++;
            else if (Object.hasOwn(cnt, st)) cnt[st]++;
            if (st === 'backlog') pile += Number(i.price) || 0;
            if (trophy === 'full') plat100++;
            else if (trophy === 'some') tSome++;
            if (i.digital) digital++;
            if (i.hasOnline) withOnline++;
            if (hasOnlineMode(i)) onlineCount++;
            if (i.coop) coopCount++;
            if (isCIB(i)) cib++;
            hours += totalHours(i);
            if (window.mhDlcCount) dlcTotal += window.mhDlcCount(i);
        }
        const countable = all.length - NOT_COUNTED.reduce((n, k) => n + cnt[k], 0);
        return { cnt, counts, countable, none, plat100, tSome, digital, hours, pile, cib,
            withOnline, onlineCount, coopCount, dlcTotal };
    }

    function renderStrip(all, summary) {
        const strip = $('game-strip');
        if (!strip) return;
        if (!all.length) { strip.classList.add('hidden'); return; }
        strip.classList.remove('hidden');
        const { cnt, none, countable, plat100, hours, withOnline, digital, pile, cib, dlcTotal } = summary;
        const total = all.length;
        const pct = countable ? Math.round(cnt.completed / countable * 100) : 0;
        const seg = k => `<span class="gs-seg st-${k}" style="width:${cnt[k] / total * 100}%" title="${STATUS[k].label}: ${cnt[k]}"></span>`;
        strip.innerHTML = `
            <div class="flex flex-wrap justify-between gap-2 text-xs mb-3">
                <span class="uppercase font-black tracking-widest text-gray-500">Игровой бэклог</span>
                <span class="font-mono text-cyan-400 font-bold">${cnt.completed} из ${countable} пройдено · ${pct}%</span>
            </div>
            <div class="gs-bar" role="img" aria-label="Прогресс прохождения: ${pct}%">${['completed', 'playing', 'unfinished', 'backlog', 'online', 'sandbox', 'dropped', 'skipped', 'app'].map(seg).join('')}</div>
            <div class="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-xs text-gray-400">
                ${STATUS_KEYS.filter(k => cnt[k] || CORE_STATUS.includes(k)).map(k => `<span class="st-${k}"><span style="color:var(--sc)">${STATUS[k].icon}</span> ${STATUS[k].label}: <b class="text-white">${cnt[k]}</b></span>`).join('')}
                ${plat100 ? `<span>🏆 100% ачивок: <b class="text-white">${plat100}</b></span>` : ''}
                ${none ? `<span>Без статуса: <b class="text-white">${none}</b></span>` : ''}
                <span>⏱ Наиграно: <b class="text-white">${hoursText(hours)}</b></span>
                <span>☁️ Цифровых: <b class="text-white">${digital}</b></span>
                ${dlcTotal ? `<span>🧩 Дополнений: <b class="text-white">${dlcTotal}</b></span>` : ''}
                ${cib ? `<span>📦 CIB: <b class="text-white">${cib}</b></span>` : ''}
                ${withOnline ? `<span>🌐 Сюжет + онлайн: <b class="text-white">${withOnline}</b></span>` : ''}
                ${pile ? `<span>💸 Ждёт прохождения на: <b class="text-white">${pile} ₴</b></span>` : ''}
            </div>`;
    }

    function chipHTML(attr, value, label, on, count) {
        return `<button type="button" class="gf-chip${on ? ' is-on' : ''}" ${attr}="${esc(value)}">${label}${count != null ? ` <span class="gp-count">${count}</span>` : ''}</button>`;
    }

    function renderFilters(all, summary) {
        const { counts, cnt, none: noneCount, digital: digitalCount, onlineCount, coopCount, plat100: tFull, tSome } = summary;
        // платформы
        const plats = Object.keys(counts).sort((a, b) => platOrder(a) - platOrder(b) || a.localeCompare(b, 'ru'));
        if (gs.platform && !counts[gs.platform]) gs.platform = '';
        const platBar = $('game-platform-filters');
        if (platBar) {
            platBar.innerHTML = `<button type="button" class="gp-chip${!gs.platform ? ' is-on' : ''}" data-plat="" style="padding-left:12px">Все <span class="gp-count">${all.length}</span></button>` +
                plats.map(p => `<button type="button" class="gp-chip${gs.platform === p ? ' is-on' : ''}" data-plat="${esc(p)}" aria-pressed="${gs.platform === p}">${platBadge(p)}<span class="gp-count">${counts[p]}</span></button>`).join('');
        }

        // статусы
        const sc = k => cnt[k];
        if (gs.status === 'none' && !noneCount) gs.status = '';
        const statusBox = $('game-status-chips');
        if (statusBox) {
            statusBox.innerHTML = chipHTML('data-status', '', 'Все', !gs.status) +
                STATUS_KEYS.filter(k => CORE_STATUS.includes(k) || sc(k) || gs.status === k)
                    .map(k => chipHTML('data-status', k, `${STATUS[k].icon} ${STATUS[k].label}`, gs.status === k, sc(k))).join('') +
                (noneCount ? chipHTML('data-status', 'none', 'Без статуса', gs.status === 'none', noneCount) : '');
        }

        // формат
        const formatBox = $('game-format-chips');
        if (formatBox) {
            formatBox.innerHTML = chipHTML('data-format', '', 'Все', !gs.format) +
                chipHTML('data-format', 'disc', '💿 Диски', gs.format === 'disc', all.length - digitalCount) +
                chipHTML('data-format', 'digital', '☁️ Цифровые', gs.format === 'digital', digitalCount);
        }

        // режим: показываем фильтр, только если есть игры с онлайном
        if (gs.online === '1' && !onlineCount) gs.online = '';
        if (gs.online === 'coop' && !coopCount) gs.online = '';
        $('game-mode-group')?.classList.toggle('hidden', !(onlineCount || coopCount));
        const modeBox = $('game-mode-chips');
        if (modeBox) {
            modeBox.innerHTML = chipHTML('data-mode', '', 'Все', !gs.online) +
                (onlineCount ? chipHTML('data-mode', '1', '🌐 Есть онлайн', gs.online === '1', onlineCount) : '') +
                (coopCount ? chipHTML('data-mode', 'coop', '🤝 Кооператив', gs.online === 'coop', coopCount) : '');
        }

        // ачивки: показываем фильтр, только если хоть одна игра их отслеживает
        if (gs.trophy && !(gs.trophy === 'full' ? tFull : tSome)) gs.trophy = '';
        $('game-trophy-group')?.classList.toggle('hidden', !(tFull || tSome));
        const trophyBox = $('game-trophy-chips');
        if (trophyBox) {
            trophyBox.innerHTML = chipHTML('data-trophy', '', 'Все', !gs.trophy) +
                chipHTML('data-trophy', 'full', '🏆 100%', gs.trophy === 'full', tFull) +
                chipHTML('data-trophy', 'some', '🎯 Собираю', gs.trophy === 'some', tSome);
        }

        const active = gs.platform || gs.status || gs.format || gs.trophy || gs.online || ($('search-games')?.value || '').trim();
        $('game-reset-filters')?.classList.toggle('hidden', !active);

        document.querySelectorAll('#game-sort-bar [data-sort]').forEach(b => b.classList.toggle('is-on', b.dataset.sort === gs.sort));
        const sel = $('game-sort-sel'); if (sel) sel.value = gs.sort;
        const dirBtn = $('game-sort-dir');
        if (dirBtn) {
            const L = { title: ['А → Я', 'Я → А'], hours: ['Больше часов сверху', 'Меньше часов сверху'], perhour: ['Выгодные сверху', 'Дорогие по часу сверху'], price_desc: ['Дорогие сверху', 'Дешёвые сверху'],
                year_desc: ['Новее сверху', 'Старее сверху'], fav: ['Любимые сверху', 'Любимые снизу'], rating: ['Лучшие сверху', 'Худшие сверху'], recent: ['Новые сверху', 'Старые сверху'] };
            const l = L[gs.sort] || ['По порядку', 'В обратном порядке'];
            dirBtn.textContent = (gs.dir < 0 ? '↑ ' : '↓ ') + l[gs.dir < 0 ? 1 : 0];
            dirBtn.title = 'Нажмите, чтобы перевернуть порядок';
        }
    }

    function trophyChip(i) {
        const t = trophyState(i);
        if (!t) return '';
        if (t === 'full') return `<span class="gd-chip is-gold">${esc(trophyInfo(i.platform).full)}</span>`;
        const done = Number(i.trophyDone) || 0, total = Number(i.trophyTotal) || 0;
        return `<span class="gd-chip">🎯 ${total ? `${done}/${total}` : 'ачивки'}</span>`;
    }

    /* Обложка — это data:image/…;base64 на десятки КБ. esc() прогонял её через 5 регулярок на каждую карточку;
       в base64 нет символов & < > " ', поэтому одной быстрой проверкой обходимся без экранирования.
       lazy = карточка за пределами первой порции: <img> без src (src подставит fillGameImgs, когда карточка станет видна) —
       так браузер не разбирает десятки мегабайт HTML ради скрытых карточек. */
    const safeAttr = v => (/["&<>']/.test(v) ? esc(v) : v);
    const imgTag = (src, cls, fit) => `<img src="${safeAttr(src)}" alt="" loading="lazy" decoding="async" class="${cls}"${fit ? ` style="${window.mhFitCss(fit)}"` : ''}>`;

    /* Карточки за пределами первой порции рождаются «заглушками»: только внешний тег (data-gid, класс, aria) без содержимого.
       Содержимое достраивается, когда карточка становится видна (67-lazy-lists.js → apply → mhFillGameImgs).
       Раньше строились и разбирались браузером все карточки целиком (≈40 узлов и картинка-base64 на каждую), а потом прятались. */
    function fillGameImgs(grid) {
        grid = grid || $('games-grid');
        if (!grid) return;
        const stubs = grid.querySelectorAll('[data-stub]:not([data-lz])');
        if (!stubs.length) return;
        const covers = data.gameViewMode === 'covers';
        const byId = new Map((data.games || []).map(x => [x.id, x]));
        stubs.forEach(card => {
            card.removeAttribute('data-stub');
            const g = byId.get(Number(card.dataset.gid));
            if (g) card.insertAdjacentHTML('afterbegin', cardInner(g, covers));   // afterbegin: кнопки, добавленные другими модулями (⭐ и т. п.), остаются на месте
        });
        document.dispatchEvent(new CustomEvent('mh-game-cards-ready'));          // 19-features / 73-compact-ui докладывают свои кнопки на новые карточки
    }
    window.mhFillGameImgs = fillGameImgs;

    /* v21.11: «пройдено» светится изумрудным, «100% ачивок» — золотой переливающейся рамкой (стили в css/games.css) */
    const gcClass = i => trophyState(i) === 'full' ? ' gc-plat' : (stOf(i) === 'completed' ? ' gc-done' : '');
    window.mhGameGlow = gcClass;

    function cardHTML(i, covers, lazy) {
        const tag = covers ? 'div' : 'article';
        const open = covers
            ? `<div class="game-card${i.hidden ? ' is-hidden-game' : ''}${gcClass(i)} relative aspect-square group rounded-2xl overflow-hidden glass border border-white/10 hover:border-[var(--theme-btn)] hover:scale-105 transition-all" data-gid="${i.id}"${lazy ? ' data-lz="1" data-stub="1"' : ''} tabindex="0" role="button" aria-label="Открыть: ${esc(i.title)}">`
            : `<article class="game-card${i.hidden ? ' is-hidden-game' : ''}${gcClass(i)} glass p-4 rounded-3xl relative group border border-white/5 hover:border-[var(--theme-btn)] transition-all" data-gid="${i.id}"${lazy ? ' data-lz="1" data-stub="1"' : ''} tabindex="0" role="button" aria-label="Открыть: ${esc(i.title)}">`;
        return open + (lazy ? '' : cardInner(i, covers)) + `</${tag}>`;
    }

    function cardInner(i, covers) {
        const st = stOf(i);
        const src = imgSrc(i.img);
        const stInfo = st ? STATUS[st] : null;
        if (covers) {
            return `
                ${src ? imgTag(src, 'w-full h-full object-cover', i.imgFit?.sq)
                      : `<div class="game-ph w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-purple-900/40 to-cyan-900/40 p-2 text-center"><span class="text-3xl">🎮</span><span class="text-[10px] font-black truncate w-full mt-2">${esc(i.title)}</span></div>`}
                <span class="game-tile-plat">${platBadge(i.platform)}</span>
                ${i.hidden ? '<span class="game-hid-badge">🙈 Скрыта</span>' : ''}
                ${st ? `<span class="st-dot st-${st}" title="${stInfo.label}"></span>` : ''}
                ${trophyState(i) === 'full' ? '<span class="absolute right-1.5 top-9 text-sm drop-shadow" title="100% ачивок">🏆</span>' : ''}
                ${(i.hasOnline || i.coop) ? `<span class="absolute right-1.5 bottom-1.5 text-sm drop-shadow" title="${i.coop ? 'Кооператив' : 'Есть онлайн-режим'}">${i.hasOnline ? '🌐' : ''}${i.coop ? '🤝' : ''}</span>` : ''}
                ${window.mhDlcCount && window.mhDlcCount(i) ? `<span class="absolute left-1.5 bottom-1.5 text-[10px] font-black bg-black/70 rounded-full px-1.5 py-0.5" title="Куплено дополнений">🧩 ${window.mhDlcCount(i)}</span>` : ''}
                <div class="game-ov absolute inset-0 bg-black/85 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity p-2 flex flex-col justify-between text-[10px]">
                    <div><p class="font-black truncate">${esc(i.title)}</p><p class="text-gray-400"><span${priceTip(i)}>${fmtPrice(i)}</span></p>${perHourTag(i, 'card') ? `<p>${perHourTag(i, 'card')}</p>` : ''}${st ? `<p class="st-${st}" style="color:var(--sc)">${stInfo.icon} ${stInfo.label}</p>` : ''}${resumeOf(i) ? `<p class="game-resume is-tile">⏸ ${esc(resumeOf(i))}</p>` : ''}</div>
                    <div class="flex gap-1 justify-end"><button type="button" data-act="hidegame" class="bg-white/10 rounded p-1" aria-label="${i.hidden ? 'Вернуть в список' : 'Скрыть игру'}" title="${i.hidden ? 'Вернуть в список' : 'Скрыть игру'}">${i.hidden ? '👁' : '🙈'}</button><button type="button" data-act="edit" class="bg-white/10 rounded p-1" aria-label="Изменить">✏️</button><button type="button" data-act="del" class="bg-red-500/20 text-red-300 rounded p-1" aria-label="Удалить">✕</button></div>
                </div>`;
        }
        const extras = [
            i.hidden ? '<span class="gd-chip">🙈 Скрыта</span>' : '',
            i.digital ? '<span class="gd-chip">☁️ Цифровая</span>' : '',
            i.hasOnline ? '<span class="gd-chip is-online">🌐 Онлайн</span>' : '',
            i.coop ? '<span class="gd-chip is-online">🤝 Кооператив</span>' : '',
            isCIB(i) ? '<span class="gd-chip is-ok">CIB</span>' : '',
            i.store ? `<span class="gd-chip">🛍️ ${esc(i.store)}</span>` : '',
            i.region ? `<span class="gd-chip">${esc(i.region)}</span>` : '',
            trophyChip(i)
        ].join('');
        const meta = [
            (i.note || '').trim() ? '📝' : '',
            photosOf(i).length ? `📷 ${photosOf(i).length}` : '',
            window.mhDlcCount && window.mhDlcCount(i) ? `🧩 ${window.mhDlcCount(i)}` : '',
            Number(i.hours) ? `⏱ ${hoursText(i.hours)}` : ''
        ].filter(Boolean).join(' · ');
        return `
            <div class="flex gap-4">
                <div class="w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-white/10 bg-gradient-to-tr from-purple-900/40 to-cyan-900/40 flex items-center justify-center text-3xl">
                    ${src ? imgTag(src, 'w-full h-full object-cover', i.imgFit?.sq) : '🎮'}
                </div>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">${platBadge(i.platform)}${extras}</div>
                    <h3 class="font-black text-white text-base truncate mt-1.5" title="${esc(i.title)}">${esc(i.title)}</h3>
                    <p class="text-purple-300 text-xs mt-0.5"><span${priceTip(i)}>${fmtPrice(i)}</span>${perHourTag(i, 'card')}</p>
                    <p class="text-[10px] text-gray-500 mt-1 truncate">${esc(i.developer || 'Разработчик не указан')}${i.publisher ? ' • ' + esc(i.publisher) : ''}</p>
                    ${resumeOf(i) ? `<p class="game-resume" title="${esc(resumeOf(i))}">⏸ Остановился: ${esc(resumeOf(i))}</p>` : ''}
                </div>
            </div>
            <div class="mt-3 pt-3 border-t border-white/5 text-[10px] text-gray-400 space-y-2">
                ${i.year || i.edition ? `<div>${i.year ? '📅 ' + esc(i.year) : '💿'}${i.edition ? ' • ' + esc(i.edition) : ''}${i.condition ? ` • <span class="text-cyan-400">${esc(i.condition)}</span>` : ''}</div>` : ''}
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" data-act="cycle" class="st-pill st-${st || 'none'}" title="ЛКМ — следующий статус · ПКМ — выбрать из списка">${st ? stInfo.icon + ' ' + stInfo.label : '＋ Статус'}</button>
                    ${rvCardRate(i, i.rating ? '⭐'.repeat(Math.max(0, Math.min(5, Number(i.rating) || 0))) : '')}
                    ${meta ? `<span class="ml-auto text-gray-500">${meta}</span>` : ''}
                </div>
            </div>
            <div class="game-act absolute right-3 top-3 flex gap-1">
                <button type="button" data-act="hidegame" class="bg-black/80 p-1.5 rounded-xl border border-white/10" aria-label="${i.hidden ? 'Вернуть в список' : 'Скрыть игру'}" title="${i.hidden ? 'Вернуть в список' : 'Скрыть игру'}">${i.hidden ? '👁' : '🙈'}</button>
                <button type="button" data-act="edit" class="bg-black/80 p-1.5 rounded-xl border border-white/10" aria-label="Изменить">✏️</button>
                <button type="button" data-act="del" class="bg-red-950/80 text-red-300 p-1.5 rounded-xl border border-red-500/20" aria-label="Удалить">✕</button>
            </div>`;
    }

    /* Плитки над списком: «Платформ» считает 11-render.js; «Пройдено» и «Любимая платформа» — здесь */
    function renderGameTiles({ countable, cnt, counts: byPlat }) {
        const doneEl = $('games-owned-count'), favEl = $('games-latest-platform');
        if (doneEl) doneEl.textContent = countable ? `${cnt.completed} из ${countable}` : '—';
        if (favEl) {
            const top = Object.entries(byPlat).sort((a, b) => b[1] - a[1])[0];
            favEl.textContent = top ? `${top[0]} · ${top[1]}` : '—';
        }
    }

    function renderGamesX(searchItems) {
        const grid = $('games-grid');
        if (!grid || $('games')?.classList.contains('hidden')) return;
        const all = searchItems || data.games || [];
        if (searchItems) {
            // Поиск не меняет сводку, коллекции, сортировку и счётчики фильтров.
            const active = gs.platform || gs.status || gs.format || gs.trophy || gs.online || ($('search-games')?.value || '').trim();
            $('game-reset-filters')?.classList.toggle('hidden', !active);
        } else {
            const summary = gameSummary(all);
            renderGameTiles(summary);
            renderStrip(all, summary);
            renderFilters(all, summary);
        }
        const items = filteredGames(all).sort(COMPARE[gs.sort] || byTitle);
        if (gs.dir < 0 && gs.sort !== 'platform' && gs.sort !== 'fav') items.reverse();
        const covers = data.gameViewMode === 'covers';
        grid.className = covers
            ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4 p-2'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-2';

        if (!items.length) {
            grid.innerHTML = `<div class="col-span-full glass no-hover rounded-3xl p-12 text-center text-gray-500 italic">${
                all.length ? 'Под такие фильтры ничего не подошло. Попробуйте сбросить их 🔎' : 'Пока нет игр. Самое время добавить первый диск 🎮'}</div>`;
            return;
        }

        let html = '';
        let lastGroup = null, favN = -1;
        // размер первой порции (67-lazy-lists.js): остальные карточки сразу рождаются скрытыми и без картинок, а не строятся целиком ради скрытия
        const firstN = window.MirvelLazy && window.MirvelLazy.plan ? window.MirvelLazy.plan('games-grid', items.slice(0, 6).map(x => x.id).join('|'), items.length) : 0;
        const groupN = gs.sort === 'platform' ? (() => { const m = {}; items.forEach(x => { const p = x.platform || 'Другое'; const g = m[p] || (m[p] = { n: 0, sum: 0 }); g.n++; g.sum += Number(x.price) || 0; }); return m; })() : null;   // раньше на каждую группу заново фильтровался весь список
        items.forEach((i, idx) => {
            const lazy = !!firstN && idx >= firstN;
            const lzAttr = lazy ? ' data-lz="1"' : '';
            if (gs.sort === 'platform') {
                const p = i.platform || 'Другое';
                if (p !== lastGroup) {
                    lastGroup = p;
                    const group = groupN[p];
                    const sum = group.sum;
                    html += `<div class="col-span-full flex items-center gap-3 mt-2"${lzAttr}>${platBadge(p, true)}<span class="text-sm font-black">${esc(p)}</span><span class="text-xs text-gray-500">${group.n} шт. · ${sum} ₴</span><span class="h-px flex-1 bg-white/10"></span></div>`;
                }
            }
            if (gs.sort === 'fav') {
                // подписи групп — только если в списке есть и любимые, и остальные
                if (favN < 0) favN = items.filter(x => x.fav).length;       // считаем один раз, а не на каждую карточку (было O(n²))
                if (favN && favN < items.length) {
                    const g = i.fav ? 'fav' : 'rest';
                    if (g !== lastGroup) {
                        lastGroup = g;
                        html += `<div class="col-span-full flex items-center gap-3 mt-2"${lzAttr}><span class="text-sm font-black">${g === 'fav' ? '⭐ Любимые' : 'Остальные'}</span><span class="text-xs text-gray-500">${g === 'fav' ? favN : items.length - favN} шт.</span><span class="h-px flex-1 bg-white/10"></span></div>`;
                    }
                }
            }
            html += cardHTML(i, covers, lazy);
        });
        grid.innerHTML = html;
        fillGameImgs(grid);   // видимые карточки получают картинки сразу
    }

    renderGames = renderGamesX;
    window.setGameSort = mode => { gs.sort = mode; rememberSort(); updateUI(); };
    window.setGamePlatformFilter = p => { gs.platform = p || ''; updateUI(); };

    /* =====================================================
       Форма добавления / редактирования: платформа, статус, код диска, часы
       ===================================================== */
    let mStatus = '';
    let pendingReopen = null;
    let reopenCur = null;

    function ensurePlatformOptions(extraName) {
        const sel = $('game-platform');
        const names = PLATFORMS.map(p => p[0]);
        if (extraName && !names.includes(extraName)) names.push(extraName);
        const have = new Set([...sel.options].map(o => o.value));
        names.forEach(n => {
            if (!have.has(n)) { const o = document.createElement('option'); o.textContent = n; o.value = n; sel.appendChild(o); }
        });
    }

    let pickFam = 'ps'; // какое семейство сейчас раскрыто в форме

    function setPickerValue(name, { fromClick = false } = {}) {
        const sel = $('game-platform');
        ensurePlatformOptions(name);
        if (name) sel.value = name;
        const cur = sel.value;
        pickFam = familyOf(cur);
        // выбрали Steam / Epic / GOG — игра цифровая, не заставляем ставить галочку вручную
        if (fromClick && DIGITAL_STORES.has(cur) && $('game-digital')) $('game-digital').checked = true;
        renderPicker();
    }

    function renderPicker() {
        const cur = $('game-platform').value;
        const fams = $('gx-fams');
        if (fams) {
            fams.querySelectorAll('[data-fam]').forEach(b => {
                b.classList.toggle('hidden', famHidden(b.dataset.fam) && b.dataset.fam !== pickFam);
                const on = b.dataset.fam === pickFam;
                b.classList.toggle('is-on', on);
                b.setAttribute('aria-pressed', String(on));
            });
        }
        const box = $('gx-platforms');
        if (box) {
            const list = PLATFORMS.filter(p => p[2] === pickFam && (!platHidden(p[0]) || p[0] === cur));
            box.innerHTML = list.map(p => `<button type=\"button\" class=\"gx-plat${p[0] === cur ? ' is-on' : ''}\" data-plat=\"${esc(p[0])}\" title=\"${esc(p[0])}\" aria-pressed=\"${p[0] === cur}\">${platBadge(p[0])}</button>`).join('');
        }
        const nameEl = $('gx-plat-name');
        if (nameEl) nameEl.textContent = cur;
    }

    function renderModalStatus() {
        const box = $('gx-status');
        if (!box) return;
        box.innerHTML = STATUS_KEYS.map(k =>
            `<button type="button" class="gx-status st-${k}${mStatus === k ? ' is-on' : ''}" data-status="${k}" aria-pressed="${mStatus === k}">${STATUS[k].icon} ${STATUS[k].label}</button>`).join('');
        // «Где остановился» — только у «Недопройдено» и «В процессе»
        $('gx-resume-box')?.classList.toggle('hidden', !RESUME_ST.includes(mStatus));
    }

    function setupModal() {
        const sel = $('game-platform');
        const modal = $('game-modal');
        if (!sel || !modal || $('gx-block')) return;
        ensurePlatformOptions();

        // выбор платформы: бейджи вместо выпадающего списка (select остаётся скрытым — на него опирается сохранение)
        const platCell = sel.parentElement;
        const row = platCell.parentElement;
        const picker = document.createElement('div');
        picker.id = 'gx-picker';
        picker.innerHTML = `
            <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">Платформа</label>
            <div id="gx-fams" class="flex flex-wrap gap-2" role="group" aria-label="Семейство платформ">
                ${FAMILY_KEYS.map(f => `<button type="button" class="gx-fam" data-fam="${f}" style="--pc:${FAMILIES[f].color}"><span class="plat-ico" aria-hidden="true">${FAMILIES[f].glyph}</span>${esc(FAMILIES[f].name)}</button>`).join('')}
            </div>
            <div id="gx-platforms" class="flex flex-wrap gap-1 mt-2.5" role="group" aria-label="Версия платформы"></div>
            <p class="text-xs text-gray-500 mt-1.5">Выбрано: <span id="gx-plat-name" class="text-white font-bold"></span></p>`;
        row.insertAdjacentElement('beforebegin', picker);
        platCell.classList.add('hidden');
        row.className = 'grid grid-cols-1 gap-3 hidden';
        // «Регион» убран из формы: задаётся на странице игры (кнопка PAL / NTSC…). Скрытый select остаётся,
        // чтобы при редактировании уже выставленный регион не затирался.
        picker.addEventListener('click', e => {
            const v = e.target.closest('[data-plat]');
            if (v) { setPickerValue(v.dataset.plat, { fromClick: true }); return; }
            const f = e.target.closest('[data-fam]');
            if (!f) return;
            pickFam = f.dataset.fam;
            // у «Другое» одна версия — выбираем сразу
            if (pickFam === 'other') { setPickerValue('Другое', { fromClick: true }); return; }
            // клик по семейству сразу ставит платформу из него (иначе «Выбрано» оставалось старым, и казалось, что «Телефон» не ставится);
            // если текущая платформа уже из этого семейства — ничего не меняем
            const curPlat = $('game-platform').value;
            if (familyOf(curPlat) !== pickFam) {
                const DEF = { ps: 'PlayStation 5', xbox: 'Xbox Series', nin: 'Nintendo Switch' };
                const list = PLATFORMS.filter(p => p[2] === pickFam && !platHidden(p[0])).map(p => p[0]);
                const first = list.includes(DEF[pickFam]) ? DEF[pickFam] : list[0];
                if (first) {
                    // уходим с цифрового магазина на физическую платформу — снимаем «цифровую» галочку, что поставилась сама
                    if (DIGITAL_STORES.has(curPlat) && !DIGITAL_STORES.has(first) && $('game-digital')) $('game-digital').checked = false;
                    setPickerValue(first, { fromClick: true }); return;
                }
            }
            renderPicker();
        });

        // статус, код диска, часы — перед блоком оценки
        const ratingBlock = $('game-rating-stars').parentElement;
        const block = document.createElement('div');
        block.id = 'gx-block';
        block.className = 'space-y-3';
        block.innerHTML = `
            <div>
                <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">Статус прохождения</label>
                <div id="gx-status" class="flex flex-wrap gap-2" role="group" aria-label="Статус"></div>
                <div id="gx-resume-box" class="hidden mt-2.5">
                    <label for="gx-resume" class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">⏸ Где остановился <span class="normal-case font-semibold text-gray-600">· глава, миссия, чекпоинт</span></label>
                    <input id="gx-resume" maxlength="120" placeholder="Например: Глава 5, после босса в шахте" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm">
                </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <input id="gx-disc" maxlength="40" placeholder="Код диска (SLES-50382…)" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm">
                <input id="gx-hours" type="number" min="0" step="any" placeholder="Наиграно, часов" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white text-sm">
            </div>
            <label class="flex items-start gap-2 text-sm text-gray-300 cursor-pointer"><input type="checkbox" id="gx-online" class="accent-purple-500 mt-1"> <span>🌐 Есть онлайн-режим помимо сюжета<small class="block text-[11px] text-gray-500">Сюжетный статус остаётся как есть, а онлайн отмечается отдельно (GTA, Call of Duty, Mortal Kombat…).</small></span></label>
            <p class="text-[11px] text-gray-500">🌐 Статус «Онлайн-игра» — только для игр вообще без сюжета (Among Us, Crash Team Rumble). 💤 «Не в планах» — лежит, но сейчас не интересно.</p>
            <p class="text-[11px] text-gray-500">Заметки, комплектность, ачивки и фото — на странице игры (нажмите на карточку).</p>`;
        ratingBlock.insertAdjacentElement('beforebegin', block);
        $('gx-status').addEventListener('click', e => {
            const b = e.target.closest('[data-status]');
            if (!b) return;
            mStatus = mStatus === b.dataset.status ? '' : b.dataset.status;
            renderModalStatus();
        });

        // убираем дубль id у статуса обложки (в исходной разметке он повторяется)
        const dups = modal.querySelectorAll('#game-img-status');
        for (let k = 1; k < dups.length; k++) dups[k].remove();
    }

    const openBase = window.openGameModal;
    window.openGameModal = (id = null) => {
        const item = id ? gameById(id) : null;
        ensurePlatformOptions(item?.platform);
        openBase(id);
        if (!item && platHidden($('game-platform').value)) {
            const f = PLATFORMS.find(p => !platHidden(p[0]));
            if (f) $('game-platform').value = f[0];
        }
        setPickerValue($('game-platform').value);
        mStatus = item ? stOf(item) : '';
        renderModalStatus();
        $('gx-disc').value = item?.discCode || '';
        $('gx-resume').value = (item && typeof item.resume === 'string') ? item.resume.slice(0, RESUME_MAX) : '';
        $('gx-hours').value = item?.hours || '';
        $('gx-online').checked = !!item?.hasOnline;
        reopenCur = pendingReopen;
        pendingReopen = null;
    };

    const saveBase = window.saveGameItem;
    window.saveGameItem = async (...args) => {
        const editId = Number($('game-edit-id').value) || null;
        const before = new Set((data.games || []).map(x => x.id));
        const ex = {
            status: mStatus,
            discCode: $('gx-disc').value.trim(),
            hours: Math.max(0, parseFloat($('gx-hours').value) || 0),
            hasOnline: $('gx-online').checked,
            resume: RESUME_ST.includes(mStatus) ? $('gx-resume').value.trim().slice(0, RESUME_MAX) : ''
        };
        await saveBase(...args);
        const item = editId ? gameById(editId) : (data.games || []).find(x => !before.has(x.id));
        // форма осталась открытой — сохранение не прошло (например, нет названия)
        if (!item || !$('game-modal').classList.contains('hidden')) return;
        item.discCode = ex.discCode;
        item.hours = ex.hours;
        item.hasOnline = ex.hasOnline;
        if (ex.resume) item.resume = ex.resume; else delete item.resume;
        setStatus(item, ex.status);
        if (!Array.isArray(item.photos)) item.photos = [];
        if (!item.parts || typeof item.parts !== 'object') item.parts = {};
        commit();
        if (reopenCur) { const r = reopenCur; reopenCur = null; openGameDetail(r); }
    };

    /* =====================================================
       Страница игры
       ===================================================== */
    let dId = null;
    let dirty = false;
    let noteTimer = null;

    const detail = document.createElement('div');
    detail.id = 'game-detail-modal';
    detail.className = 'hidden fixed inset-0 bg-black/70 backdrop-blur-md flex items-start sm:items-center justify-center z-[54] p-3 sm:p-4';
    detail.setAttribute('role', 'dialog');
    detail.setAttribute('aria-modal', 'true');
    detail.setAttribute('aria-label', 'Страница игры');
    detail.innerHTML = `<div class="glass no-hover gd-panel w-full rounded-3xl p-5 sm:p-7 max-h-[94vh] overflow-y-auto border border-white/10 shadow-2xl"><div id="gd-body"></div></div>`;
    document.body.appendChild(detail);
    const body = detail.querySelector('#gd-body');

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.multiple = true;
    fileInput.className = 'hidden';
    document.body.appendChild(fileInput);

    function trophyHTML(i) {
        const info = trophyInfo(i.platform);
        const t = trophyState(i);
        const done = Number(i.trophyDone) || 0, total = Number(i.trophyTotal) || 0;
        const pct = total ? Math.min(100, Math.round(done / total * 100)) : (t === 'full' ? 100 : 0);
        const opt = (v, label) => `<button type="button" class="gx-status st-${v === 'full' ? 'completed' : v === 'some' ? 'playing' : 'none'}${(i.trophy || '') === v ? ' is-on' : ''}" data-act="trophy" data-v="${v}" aria-pressed="${(i.trophy || '') === v}">${label}</button>`;
        return `
        <div class="gd-sec mt-5">
            <p class="gd-sec-title">${esc(info.title)} <span class="normal-case tracking-normal font-semibold text-gray-600">· необязательно, не у всех игр они есть</span></p>
            <div class="flex flex-wrap gap-2" role="group" aria-label="${esc(info.title)}">
                ${opt('', 'Не отслеживаю')}
                ${opt('some', '🎯 Собираю')}
                ${opt('full', esc(info.full))}
            </div>
            ${i.trophy ? `
            <div class="grid grid-cols-2 gap-3 mt-3">
                <label class="text-xs text-gray-400">Получено
                    <input id="gd-tdone" data-field type="number" min="0" step="1" value="${done || ''}" class="gd-input mt-1" placeholder="0"></label>
                <label class="text-xs text-gray-400">Всего в игре
                    <input id="gd-ttotal" data-field type="number" min="0" step="1" value="${total || ''}" class="gd-input mt-1" placeholder="например, 50"></label>
            </div>
            ${total || t === 'full' ? `<div class="gs-bar mt-3" role="img" aria-label="Ачивки: ${pct}%"><span class="gs-seg" style="width:${pct}%;--sc:${t === 'full' ? '#facc15' : '#fbbf24'}"></span></div>
            <p class="text-xs text-gray-500 mt-1.5">${t === 'full' ? esc(info.hint) + ' ✓' : `${pct}% — осталось ${Math.max(0, total - done)}`}</p>` : ''}` : ''}
        </div>`;
    }

    function detailHTML(i) {
        const st = stOf(i);
        const src = imgSrc(i.img);
        const photos = photosOf(i);
        const parts = i.parts || {};
        const meta = [i.developer, i.publisher, i.year, i.edition, i.condition && `состояние ${i.condition}`].filter(Boolean).map(esc).join(' • ');
        const link = safeUrl(i.url);
        const kb = Math.round(photos.reduce((s, p) => s + String(p.src || '').length, 0) * 0.75 / 1024);
        const dates = [
            i.startedAt ? `Начато: <b class="text-white">${fmtDate(i.startedAt)}</b>` : '',
            i.finishedAt ? `Пройдено: <b class="text-white">${fmtDate(i.finishedAt)}</b>` : ''
        ].filter(Boolean).join(' · ');

        return `
        <div class="flex items-start gap-4 sm:gap-5 flex-col sm:flex-row">
            <div class="gd-cover">${src ? `<img src="${esc(src)}" alt="Обложка: ${esc(i.title)}" style="${window.mhFitCss(i.imgFit?.sq)}">` : '🎮'}</div>
            <div class="min-w-0 flex-1 w-full space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                    ${platBadge(i.platform, true)}
                    <span class="gd-chip">${i.digital ? '☁️ Цифровая копия' : '💿 Диск'}</span>
                    ${i.store ? `<span class="gd-chip">🛍️ ${esc(i.store)}</span>` : ''}
                    ${i.region ? `<span class="gd-chip">${esc(i.region)}</span>` : ''}
                    ${isCIB(i) ? '<span class="gd-chip is-ok">📦 CIB — полный комплект</span>' : ''}
                    ${i.hasOnline ? '<span class="gd-chip is-online">🌐 Есть онлайн</span>' : ''}
                    ${i.coop ? '<span class="gd-chip is-online">🤝 Кооператив</span>' : ''}
                </div>
                <h3 class="text-2xl sm:text-3xl font-black leading-tight break-words" style="font-family:var(--font-display)">${esc(i.title)}</h3>
                ${meta ? `<p class="text-sm text-gray-400">${meta}</p>` : ''}
                <p class="text-sm text-purple-300 font-bold"><span${priceTip(i)}>${fmtPrice(i)}</span>${priceTip(i) ? ` <span class="text-xs text-gray-400 font-semibold">· ${esc(i.priceFrom)}</span>` : ''}${perHourTag(i, 'page')}</p>
                ${rvDetailRate(i, `<div class="flex items-center gap-1" role="group" aria-label="Оценка">
                    ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="gd-star${(i.rating || 0) >= n ? ' is-on' : ''}" data-act="rate" data-v="${n}" aria-label="Оценка ${n}">★</button>`).join('')}
                </div>`)}
            </div>
            <div class="flex sm:flex-col gap-2 shrink-0 self-end sm:self-start">
                <button type="button" class="gd-tool" data-act="share" data-k="games" data-id="${i.id}">📤 Поделиться</button>
                <button type="button" class="gd-tool" data-act="edit">✏️ Изменить</button>
                <button type="button" class="gd-tool" data-act="hidegame" data-id="${i.id}">${i.hidden ? '👁 Вернуть в список' : '🙈 Скрыть'}</button>
                ${link ? `<a class="gd-tool text-center" href="${esc(link)}" target="_blank" rel="noopener noreferrer">🔗 Ссылка</a>` : ''}
                <button type="button" class="gd-tool is-danger" data-act="del">🗑 Удалить</button>
                <button type="button" class="gd-tool" data-act="close" aria-label="Закрыть">✕</button>
            </div>
        </div>

        <div class="gd-sec mt-5">
            <p class="gd-sec-title">Прохождение${i.hasOnline ? ' (сюжет)' : ''}</p>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Статус">
                ${STATUS_KEYS.map(k => `<button type="button" class="gx-status st-${k}${st === k ? ' is-on' : ''}" data-act="status" data-v="${k}" aria-pressed="${st === k}">${STATUS[k].icon} ${STATUS[k].label}</button>`).join('')}
            </div>
            ${resumeOf(i) ? `<p class="game-resume is-page">⏸ Остановился: ${esc(resumeOf(i))}</p>` : ''}
            <div class="grid grid-cols-2 gap-3 mt-3">
                <label class="text-xs text-gray-400">Наиграно, часов
                    <input id="gd-hours" data-field type="number" min="0" step="any" value="${Number(i.hours) || ''}" class="gd-input mt-1" placeholder="0"></label>
                <label class="text-xs text-gray-400">Код диска / серийный номер
                    <input id="gd-disc" data-field maxlength="40" value="${esc(i.discCode || '')}" class="gd-input mt-1" placeholder="SLES-50382"></label>
            </div>
            ${data.ttbOn === true ? `            <div class="mh-ttb mt-3" data-ttb-box>
                <label class="text-xs text-gray-400">⏳ Время прохождения, часов <span class="text-gray-600">· сколько нужно, чтобы пройти</span>
                    <input id="gd-ttb" data-field type="number" min="0" step="any" value="${Number(i.ttb) || ''}" class="gd-input mt-1" placeholder="например, 35"></label>
                <div class="mh-ttb-btns"><button type="button" class="gx-status" data-ttb="rawg" title="Среднее время по данным RAWG (нужен бесплатный ключ в Настройках → Игры → Обложки)">🔎 Найти (RAWG)</button><button type="button" class="gx-status" data-ttb="hltb" title="Откроет HowLongToBeat — впиши число вручную">HowLongToBeat ↗</button></div>
            </div>`: ''}
            ${dates ? `<p class="text-xs text-gray-500 mt-2">${dates}</p>` : ''}
            <div class="mt-4 pt-3 border-t border-white/5">
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" class="gx-status st-online${i.hasOnline ? ' is-on' : ''}" data-act="online" aria-pressed="${!!i.hasOnline}">🌐 Есть онлайн-режим</button>
                </div>
                <p class="text-[11px] text-gray-500 mt-2">${i.hasOnline
                    ? 'Статус выше — это сюжет / кампания. Игра может быть «Пройдена» и при этом оставаться в онлайне.'
                    : 'У игры есть и сюжет, и онлайн? Включите — сюжетный статус останется, а онлайн получит свою метку.'}</p>
            </div>
        </div>

        ${window.mhRv ? window.mhRv.detailSec(i) : ''}

        ${window.mhSim ? window.mhSim.detailSec(i) : ''}

        ${trophyHTML(i)}

        ${i.digital && !i.region ? '' : `
        <div class="gd-sec mt-5">
            <p class="gd-sec-title">Регион диска <span class="normal-case tracking-normal font-semibold text-gray-600">· необязательно, нажмите ещё раз — снимется</span></p>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Регион">${[...REGIONS, ...(i.region && !REGIONS.includes(i.region) ? [i.region] : [])].map(r =>
                `<button type="button" class="gd-part${i.region === r ? ' is-on' : ''}" data-act="region" data-v="${esc(r)}" aria-pressed="${i.region === r}">${esc(r)}${i.region === r ? ' ✓' : ''}</button>`).join('')}</div>
        </div>`}

        <div class="gd-sec mt-5">
            <p class="gd-sec-title">${i.digital ? 'Цифровая копия' : 'Комплектность'}</p>
            ${i.digital
                ? '<p class="text-sm text-gray-500">Это цифровая версия — коробки и диска нет. Чек или скриншот библиотеки можно приложить в фото ниже.</p>'
                : `<div class="flex flex-wrap gap-2" role="group" aria-label="Комплектность">${PARTS.map(([k, ico, label]) =>
                    `<button type="button" class="gd-part${parts[k] ? ' is-on' : ''}" data-act="part" data-v="${k}" aria-pressed="${!!parts[k]}">${ico} ${label}${parts[k] ? ' ✓' : ''}</button>`).join('')}</div>`}
        </div>

        <div class="gd-sec mt-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p class="gd-sec-title mb-0">Заметки и личное мнение</p>
                <span id="gd-saved" class="text-[11px] text-gray-500"></span>
            </div>
            <textarea id="gd-note" data-field class="gd-input gd-note" placeholder="Впечатления, трек-лист / OST, версия издания (NTSC-J, Greatest Hits…), особенности диска, что понравилось и что нет…">${esc(i.note || '')}</textarea>
            <div class="flex flex-wrap gap-2 mt-2">
                <button type="button" class="gd-tool" data-act="tpl" data-v="💬 Впечатления:\n">＋ Впечатления</button>
                <button type="button" class="gd-tool" data-act="tpl" data-v="🎵 Трек-лист / OST:\n1. ">＋ Трек-лист</button>
                <button type="button" class="gd-tool" data-act="tpl" data-v="💿 Издание: \n">＋ Об издании</button>
            </div>
        </div>

        ${window.mhShots ? window.mhShots.detailSec(i) : ''}

        <div class="gd-sec mt-5" id="gd-photos-sec">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">Фото (${photos.length}/${MAX_PHOTOS})${kb ? ` · ~${kb} КБ` : ''}
                    ${lastPhoto && lastPhoto.gameId === i.id ? '<button type="button" class="gd-tool ml-2 normal-case tracking-normal" data-act="undophoto">↩ Вернуть фото</button>' : ''}</p>
                <label class="text-xs text-gray-400 flex items-center gap-2">Метка для новых:
                    <select id="gd-photo-label" class="bg-[#0d0d14] text-white text-xs p-2 rounded-lg border border-white/10">${PHOTO_LABELS.map(l => `<option value="${esc(l)}">${phIco(l)} ${esc(l === 'Фото' ? 'Без метки' : l)}</option>`).join('')}</select>
                </label>
            </div>
            ${(() => {
                const cnt = {}; photos.forEach(p => { const l = p.label || 'Фото'; cnt[l] = (cnt[l] || 0) + 1; });
                const keys = Object.keys(cnt);
                if (photoFlt !== 'all' && !cnt[photoFlt]) photoFlt = 'all';
                return keys.length > 1 ? `<div class="gd-pflt">${[['all', 'Все', photos.length], ...keys.map(k => [k, `${phIco(k)} ${k}`, cnt[k]])].map(([k, t, n]) => `<button type="button" class="gd-pchip${photoFlt === k ? ' is-on' : ''}" data-act="pflt" data-v="${esc(k)}">${esc(t)} <i>${n}</i></button>`).join('')}</div>` : '';
            })()}
            <div class="gd-photos">
                ${photos.map((p, idx) => photoFlt !== 'all' && (p.label || 'Фото') !== photoFlt ? '' : `
                    <figure class="gd-photo" data-act="zoom" data-idx="${idx}"${p.note ? ` title="${esc(p.note)}"` : ''}>
                        <img src="${esc(imgSrc(p.src))}" alt="${esc(p.label || 'Фото')}" loading="lazy">
                        <button type="button" class="gd-photo-chip" data-act="plabel" data-idx="${idx}" title="Изменить метку и подпись">${phIco(p.label || 'Фото')} ${esc(p.label || 'Фото')}${p.note ? ' 📝' : ''} ✎</button>
                        <div class="gd-photo-act">
                            <button type="button" data-act="plabel" data-idx="${idx}" title="Изменить метку и подпись" aria-label="Изменить">✏️</button>
                            <button type="button" data-act="cover" data-idx="${idx}" title="Сделать обложкой" aria-label="Сделать обложкой">🖼️</button>
                            <button type="button" data-act="delphoto" data-idx="${idx}" title="Удалить фото" aria-label="Удалить фото">🗑</button>
                        </div>
                    </figure>`).join('')}
                ${photos.length < MAX_PHOTOS ? `<button type="button" class="gd-photo-add" data-act="addphoto"><span aria-hidden="true">📷</span><span>Добавить фото</span></button>` : ''}
            </div>
            <p class="text-[11px] text-gray-500 mt-2">Нажмите на фото — откроется просмотр, там можно поменять метку (диск, чек, скриншот…), добавить подпись, сделать обложкой или удалить. Фото сжимаются и попадают в бэкап (.json).</p>
        </div>`;
    }

    function renderDetail() {
        const item = gameById(dId);
        if (!item) { detail.classList.add('hidden'); return; }
        flushFields();
        body.innerHTML = detailHTML(item);
    }

    function openGameDetail(id) {
        if (dId !== Number(id)) photoFlt = 'all';
        dId = Number(id);
        if (!gameById(dId)) return;
        renderDetail();
        detail.classList.remove('hidden');
    }
    window.openGameDetail = openGameDetail;
    window.mhDetailGameId = () => dId;   // какая игра открыта на странице (нужно 44-steam-page.js для своего баннера)

    function flushFields() {
        clearTimeout(noteTimer);
        const item = gameById(dId);
        if (!dirty || !item) return;
        const note = $('gd-note'), disc = $('gd-disc'), hours = $('gd-hours');
        const tdone = $('gd-tdone'), ttotal = $('gd-ttotal');
        if (tdone) item.trophyDone = Math.max(0, parseInt(tdone.value) || 0);
        if (ttotal) item.trophyTotal = Math.max(0, parseInt(ttotal.value) || 0);
        if (note) item.note = note.value;
        if (disc) item.discCode = disc.value.trim();
        if (hours) item.hours = Math.max(0, parseFloat(hours.value) || 0);
        const ttb = $('gd-ttb');
        if (ttb) { const tv = Math.max(0, parseFloat(ttb.value) || 0); if (tv) item.ttb = tv; else { delete item.ttb; delete item.ttbSrc; } }
        dirty = false;
        persistData();
        const flag = $('gd-saved');
        if (flag) flag.textContent = 'Сохранено ✓';
    }

    body.addEventListener('input', e => {
        if (!e.target.hasAttribute?.('data-field')) return;
        dirty = true;
        const flag = $('gd-saved');
        if (flag) flag.textContent = 'Сохраняю…';
        clearTimeout(noteTimer);
        noteTimer = setTimeout(flushFields, 600);
    });

    onHidden(detail, () => {
        const wasOpen = dId != null;
        flushFields();
        dId = null;
        const before = openSnap; openSnap = null;
        // перерисовываем только если что-то изменилось, и уже после анимации закрытия
        if (wasOpen) setTimeout(() => {
            if (before !== null && before === JSON.stringify(data)) return;
            updateUI();
            // карточки не должны заново «появляться»
            const quiet = () => document.getAnimations().forEach(a => { if (a.animationName === 'mvCardIn') a.finish(); });
            quiet(); requestAnimationFrame(quiet);
        }, 450);
    });
    let openSnap = null;
    new MutationObserver(() => {
        if (!detail.classList.contains('hidden') && openSnap === null) openSnap = JSON.stringify(data);
    }).observe(detail, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('pagehide', flushFields);

    async function addPhotos(files) {
        const item = gameById(dId);
        if (!item) return;
        flushFields();
        const list = [...files].filter(f => f.type.startsWith('image/'));
        const room = MAX_PHOTOS - photosOf(item).length;
        if (!list.length) return;
        if (room <= 0) { showToast(`Максимум ${MAX_PHOTOS} фото на игру`, 'error'); return; }
        const label = $('gd-photo-label')?.value || 'Фото';
        let added = 0;
        for (const file of list.slice(0, room)) {
            try {
                const src = await compressFile(file);
                const photo = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), src, label, ts: Date.now() };
                item.photos = [...photosOf(item), photo];
                if (!commit()) { item.photos = item.photos.slice(0, -1); break; }
                added++;
            } catch (err) {
                showToast('Не удалось обработать картинку', 'error');
            }
        }
        if (list.length > room) showToast(`Добавлено ${added}, остальные не влезли в лимит ${MAX_PHOTOS} фото`);
        else if (added) showToast(`Фото добавлено: ${added} 📷 Метку можно сменить — нажмите на фото`, 'success');
        renderDetail();
    }
    fileInput.addEventListener('change', () => { addPhotos(fileInput.files); fileInput.value = ''; });

    detail.addEventListener('click', async e => {
        const act = e.target.closest('[data-act]');
        const item = gameById(dId);
        if (!act || !item) return;
        const v = act.dataset.v;
        const idx = Number(act.dataset.idx);
        switch (act.dataset.act) {
            case 'close': detail.classList.add('hidden'); break;
            case 'edit': pendingReopen = item.id; detail.classList.add('hidden'); openGameModal(item.id); break;
            case 'del':
                deleteGame(item.id);
                if (!gameById(item.id)) detail.classList.add('hidden');
                break;
            case 'rate':
                item.rating = item.rating === Number(v) ? 0 : Number(v);
                commit(); renderDetail(); break;
            case 'status':
                flushFields();
                setStatus(item, stOf(item) === v ? '' : v);
                commit(); renderDetail(); break;
            case 'online':
                flushFields();
                item.hasOnline = !item.hasOnline;
                commit(); renderDetail(); break;
            case 'trophy':
                flushFields();
                item.trophy = v;
                if (!v) { item.trophyDone = 0; item.trophyTotal = 0; }
                else if (v === 'full' && Number(item.trophyTotal) > 0) item.trophyDone = item.trophyTotal;
                commit(); renderDetail(); break;
            case 'region':
                flushFields();
                item.region = item.region === v ? '' : v;
                commit(); renderDetail(); break;
            case 'part':
                flushFields();
                item.parts = { ...(item.parts || {}), [v]: !(item.parts || {})[v] };
                commit(); renderDetail(); break;
            case 'tpl': {
                const ta = $('gd-note');
                if (!ta) break;
                ta.value = ta.value.trim() ? `${ta.value.replace(/\s+$/, '')}\n\n${v}` : v;
                ta.focus();
                ta.setSelectionRange(ta.value.length, ta.value.length);
                ta.dispatchEvent(new Event('input', { bubbles: true }));
                break;
            }
            case 'addphoto': fileInput.click(); break;
            case 'pflt': photoFlt = v || 'all'; renderDetail(); break;
            case 'plabel': e.stopPropagation(); openLightbox(item.id, idx); break;
            case 'zoom':
                if (!e.target.closest('.gd-photo-act')) openLightbox(item.id, idx);
                break;
            case 'cover': {
                e.stopPropagation();
                const p = photosOf(item)[idx];
                if (!p) break;
                try {
                    item.img = await reencode(p.src, IMG_PRESETS.cover.max, IMG_PRESETS.cover.quality);
                    if (commit()) showToast('Фото стало обложкой 🖼️', 'success');
                    renderDetail();
                } catch (err) { showToast('Не удалось поставить обложку', 'error'); }
                break;
            }
            case 'delphoto': {
                // без подтверждения: удаляем сразу, а ошибочное удаление можно отменить кнопкой «↩ Вернуть фото»
                e.stopPropagation();
                const removed = photosOf(item)[idx];
                if (!removed) break;
                lastPhoto = { gameId: item.id, photo: removed, idx };
                item.photos = photosOf(item).filter((_, k) => k !== idx);
                commit(); renderDetail();
                break;
            }
            case 'undophoto': {
                if (!lastPhoto || lastPhoto.gameId !== item.id) break;
                const list = [...photosOf(item)];
                if (list.length >= MAX_PHOTOS) { showToast(`Максимум ${MAX_PHOTOS} фото на игру`, 'error'); break; }
                list.splice(Math.min(lastPhoto.idx, list.length), 0, lastPhoto.photo);
                item.photos = list;
                lastPhoto = null;
                commit(); renderDetail();
                break;
            }
        }
    });

    // Подтверждения удаления больше нет: после удаления внизу появляется «↩ Вернуть» (17-convenience.js).
    // Заметки и фото лежат внутри самой игры, поэтому возвращаются вместе с ней.

    /* =====================================================
       Лайтбокс
       ===================================================== */
    const lightbox = document.createElement('div');
    lightbox.id = 'game-lightbox-modal';
    lightbox.className = 'hidden fixed inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center z-[60] p-4 gap-3';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Просмотр фото');
    lightbox.innerHTML = `
        <img id="gl-img" class="gl-img" alt="">
        <p id="gl-cap" class="text-sm text-gray-300 font-bold text-center"></p>
        <div id="gl-edit" class="gl-edit"></div>
        <button type="button" id="gl-prev" class="gl-nav" style="left:16px" aria-label="Предыдущее">‹</button>
        <button type="button" id="gl-next" class="gl-nav" style="right:16px" aria-label="Следующее">›</button>
        <button type="button" id="gl-close" class="absolute top-4 right-4 gd-tool" aria-label="Закрыть">✕</button>`;
    document.body.appendChild(lightbox);

    const lb = { id: null, idx: 0 };
    function renderLightbox() {
        const photos = photosOf(gameById(lb.id));
        if (!photos.length) { lightbox.classList.add('hidden'); return; }
        lb.idx = (lb.idx + photos.length) % photos.length;
        const p = photos[lb.idx];
        $('gl-img').src = imgSrc(p.src);
        $('gl-img').alt = p.label || 'Фото';
        $('gl-cap').textContent = `${phIco(p.label || 'Фото')} ${p.label || 'Фото'}${p.note ? ' — ' + p.note : ''} · ${lb.idx + 1} / ${photos.length}`;
        const multi = photos.length > 1;
        $('gl-prev').classList.toggle('hidden', !multi);
        $('gl-next').classList.toggle('hidden', !multi);
        const cur = p.label || 'Фото', known = PHOTO_LABELS.includes(cur);
        if (!(document.activeElement && $('gl-edit').contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) {
            $('gl-edit').innerHTML = `<div class="gl-chips">${PHOTO_LABELS.concat(known ? [] : [cur]).map(l => `<button type="button" class="gd-pchip${l === cur ? ' is-on' : ''}" data-gl="label" data-v="${esc(l)}">${phIco(l)} ${esc(l === 'Фото' ? 'Без метки' : l)}</button>`).join('')}</div>
                <div class="gl-row"><input id="gl-custom" class="gl-in" maxlength="30" placeholder="Своя метка…" autocomplete="off"><input id="gl-note" class="gl-in" maxlength="120" placeholder="Подпись (необязательно)" autocomplete="off" value="${esc(p.note || '')}"></div>
                <div class="gl-row"><button type="button" class="gd-tool" data-gl="cover">🖼️ Сделать обложкой</button><button type="button" class="gd-tool is-danger" data-gl="del">🗑 Удалить</button></div>`;
        }
    }
    function openLightbox(id, idx) {
        lb.id = id; lb.idx = idx || 0;
        renderLightbox();
        lightbox.classList.remove('hidden');
    }
    $('gl-prev').onclick = () => { lb.idx--; renderLightbox(); };
    $('gl-next').onclick = () => { lb.idx++; renderLightbox(); };
    $('gl-close').onclick = () => lightbox.classList.add('hidden');
    function curPhoto() { const g = gameById(lb.id); return { g, p: photosOf(g)[lb.idx] }; }
    function afterPhotoEdit() { commit(); renderDetail(); $('gl-edit').innerHTML = ''; renderLightbox(); }
    $('gl-edit').addEventListener('click', async e => {
        const b = e.target.closest('[data-gl]'); if (!b) return;
        const { g, p } = curPhoto(); if (!g || !p) return;
        if (b.dataset.gl === 'label') { p.label = b.dataset.v || 'Фото'; afterPhotoEdit(); }
        else if (b.dataset.gl === 'cover') {
            try { g.img = await reencode(p.src, IMG_PRESETS.cover.max, IMG_PRESETS.cover.quality); if (commit()) showToast('Фото стало обложкой 🖼️', 'success'); renderDetail(); }
            catch (_) { showToast('Не удалось поставить обложку', 'error'); }
        } else if (b.dataset.gl === 'del') {
            lastPhoto = { gameId: g.id, photo: p, idx: lb.idx };
            g.photos = photosOf(g).filter((_, k) => k !== lb.idx);
            lb.idx = Math.max(0, lb.idx - 1);
            commit(); renderDetail(); $('gl-edit').innerHTML = ''; renderLightbox();
            showToast('Фото удалено. Вернуть можно в блоке «Фото»');
        }
    });
    const applyCustom = () => { const v = ($('gl-custom')?.value || '').trim(); const { p } = curPhoto(); if (p && v) { p.label = v; afterPhotoEdit(); } };
    const applyNote = () => { const { p } = curPhoto(); const el = $('gl-note'); if (p && el && (p.note || '') !== el.value.trim()) { p.note = el.value.trim(); commit(); renderDetail(); $('gl-cap').textContent = `${phIco(p.label || 'Фото')} ${p.label || 'Фото'}${p.note ? ' — ' + p.note : ''} · ${lb.idx + 1} / ${photosOf(curPhoto().g).length}`; } };
    $('gl-edit').addEventListener('change', e => { if (e.target.id === 'gl-note') applyNote(); });
    $('gl-edit').addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault(); e.stopPropagation();
        if (e.target.id === 'gl-custom') applyCustom(); else if (e.target.id === 'gl-note') { applyNote(); e.target.blur(); }
    });
    onHidden(lightbox, () => { $('gl-img').removeAttribute('src'); });
    document.addEventListener('keydown', e => {
        if (lightbox.classList.contains('hidden')) return;
        if (e.target && e.target.tagName === 'INPUT') return;
        if (e.key === 'ArrowLeft') { lb.idx--; renderLightbox(); }
        else if (e.key === 'ArrowRight') { lb.idx++; renderLightbox(); }
    });

    /* =====================================================
       «Во что поиграть?»
       ===================================================== */
    const roll = document.createElement('div');
    roll.id = 'game-roll-modal';
    roll.className = 'hidden fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[56] p-4';
    roll.setAttribute('role', 'dialog');
    roll.setAttribute('aria-modal', 'true');
    roll.setAttribute('aria-label', 'Случайная игра');
    roll.innerHTML = `
        <div id="roll-card" class="glass no-hover w-full max-w-md rounded-3xl p-7 text-center space-y-4 border border-white/10">
            <p class="text-xs uppercase tracking-widest text-gray-500 font-black">🎲 Во что поиграть? <span id="roll-pool" class="text-gray-400 normal-case tracking-normal font-semibold"></span></p>
            <div id="roll-cover" class="gd-cover mx-auto"></div>
            <div id="roll-plat"></div>
            <h3 id="roll-title" class="roll-title"></h3>
            <p id="roll-sub" class="text-sm text-gray-400 min-h-[1.25rem]"></p>
            <div id="roll-actions" class="flex flex-wrap gap-2 justify-center"></div>
        </div>`;
    document.body.appendChild(roll);

    let rollTimer = null;
    let rollItem = null;

    function rollPool() {
        const g = (data.games || []).filter(i => !i.hidden);   // скрытые игры в «Во что поиграть?» не выпадают
        const tiers = [
            [g.filter(i => stOf(i) === 'backlog'), 'из «В планах»'],
            [g.filter(i => !stOf(i)), 'из игр без статуса'],
            [g.filter(i => stOf(i) === 'playing' || stOf(i) === 'dropped'), 'из начатых'],
            [g.filter(i => stOf(i) === 'online'), 'из онлайн-игр'],
            [g.filter(i => stOf(i) === 'sandbox'), 'из песочниц'],
        ];
        return tiers.find(t => t[0].length) || null;
    }
    /* Один «кадр» барабана. dur — длительность анимации смены (мс), 0 — финальный кадр.
       Анимация всегда короче паузы до следующего кадра, поэтому не обрывается на старте и не мигает. */
    function paintRoll(i, dur) {
        const src = imgSrc(i.img);
        $('roll-cover').innerHTML = src ? `<img src="${esc(src)}" alt="">` : '🎮';
        $('roll-plat').innerHTML = platBadge(i.platform, true);
        $('roll-title').textContent = i.title;
        [$('roll-title'), $('roll-cover')].forEach(el => {
            el.classList.remove('roll-spin', 'roll-land');
            el.style.animationDuration = '';
            void el.offsetWidth; // перезапуск анимации
            if (dur) { el.style.animationDuration = `${dur}ms`; el.classList.add('roll-spin'); }
            else el.classList.add('roll-land');
        });
    }
    function rollGame() {
        if (window.mhPicker) { window.mhPicker.open('games'); return; }   // J: новое окно (js/49-picker.js); ниже старый вариант как запасной
        const pool = rollPool();
        if (!pool) { showToast('Добавьте игры в коллекцию — тогда будет из чего выбирать 🎮'); return; }
        const [list, poolLabel] = pool;
        clearTimeout(rollTimer);
        $('roll-pool').textContent = poolLabel;
        $('roll-actions').innerHTML = '';
        $('roll-sub').textContent = 'Крутим барабан…';
        $('roll-card').classList.add('is-rolling');
        roll.classList.remove('hidden');

        let finalPick = list[Math.floor(Math.random() * list.length)];
        if (list.length > 1) while (finalPick === rollItem) finalPick = list[Math.floor(Math.random() * list.length)];

        // барабан замедляется к концу: пауза между кадрами растёт от ~45 мс до ~245 мс
        const TOTAL = 16;
        let tick = 0, last = null;
        const step = () => {
            tick++;
            if (tick >= TOTAL) {
                paintRoll(finalPick, 0);
                rollItem = finalPick;
                $('roll-card').classList.remove('is-rolling');
                const meta = [finalPick.year, finalPick.developer, finalPick.edition].filter(Boolean).join(' • ');
                $('roll-sub').textContent = meta || (finalPick.digital ? 'Цифровая копия ☁️' : 'Диск 💿');
                $('roll-actions').innerHTML = `
                    <button type="button" data-roll="again" class="gd-tool">🎲 Ещё раз</button>
                    ${stOf(finalPick) !== 'playing' ? '<button type="button" data-roll="start" class="gd-tool">▶ Начать играть</button>' : ''}
                    <button type="button" data-roll="open" class="gd-tool">📖 Открыть</button>`;
                return;
            }
            let shown = list[Math.floor(Math.random() * list.length)];
            if (list.length > 1) while (shown === last) shown = list[Math.floor(Math.random() * list.length)];
            last = shown;
            const delay = 45 + Math.pow(tick / TOTAL, 2.2) * 200;
            paintRoll(shown, Math.min(150, Math.round(delay * 0.9)));
            rollTimer = setTimeout(step, delay);
        };
        step();
    }
    roll.addEventListener('click', e => {
        const b = e.target.closest('[data-roll]');
        if (!b || !rollItem) return;
        if (b.dataset.roll === 'again') rollGame();
        else if (b.dataset.roll === 'start') {
            const item = gameById(rollItem.id);
            if (item) { setStatus(item, 'playing'); commit(); showToast(`Приятной игры: <strong>${esc(item.title)}</strong> 🎮`); }
            roll.classList.add('hidden');
        } else if (b.dataset.roll === 'open') {
            roll.classList.add('hidden');
            openGameDetail(rollItem.id);
        }
    });
    onHidden(roll, () => { clearTimeout(rollTimer); $('roll-card').classList.remove('is-rolling'); });
    window.rollGame = rollGame;
    window.mhSetGameStatus = (id, value) => { const it = gameById(id); if (!it) return false; setStatus(it, value); commit(); return true; };

    /* =====================================================
       Интеграции: палитра Ctrl+K, достижения
       ===================================================== */
    if (typeof PALETTE_ACTIONS !== 'undefined') {
        PALETTE_ACTIONS.push({ icon: '🎮', title: 'Во что поиграть?', hint: 'Случайная игра из бэклога', run: () => { showPage('games'); rollGame(); } });
    }
    if (typeof jumpToItem === 'function') {
        const jumpBase = jumpToItem;
        jumpToItem = function (sec, item) {
            if (sec.key === 'games') { showPage('games'); openGameDetail(item.id); return; }
            jumpBase(sec, item);
        };
    }

    if (typeof ACHIEVEMENTS_LIST !== 'undefined' && !ACHIEVEMENTS_LIST.some(a => a.id === 'game_shelf')) {
        const games = d => d.games || [];
        ACHIEVEMENTS_LIST.push(
            {
                id: 'game_shelf', title: 'Игровая полка', icon: '🎮', isTiered: true, getVal: d => games(d).length,
                tiers: [
                    { req: 3, label: 'Lvl 1', xp: 40, desc: 'Собрать 3 игры в коллекции' },
                    { req: 10, label: 'Lvl 2', xp: 100, desc: 'Собрать 10 игр в коллекции' },
                    { req: 25, label: 'Lvl 3', xp: 220, desc: 'Собрать 25 игр в коллекции' }
                ]
            },
            {
                id: 'game_finisher', title: 'Финальные титры', icon: '🏁', isTiered: true,
                getVal: d => games(d).filter(g => g.status === 'completed').length,
                tiers: [
                    { req: 1, label: 'Lvl 1', xp: 40, desc: 'Пройти 1 игру из коллекции' },
                    { req: 5, label: 'Lvl 2', xp: 100, desc: 'Пройти 5 игр из коллекции' },
                    { req: 15, label: 'Lvl 3', xp: 250, desc: 'Пройти 15 игр из коллекции' }
                ]
            },
            {
                id: 'trophy_hunter', title: 'Охотник за трофеями', icon: '🏆', isTiered: true,
                getVal: d => games(d).filter(g => g.trophy && (g.trophy === 'full' || ((Number(g.trophyTotal) || 0) > 0 && (Number(g.trophyDone) || 0) >= Number(g.trophyTotal)))).length,
                tiers: [
                    { req: 1, label: 'Lvl 1', xp: 60, desc: 'Выбить 100% ачивок (платину) в 1 игре' },
                    { req: 5, label: 'Lvl 2', xp: 150, desc: 'Выбить 100% ачивок в 5 играх' },
                    { req: 10, label: 'Lvl 3', xp: 300, desc: 'Выбить 100% ачивок в 10 играх' }
                ]
            },
            { id: 'platform_hopper', title: 'Мульти-платформер', desc: 'Иметь игры минимум на 4 разных платформах', icon: '🕹️', xp: 60,
              cond: d => new Set(games(d).map(g => g.platform).filter(Boolean)).size >= 4 },
            { id: 'photo_archivist', title: 'Фотоархивариус', desc: 'Добавить 5 фото к играм (диски, коробки, мануалы)', icon: '📷', xp: 50,
              cond: d => games(d).reduce((n, g) => n + (Array.isArray(g.photos) ? g.photos.length : 0), 0) >= 5 },
            { id: 'cib_keeper', title: 'Полный комплект', desc: 'Отметить 3 игры как CIB: коробка, диск и мануал на месте', icon: '📦', xp: 60,
              cond: d => games(d).filter(g => !g.digital && g.parts && g.parts.box && g.parts.disc && g.parts.manual).length >= 3 }
        );
    }

    /* ---------- Подключение ---------- */
    setupPage();
    setupModal();
    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 16-games.js', err); }

;/* 17-convenience.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const KEYS = ['cds', 'vinyls', 'games', 'stuff', 'wishlists'];
    const LABELS = { cds: 'CD', vinyls: 'Винил', games: 'Игра', stuff: 'Вещь', wishlists: 'Желаемое' };
    const BTN = 'text-xs px-3 py-1.5 rounded-lg border border-white/10 bg-white/5';

    /* ---------- Кнопки сортировки ---------- */
    function addSortButtons(key, defs) {
        const anchor = $(`sort-${key}-title`);
        if (!anchor) return;
        defs.forEach(([mode, label]) => {
            if ($(`sort-${key}-${mode}`)) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.id = `sort-${key}-${mode}`;
            b.className = BTN;
            b.textContent = label;
            b.onclick = () => setSortMode(key, mode);
            anchor.parentElement.appendChild(b);
        });
    }

    function buildWishlistSortBar() {
        if ($('sort-wishlists-title')) return;
        const after = $('filter-bar');
        if (!after) return;
        const bar = document.createElement('div');
        bar.className = 'flex flex-wrap gap-2 items-center mb-6 bg-white/5 p-3 rounded-2xl border border-white/5';
        bar.innerHTML = '<span class="text-xs text-gray-500 uppercase font-black tracking-widest mr-2">Сортировать по:</span>';
        after.insertAdjacentElement('afterend', bar);
        [['priority', 'Приоритету 🔥'], ['title', 'Алфавиту 🔤'], ['price_desc', 'Сначала дорогие 💸'],
         ['price_asc', 'Сначала дешевые 🪙'], ['recent', 'Недавно добавленные 🆕']].forEach(([mode, label]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.id = `sort-wishlists-${mode}`;
            b.className = BTN;
            b.textContent = label;
            b.onclick = () => setSortMode('wishlists', mode);
            bar.appendChild(b);
        });
    }

    const MUSIC_EXTRA = [['artist', 'Исполнителю 🎤'], ['year_desc', 'Новее 📅'], ['recent', 'Недавно добавленные 🆕']];
    addSortButtons('cds', MUSIC_EXTRA);
    addSortButtons('vinyls', MUSIC_EXTRA);
    addSortButtons('stuff', [['recent', 'Недавно добавленные 🆕']]);
    buildWishlistSortBar();

    /* ---------- «Вернуть» после удаления ---------- */
    const bar = document.createElement('div');
    bar.className = 'undo-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.innerHTML = '<span id="undo-text"></span><button type="button" id="undo-btn">↩ Вернуть</button>';
    document.body.appendChild(bar);

    let timer = null;
    let pending = null;

    const hideBar = () => { bar.classList.remove('is-visible'); pending = null; };

    function showUndo(key, item, index) {
        pending = { key, item, index };
        $('undo-text').textContent = `🗑 ${LABELS[key]} удалён(а): «${item.title || 'Без названия'}»`;
        bar.classList.add('is-visible');
        clearTimeout(timer);
        timer = setTimeout(hideBar, 8000);
    }

    $('undo-btn').onclick = () => {
        if (!pending) return;
        const { key, item, index } = pending;
        hideBar();
        if (!Array.isArray(data[key])) data[key] = [];
        if (data[key].some(x => x.id === item.id)) return;
        data[key].splice(Math.min(index, data[key].length), 0, item);
        save();
        showToast(`Вернул: <strong>${esc(item.title || 'Без названия')}</strong> ↩`, 'success');
    };

    const takeSnap = () => Object.fromEntries(KEYS.map(k => [k, Array.isArray(data[k]) ? data[k].slice() : []]));
    let snap = takeSnap();

    /* save() вызывают все разделы, поэтому отслеживаем удаление здесь: пропал ровно один предмет и ничего
       не добавилось → это удаление. Перенос «Желаемое → Коллекция» (удалено + добавлено) и массовый импорт/сброс не считаются. */
    const saveBase = save;
    save = function (...args) {
        const before = snap;
        const result = saveBase.apply(this, args);
        try {
            const removed = [];
            let added = 0;
            KEYS.forEach(k => {
                const now = Array.isArray(data[k]) ? data[k] : [];
                const nowIds = new Set(now.map(x => x.id));
                const oldIds = new Set(before[k].map(x => x.id));
                before[k].forEach((x, idx) => { if (!nowIds.has(x.id)) removed.push({ key: k, item: x, index: idx }); });
                now.forEach(x => { if (!oldIds.has(x.id)) added++; });
            });
            if (removed.length === 1 && added === 0 && !window.__mirvelBulkOp) showUndo(removed[0].key, removed[0].item, removed[0].index);
        } catch (e) { console.warn('[MIRVEL] undo tracker:', e); }
        snap = takeSnap();
        return result;
    };
    // данные могли подменить снаружи (другая вкладка, сброс) — обновляем снимок при возврате на вкладку
    document.addEventListener('mirvel-external', () => { snap = takeSnap(); });
    window.addEventListener('storage', () => { snap = takeSnap(); });

    /* ---------- Предупреждение о дубле ---------- */
    const norm = s => String(s || '').trim().toLowerCase();
    const saveItemBase = window.saveItem;
    window.saveItem = async (...args) => {
        const type = $('edit-type').value;
        const editing = !!$('edit-id').value;
        const title = norm($('item-title').value);
        const artist = norm($('item-artist').value);
        let dupIn = '';
        if (!editing && title) {
            const lists = type === 'wishlists' ? ['cds', 'vinyls', 'wishlists'] : [type];
            const hit = lists.find(k => (data[k] || []).some(x => norm(x.title) === title && norm(x.artist) === artist));
            if (hit) dupIn = hit;
        }
        await saveItemBase(...args);
        if (dupIn && $('modal').classList.contains('hidden')) {
            showToast(`⚠️ Похоже на дубль: такой релиз уже есть в разделе «${LABELS[dupIn]}»`);
        }
    };

/* ---------- Окна редактирования: шапка | прокручиваемое тело | панель «Сохранить / Отмена» ----------
       Раньше кнопки были «липкими» (position: sticky) внутри прокручиваемого окна — из-за этого панель
       могла уезжать вниз и оставлять пустое место. Теперь окно — колонка: прокручивается только тело,
       кнопки всегда прижаты к низу. У окна игры тело разложено на две колонки (стили — в hub2.css). */
    ['modal', 'game-modal'].forEach(id => {
        const card = $(id)?.firstElementChild;
        if (!card || card.classList.contains('modal-ready')) return;
        const kids = [...card.children];
        const cancel = kids[kids.length - 1], saveBtn = kids[kids.length - 2];
        if (kids.length < 4 || saveBtn?.tagName !== 'BUTTON' || cancel?.tagName !== 'BUTTON') return;

        const body = document.createElement('div');
        body.className = 'modal-body';
        const middle = kids.slice(1, -2);

        if (id === 'game-modal') {
            // левая колонка — всё до ссылки включительно (платформа, название, цена…), правая — статус, оценка, обложка
            const urlAt = middle.findIndex(k => k.id === 'game-url' || k.querySelector?.('#game-url'));
            if (urlAt > -1) {
                const left = document.createElement('div'), right = document.createElement('div');
                left.className = right.className = 'modal-col';
                middle.forEach((k, i) => (i <= urlAt ? left : right).appendChild(k));
                body.classList.add('is-cols');
                body.append(left, right);
            }
        }
        if (!body.children.length) middle.forEach(k => body.appendChild(k));

        const foot = document.createElement('div');
        foot.className = 'modal-foot';
        foot.append(saveBtn, cancel);
        card.append(body, foot);
        card.classList.add('modal-ready');
    });

    /* ---------- Пока открыто окно — страница под ним не прокручивается ----------
       Следим за всеми окнами (и теми, что создаются скриптами позже) и вешаем на <html> класс has-modal.
       Ширину полосы прокрутки запоминаем, чтобы страница не «дёргалась» при открытии. */
    const OVERLAYS = '[id="modal"], [id$="-modal"], #command-palette';
    let lockQueued = false, overlayList = null, overlayDirty = true;
    function syncScrollLock() {
        lockQueued = false;
        const root = document.documentElement;
        /* селектор с [id$=…] обходит весь DOM (≈40 мс на каждую смену класса) — список окон кэшируем и обновляем только когда в странице добавили/убрали узлы */
        if (overlayDirty || !overlayList) { overlayList = [...document.querySelectorAll(OVERLAYS)]; overlayDirty = false; }
        const anyOpen = overlayList.some(m => m.isConnected && !m.classList.contains('hidden'));
        if (anyOpen === root.classList.contains('has-modal')) return;
        if (anyOpen) root.style.setProperty('--sbw', `${Math.max(0, window.innerWidth - root.clientWidth)}px`);
        root.classList.toggle('has-modal', anyOpen);
    }
    new MutationObserver(muts => {
        if (!overlayDirty && muts.some(m => m.type === 'childList' && [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('[id$="-modal"], [id="modal"], #command-palette') || n.querySelector?.('[id$="-modal"], [id="modal"], #command-palette'))))) overlayDirty = true;
        if (lockQueued) return;
        lockQueued = true;
        requestAnimationFrame(syncScrollLock);
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    syncScrollLock();

    /* Колесо мыши над активным числовым полем не должно менять число вместо прокрутки окна */
    document.addEventListener('wheel', e => {
        const t = e.target;
        if (t instanceof HTMLInputElement && t.type === 'number' && document.activeElement === t) t.blur();
    }, { passive: true });

    updateUI();
})();

/* =========================================================
   Панели «⚙ Настройки: …» (шестерёнка на каждой странице)
   • ✕ стоит левее шестерёнки и больше не перекрывается ею
   • единый красивый вид панели на ВСЕХ страницах (включая «Игры»)
   • «Показывать блоки» и «Отдельные карточки статистики» лежат рядом — панель низкая
   • пункт «Размер карточек» убран (кнопка «Размер: авто» и пояснение к ней)
   • в «Вещах» (и везде, где так же) кнопка ⚙ стоит рядом с кнопкой «+ Новый …»
   Всё определяется по тексту и по поведению элементов, а не по конкретной разметке страницы.
   ========================================================= */
(() => {
    const style = document.createElement('style');
    style.textContent = `
    .hs-panel{position:relative;padding:1.5rem 1.75rem 1.6rem!important;border-radius:1.5rem!important;border:1px solid rgba(255,255,255,.12)!important;
        background:linear-gradient(135deg,rgba(139,92,246,.13),rgba(34,211,238,.05) 55%,rgba(255,255,255,.02))!important;box-shadow:0 18px 50px rgba(0,0,0,.35)}
    .hs-title{display:flex!important;align-items:center;gap:.55rem;margin:0 0 1.15rem!important;padding-right:7rem;font-size:1.1rem!important;font-weight:900!important;letter-spacing:.01em;color:#fff}
    /* ✕ всегда закреплён у правого края панели, но левее шестерёнки (она занимает ~47px от края) */
    .hs-panel .hs-close{position:absolute!important;top:.8rem!important;right:3.8rem!important;left:auto!important;bottom:auto!important;display:inline-flex!important;align-items:center;justify-content:center;
        width:2.25rem;height:2.25rem;padding:0!important;margin:0!important;border-radius:999px!important;border:1px solid rgba(255,255,255,.16)!important;
        background:rgba(255,255,255,.07)!important;color:#e5e7eb!important;cursor:pointer;transition:background .15s,border-color .15s,color .15s;z-index:5}
    .hs-panel .hs-close:hover{background:rgba(239,68,68,.22)!important;border-color:rgba(239,68,68,.5)!important;color:#fecaca!important}
    .hs-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1.25rem 2.25rem;align-items:start}
    .hs-groups[data-n="2"]{grid-template-columns:minmax(0,2fr) minmax(0,3fr)}
    .hs-group-title{display:flex!important;align-items:center;gap:.7rem;margin:0 0 .7rem!important;font-size:.68rem!important;font-weight:900!important;letter-spacing:.14em;text-transform:uppercase;color:var(--accent,#a78bfa)!important}
    .hs-group-title::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(255,255,255,.16),transparent)}
    .hs-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:.5rem}
    .hs-row{display:flex!important;align-items:center;gap:.6rem;min-width:0;margin:0!important;padding:.55rem .8rem!important;border-radius:.85rem;border:1px solid rgba(255,255,255,.08);
        background:rgba(255,255,255,.04);font-size:.8rem!important;font-weight:600;color:#cbd5e1;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
    .hs-row:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.2);color:#fff}
    .hs-row:has(input:checked){background:rgba(139,92,246,.17);border-color:rgba(139,92,246,.5);color:#fff}
    .hs-row input[type=checkbox]{flex-shrink:0;width:1rem;height:1rem;accent-color:var(--accent,#8b5cf6);cursor:pointer}
    .hs-tail{margin-top:1.15rem}
    .hs-btn{display:inline-flex!important;align-items:center;gap:.4rem;padding:.55rem 1.05rem!important;border-radius:.85rem!important;border:1px solid rgba(255,255,255,.16)!important;
        background:rgba(255,255,255,.07)!important;color:#e5e7eb!important;font-size:.75rem!important;font-weight:800!important;cursor:pointer;transition:background .15s}
    .hs-btn:hover{background:rgba(255,255,255,.15)!important}
    .hs-panel select,.hs-panel input[type=text],.hs-panel input[type=number],.hs-panel input[type=search]{padding:.5rem .8rem;border-radius:.75rem;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#e5e7eb;font-size:.8rem}
    .hs-panel input[type=range],.hs-panel input[type=radio]{accent-color:var(--accent,#8b5cf6)}
    .hs-actions{display:flex;align-items:center;gap:.75rem;flex-shrink:0}
    @media (max-width:900px){.hs-groups[data-n="2"]{grid-template-columns:1fr}.hs-panel{padding:1.1rem 1rem 1.2rem!important}.hs-title{padding-right:6rem}}
    @media (max-width:767px){.hs-actions{width:100%}.hs-actions > :last-child{flex:1 1 auto}}
    `;
    document.head.appendChild(style);

    const addCls = (el, c) => { if (!el.classList.contains(c)) el.classList.add(c); };
    const CLOSE_RE = /^[✕✖×xXхХ]$/;
    const GEAR_RE = /⚙/;
    const CTRL = 'button,[role="button"],a,[onclick]';
    const FIELDS = 'input,select,textarea,button,[role="button"],[role="switch"],[role="radio"]';
    let gearRef = null;

    const textNodes = (root, test) => {
        const out = [];
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
        for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('script,style,textarea')) out.push(n);
        return out;
    };

    // быстрый поиск текстовых узлов по подстроке: нативный XPath вместо обхода всего DOM функцией-фильтром на JS
    // (на странице с сотнями карточек обход занимал сотни мс при каждом изменении страницы)
    const textNodesFast = (root, subs) => {
        try {
            const q = subs.map(t => `contains(., "${t}")`).join(' or ');
            const snap = document.evaluate(`.//text()[${q}]`, root, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
            const out = [];
            for (let i = 0; i < snap.snapshotLength; i++) {
                const n = snap.snapshotItem(i);
                if (n.parentElement && !n.parentElement.closest('script,style,textarea')) out.push(n);
            }
            return out;
        } catch (_) {
            return textNodes(root, d => subs.some(t => d.includes(t)));
        }
    };

    /* ---------- панели настроек ---------- */
    function panelOf(title) {
        let p = title.parentElement;
        for (let i = 0; p && i < 6 && p !== document.body && !p.matches('main,section.page'); i++, p = p.parentElement) {
            if (p.querySelector('input[type="checkbox"]')) return p;
            if (/glass|card|panel|rounded/.test(p.className || '') && p.querySelectorAll(FIELDS).length >= 2) return p;
        }
        return null;
    }
    function findPanels() {
        const res = [], seen = new Set();
        textNodesFast(document.body, ['Настройки:', 'Настроить страницу']).forEach(n => {
            const title = n.parentElement, panel = panelOf(title);
            if (panel && !seen.has(panel)) { seen.add(panel); res.push({ panel, title }); }
        });
        return res;
    }

    function restructure(panel, title) {
        const boxes = [...panel.querySelectorAll('input[type="checkbox"]:not(.hs-cb)')];
        if (!boxes.length) return;
        const rows = boxes.map(cb => cb.closest('label') || cb.parentElement);
        boxes.forEach(cb => addCls(cb, 'hs-cb'));
        rows.forEach(r => addCls(r, 'hs-row'));

        let host = rows[0].parentElement;
        while (host && !rows.every(r => host.contains(r))) host = host.parentElement;
        if (!host || !rows.every(r => r.parentElement === host)) return;     // нестандартная разметка — оставляем только «плашки»

        const kids = [...host.children];
        const hasCtrl = k => k.matches('button') || !!k.querySelector('input,button');
        const first = kids.findIndex(k => rows.includes(k));
        let last = -1;
        kids.forEach((k, i) => { if (rows.includes(k)) last = i; });
        let start = first;
        const prev = kids[first - 1];
        if (prev && !hasCtrl(prev) && prev !== title && !prev.contains(title)) start = first - 1;   // заголовок первой группы

        const groups = [];
        let cur = null;
        kids.slice(start, last + 1).forEach(k => {
            if (rows.includes(k)) { if (!cur) { cur = { head: null, rows: [] }; groups.push(cur); } cur.rows.push(k); }
            else if (!hasCtrl(k)) { cur = { head: k, rows: [] }; groups.push(cur); }
        });
        const full = groups.filter(g => g.rows.length);
        if (!full.length) return;

        const wrap = document.createElement('div');
        wrap.className = 'hs-groups';
        wrap.dataset.n = String(full.length);
        host.insertBefore(wrap, kids[start]);
        full.forEach(g => {
            const col = document.createElement('section');
            col.className = 'hs-group';
            if (g.head) { addCls(g.head, 'hs-group-title'); col.appendChild(g.head); }
            const list = document.createElement('div');
            list.className = 'hs-list';
            g.rows.forEach(r => list.appendChild(r));
            col.appendChild(list);
            wrap.appendChild(col);
        });
        kids.slice(last + 1).filter(hasCtrl).forEach(t => addCls(t, 'hs-tail'));
    }

    function findClose(panel) {
        const byBtn = [...panel.querySelectorAll(CTRL)].find(b => CLOSE_RE.test((b.textContent || '').trim()) || /закр|close/i.test((b.getAttribute('aria-label') || '') + (b.title || '')));
        if (byBtn) return byBtn;
        // ✕ может быть обычным <span>/<div> с обработчиком клика
        const n = textNodes(panel, d => CLOSE_RE.test(d.trim()))[0];
        return n ? (n.parentElement.closest(CTRL) || n.parentElement) : null;
    }

    function decorate({ panel, title }) {
        addCls(panel, 'hs-panel');
        addCls(title, 'hs-title');
        restructure(panel, title);
        const close = findClose(panel);
        if (close) { addCls(close, 'hs-close'); panel._hsClose = close; }
        panel.querySelectorAll('button').forEach(b => { if (b !== close && !b.closest('label') && !b.contains(close)) addCls(b, 'hs-btn'); });
    }

    /* ---------- «Размер карточек» — убираем (кнопка «Размер: авто», пояснение к ней и подпись) ---------- */
    const isGone = el => el.hasAttribute('data-hs-gone') || el.style.display === 'none';
    const hideEl = el => { el.setAttribute('data-hs-gone', ''); el.style.setProperty('display', 'none', 'important'); };
    function collapseEmpty(el, stop) {          // если после скрытия контейнер опустел — прячем и его
        for (let p = el.parentElement; p && p !== stop && !p.matches('main,section.page,body'); p = p.parentElement) {
            const hasText = [...p.childNodes].some(n => n.nodeType === 3 && n.data.trim());
            if (hasText || ![...p.children].every(isGone)) break;
            hideEl(p);
        }
    }
    function hideCardSize(panels) {
        panels.forEach(({ panel }) => {
            // ползунок размера карточек и подпись «авто» справа от него
            panel.querySelectorAll('input[type="range"]').forEach(r => {
                if (isGone(r) || r.closest('[data-hs-gone]')) return;
                hideEl(r);
                collapseEmpty(r, panel);
            });
            textNodes(panel, d => /^\s*авто\s*$/i.test(d)).forEach(n => {
                const el = n.parentElement;
                if (isGone(el) || el.closest('[data-hs-gone]') || el === panel) return;
                hideEl(el);
                collapseEmpty(el, panel);
            });
            textNodes(panel, d => /меньше значение|больше карточек в ряду|^\s*размер:\s*\S/i.test(d) || /размер\s+карточ/i.test(d)).forEach(n => {
                const el = n.parentElement;
                if (isGone(el) || el.closest('[data-hs-gone]')) return;
                const ctrl = el.closest('button,[role="button"]');
                const target = ctrl && panel.contains(ctrl) ? ctrl : el;
                if ((target.textContent || '').trim().length > 400) return;            // слишком большой контейнер — не трогаем
                hideEl(target);
                collapseEmpty(target, panel);
            });
        });
    }

    /* ---------- ✕ не под шестерёнкой ---------- */
    function dodgeGear(panel) {
        const close = panel._hsClose;
        if (!close || !panel.getClientRects().length) return;
        const dx0 = Number(close.dataset.hsDx || 0);
        const r = close.getBoundingClientRect();
        if (!r.width) return;
        const left = r.left + dx0, right = r.right + dx0;      // положение без нашего сдвига

        let gear = gearRef && gearRef.isConnected && gearRef.getClientRects().length ? gearRef : null;
        if (!gear) {
            const g = textNodesFast(document.body, ['⚙']).filter(n => GEAR_RE.test(n.data) && n.data.trim().length <= 3)
                .map(n => n.parentElement)
                .filter(el => !panel.contains(el) || el.closest(CTRL))
                .map(el => el.closest(CTRL) || el)
                .find(el => el !== close && !close.contains(el) && el.getClientRects().length);
            gear = g || null;
            if (!gear) {
                const stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                gear = stack.find(el => el !== close && !close.contains(el) && !el.contains(close) && el.getBoundingClientRect().width < 90) || null;
                if (gear) gear = gear.closest(CTRL) || gear;
            }
            if (gear) { gearRef = gear; gear.setAttribute('data-hs-gear', ''); }
        }
        let dx = 0;
        if (gear) {
            const g = gear.getBoundingClientRect();
            if (g.width && g.right > left && g.left < right && g.bottom > r.top && g.top < r.bottom) dx = Math.ceil(right - g.left + 10);
        }
        if (dx !== dx0) {
            close.dataset.hsDx = String(dx);
            if (dx) close.style.setProperty('translate', `${-dx}px 0`, 'important'); else close.style.removeProperty('translate');
        }
    }

    /* ---------- кнопка ⚙ рядом с «+ Новый …» ---------- */
    function groupHeaderButtons() {
        document.querySelectorAll('main > section.page').forEach(sec => {
            const header = sec.firstElementChild;
            if (!header || header.classList.contains('hs-actions')) return;
            const kids = [...header.children];
            const gear = kids.find(k => k.matches(CTRL) && GEAR_RE.test(k.textContent || '') && (k.textContent || '').trim().length < 30 && !/управлен/i.test(k.textContent));
            const add = kids.find(k => k !== gear && k.matches('button') && (k.textContent || '').trim().startsWith('+'));
            if (!gear || !add) return;
            const box = document.createElement('div');
            box.className = 'hs-actions';
            header.insertBefore(box, add);
            box.append(gear, add);
        });
    }

    let queued = false;
    let panelCache = null, dirty = true;     // панели ищем заново только когда в страницу добавили/убрали узлы; смена класса или resize их не меняют
    function run() {
        queued = false;
        if (dirty || !panelCache) { panelCache = findPanels(); dirty = false; }
        const panels = panelCache.filter(p => p.panel.isConnected);
        panels.forEach(decorate);
        groupHeaderButtons();
        hideCardSize(panels);
        panels.forEach(({ panel }) => { if (panel.closest('section.page.hidden')) return; dodgeGear(panel); });   // на скрытой странице нечего двигать (и getClientRects форсирует раскладку)
    }
    /* не чаще раза в ~180 мс: класс меняется где угодно по странице (наведение, анимации), а run() лезет в размеры элементов (принудительная раскладка) */
    let lastRun = 0;
    const queue = () => {
        if (queued) return;
        queued = true;
        const wait = Math.max(0, 180 - (performance.now() - lastRun));
        const go = () => requestAnimationFrame(() => { lastRun = performance.now(); run(); });
        wait ? setTimeout(go, wait) : go();
    };
    // изменения внутри сеток с карточками и очереди прохождения панелей настроек не касаются — не пересканируем страницу из-за них
    const SKIP = '#games-grid, #cd-grid, #vinyl-grid, #stuff-grid, #wishlist-grid, #mh-queue, .mh-list';
    const outside = m => { const t = m.target; return !(t && t.nodeType === 1 && t.closest && t.closest(SKIP)); };
    new MutationObserver(muts => {
        let rel = false;
        for (const m of muts) { if (!outside(m)) continue; rel = true; if (m.type === 'childList') dirty = true; }
        if (rel) queue();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    window.addEventListener('resize', queue);
    queue();
})();
} catch (err) { console.error('[MIRVEL] 17-convenience.js', err); }

;/* i18n.js */
try {
(() => {
    'use strict';

    const CYR = /[А-Яа-яЁёІіЇїЄєҐґ]/;
    const CYR_G = /[А-Яа-яЁёІіЇїЄєҐґ]/g;
    const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
    const ATTR_SEL = ATTRS.map(a => `[${a}]`).join(',');
    const LOCALES = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const NUM = '([\\d.,\\s~≈%×x·/+:-]+?)';
    const ANY = '([\\s\\S]*?)';

    const exact = new Map();            // ru -> { en, uk }
    let pats = [];                      // шаблоны с {0}
    const cache = { en: new Map(), uk: new Map() };
    const missing = new Set();

    const curLang = () => { try { return data.lang || 'ru'; } catch (_) { return 'ru'; } };
    const norm = s => String(s).replace(/\s+/g, ' ').trim();
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    /* ---------- Словарь ---------- */
    function add(rows) {
        for (const row of rows || []) {
            const [ru, en, uk] = row;
            if (!ru) continue;
            const key = norm(ru);
            if (!/\{\d+\}/.test(key)) { exact.set(key, { en, uk }); continue; }
            const parts = key.split(/\{(\d+)\}/);
            const staticText = parts.filter((_, i) => i % 2 === 0).join('');
            const cyr = (staticText.match(CYR_G) || []).length;
            // короткие шаблоны вида «{0} см» / «{0} из {1}» — только для чисел, чтобы не задеть чужой текст
            const grp = (key.startsWith('{') && cyr > 0 && cyr <= 4) ? NUM : ANY;
            let src = '^';
            const order = [];
            parts.forEach((p, i) => {
                if (i % 2 === 0) src += escRe(p);
                else { order.push(Number(p)); src += grp; }
            });
            src += '$';
            pats.push({ re: new RegExp(src), order, en, uk, weight: staticText.length });
        }
        pats.sort((a, b) => b.weight - a.weight || b.order.length - a.order.length);
        cache.en.clear(); cache.uk.clear();
    }

    /* ---------- Склонение: {0?game|games} (EN) и {0?гра|гри|ігор} (UK) ---------- */
    function pluralForm(n, forms, lang) {
        const f = forms.split('|');
        n = Math.abs(parseInt(n, 10) || 0);
        if (lang === 'uk' && f.length >= 3) {
            const m10 = n % 10, m100 = n % 100;
            if (m10 === 1 && m100 !== 11) return f[0];
            if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return f[1];
            return f[2];
        }
        return n === 1 ? f[0] : (f[1] ?? f[0]);
    }
    function fill(tpl, caps, lang) {
        return tpl
            .replace(/\{(\d+)\?([^}]*)\}/g, (_, i, forms) => pluralForm(caps[i], forms, lang))
            .replace(/\{(\d+)\}/g, (_, i) => caps[i] ?? '');
    }

    /* ---------- Перевод одной строки (null — перевода нет) ---------- */
    // Разбор словаря нужен только при первом переводе.
    let indexed = false;
    function ensureIndex() {
        if (!indexed && window.MIRVEL_DICT) { add(window.MIRVEL_DICT); indexed = true; }
    }
    function tr(text, lang, depth = 0) {
        if (lang !== 'en' && lang !== 'uk') return null;
        ensureIndex();
        const key = norm(text);
        if (!key || !CYR.test(key)) return null;
        const c = cache[lang];
        if (c.has(key)) return c.get(key);

        let out = null;
        const hit = exact.get(key);
        if (hit && hit[lang]) out = hit[lang];
        else if (depth < 3) {
            for (const p of pats) {
                const m = key.match(p.re);
                if (!m || !p[lang]) continue;
                const caps = {};
                p.order.forEach((idx, i) => {
                    const raw = m[i + 1];
                    caps[idx] = (depth < 3 && raw ? tr(raw, lang, depth + 1) : null) ?? raw;
                });
                const res = fill(p[lang], caps, lang);
                if (res !== key) { out = res; break; }
            }
        }
        if (out == null && depth < 4) out = fallback(key, lang, depth);
        if (c.size > 6000) c.clear();
        c.set(key, out);
        return out;
    }

    /* Запасные правила для составных строк, которые нельзя описать одним шаблоном:
       «🔥 Высокий 🔄» (эмодзи по краям), «PlayStation 2 · ✔ Пройдено» (разделители),
       «В планах: 0» / «👕 Размер: L» (подпись: значение) */
    function exactOnly(k, lang) { const h = exact.get(k); return h && h[lang] ? h[lang] : null; }
    function fallback(key, lang, depth) {
        // 1) символы/эмодзи по краям: сначала только хвост, потом только начало, потом оба края
        const e = key.match(/^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u);
        if (e && e[2] && (e[1] || e[3])) {
            const variants = [];
            if (e[3]) variants.push([e[1] + e[2], '', e[3]]);
            if (e[1]) variants.push([e[2] + e[3], e[1], '']);
            if (e[1] && e[3]) variants.push([e[2], e[1], e[3]]);
            for (const [core, pre, post] of variants) {
                if (core === key) continue;
                const t = tr(core, lang, depth + 1);
                if (t != null) return pre + t + post;
            }
        }
        // 2) части через « · » / « • » / « | »
        for (const sep of [' · ', ' • ', ' | ']) {
            if (!key.includes(sep)) continue;
            let changed = false;
            const parts = key.split(sep).map(x => { const t = tr(x, lang, depth + 1); if (t != null) changed = true; return t ?? x; });
            if (changed) return parts.join(sep);
        }
        // 3) «подпись: значение»
        const c = key.match(/^([^:]{1,60}:)\s*([\s\S]*)$/);
        if (c) {
            const lt = exactOnly(c[1], lang) ?? (exactOnly(c[1].slice(0, -1), lang) != null ? exactOnly(c[1].slice(0, -1), lang) + ':' : null);
            const rt = c[2] ? tr(c[2], lang, depth + 1) : null;
            if (lt != null || rt != null) return (lt ?? c[1]) + (c[2] ? ' ' + (rt ?? c[2]) : '');
        }
        return null;
    }

    /* Многострочный текст (alert/confirm/placeholder): переводим построчно */
    function trMulti(text, lang) {
        if (lang !== 'en' && lang !== 'uk') return null;
        const s = String(text ?? '');
        if (!CYR.test(s)) return null;
        let changed = false;
        const out = s.split('\n').map(line => {
            const m = line.match(/^(\s*)([\s\S]*?)(\s*)$/);
            const t = m[2] && CYR.test(m[2]) ? tr(m[2], lang) : null;
            if (t == null) return line;
            changed = true;
            return m[1] + t + m[3];
        }).join('\n');
        return changed ? out : null;
    }

    /* ---------- Применение к DOM ---------- */
    const nodeRec = new WeakMap();      // текстовый узел -> { src, out }
    const attrRec = new WeakMap();      // элемент -> { attr: { src, out } }
    const trackedNodes = new Set();
    const trackedEls = new Set();

    function doText(n, lang) {
        const raw = n.nodeValue;
        const rec = nodeRec.get(n);
        const src = rec && raw === rec.out ? rec.src : raw;   // исходный (русский) текст
        let out = null;
        if (lang !== 'ru' && CYR.test(src)) {
            const m = src.match(/^(\s*)([\s\S]*?)(\s*)$/);
            let t = tr(m[2], lang);
            if (t == null && /\n/.test(m[2])) t = null;
            if (t != null) out = m[1] + t + m[3];
            else if (missing.size < 500) missing.add(norm(src));
        }
        if (out != null) {
            if (raw !== out) n.nodeValue = out;
            nodeRec.set(n, { src, out });
            trackedNodes.add(n);
        } else if (rec && raw === rec.out) {
            n.nodeValue = rec.src;
            nodeRec.delete(n);
            trackedNodes.delete(n);
        }
    }

    function doAttr(el, attr, lang) {
        if (!el.hasAttribute || !el.hasAttribute(attr)) return;
        const raw = el.getAttribute(attr);
        const recs = attrRec.get(el) || {};
        const rec = recs[attr];
        const src = rec && raw === rec.out ? rec.src : raw;
        let out = null;
        if (lang !== 'ru' && CYR.test(src)) {
            out = trMulti(src, lang);
            if (out == null && missing.size < 500) missing.add(norm(src));
        }
        if (out != null) {
            if (raw !== out) el.setAttribute(attr, out);
            recs[attr] = { src, out };
            attrRec.set(el, recs);
            trackedEls.add(el);
        } else if (rec && raw === rec.out) {
            el.setAttribute(attr, rec.src);
            delete recs[attr];
        }
    }

    const SKIP_PARENT = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/;
    function walk(root, lang) {
        if (!root) return;
        if (root.nodeType === 3) {
            if (!SKIP_PARENT.test(root.parentNode?.nodeName || '')) doText(root, lang);
            return;
        }
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) {
            if (root.closest?.('[data-no-i18n]')) return;
            ATTRS.forEach(a => doAttr(root, a, lang));
        }
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: n => SKIP_PARENT.test(n.parentNode?.nodeName || '') || n.parentNode?.closest?.('[data-no-i18n]')
                ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
        });
        let n;
        while ((n = w.nextNode())) doText(n, lang);
        if (root.querySelectorAll) root.querySelectorAll(ATTR_SEL).forEach(el => {
            if (!el.closest('[data-no-i18n]')) ATTRS.forEach(a => doAttr(el, a, lang));
        });
    }

    function restoreAll() {
        trackedNodes.forEach(n => {
            if (!n.isConnected) { trackedNodes.delete(n); return; }
            const rec = nodeRec.get(n);
            if (rec && n.nodeValue === rec.out) n.nodeValue = rec.src;
            nodeRec.delete(n); trackedNodes.delete(n);
        });
        trackedEls.forEach(el => {
            const recs = attrRec.get(el);
            if (el.isConnected && recs) for (const a in recs) {
                if (el.getAttribute(a) === recs[a].out) el.setAttribute(a, recs[a].src);
            }
            attrRec.delete(el); trackedEls.delete(el);
        });
    }

    /* ---------- Слежение за страницей ---------- */
    let bodyObs = null, titleObs = null;
    function onBodyMutations(records) {
        const lang = curLang();
        if (lang === 'ru') return;
        const nodes = new Set(), els = new Set();
        for (const r of records) {
            if (r.type === 'childList') r.addedNodes.forEach(n => nodes.add(n));
            else if (r.type === 'characterData') nodes.add(r.target);
            else if (r.type === 'attributes') els.add(r.target);
        }
        nodes.forEach(n => { if (n.isConnected) walk(n, lang); });
        els.forEach(el => { if (el.isConnected) ATTRS.forEach(a => doAttr(el, a, lang)); });
        bodyObs.takeRecords();          // выбрасываем изменения, сделанные нами самими
        if (trackedNodes.size > 6000) trackedNodes.forEach(n => { if (!n.isConnected) trackedNodes.delete(n); });
        if (trackedEls.size > 3000) trackedEls.forEach(e => { if (!e.isConnected) trackedEls.delete(e); });
    }
    function onTitleMutations() {
        const lang = curLang();
        if (lang === 'ru') return;
        const t = document.querySelector('title');
        if (t) walk(t, lang);
        titleObs.takeRecords();
    }
    function startObservers() {
        if (!bodyObs) {
            bodyObs = new MutationObserver(onBodyMutations);
            bodyObs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        }
        if (!titleObs) {
            const t = document.querySelector('title');
            if (t) { titleObs = new MutationObserver(onTitleMutations); titleObs.observe(t, { childList: true, characterData: true, subtree: true }); }
        }
    }

    let applied = null, pending = false;
    function requestDictionary() {
        if (pending || !window.MirvelStore?.loadDictionary) return;
        pending = true;
        window.MirvelStore.loadDictionary().then(ok => {
            pending = false;
            const lang = curLang();
            if (lang === 'ru') return;
            if (ok) apply(lang, true);  // берём последний выбранный язык, даже при быстрых кликах
            else {
                console.warn('[MIRVEL] Не загрузился словарь перевода');
                window.showToast?.('Не удалось загрузить перевод. Выбери язык ещё раз, когда появится сеть.', 'error');
            }
        });
    }
    window.addEventListener('online', () => {
        if (curLang() !== 'ru' && !window.MIRVEL_DICT) requestDictionary();
    });
    function apply(lang = curLang(), force = false) {
        if (lang !== 'ru' && !window.MIRVEL_DICT && window.MirvelStore?.loadDictionary) {
            if (force || applied !== lang) requestDictionary();
            applied = lang;
            return;
        }
        // Уже подключённый наблюдатель переведёт только новые узлы. Не выбрасываем его очередь.
        if (!force && applied === lang) return;
        applied = lang;
        document.documentElement.lang = lang;
        if (lang === 'ru') {
            bodyObs?.disconnect(); titleObs?.disconnect();
            bodyObs = titleObs = null;
            restoreAll();
        } else {
            ensureIndex();
            startObservers();
            walk(document.body, lang);
            const t = document.querySelector('title');
            if (t) walk(t, lang);
        }
        if (bodyObs) bodyObs.takeRecords();
        if (titleObs) titleObs.takeRecords();
    }

    /* ---------- alert / confirm / prompt ---------- */
    ['alert', 'confirm', 'prompt'].forEach(name => {
        const orig = window[name];
        if (typeof orig !== 'function') return;
        window[name] = function (msg, ...rest) {
            const t = trMulti(msg, curLang());
            return orig.call(window, t == null ? msg : t, ...rest);
        };
    });

    /* ---------- Публичный интерфейс ---------- */
    window.MirvelI18n = {
        apply,
        add: rows => { ensureIndex(); add(rows); apply(curLang(), true); },
        tr: (text, lang = curLang()) => tr(text, lang) ?? text,
        lang: curLang,
        locale: () => LOCALES[curLang()] || 'ru-RU',
        report() {
            const list = [...missing].filter(s => CYR.test(s)).sort();
            console.info(`[MIRVEL i18n] строк без перевода: ${list.length} (в списке могут быть и ваши данные — названия, заметки)`);
            console.table(list.map(s => ({ text: s })));
            return list;
        }
    };
    window.mirvelLocale = () => LOCALES[curLang()] || 'ru-RU';

    if (curLang() !== 'ru') apply();      // сразу, пока страница ещё не перерисована
})();
} catch (err) { console.error('[MIRVEL] i18n.js', err); }
