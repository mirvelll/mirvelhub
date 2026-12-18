/* Отслеживание цен в «Желаемом» (63-wish-price.js, подключается после 62-musicbrainz.js).
   Поля хотелки (все необязательные — старые записи работают как раньше):
   • priceHist[] — история цены: { d: 'ГГГГ-ММ-ДД', p: число }. Пополняется сама, когда меняешь цену в редакторе,
     или вручную в окне «📈 Цена» на карточке (цену со Steam / магазина впишешь за 5 секунд);
   • priceTarget — «целевая цена»: ниже неё хотелка помечается «🎯 Ниже цели!».
   На карточке появляется чип: ▼ подешевело / ▲ подорожало / сколько осталось до цели. Нажатие — окно с историей и графиком.
   Над списком — сводка «Ниже цели: N · Подешевело: M».
   Откат: убрать '63-wish-price.js' из списка в 00-storage.js (поля в данных безвредны). */
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const E = s => { try { return esc(String(s ?? '')); } catch (_) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); } };
    const today = () => new Date().toLocaleDateString('sv');
    const wl = () => (typeof data !== 'undefined' && data && Array.isArray(data.wishlists)) ? data.wishlists : [];
    const fmt = n => Math.round(Number(n) || 0).toLocaleString('ru-RU') + ' ₴';
    const hist = it => (Array.isArray(it.priceHist) ? it.priceHist : []).filter(h => h && Number(h.p) >= 0);
    const target = it => { const t = Number(it.priceTarget); return t > 0 ? t : 0; };
    const dateFromId = id => { const t = Number(id); return t > 1e12 && t < 4e12 ? new Date(t).toLocaleDateString('sv') : today(); };
    const toast = (m, t) => { try { showToast(m, t); } catch (_) {} };
    const commit = () => { try { persistData(); } catch (_) {} try { updateUI(); } catch (_) {} };

    /* ---- расчёт состояния хотелки ---- */
    function state(it) {
        const h = hist(it), price = Number(it.price) || 0, t = target(it);
        const prev = h.length >= 2 ? h[h.length - 2].p : null;
        const delta = prev != null ? price - prev : 0;
        return { price, t, delta, hasHist: h.length >= 2, below: t > 0 && price > 0 && price <= t, left: t > 0 ? price - t : 0 };
    }

    /* ---- запись цены в историю ---- */
    function addPrice(it, p, d) {
        p = Math.max(0, Number(p) || 0); d = d || today();
        if (!Array.isArray(it.priceHist)) it.priceHist = [];
        if (!it.priceHist.length && Number(it.price) > 0 && Number(it.price) !== p) it.priceHist.push({ d: dateFromId(it.id), p: Number(it.price) });
        const last = it.priceHist[it.priceHist.length - 1];
        if (last && last.d === d) last.p = p; else if (!last || last.p !== p) it.priceHist.push({ d, p });
        it.priceHist.sort((a, b) => String(a.d).localeCompare(String(b.d)));
        it.price = p;
    }

    /* ---- чип на карточке ---- */
    function chipHTML(it) {
        const s = state(it);
        const parts = [];
        if (s.hasHist && s.delta) parts.push(s.delta < 0 ? `<span class="wpr-dn">▼ ${E(fmt(-s.delta))}</span>` : `<span class="wpr-up">▲ ${E(fmt(s.delta))}</span>`);
        if (s.t) parts.push(s.below ? '<span class="wpr-ok">🎯 Ниже цели!</span>' : `<span class="wpr-t">🎯 до цели ${E(fmt(s.left))}</span>`);
        if (!parts.length) parts.push('<span class="wpr-ghost">📈 Следить за ценой</span>');
        return parts.join('');
    }
    function decorate() {
        const grid = $('wishlist-grid'); if (!grid) return;
        const byId = new Map(wl().map(x => [String(x.id), x]));
        grid.querySelectorAll('.wl-prio[data-wl-prio]').forEach(pb => {
            const it = byId.get(pb.dataset.wlPrio); if (!it) return;
            const card = pb.closest('[data-mid]') || pb.closest('.glass') || pb.parentElement;
            const buy = [...card.querySelectorAll('button')].find(x => /^\s*📥/.test(x.textContent));
            let chip = card.querySelector('.wpr-chip[data-wpr="' + it.id + '"]');
            const html = chipHTML(it);
            if (!chip) {
                chip = document.createElement('button'); chip.type = 'button'; chip.className = 'wpr-chip'; chip.dataset.wpr = it.id;
                chip.title = 'История цены и целевая цена';
                chip.addEventListener('click', e => { e.stopPropagation(); openDialog(it.id); });
                if (buy) buy.before(chip); else pb.after(chip);
            }
            if (chip.dataset.sig !== html) { chip.innerHTML = html; chip.dataset.sig = html; }
            chip.classList.toggle('is-ok', state(it).below);
        });
        banner();
    }
    function banner() {
        const grid = $('wishlist-grid'); if (!grid) return;
        let b = $('wpr-banner');
        if (!b) { b = document.createElement('div'); b.id = 'wpr-banner'; b.className = 'wpr-banner'; grid.before(b); }
        let below = 0, drop = 0;
        wl().forEach(it => { const s = state(it); if (s.below) below++; if (s.hasHist && s.delta < 0) drop++; });
        const html = (below || drop) ? [below && `🎯 Ниже цели: <b>${below}</b>`, drop && `📉 Подешевело: <b>${drop}</b>`].filter(Boolean).join(' &nbsp;·&nbsp; ') : '';
        if (b.dataset.sig !== html) { b.innerHTML = html; b.dataset.sig = html; }
        b.style.display = html ? '' : 'none';
    }

    /* ---- окно: история, новая цена, цель ---- */
    function spark(h) {
        if (h.length < 2) return '';
        const W = 300, H = 60, P = 6, ps = h.map(x => x.p), mn = Math.min(...ps), mx = Math.max(...ps), r = (mx - mn) || 1;
        const pts = h.map((x, i) => [P + i * (W - 2 * P) / (h.length - 1), H - P - (x.p - mn) / r * (H - 2 * P)]);
        return `<svg viewBox="0 0 ${W} ${H}" class="wpr-spark" role="img" aria-label="График цены"><polyline fill="none" stroke="#a855f7" stroke-width="2" points="${pts.map(p => p.join(',')).join(' ')}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#06b6d4"/>`).join('')}</svg>`;
    }
    function closeDialog() { const o = $('wpr-dlg'); if (o) o.remove(); document.removeEventListener('keydown', onKey); }
    const onKey = e => { if (e.key === 'Escape') closeDialog(); };
    function openDialog(id) {
        const it = wl().find(x => String(x.id) === String(id)); if (!it) return;
        closeDialog();
        const o = document.createElement('div'); o.id = 'wpr-dlg'; o.className = 'wpr-ov';
        const h = hist(it);
        const rows = h.length ? h.map((x, i) => {
            const d = i ? x.p - h[i - 1].p : 0;
            return `<div class="wpr-hr"><span>${E(x.d)}</span><b>${E(fmt(x.p))}</b><span class="${d < 0 ? 'wpr-dn' : d > 0 ? 'wpr-up' : ''}">${d ? (d < 0 ? '▼ ' : '▲ ') + E(fmt(Math.abs(d))) : ''}</span><button type="button" data-del="${i}" title="Удалить запись">✕</button></div>`;
        }).reverse().join('') : '<p class="wpr-empty">Истории пока нет. Впиши текущую цену — и дальше будет видно, дешевеет хотелка или дорожает.</p>';
        o.innerHTML = `<div class="wpr-box" role="dialog" aria-modal="true" aria-label="Цена: ${E(it.title)}">
            <div class="wpr-top"><div><div class="wpr-ttl">${E(it.title)}</div><div class="wpr-sub">Сейчас: <b>${E(fmt(it.price))}</b></div></div><button type="button" class="wpr-x" data-close>✕</button></div>
            ${spark(h)}
            <div class="wpr-form">
                <label>Новая цена (₴)<input id="wpr-p" type="number" min="0" inputmode="decimal" placeholder="${E(Math.round(Number(it.price) || 0))}"></label>
                <label>Дата<input id="wpr-d" type="date" value="${today()}"></label>
                <button type="button" id="wpr-add" class="wpr-btn">＋ Записать</button>
            </div>
            <div class="wpr-form"><label>🎯 Целевая цена (₴) — ниже неё хотелка подсветится<input id="wpr-t" type="number" min="0" inputmode="decimal" value="${target(it) || ''}" placeholder="например, 800"></label><button type="button" id="wpr-st" class="wpr-btn">Сохранить цель</button></div>
            <div class="wpr-hist">${rows}</div></div>`;
        document.body.appendChild(o);
        document.addEventListener('keydown', onKey);
        o.addEventListener('click', e => {
            if (e.target === o || e.target.closest('[data-close]')) { closeDialog(); return; }
            const del = e.target.closest('[data-del]');
            if (del) {
                const i = Number(del.dataset.del); it.priceHist.splice(i, 1);
                if (it.priceHist.length) it.price = it.priceHist[it.priceHist.length - 1].p;
                commit(); openDialog(id);
            }
        });
        const add = () => {
            const v = $('wpr-p').value; if (v === '' || !(Number(v) >= 0)) { $('wpr-p').focus(); return; }
            addPrice(it, v, $('wpr-d').value || today()); commit(); toast('Цена записана 📈', 'success'); openDialog(id);
        };
        $('wpr-add').onclick = add;
        $('wpr-p').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        $('wpr-st').onclick = () => {
            const v = Number($('wpr-t').value);
            if (v > 0) it.priceTarget = v; else delete it.priceTarget;
            commit(); toast(v > 0 ? 'Цель сохранена 🎯' : 'Цель убрана', 'success'); openDialog(id);
        };
        setTimeout(() => { const p = $('wpr-p'); p && p.focus(); }, 30);
    }

    /* ---- поле «целевая цена» в редакторе + запись истории при смене цены ---- */
    function mountModal() {
        const price = $('item-price'); if (!price || $('wpr-target-row')) return;
        const row = document.createElement('div'); row.id = 'wpr-target-row'; row.style.display = 'none';
        row.innerHTML = '<input id="wpr-target" type="number" min="0" inputmode="decimal" placeholder="🎯 Целевая цена (₴) — подсветим, когда станет не выше" class="w-full bg-white/5 p-3.5 rounded-xl border border-white/10 text-white focus:outline-none focus:border-cyan-500/50 text-sm">';
        price.parentElement.after(row);
        const om = window.openModal;
        if (typeof om === 'function') window.openModal = function (type, id) {
            const r = om.apply(this, arguments);
            const isW = $('edit-type').value === 'wishlists';
            row.style.display = isW ? '' : 'none';
            const it = isW && id != null ? wl().find(x => String(x.id) === String(id)) : null;
            $('wpr-target').value = it && target(it) ? target(it) : '';
            return r;
        };
        const si = window.saveItem;
        if (typeof si === 'function') window.saveItem = async function () {
            if ($('edit-type').value !== 'wishlists') return si.apply(this, arguments);
            const editId = $('edit-id').value, tv = $('wpr-target').value;
            const old = editId ? wl().find(x => String(x.id) === String(editId)) : null;
            const oldPrice = old ? Number(old.price) || 0 : 0;
            const known = new Set(wl().map(x => x.id));
            const r = await si.apply(this, arguments);
            const it = editId ? wl().find(x => String(x.id) === String(editId)) : wl().find(x => !known.has(x.id));
            if (it) {
                const np = Number(it.price) || 0;
                if (!editId) { if (np > 0) it.priceHist = [{ d: today(), p: np }]; }
                else if (np !== oldPrice) { const keep = it.price; it.price = oldPrice; addPrice(it, np, today()); it.price = keep; }
                if (Number(tv) > 0) it.priceTarget = Number(tv); else delete it.priceTarget;
                commit();
            }
            return r;
        };
    }

    function mount() {
        const css = document.createElement('style');
        css.textContent = '.wpr-chip{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:center;width:100%;margin:2px 0 6px;padding:6px 10px;border-radius:12px;font-size:11px;font-weight:700;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#d1d5db;cursor:pointer}'
            + '.wpr-chip:hover{border-color:rgba(168,85,247,.6)}.wpr-chip.is-ok{background:rgba(34,197,94,.16);border-color:rgba(34,197,94,.55)}'
            + '.wpr-dn,.wpr-ok{color:#4ade80}.wpr-up{color:#f87171}.wpr-t{color:#fbbf24}.wpr-ghost{color:#9ca3af;font-weight:600}'
            + '.wpr-banner{margin:0 0 14px;padding:10px 14px;border-radius:14px;font-size:13px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.35);color:#d1fae5}'
            + '.wpr-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
            + '.wpr-box{width:100%;max-width:440px;max-height:90vh;overflow:auto;padding:20px;border-radius:22px;background:#12121c;border:1px solid rgba(255,255,255,.12);color:#fff}'
            + '.wpr-top{display:flex;justify-content:space-between;gap:10px}.wpr-ttl{font-weight:800;font-size:17px}.wpr-sub{color:#9ca3af;font-size:13px;margin-top:2px}'
            + '.wpr-x{width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.08);color:#fff}'
            + '.wpr-spark{width:100%;height:60px;margin:12px 0 4px;background:rgba(255,255,255,.03);border-radius:12px}'
            + '.wpr-form{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-top:12px}.wpr-form label{flex:1 1 130px;min-width:0;font-size:11px;color:#9ca3af;display:flex;flex-direction:column;gap:4px}'
            + '.wpr-form input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:9px 10px;color:#fff;font-size:14px;min-width:0}'
            + '.wpr-btn{flex:1 1 100%;padding:10px 12px;border-radius:10px;background:rgba(168,85,247,.25);border:1px solid rgba(168,85,247,.55);color:#f3e8ff;font-weight:700;font-size:12px;white-space:nowrap}'
            + '.wpr-hist{margin-top:14px;display:flex;flex-direction:column;gap:4px}.wpr-hr{display:grid;grid-template-columns:96px 1fr auto 28px;gap:8px;align-items:center;font-size:13px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.04)}'
            + '.wpr-hr span:first-child{color:#9ca3af}.wpr-hr button{color:#f87171;font-size:12px}.wpr-empty{color:#9ca3af;font-size:12px;line-height:1.5}';
        document.head.appendChild(css);
        mountModal();
        const grid = $('wishlist-grid'); if (!grid) return;
        let raf = 0;
        new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(decorate); }).observe(grid, { childList: true, subtree: true });
        decorate();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
