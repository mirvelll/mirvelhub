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
        category: ({ merch: 'music', cd: 'music', vinyl: 'music', burn: 'music', collectible: 'other', event: 'other', book: 'other' })[wishItem.category] || wishItem.category || 'music',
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
