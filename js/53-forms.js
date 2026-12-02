/* =========================================================
   MIRVEL HUB — 53-forms.js (подключается после 52-stuff.js)
   Формы добавления «по месту»:
   • CD / Винил — поле «Категория» скрыто (значение music ставится само);
   • Вещи — выбор ТИПА вещи (Одежда / Мерч / Техника / Другое), без «музыки»;
   • «Исполнитель» показывается только там, где он имеет смысл (музыка и музыкальный мерч);
     у остальных — «Бренд / производитель» (у техники — «Бренд и модель»).
   Данные не меняются: те же поля category / artist / brand. Старые записи читаются как раньше.
   ========================================================= */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const origOpen = window.openModal, origToggle = window.toggleCategoryFields;
    if (typeof origOpen !== 'function' || typeof origToggle !== 'function') return;

    // подписи пунктов в списке: для вещей и общие (для желаемого)
    const STUFF = { clothing: '👕 Одежда', music: '🎵 Мерч (музыкальный)', gear: '🎧 Техника / Аудио', book: '📚 Книги', other: '📦 Другое' };
    const WISHL = { cd: '💿 CD', vinyl: '💽 Винил', burn: '📀 Записать на CD (свои файлы)', music: '💿 Музыка (CD / Винил)', merch: '🎤 Мерч (постеры, значки, сумки…)', clothing: '👕 Одежда', gear: '🔌 Техника / Аудио', collectible: '🗿 Коллекционки (стилбуки, фигурки, артбуки)', event: '🎟 Концерты и билеты', book: '📚 Книги', other: '🎁 Другое' };
    const NEWC = ['merch', 'collectible', 'event', 'book', 'cd', 'vinyl', 'burn'];   // эти категории только для «Желаемого»
    const ARTIST_CATS = ['music', 'cd', 'vinyl', 'merch', 'event', 'burn'];
    const AUTHOR_CATS = ['book'];   // у книги поле «Исполнитель» работает как «Автор»
    const BRAND_PH = { collectible: 'Издатель / бренд (опционально)', clothing: 'Бренд (опционально)', gear: 'Бренд и модель устройства', other: 'Бренд / производитель (опционально)' };
    let mode = '';           // cds | vinyls | stuff | wishlists

    function arrange() {
        const sel = $('item-category'); if (!sel) return;
        const wrap = sel.parentElement, label = wrap && wrap.querySelector('label');
        wrap && wrap.classList.toggle('hidden', mode === 'cds' || mode === 'vinyls');
        if (label) { if (!label.dataset.orig) label.dataset.orig = label.textContent; label.textContent = mode === 'stuff' ? 'Тип вещи' : label.dataset.orig; }
        [...sel.options].forEach(o => {
            if (!o.dataset.orig) o.dataset.orig = o.textContent;
            const lab = mode === 'stuff' ? STUFF : mode === 'wishlists' ? WISHL : null;
            o.textContent = (lab && lab[o.value]) || o.dataset.orig;
            if (NEWC.includes(o.value)) { o.hidden = o.value === 'book' ? !(mode === 'wishlists' || mode === 'stuff') : mode !== 'wishlists'; o.disabled = o.hidden; }
            if (o.value === 'music') { o.hidden = mode === 'wishlists'; o.disabled = o.hidden; }
        });
        const h = document.querySelector('#modal h2');
        if (h) { if (!h.dataset.orig) h.dataset.orig = h.textContent; h.textContent = mode === 'stuff' ? 'Редактор вещи' : h.dataset.orig; }
    }

    // книга в «Вещах»: показываем год / издательство / переплёт / состояние / статус чтения, прячем диски и версию
    function bookUI(on) {
        const mc = $('music-fields-container'); if (!mc) return;
        const q = id => $(id), disc = q('item-discs') && q('item-discs').parentElement, rs = q('book-status-row');
        if (on) mc.classList.remove('hidden');
        if (disc) disc.classList.toggle('hidden', on);
        if (rs) rs.classList.toggle('hidden', !on);
        const sets = [['item-label', on ? 'Издательство (напр. АСТ)' : 'Лейбл (напр. Warp)'], ['item-format-details', on ? 'Переплёт (твёрдый / мягкий)' : 'Цвет винила / Тип бокса']];
        sets.forEach(([id, ph]) => { const el = q(id); if (el) el.placeholder = ph; });
        const c0 = q('item-condition') && q('item-condition').options[0]; if (c0) c0.textContent = on ? 'Состояние книги' : 'Состояние носителя';
        const rw = q('rating-stars-wrapper'); if (rw) { const l = rw.querySelector('label'); if (l && !l.dataset.orig) l.dataset.orig = l.textContent; if (on) rw.classList.remove('hidden'); if (l) l.textContent = on ? 'Оценка книги ⭐' : l.dataset.orig; }
    }

    function apply() {
        const cat = $('item-category') && $('item-category').value;
        if (!cat || cat === 'games') return;                         // «Игры» в желаемом настраивает 45-wishlist-games.js
        const artist = $('item-artist'), brand = $('item-brand'), gearBox = $('gear-fields-container');
        const music = ARTIST_CATS.includes(cat), author = AUTHOR_CATS.includes(cat);
        const keepArtist = artist && artist.value.trim() && !music;  // старые данные не прячем
        artist && artist.classList.toggle('hidden', !music && !author && !keepArtist);
        // бренд: у одежды, техники и «другого» (поле лежит в блоке техники)
        if (gearBox && brand) {
            gearBox.classList.toggle('hidden', music || author);
            brand.placeholder = BRAND_PH[cat] || BRAND_PH.other;
        }
        const aa = $('aa-row'); if (aa) aa.style.display = (music || (keepArtist && !author)) ? '' : 'none';   // «Фото артиста» — только для музыки
        bookUI(cat === 'book' && mode === 'stuff');
        const t = $('item-title');
        const TITLE_PH = { burn: 'Название альбома (который записать на CD)', merch: 'Название мерча', event: 'Название концерта / события', collectible: 'Название (стилбук, фигурка, артбук…)', book: 'Название книги' };
        if (t) t.placeholder = TITLE_PH[cat] || (['music', 'cd', 'vinyl'].includes(cat) ? (mode === 'stuff' || mode === 'wishlists' ? 'Название мерча / релиза' : 'Название альбома') : 'Название вещи');
        if (artist) artist.placeholder = author ? 'Автор (опционально)' : 'Исполнитель / Артист (опционально)';
    }

    window.toggleCategoryFields = function () {
        const r = origToggle.apply(this, arguments);
        try { apply(); } catch (e) { console.warn('[forms]', e); }
        return r;
    };

    window.openModal = function (type, id) {
        mode = type;
        try { arrange(); } catch (_) {}
        const r = origOpen.apply(this, arguments);
        try {
            const sel = $('item-category');
            if (type === 'stuff' && !id) {
                // новая вещь: тип берём из выбранного чипа на вкладке «Вещи»
                let c = ''; try { c = localStorage.getItem('mirvel_stuff_cat') || ''; } catch (_) {}
                sel.value = STUFF[c] ? c : 'clothing';
            }
            if (type === 'stuff' && id) {
                // техника со старым «Исполнителем» → показываем в «Бренде»
                const it = (data.stuff || []).find(x => x.id === parseInt(id));
                if (it && it.category === 'gear' && it.artist && !it.brand) { $('item-brand').value = it.artist; $('item-artist').value = ''; }
            }
            if ((type === 'cds' || type === 'vinyls') && !id) sel.value = 'music';
            window.toggleCategoryFields();
        } catch (e) { console.warn('[forms]', e); }
        return r;
    };
})();
