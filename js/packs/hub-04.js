
;/* 18-hub2.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const LSK = 'mirvel_ui2';
    const ui = {
        get(k, d) { try { const v = JSON.parse(localStorage.getItem(LSK + k)); return v ?? d; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem(LSK + k, JSON.stringify(v)); } catch (e) {} }
    };
    const persistSoon = debounce(() => persistData(), 350);
    const num = v => Number(v) || 0;
    const lc = s => String(s || '').trim().toLowerCase();
    const imgSrc = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : safeUrl(v); };
    const hue = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
    const LOCALE = { ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' };
    const loc = () => LOCALE[data.lang] || 'ru-RU';

    function ensure() {
        if (!data.since) data.since = Date.now();
        if (!data.lang) data.lang = 'ru';
        if (data.showScrobble === undefined) data.showScrobble = false;
        if (!Array.isArray(data.quickNotes)) data.quickNotes = [];
        if (!Array.isArray(data.spotlights)) {
            data.spotlights = [];
            const a = data.favArtist || {}, b = data.favAlbum || {};
            if (a.name) data.spotlights.push({ id: Date.now(), kind: 'artist', title: a.name, sub: '', url: a.url || '', img: a.img || '' });
            if (b.name) data.spotlights.push({ id: Date.now() + 1, kind: 'album', title: b.name, sub: '', url: b.url || '', img: b.img || '' });
        }
    }
    ensure();

    const compress = file => compressImage(file, 'spotlight');

    /* =====================================================
       1. ЗАМЕТКИ
       ===================================================== */
    const NCOL = ['', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#a78bfa'];
    const NEMO = ['📝', '⭐', '💡', '🎵', '💿', '🎮', '🛒', '🎁', '📌', '❤️', '🔥', '📚', '🎫', '👕', '💰', '✅', '📷', '🔗'];
    const MAX_IMG = 12, MAX_LINKS = 30, MAX_DEPTH = 2;
    let nSel = null, nQ = '', nGrp = 'all', lastDel = null, undoTimer = null, linkEdit = null, linkImg = '';
    const nuid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

    /* ---- форматирование заметок (markdown-подобное): **жирный** _курсив_ __подчёркнутый__ ~~зачёркнутый~~ `код` ||спойлер|| ==маркер==
       # / ## заголовки, > цитата, - список, - [ ] галочки, ![[img:ID]] — картинка прямо в тексте ---- */
    const IMG_LINE = /^\s*!\[\[img:([\w-]+)\]\]\s*$/;
    const inlineIds = n => new Set([...String(n ? n.text || '' : '').matchAll(/!\[\[img:([\w-]+)\]\]/g)].map(m => m[1]));
    const stripLine = l => String(l).replace(/^\s*(#{1,3} |> ?|[-*•] (\[[ xX]\] )?)/, '').replace(/\|\||~~|==|\*\*|__|`/g, '').replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1$2');
    const mdStrip = t => String(t || '').split('\n').filter(l => !IMG_LINE.test(l)).map(stripLine).join('\n');
    const exTxt = t => String(t || '').split('\n').map(l => IMG_LINE.test(l) ? '🖼️ [картинка]' : l).join('\n');

    function mdInline(raw) {
        const hold = [], put = h => '\u0001' + (hold.push(h) - 1) + '\u0001';
        let s = esc(raw);
        s = s.replace(/`([^`\n]+)`/g, (_, c) => put(`<code>${c}</code>`));
        s = s.replace(/\bhttps?:\/\/[^\s<]+/g, u => {
            const m = u.match(/[.,;:!?)]+$/), tail = m ? m[0] : '';
            const url = u.slice(0, u.length - tail.length);
            return put(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`) + tail;
        });
        s = s.replace(/\|\|(.+?)\|\|/g, '<span class="np-spoil" tabindex="0" title="Нажми, чтобы показать">$1</span>')
             .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
             .replace(/__(.+?)__/g, '<u>$1</u>')
             .replace(/~~(.+?)~~/g, '<s>$1</s>')
             .replace(/==(.+?)==/g, '<mark>$1</mark>')
             .replace(/(^|[^\w*])_([^_\n]+?)_(?!\w)/g, '$1<i>$2</i>')
             .replace(/(^|[^\w*])\*([^*\n]+?)\*(?!\w)/g, '$1<i>$2</i>');
        return s.replace(/\u0001(\d+)\u0001/g, (_, i) => hold[i]);
    }

    function mdRender(n) {
        const imgs = n.images || [];
        return String(n.text || '').split('\n').map((ln, i) => {
            let m;
            if ((m = ln.match(IMG_LINE))) {
                const im = imgs.find(x => x.id === m[1]); if (!im) return '';
                return `<figure class="np-vim"><img src="${esc(imgSrc(im.src))}" data-ap="zoom" data-aid="${esc(im.id)}" alt="Картинка в заметке" title="Нажми, чтобы увеличить"><button type="button" class="np-vx" data-ap="imgdel" data-aid="${esc(im.id)}" title="Убрать картинку" aria-label="Убрать картинку">✕</button></figure>`;
            }
            if (!ln.trim()) return '<div class="np-sp"></div>';
            if ((m = ln.match(/^(#{1,3}) (.*)$/))) return `<div class="np-h np-h${m[1].length}">${mdInline(m[2])}</div>`;
            if ((m = ln.match(/^> ?(.*)$/))) return `<div class="np-q">${mdInline(m[1])}</div>`;
            if ((m = ln.match(/^(\s*)- \[([ xX])\] ?(.*)$/))) return `<div class="np-td${m[2] === ' ' ? '' : ' is-done'}" style="margin-left:${Math.min(m[1].length, 8) * 6}px"><i class="np-cb" data-chk="${i}" role="checkbox" aria-checked="${m[2] !== ' '}"></i><span>${mdInline(m[3])}</span></div>`;
            if ((m = ln.match(/^(\s*)[-*•] (.*)$/))) return `<div class="np-li" style="margin-left:${Math.min(m[1].length, 8) * 6}px"><b>•</b><span>${mdInline(m[2])}</span></div>`;
            if (/^-{3,}$/.test(ln.trim())) return '<hr class="np-hr">';
            return `<div class="np-p">${mdInline(ln)}</div>`;
        }).join('');
    }

    function renderView() {
        const n = nCur(), v = $('np-view'); if (!v) return;
        v.innerHTML = n && String(n.text || '').trim() ? mdRender(n) : '<p class="np-vempty">Пусто — нажми, чтобы писать</p>';
    }
    function setView(on) {
        const ed = $('np-edit'); if (!ed) return;
        ed.classList.toggle('is-view', !!on);
        if (on) renderView();
        renderAtt();
    }
    function enterEdit() {
        if (!nCur()) return;
        const v = $('np-view'), st = v ? v.scrollTop : 0, ta = $('np-text');
        setView(false);
        ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.scrollTop = st;
    }

    /* вставка в textarea с сохранением Ctrl+Z */
    function taEdit(a, b, text, selA, selB) {
        const ta = $('np-text');
        ta.focus(); ta.setSelectionRange(a, b);
        let ok = false;
        try { ok = text === '' ? document.execCommand('delete') : document.execCommand('insertText', false, text); } catch (_) {}
        if (!ok) { ta.setRangeText(text, a, b, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
        ta.setSelectionRange(selA, selB);
    }

    const FMT = { b: ['**', '**'], i: ['_', '_'], u: ['__', '__'], s: ['~~', '~~'], c: ['`', '`'], sp: ['||', '||'], hl: ['==', '=='] };
    const wordCh = c => /[\p{L}\p{N}_]/u.test(c || '');
    function fmtInfo(kind) {
        const ta = $('np-text'), [o, c] = FMT[kind], v = ta.value;
        let s = ta.selectionStart, e = ta.selectionEnd;
        if (s === e) { while (s > 0 && wordCh(v[s - 1])) s--; while (e < v.length && wordCh(v[e])) e++; }
        else { while (s < e && /\s/.test(v[s])) s++; while (e > s && /\s/.test(v[e - 1])) e--; }
        const sel = v.slice(s, e), one = o.length === 1;
        const inner = sel.length > o.length + c.length && sel.startsWith(o) && sel.endsWith(c) && !(one && sel[1] === o);
        const outer = v.slice(s - o.length, s) === o && v.slice(e, e + c.length) === c && !(one && v[s - o.length - 1] === o && v[e + c.length] === c);
        return { s, e, sel, inner, outer, wrapped: inner || outer };
    }
    function wrapSel(kind) {
        const [o, c] = FMT[kind], f = fmtInfo(kind);
        if (f.s === f.e) { taEdit(f.s, f.e, o + c, f.s + o.length, f.s + o.length); return; }
        if (f.sel.includes('\n')) {   // несколько строк — оборачиваем каждую отдельно
            const lines = f.sel.split('\n'), real = lines.filter(l => l.trim());
            const all = real.every(l => l.trim().length > o.length + c.length && l.trim().startsWith(o) && l.trim().endsWith(c));
            const out = lines.map(l => {
                if (!l.trim()) return l;
                const m = l.match(/^(\s*)(.*?)(\s*)$/);
                return m[1] + (all ? m[2].slice(o.length, m[2].length - c.length) : o + m[2] + c) + m[3];
            }).join('\n');
            taEdit(f.s, f.e, out, f.s, f.s + out.length); return;
        }
        if (f.inner) { const t = f.sel.slice(o.length, f.sel.length - c.length); taEdit(f.s, f.e, t, f.s, f.s + t.length); }
        else if (f.outer) { taEdit(f.s - o.length, f.e + c.length, f.sel, f.s - o.length, f.s - o.length + f.sel.length); }
        else taEdit(f.s, f.e, o + f.sel + c, f.s + o.length, f.s + o.length + f.sel.length);
    }
    const FAM = {
        '# ': { re: /^#{1,3} /, has: l => l.startsWith('# ') },
        '## ': { re: /^#{1,3} /, has: l => l.startsWith('## ') },
        '> ': { re: /^> ?/, has: l => l.startsWith('> ') },
        '- ': { re: /^- (\[[ xX]\] )?/, has: l => /^- (?!\[[ xX]\] )/.test(l) },
        '- [ ] ': { re: /^- (\[[ xX]\] )?/, has: l => /^- \[[ xX]\] /.test(l) }
    };
    function lineRange() {
        const ta = $('np-text'), v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
        const ls = v.lastIndexOf('\n', s - 1) + 1, ee = e > s && v[e - 1] === '\n' ? e - 1 : e, x = v.indexOf('\n', ee);
        return { ls, le: x < 0 ? v.length : x, v };
    }
    function linePrefix(prefix) {
        const { ls, le, v } = lineRange(), f = FAM[prefix], lines = v.slice(ls, le).split('\n');
        const has = lines.every(l => !l.trim() || f.has(l));
        const out = lines.map(l => has ? l.replace(f.re, '') : prefix + l.replace(f.re, '')).join('\n');
        taEdit(ls, le, out, ls, ls + out.length);
    }
    function clearFmt() {
        const ta = $('np-text'); let s = ta.selectionStart, e = ta.selectionEnd;
        if (s === e) { const r = lineRange(); s = r.ls; e = r.le; }
        const src = ta.value.slice(s, e), out = src.split('\n').map(stripLine).join('\n');
        if (out === src) return;
        taEdit(s, e, out, s, s + out.length);
    }

    function insertImgTokens(n, ids) {
        const tk = ids.map(id => `![[img:${id}]]`).join('\n'), ta = $('np-text');
        if (nCur() !== n) { n.text = (n.text ? String(n.text).replace(/\n*$/, '\n') : '') + tk + '\n'; return; }
        const v = ta.value, view = $('np-edit').classList.contains('is-view');
        const s = view ? v.length : ta.selectionStart, e = view ? v.length : ta.selectionEnd;
        const ins = (s > 0 && v[s - 1] !== '\n' ? '\n' : '') + tk + '\n';
        if (view) { ta.value = v + ins; n.text = ta.value; }
        else taEdit(s, e, ins, s + ins.length, s + ins.length);
    }
    function dropImgToken(n, id) {
        n.text = String(n.text || '').split('\n').filter(l => !l.includes('![[img:' + id + ']]')).join('\n');
        if (nCur() === n) $('np-text').value = n.text;
    }

    function notesCss2() {
        const s = document.createElement('style'); s.id = 'np-pro-css2';
        s.textContent = `
        .np-back{display:none;flex:none;align-items:center;justify-content:center;width:36px;height:34px;margin-left:8px;border-radius:10px;font-size:18px;color:#d1d5db;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);cursor:pointer}
        .np-fmt{display:flex;align-items:center;gap:3px;padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.07);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
        .np-fmt::-webkit-scrollbar{display:none}
        .np-fmt button{flex:none;min-width:30px;height:30px;padding:0 7px;border-radius:8px;font-size:13px;font-weight:800;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);white-space:nowrap}
        .np-fmt button:hover{color:#fff;background:rgba(var(--theme-rgb),.28);border-color:rgba(var(--theme-rgb),.5)}
        .np-fmt i.sep{flex:none;width:1px;height:18px;margin:0 3px;background:rgba(255,255,255,.12)}
        .np-edit.is-empty .np-fmt{opacity:.4;pointer-events:none}
        .np-edit.is-view .np-fmt,.np-edit.is-view .np-text{display:none}
        .np-edit:not(.is-view) .np-view{display:none}
        .np-view{flex:1;min-height:84px;overflow-y:auto;padding:14px 16px;font-size:14px;line-height:1.6;color:#f3f4f6;cursor:text;word-break:break-word;overscroll-behavior:contain}
        .np-view a{color:#67e8f9;text-decoration:underline;text-underline-offset:2px}
        .np-view code{padding:1px 6px;border-radius:6px;font-size:.9em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:rgba(255,255,255,.1)}
        .np-view mark{padding:0 3px;border-radius:4px;color:inherit;background:rgba(250,204,21,.3)}
        .np-view b{font-weight:800}
        .np-sp{height:.7em}
        .np-h{font-family:var(--font-display);font-weight:900;letter-spacing:-.01em;margin:.4em 0 .15em;line-height:1.25}
        .np-h1{font-size:1.55em}.np-h2{font-size:1.25em}.np-h3{font-size:1.08em}
        .np-q{margin:.2em 0;padding:.1em 0 .1em 12px;border-left:3px solid rgba(var(--theme-rgb),.8);color:#cbd5e1}
        .np-li,.np-td{display:flex;gap:8px;align-items:flex-start}
        .np-li>b{flex:none;width:12px;text-align:center;color:rgba(var(--theme-rgb),1)}
        .np-cb{flex:none;position:relative;width:18px;height:18px;margin-top:3px;border-radius:6px;cursor:pointer;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.04)}
        .np-td.is-done .np-cb{background:var(--theme-btn);border-color:transparent}
        .np-td.is-done .np-cb::after{content:'✓';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;font-style:normal;font-weight:900;color:#fff}
        .np-td.is-done>span{text-decoration:line-through;color:#6b7280}
        .np-hr{border:0;height:1px;margin:.7em 0;background:rgba(255,255,255,.14)}
        .np-spoil{border-radius:5px;padding:0 3px;cursor:pointer;color:transparent;background:#4b5563;transition:background-color .2s,color .2s}
        .np-spoil.on{color:inherit;background:rgba(255,255,255,.1)}
        .np-vim{position:relative;display:block;width:fit-content;max-width:100%;margin:8px 0}
        .np-vim img{display:block;max-width:100%;max-height:460px;border-radius:12px;cursor:zoom-in;border:1px solid rgba(255,255,255,.12)}
        .np-vx{position:absolute;top:6px;right:6px;width:26px;height:26px;border-radius:50%;font-size:12px;font-weight:800;color:#fff;cursor:pointer;background:rgba(0,0,0,.6);opacity:0;transition:opacity .15s}
        .np-vim:hover .np-vx,.np-vx:focus-visible{opacity:1}
        .np-vx:hover{background:rgba(239,68,68,.85)}
        .np-vempty{color:#6b7280;font-style:italic}
        .np-ctx{position:fixed;z-index:100000;min-width:230px;padding:6px;border-radius:14px;background:rgba(18,18,30,.97);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.65);backdrop-filter:blur(14px)}
        .np-ctx.hidden{display:none}
        .np-ctx button{display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border-radius:9px;font-size:13px;font-weight:600;color:#e5e7eb;text-align:left;cursor:pointer}
        .np-ctx button i{flex:none;width:22px;text-align:center;font-style:normal;font-size:13px}
        .np-ctx button span{flex:1}
        .np-ctx button kbd{font-size:10px;color:#6b7280;font-family:inherit}
        .np-ctx button:hover:not(:disabled){background:rgba(var(--theme-rgb),.3);color:#fff}
        .np-ctx button.is-on{color:#fff;background:rgba(var(--theme-rgb),.16)}
        .np-ctx button:disabled{opacity:.35;cursor:default}
        .np-ctx hr{border:0;height:1px;margin:5px 4px;background:rgba(255,255,255,.1)}
        @media (max-width:640px){
            .np{left:0!important;right:0!important;top:var(--np-t,0px)!important;bottom:auto!important;width:100%!important;max-width:100vw;height:var(--np-h,100dvh)!important;max-height:none;min-height:0;min-width:0;border-radius:0;animation:none;resize:none}
            .np-head{padding:calc(10px + env(safe-area-inset-top,0px)) 10px 10px 14px}
            .np-head button{min-height:36px}
            .np-head [data-np="min"],.np-head .np-dl span{display:none}
            .np-back{display:inline-flex}
            .np .np-side{width:100%!important;max-height:none;min-width:0;flex:1;border:0;padding:12px;gap:10px}
            .np.m-edit .np-side{display:none}
            .np:not(.m-edit) .np-edit{display:none}
            .np-gbox{max-height:30%}
            .np-groups{max-height:none}
            .np-in,.np-new,.np-title,.np-text,.np-sel,.np-emopop button{font-size:16px!important}
            .np-in,.np-new{padding:11px 12px}
            .np-item{padding:12px 13px;font-size:15px}
            .np-item small{font-size:12px}
            .np-title{padding:12px 10px}
            .np-view,.np-text{font-size:16px;padding:12px 14px}
            .np-fmt{padding:7px 10px}
            .np-fmt button{min-width:38px;height:38px;font-size:15px}
            .np .np-tools{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:6px;padding:7px 10px}
            .np .np-tools::-webkit-scrollbar{display:none}
            .np .np-tools>*{flex:none;white-space:nowrap}
            .np .np-tools button{min-height:38px;padding:0 11px}
            .np-edit{padding-bottom:env(safe-area-inset-bottom,0px)}
            .np-vx{opacity:1}
            .np-cb{width:22px;height:22px}
            .np-undo{bottom:calc(120px + env(safe-area-inset-bottom,0px))}
        }`;
        document.head.appendChild(s);
    }

    function initNotesPro(p) {
        const ta = $('np-text'), view = $('np-view'), fmt = $('np-fmt');
        let keepEdit = false;
        const coarse = () => matchMedia('(pointer:coarse)').matches;
        ta.placeholder = coarse() ? 'Пишите здесь… кнопки сверху — форматирование, 🖼️ — картинка' : 'Пишите здесь… ПКМ — форматирование, Ctrl+V — вставить скриншот прямо в текст';

        // телефон: панель на весь экран и подстраивается под клавиатуру
        if (window.visualViewport) {
            const sync = () => {
                const m = innerWidth <= 640;
                p.style.setProperty('--np-h', m ? visualViewport.height + 'px' : '');
                p.style.setProperty('--np-t', m ? visualViewport.offsetTop + 'px' : '');
            };
            visualViewport.addEventListener('resize', sync); visualViewport.addEventListener('scroll', sync); addEventListener('resize', sync); sync();
        }

        // пункты меню / панели форматирования
        const LB = { b: ['Жирный', 'Убрать жирный'], i: ['Курсив', 'Убрать курсив'], u: ['Подчёркнутый', 'Убрать подчёркивание'], s: ['Зачёркнутый', 'Убрать зачёркивание'], c: ['Код', 'Убрать код'], sp: ['Спойлер', 'Убрать спойлер'], hl: ['Маркер', 'Убрать маркер'] };
        const ITEMS = [
            ['b', '<b>Ж</b>', 'Ctrl+B'], ['i', '<i>К</i>', 'Ctrl+I'], ['u', '<u>Ч</u>', 'Ctrl+U'], ['s', '<s>З</s>', 'Ctrl+⇧+X'], ['c', '‹›', 'Ctrl+E'], ['sp', '▒', ''], ['hl', '🖍', 'Ctrl+⇧+H'], '-',
            ['h1', 'H1', 'Заголовок 1'], ['h2', 'H2', 'Заголовок 2'], ['q', '❝', 'Цитата'], ['ul', '•', 'Список'], ['td', '☑', 'Пункт-галочка'], '-',
            ['img', '🖼️', 'Вставить картинку…'], ['date', '🕒', 'Вставить дату'], ['clr', '🧹', 'Убрать форматирование'], '-',
            ['cut', '✂️', 'Вырезать'], ['copy', '📋', 'Копировать'], ['paste', '📥', 'Вставить']
        ];
        const PFX = { h1: '# ', h2: '## ', q: '> ', ul: '- ', td: '- [ ] ' };

        fmt.innerHTML = [['b', '<b>Ж</b>', 'Жирный (Ctrl+B)'], ['i', '<i>К</i>', 'Курсив (Ctrl+I)'], ['u', '<u>Ч</u>', 'Подчёркнутый (Ctrl+U)'], ['s', '<s>З</s>', 'Зачёркнутый (Ctrl+Shift+X)'], ['c', '‹›', 'Код (Ctrl+E)'], ['sp', '▒', 'Спойлер'], ['hl', '🖍', 'Маркер (Ctrl+Shift+H)'], 0,
            ['h1', 'H1', 'Заголовок'], ['h2', 'H2', 'Подзаголовок'], ['q', '❝', 'Цитата'], ['ul', '•', 'Список'], ['td', '☑', 'Пункт-галочка'], 0, ['img', '🖼️', 'Вставить картинку']]
            .map(x => x ? `<button type="button" data-f="${x[0]}" title="${x[2]}" aria-label="${x[2]}">${x[1]}</button>` : '<i class="sep"></i>').join('');

        function doFmt(a) {
            const n = nCur(); if (!n) return;
            if ($('np-edit').classList.contains('is-view')) { setView(false); ta.setSelectionRange(ta.value.length, ta.value.length); }
            ta.focus();
            if (FMT[a]) return wrapSel(a);
            if (PFX[a]) return linePrefix(PFX[a]);
            if (a === 'img') return $('np-file').click();
            if (a === 'date') return noteAction('date');
            if (a === 'clr') return clearFmt();
            const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
            if (a === 'copy' && sel) navigator.clipboard?.writeText(sel).then(() => showToast('Скопировано 📋', 'success'), () => {});
            else if (a === 'cut' && sel) navigator.clipboard?.writeText(sel).then(() => taEdit(ta.selectionStart, ta.selectionEnd, '', ta.selectionStart, ta.selectionStart), () => showToast('Не вышло — нажми Ctrl+X', 'info'));
            else if (a === 'paste') {
                if (!navigator.clipboard?.readText) return showToast('Нажми Ctrl+V', 'info');
                navigator.clipboard.readText().then(t => { if (t) taEdit(ta.selectionStart, ta.selectionEnd, t, ta.selectionStart + t.length, ta.selectionStart + t.length); }, () => showToast('Браузер не дал доступ — нажми Ctrl+V', 'info'));
            }
        }

        // панель форматирования
        const hold = () => { keepEdit = true; setTimeout(() => { keepEdit = false; }, 600); };
        fmt.addEventListener('pointerdown', hold);
        fmt.addEventListener('mousedown', e => e.preventDefault());
        fmt.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) doFmt(b.dataset.f); });

        // ПКМ-меню
        const ctx = document.createElement('div'); ctx.id = 'np-ctx'; ctx.className = 'np-ctx hidden'; ctx.setAttribute('role', 'menu');
        document.body.appendChild(ctx);
        const hideCtx = () => ctx.classList.add('hidden');
        function openCtx(x, y) {
            const has = ta.selectionStart !== ta.selectionEnd;
            ctx.innerHTML = ITEMS.map(it => {
                if (it === '-') return '<hr>';
                const [k, ic, tail] = it;
                let on = false, label = tail, key = '';
                if (FMT[k]) { on = fmtInfo(k).wrapped; label = LB[k][on ? 1 : 0]; key = tail; }
                else if (PFX[k]) { const { ls, le, v } = lineRange(); on = v.slice(ls, le).split('\n').every(l => !l.trim() || FAM[PFX[k]].has(l)) && !!v.slice(ls, le).trim(); label = (on ? 'Убрать: ' : '') + tail; }
                return `<button type="button" role="menuitem" data-f="${k}" class="${on ? 'is-on' : ''}"${(k === 'cut' || k === 'copy') && !has ? ' disabled' : ''}><i>${ic}</i><span>${label}</span><kbd>${key}</kbd></button>`;
            }).join('');
            ctx.classList.remove('hidden');
            const w = ctx.offsetWidth, h = ctx.offsetHeight;
            ctx.style.left = Math.max(6, Math.min(x, innerWidth - w - 6)) + 'px';
            ctx.style.top = Math.max(6, Math.min(y, innerHeight - h - 6)) + 'px';
        }
        ta.addEventListener('contextmenu', e => { if (coarse()) return; e.preventDefault(); openCtx(e.clientX, e.clientY); });
        ctx.addEventListener('mousedown', e => e.preventDefault());
        ctx.addEventListener('pointerdown', hold);
        ctx.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b || b.disabled) return; hideCtx(); doFmt(b.dataset.f); });
        document.addEventListener('pointerdown', e => { if (!ctx.contains(e.target)) hideCtx(); }, true);
        document.addEventListener('scroll', hideCtx, true);
        addEventListener('resize', hideCtx);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ctx.classList.contains('hidden')) { e.stopPropagation(); hideCtx(); } }, true);

        // горячие клавиши
        ta.addEventListener('keydown', e => {
            if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
            const map = e.shiftKey ? { KeyX: 's', KeyH: 'hl' } : { KeyB: 'b', KeyI: 'i', KeyU: 'u', KeyE: 'c' };
            if (map[e.code]) { e.preventDefault(); wrapSel(map[e.code]); }
        });

        // «чтение» ↔ «правка»: когда не пишешь — текст красиво отрисован (жирный, заголовки, картинки внутри текста)
        ta.addEventListener('blur', () => setTimeout(() => {
            const a = document.activeElement, n = nCur();
            if (keepEdit || a === ta || !n || !String(n.text || '').trim()) return;
            if (a && p.contains(a) && a.matches('input,select,textarea')) return;
            if (!ctx.classList.contains('hidden')) return;
            setView(true);
        }, 140));
        view.addEventListener('click', e => {
            const t = e.target, n = nCur();
            const chk = t.closest('[data-chk]');
            if (chk && n) {
                const lines = String(n.text || '').split('\n'), i = Number(chk.dataset.chk), m = (lines[i] || '').match(/^(\s*- \[)([ xX])(\] ?.*)$/);
                if (m) { lines[i] = m[1] + (m[2] === ' ' ? 'x' : ' ') + m[3]; n.text = lines.join('\n'); ta.value = n.text; n.ts = Date.now(); persistSoon(); renderView(); renderNotes(true); }
                return;
            }
            const sp = t.closest('.np-spoil'); if (sp) { sp.classList.toggle('on'); return; }
            if (t.closest('a,[data-ap]')) return;
            if (String(getSelection() || '').length) return;
            enterEdit();
        });
    }


    /* ---- группы и подгруппы: data.noteGroups = [{ id, name, parent, closed }]; у заметки note.gid ---- */
    const groups = () => Array.isArray(data.noteGroups) ? data.noteGroups : (data.noteGroups = []);
    const gById = id => groups().find(g => g.id === id);
    const gKids = pid => groups().filter(g => (g.parent || '') === (pid || ''));
    const gDepth = id => { let d = 0, g = gById(id); while (g && g.parent && d < 10) { d++; g = gById(g.parent); } return d; };
    const gPath = id => { const out = []; let g = gById(id), i = 0; while (g && i++ < 10) { out.unshift(g.name); g = g.parent ? gById(g.parent) : null; } return out.join(' › '); };
    const gTree = id => { const ids = [id]; gKids(id).forEach(k => ids.push(...gTree(k.id))); return ids; };
    const hasG = n => !!(n.gid && gById(n.gid));
    const curGrp = () => { if (nGrp !== 'all' && nGrp !== 'none' && !gById(nGrp)) nGrp = 'all'; return nGrp; };
    const inGroup = n => { const g = curGrp(); return g === 'all' || (g === 'none' ? !hasG(n) : (hasG(n) && gTree(g).includes(n.gid))); };

    /* ---- ссылки ---- */
    const lkNorm = u => {
        u = String(u || '').trim(); if (!u) return '';
        if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
        try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : ''; } catch (_) { return ''; }
    };
    const lkHost = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };

    const nTitle = n => (String(n.title || '').trim() || mdStrip(n.text).split('\n').find(l => l.trim()) || 'Пустая заметка').trim().slice(0, 48);
    const nHay = n => lc([n.title, n.text, hasG(n) ? gPath(n.gid) : '', ...(n.links || []).map(l => (l.title || '') + ' ' + (l.url || ''))].join(' '));
    // при поиске ищем по ВСЕМ группам; без поиска — только в выбранной
    const nSorted = () => [...data.quickNotes]
        .filter(n => (nQ ? nHay(n).includes(nQ) : inGroup(n)))
        .sort((a, b) => (!!b.pinned - !!a.pinned) || num(b.ts || b.id) - num(a.ts || a.id));
    const nCur = () => data.quickNotes.find(n => n.id === nSel);

    function notesCss() {
        if ($('np-pro-css')) return;
        notesCss2();
        const s = document.createElement('style'); s.id = 'np-pro-css';
        s.textContent = `
        .np{width:760px;height:540px;min-width:420px;min-height:380px}
        .np-side{width:40%;min-width:190px;min-height:0}
        .np-edit{position:relative}
        .np-pill,.np-gadd,.np-gtools button{padding:5px 9px;border-radius:9px;font-size:11px;font-weight:700;color:#d1d5db;cursor:pointer;
            background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);transition:background-color .15s,color .15s}
        .np-pill:hover,.np-gadd:hover,.np-gtools button:hover{color:#fff;background:rgba(var(--theme-rgb),.3);border-color:rgba(var(--theme-rgb),.55)}
        .np-gtools button.is-danger:hover,.np .is-danger:hover{color:#fecaca;background:rgba(239,68,68,.2);border-color:rgba(239,68,68,.5)}
        .np-gbox{display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);max-height:44%;flex:0 0 auto;min-height:0}
        .np-gh{display:flex;align-items:center;justify-content:space-between;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#9ca3af;padding:0 2px}
        .np-groups{display:flex;flex-direction:column;gap:1px;overflow-y:auto;min-height:0}
        .np-g{display:flex;align-items:center;gap:2px;padding:5px 6px 5px calc(4px + var(--d,0) * 12px);border-radius:8px;font-size:12px;font-weight:700;color:#cbd5e1;cursor:pointer}
        .np-g:hover{background:rgba(255,255,255,.07)}
        .np-g.is-sel{background:rgba(var(--theme-rgb),.22);color:#fff}
        .np-g.is-drop{outline:2px dashed rgba(var(--theme-rgb),.9);outline-offset:-2px}
        .np-g small{font-size:10px;color:#6b7280;font-weight:600;margin-left:4px}
        .np-gt{width:16px;flex:none;text-align:center;font-size:10px;color:#9ca3af;background:none;border:0;cursor:pointer;padding:0}
        .np-gn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .np-gtools{display:flex;flex-wrap:wrap;gap:4px}
        .np-ghint{font-size:10px;color:#6b7280;line-height:1.35;padding:0 2px}
        .np-item{display:block}
        .np-titlebar{display:flex;align-items:center;border-bottom:1px solid rgba(255,255,255,.07)}
        .np-titlebar .np-title{flex:1;min-width:0;border-bottom:0}
        .np-emo{flex:none;width:34px;height:34px;margin-left:10px;font-size:17px;line-height:1;border-radius:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
        .np-emo:hover{background:rgba(var(--theme-rgb),.25)}
        .np-emopop{position:absolute;z-index:6;left:10px;top:48px;width:226px;padding:8px;border-radius:14px;background:#151521;border:1px solid rgba(255,255,255,.15);box-shadow:0 14px 40px rgba(0,0,0,.6);display:flex;flex-wrap:wrap;gap:4px}
        .np-emopop button{width:32px;height:32px;font-size:17px;border-radius:9px;cursor:pointer;background:rgba(255,255,255,.05)}
        .np-emopop button:hover{background:rgba(var(--theme-rgb),.3)}
        .np-emopop .np-pill{width:100%;height:auto;font-size:11px;margin-top:2px}
        .np-text{min-height:84px}
        .np-emopop.hidden,.np-att.hidden,.np-linkform.hidden{display:none}
        .np-att{display:flex;flex-direction:column;gap:8px;flex:0 1 auto;max-height:42%;overflow-y:auto;padding:8px 12px;border-top:1px solid rgba(255,255,255,.07)}
        .np-imgs{display:flex;flex-wrap:wrap;gap:8px}
        .np-im{margin:0;width:96px;display:flex;flex-direction:column;gap:4px}
        .np-im img{width:96px;height:72px;object-fit:cover;border-radius:9px;cursor:zoom-in;border:1px solid rgba(255,255,255,.12)}
        .np-im button{padding:3px 6px;border-radius:7px;font-size:10px;font-weight:700;color:#9ca3af;cursor:pointer;background:rgba(255,255,255,.06)}
        .np-im button:hover{color:#fecaca;background:rgba(239,68,68,.2)}
        .np-lks{display:flex;flex-direction:column;gap:5px}
        .np-lk{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:11px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
        .np-lki{width:34px;height:34px;flex:none;border-radius:8px;object-fit:cover;background:rgba(255,255,255,.08)}
        .np-lkem{display:flex;align-items:center;justify-content:center;font-size:16px}
        .np-lkt{flex:1;min-width:0;display:flex;flex-direction:column;color:#fff;text-decoration:none}
        .np-lkt b{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .np-lkt small{font-size:10px;color:#9ca3af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .np-lkt:hover b{text-decoration:underline}
        .np-lk>button{flex:none;padding:4px 8px;border-radius:8px;font-size:10px;font-weight:700;color:#d1d5db;cursor:pointer;background:rgba(255,255,255,.07)}
        .np-lk>button:hover{color:#fff;background:rgba(var(--theme-rgb),.3)}
        .np-lk>button.is-danger:hover{color:#fecaca;background:rgba(239,68,68,.2)}
        .np-linkform{display:flex;flex-direction:column;gap:6px;padding:8px 12px;border-top:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.03)}
        .np-linkform .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
        .np-tools{gap:5px;padding:6px 10px}
        .np .np-tools button{font-weight:700;font-size:12px;color:#d1d5db;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
        .np .np-tools button:hover{color:#fff;background:rgba(var(--theme-rgb),.28);border-color:rgba(var(--theme-rgb),.5)}
        .np .np-tools button.is-on{color:#facc15;background:rgba(250,204,21,.12);border-color:rgba(250,204,21,.4)}
        .np .np-tools button.is-danger:hover{color:#fecaca;background:rgba(239,68,68,.2);border-color:rgba(239,68,68,.5)}
        .np-lbl{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#6b7280;margin-right:2px}
        .np-sel{max-width:160px;padding:5px 8px;border-radius:9px;font-size:12px;color:#e5e7eb;background:#151521;border:1px solid rgba(255,255,255,.12)}
        .np-edit.is-empty .np-tools,.np-edit.is-empty .np-titlebar .np-emo{opacity:.4;pointer-events:none}
        .np-zoom{position:fixed;inset:0;z-index:100001;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(0,0,0,.86);cursor:zoom-out}
        .np-zoom img{max-width:92vw;max-height:82vh;border-radius:12px;box-shadow:0 20px 70px rgba(0,0,0,.7)}
        .np-zoom button{padding:8px 16px;border-radius:12px;font-size:13px;font-weight:800;color:#fff;background:rgba(255,255,255,.14)}
        @media (max-width:640px){
            .np{height:78vh!important;min-width:0}
            .np-side{width:100%;max-height:40%;overflow-y:auto;min-width:0}
            .np-gbox{max-height:none}.np-groups{max-height:96px}
        }`;
        document.head.appendChild(s);
    }

    function buildNotes() {
        notesCss();
        const p = document.createElement('aside');
        p.id = 'notes-panel';
        p.className = 'np glass no-hover hidden';
        p.setAttribute('aria-label', 'Заметки');
        p.innerHTML = `
        <div class="np-head" id="np-drag">
            <span class="font-black text-sm">📝 Заметки <small id="np-count" class="text-gray-500 font-semibold"></small></span>
            <span class="flex-1"></span>
            <button type="button" data-np="export" class="np-dl" title="Скачать все заметки одним файлом (.txt)" aria-label="Скачать все заметки">⬇️ <span>.txt</span></button>
            <button type="button" data-np="min" title="Свернуть" aria-label="Свернуть">—</button>
            <button type="button" data-np="close" title="Закрыть (M)" aria-label="Закрыть">✕</button>
        </div>
        <div class="np-body">
            <div class="np-side">
                <input id="np-search" type="search" class="np-in" placeholder="Поиск по всем заметкам…" aria-label="Поиск по заметкам">
                <button type="button" class="np-new" data-np="new">＋ Новая заметка</button>
                <div class="np-gbox">
                    <div class="np-gh"><span>Группы</span><button type="button" class="np-gadd" data-np="gnew" title="Создать новую группу">＋ Группа</button></div>
                    <div id="np-groups" class="np-groups"></div>
                    <div id="np-gtools" class="np-gtools"></div>
                </div>
                <div id="np-list" class="np-list"></div>
            </div>
            <div class="np-edit is-empty" id="np-edit">
                <div class="np-titlebar">
                    <button type="button" class="np-back" data-np="back" title="К списку заметок" aria-label="К списку заметок">←</button>
                    <button type="button" id="np-emo" class="np-emo" data-np="emoji" title="Иконка заметки" aria-label="Иконка заметки">🙂</button>
                    <input id="np-title" class="np-title" type="text" maxlength="80" placeholder="Заголовок / тема заметки" aria-label="Заголовок заметки" autocomplete="off">
                </div>
                <div id="np-emopop" class="np-emopop hidden"></div>
                <div id="np-fmt" class="np-fmt" role="toolbar" aria-label="Форматирование"></div>
                <textarea id="np-text" class="np-text" placeholder="Пишите здесь… (картинку можно вставить Ctrl+V или перетащить сюда)"></textarea>
                <div id="np-view" class="np-view"></div>
                <div id="np-att" class="np-att hidden"></div>
                <div id="np-linkform" class="np-linkform hidden">
                    <input id="np-lk-url" class="np-in" type="text" placeholder="Ссылка: https://…" aria-label="Адрес ссылки" autocomplete="off">
                    <input id="np-lk-title" class="np-in" type="text" maxlength="80" placeholder="Название (необязательно)" aria-label="Название ссылки" autocomplete="off">
                    <div class="row">
                        <span id="np-lk-prev" class="flex items-center gap-2"></span>
                        <button type="button" class="np-pill" data-ap="lkpick">🖼️ Своя картинка</button>
                        <button type="button" class="np-pill" data-ap="lkclr">Сбросить картинку</button>
                        <span class="flex-1"></span>
                        <button type="button" class="np-pill" data-ap="lkcancel">Отмена</button>
                        <button type="button" class="np-pill" data-ap="lksave" style="background:var(--theme-btn);color:#fff">✔ Сохранить ссылку</button>
                    </div>
                </div>
                <div class="np-tools">
                    <span class="np-lbl">Вставить</span>
                    <button type="button" data-np="todo" title="Новая строка-галочка в тексте">☑ Пункт списка</button>
                    <button type="button" data-np="check" title="Поставить / снять галочку на строке, где курсор">✔ Отметить</button>
                    <button type="button" data-np="date" title="Вставить дату и время">🕒 Дата</button>
                    <button type="button" data-np="link" title="Добавить ссылку (с миниатюрой)">🔗 Ссылка</button>
                    <button type="button" data-np="img" title="Добавить картинки к заметке">🖼️ Картинка</button>
                </div>
                <div class="np-tools">
                    <select id="np-gsel" class="np-sel" aria-label="Группа заметки" title="В какой группе лежит заметка"></select>
                    <span id="np-colors"></span>
                    <button type="button" data-np="pin" title="Закреплённые заметки всегда сверху">📌 Закрепить</button>
                    <button type="button" data-np="copy" title="Копировать текст заметки">📋 Копировать</button>
                    <button type="button" data-np="del" class="is-danger" title="Удалить заметку (можно вернуть)">🗑 Удалить</button>
                    <span class="flex-1"></span><small id="np-meta"></small>
                </div>
                <input type="file" id="np-file" accept="image/*" multiple hidden>
                <input type="file" id="np-linkfile" accept="image/*" hidden>
            </div>
        </div>
        <div id="np-undo" class="np-undo hidden"><span>Заметка удалена</span><button type="button" data-np="undo">↩ Вернуть</button></div>`;
        document.body.appendChild(p);
        initNotesPro(p);
        $('np-emopop').innerHTML = NEMO.map(e => `<button type="button" data-emo="${e}">${e}</button>`).join('') + '<button type="button" class="np-pill" data-emo="">Убрать иконку</button>';

        const st = ui.get('np', {});
        if (st.w) p.style.width = st.w + 'px';
        if (st.h) p.style.height = st.h + 'px';

        p.addEventListener('click', e => {
            const t = e.target;
            if (!t.closest('#np-emopop') && !t.closest('#np-emo')) $('np-emopop').classList.add('hidden');
            const dot = t.closest('[data-c]');
            if (dot) { const n = nCur(); if (n) { n.color = dot.dataset.c; n.ts = Date.now(); persistSoon(); renderNotes(); } return; }
            const gt = t.closest('[data-gt]');
            if (gt) { const g = gById(gt.dataset.gt); if (g) { g.closed = !g.closed; persistSoon(); renderGroups(); } return; }
            const gr = t.closest('[data-g]');
            if (gr) { setGroup(gr.dataset.g); return; }
            const emo = t.closest('[data-emo]');
            if (emo) { const n = nCur(); if (n) { n.icon = emo.dataset.emo; n.ts = Date.now(); persistSoon(); } $('np-emopop').classList.add('hidden'); updateEmo(); renderNotes(true); return; }
            const ap = t.closest('[data-ap]');
            if (ap) { attAction(ap.dataset.ap, ap.dataset.aid); return; }
            const item = t.closest('[data-id]');
            if (item) { selectNote(Number(item.dataset.id)); p.classList.add('m-edit'); return; }
            const b = t.closest('[data-np]');
            if (b) noteAction(b.dataset.np);
        });
        p.addEventListener('error', e => {
            if (e.target.classList && e.target.classList.contains('np-fav')) {
                const em = document.createElement('span'); em.className = 'np-lki np-lkem'; em.textContent = '🔗'; e.target.replaceWith(em);
            }
        }, true);
        p.addEventListener('keydown', e => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('np-item')) { e.preventDefault(); selectNote(Number(e.target.dataset.id)); }
        });
        $('np-search').addEventListener('input', e => { nQ = lc(e.target.value); renderNotes(); });
        $('np-text').addEventListener('input', e => {
            const n = nCur(); if (!n) return;
            n.text = e.target.value; n.ts = Date.now(); persistSoon(); renderNotes(true);
        });
        $('np-title').addEventListener('input', e => {
            const n = nCur(); if (!n) return;
            n.title = e.target.value; n.ts = Date.now(); persistSoon(); renderNotes(true);
        });
        $('np-title').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('np-text').focus(); } });
        $('np-text').addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); noteAction('new'); return; }
            // Enter на строке-галочке продолжает список; Enter на пустой галочке — выходит из списка
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                const ta = e.target, s = ta.selectionStart;
                if (s !== ta.selectionEnd) return;
                const ls = ta.value.lastIndexOf('\n', s - 1) + 1, le0 = ta.value.indexOf('\n', s), le = le0 < 0 ? ta.value.length : le0;
                const m = ta.value.slice(ls, s).match(/^(\s*)- \[[ xX]\] (.*)$/);
                if (!m) return;
                e.preventDefault();
                if (!m[2].trim() && !ta.value.slice(s, le).trim()) {
                    ta.value = ta.value.slice(0, ls) + ta.value.slice(le); ta.selectionStart = ta.selectionEnd = ls;
                } else {
                    const ins = '\n' + m[1] + '- [ ] ';
                    ta.value = ta.value.slice(0, s) + ins + ta.value.slice(s); ta.selectionStart = ta.selectionEnd = s + ins.length;
                }
                ta.dispatchEvent(new Event('input'));
            }
        });
        $('np-text').addEventListener('paste', e => {
            const files = [...(e.clipboardData?.files || [])].filter(f => /^image\//i.test(f.type));
            if (files.length) { e.preventDefault(); addImages(files); }
        });
        $('np-gsel').addEventListener('change', e => {
            const n = nCur(); if (!n) return;
            n.gid = e.target.value; n.ts = Date.now(); persistSoon();
            const g = n.gid && gById(n.gid);
            showToast(g ? `Заметка перенесена в «${g.name}»` : 'Заметка вне групп', 'info');
            if (!nQ && !inGroup(n)) nGrp = hasG(n) ? n.gid : 'none';   // идём за заметкой в новую группу
            renderGroups(); renderNotes();
        });
        $('np-file').addEventListener('change', e => { addImages(e.target.files); e.target.value = ''; });
        $('np-linkfile').addEventListener('change', async e => {
            const f = e.target.files[0]; e.target.value = ''; if (!f) return;
            try { linkImg = await compressImage(f, { max: 160, quality: 0.8 }); updateLinkPrev(); } catch (_) { showToast('Не удалось обработать картинку', 'error'); }
        });
        ['np-lk-url', 'np-lk-title'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); attAction('lksave'); } }));
        p.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            if (!$('np-emopop').classList.contains('hidden')) { $('np-emopop').classList.add('hidden'); return; }
            if (!$('np-linkform').classList.contains('hidden')) { closeLinkForm(); return; }
            closeNotes();
        });

        // перетаскивание: заметку — в группу, файлы-картинки — в редактор
        const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
        p.addEventListener('dragstart', e => {
            const it = e.target.closest && e.target.closest('.np-item'); if (!it) return;
            e.dataTransfer.setData('text/plain', 'mhnote:' + it.dataset.id); e.dataTransfer.effectAllowed = 'move';
        });
        p.addEventListener('dragover', e => {
            const g = e.target.closest && e.target.closest('[data-g]');
            if (g && g.dataset.g !== 'all' && !hasFiles(e)) {
                e.preventDefault();
                p.querySelectorAll('.np-g.is-drop').forEach(x => { if (x !== g) x.classList.remove('is-drop'); });
                g.classList.add('is-drop'); return;
            }
            if (hasFiles(e) && e.target.closest && e.target.closest('.np-edit')) e.preventDefault();
        });
        p.addEventListener('dragleave', e => { const g = e.target.closest && e.target.closest('[data-g]'); if (g) g.classList.remove('is-drop'); });
        p.addEventListener('drop', e => {
            p.querySelectorAll('.np-g.is-drop').forEach(x => x.classList.remove('is-drop'));
            if (hasFiles(e) && e.target.closest('.np-edit')) { e.preventDefault(); addImages(e.dataTransfer.files); return; }
            const g = e.target.closest('[data-g]'), raw = e.dataTransfer.getData('text/plain') || '';
            if (g && g.dataset.g !== 'all' && raw.startsWith('mhnote:')) { e.preventDefault(); moveNote(Number(raw.slice(7)), g.dataset.g === 'none' ? '' : g.dataset.g); }
        });

        // перетаскивание панели за заголовок
        const head = $('np-drag');
        let off = null;
        head.addEventListener('pointerdown', e => {
            if (e.target.closest('button') || innerWidth <= 640) return;
            const pos = notesPos(p);
            off = { x: e.clientX - pos.x, y: e.clientY - pos.y };
            head.setPointerCapture(e.pointerId);
        });
        head.addEventListener('pointermove', e => { if (off) placeNotes(e.clientX - off.x, e.clientY - off.y); });
        head.addEventListener('pointerup', () => { if (off) { off = null; saveNotesRect(); } });
        head.addEventListener('dblclick', e => { if (!e.target.closest('button')) noteAction('min'); });

        if ('ResizeObserver' in window) new ResizeObserver(() => { if (!p.classList.contains('hidden') && !p.classList.contains('is-min')) saveNotesRect(); }).observe(p);
        addEventListener('resize', () => { if (!p.classList.contains('hidden')) { const pos = notesPos(p); placeNotes(pos.x, pos.y); } });
    }

    /* Позицию и размер берём из style / offset*, а НЕ из getBoundingClientRect():
       во время анимации открытия (npOpen) у панели transform (сдвиг + scale), и getBoundingClientRect
       возвращал «съехавшие» координаты — они сохранялись, и с каждым открытием панель уезжала вправо-вниз. */
    function notesPos(p) {
        const x = parseFloat(p.style.left), y = parseFloat(p.style.top);
        return { x: Number.isFinite(x) ? x : p.offsetLeft, y: Number.isFinite(y) ? y : p.offsetTop };
    }
    function placeNotes(x, y) {
        const p = $('notes-panel');
        p.style.left = Math.max(8, Math.min(innerWidth - Math.min(p.offsetWidth, 120) - 8, x)) + 'px';
        p.style.top = Math.max(8, Math.min(innerHeight - 60, y)) + 'px';
    }
    function saveNotesRect() {
        if (innerWidth <= 640) return;
        const p = $('notes-panel'), { x, y } = notesPos(p);
        if (p.classList.contains('is-min')) { ui.set('np', { ...ui.get('np', {}), x, y }); return; }
        ui.set('np', { x, y, w: p.offsetWidth, h: p.offsetHeight });
    }

    // кнопка 📝 в правом нижнем углу: свечение, пока панель открыта
    const notesBtn = () => document.querySelector('button[onclick="toggleNotes()"]');
    function syncNotesBtn() {
        const b = notesBtn(), p = $('notes-panel');
        if (!b || !p) return;
        b.classList.add('notes-fab');
        const open = !p.classList.contains('hidden');
        b.classList.toggle('is-open', open);
        b.setAttribute('aria-pressed', open ? 'true' : 'false');
    }

    function openNotes() {
        ensure();
        const p = $('notes-panel');
        const first = p.classList.contains('hidden');
        if (first) p.classList.remove('m-edit');
        p.classList.remove('hidden');
        syncNotesBtn();
        if (first) {
            const st = ui.get('np', {});
            placeNotes(st.x ?? innerWidth - p.offsetWidth - 24, st.y ?? innerHeight - p.offsetHeight - 100);
            if (nSel === null || !nCur()) nSel = (nSorted()[0] || {}).id ?? null;
            renderNotes();
            selectNote(nSel, true);
        }
    }
    function closeNotes() { persistData(); $('notes-panel').classList.add('hidden'); syncNotesBtn(); }
    window.openNotes = openNotes;
    window.toggleNotes = () => $('notes-panel').classList.contains('hidden') ? openNotes() : closeNotes();

    function selectNote(id, noFocus) {
        nSel = id;
        const n = nCur();
        $('np-title').value = n ? n.title || '' : '';
        $('np-title').disabled = !n;
        $('np-text').value = n ? n.text || '' : '';
        $('np-text').disabled = !n;
        $('np-edit').classList.toggle('is-empty', !n);
        $('np-emopop').classList.add('hidden');
        closeLinkForm();
        updateEmo();
        const asView = !!(n && String(n.text || '').trim());
        setView(asView);
        renderNotes();
        if (n && !noFocus && innerWidth > 640 && !asView) (n.title || n.text ? $('np-text') : $('np-title')).focus();
    }

    const updateEmo = () => { const n = nCur(); $('np-emo').textContent = (n && n.icon) || '🙂'; };

    function setGroup(key) {
        nGrp = key;
        const list = nSorted();
        if (!list.some(n => n.id === nSel)) nSel = (list[0] || {}).id ?? null;
        selectNote(nSel, true);
    }

    function moveNote(id, gid) {
        const n = data.quickNotes.find(x => x.id === id); if (!n) return;
        n.gid = gid; n.ts = Date.now(); persistSoon();
        const g = gid && gById(gid);
        showToast(g ? `Перенесено в «${g.name}»` : 'Перенесено в «Без группы»', 'success');
        if (!nQ && !inGroup(n) && nSel === id) { const nx = nSorted()[0]; selectNote(nx ? nx.id : null, true); }
        else { renderGroups(); renderNotes(); }
    }

    function renderGroups() {
        const box = $('np-groups'); if (!box) return;
        const cur = curGrp(), all = groups(), n0 = nCur();
        const cnt = id => { const ids = gTree(id); return data.quickNotes.filter(n => hasG(n) && ids.includes(n.gid)).length; };
        const row = (key, name, c, d, kidsOpen) => `<div class="np-g${cur === key ? ' is-sel' : ''}" data-g="${esc(key)}" style="--d:${d}">${kidsOpen}<span class="np-gn">${name}</span><small>${c}</small></div>`;
        let html = row('all', '🗂️ Все заметки', data.quickNotes.length, 0, '<i class="np-gt"></i>')
                 + row('none', '📄 Без группы', data.quickNotes.filter(n => !hasG(n)).length, 0, '<i class="np-gt"></i>');
        const walk = (pid, d) => gKids(pid).forEach(g => {
            const kids = gKids(g.id).length;
            const tgl = kids ? `<button type="button" class="np-gt" data-gt="${esc(g.id)}" title="${g.closed ? 'Развернуть подгруппы' : 'Свернуть подгруппы'}" aria-label="Свернуть или развернуть">${g.closed ? '▸' : '▾'}</button>` : '<i class="np-gt"></i>';
            html += row(g.id, '📁 ' + esc(g.name), cnt(g.id), d, tgl);
            if (kids && !g.closed) walk(g.id, d + 1);
        });
        walk('', 0);
        box.innerHTML = html;

        const tools = $('np-gtools'), g = cur !== 'all' && cur !== 'none' ? gById(cur) : null;
        tools.innerHTML = g
            ? `${gDepth(g.id) < MAX_DEPTH ? '<button type="button" data-np="gsub" title="Создать подгруппу внутри выбранной">＋ Подгруппа</button>' : ''}<button type="button" data-np="gren" title="Переименовать группу">✏️ Переименовать</button><button type="button" data-np="gdel" class="is-danger" title="Удалить группу (заметки останутся)">🗑 Удалить группу</button>`
            : `<p class="np-ghint">${all.length ? 'Выбери группу — появятся «＋ Подгруппа», «Переименовать» и «Удалить». Заметки можно перетащить в группу мышкой.' : 'Групп пока нет. Нажми «＋ Группа», например «Хотелки», «Идеи», «Ссылки».'}</p>`;

        const sel = $('np-gsel'), flat = [];
        const walk2 = (pid, d) => gKids(pid).forEach(x => { flat.push([x, d]); walk2(x.id, d + 1); });
        walk2('', 0);
        sel.innerHTML = '<option value="">📄 Без группы</option>' + flat.map(([x, d]) => `<option value="${esc(x.id)}">${'\u00A0\u00A0'.repeat(d)}${d ? '↳ ' : ''}${esc(x.name)}</option>`).join('');
        sel.value = n0 && hasG(n0) ? n0.gid : '';
    }

    function renderNotes(listOnly) {
        const list = nSorted(), cur = nCur();
        $('np-count').textContent = data.quickNotes.length ? `· ${data.quickNotes.length}` : '';
        $('np-list').innerHTML = list.map(n => {
            const lines = mdStrip(n.text).split('\n').filter(l => l.trim());
            const body = (String(n.title || '').trim() ? lines : lines.slice(1)).join(' ');
            const im = (n.images || []).length, lk = (n.links || []).length;
            const badges = (im ? `🖼️${im} ` : '') + (lk ? `🔗${lk} ` : '') + ((nQ || curGrp() === 'all') && hasG(n) ? `📁${gPath(n.gid)} · ` : '');
            return `<div role="button" tabindex="0" draggable="true" class="np-item${n.id === nSel ? ' is-sel' : ''}" data-id="${n.id}" style="--c:${esc(n.color || '')}">
                <span>${n.pinned ? '📌 ' : ''}${n.icon ? esc(n.icon) + ' ' : ''}${esc(nTitle(n))}</span><small>${esc(badges + (body || new Date(n.ts || n.id).toLocaleDateString(loc())))}</small></div>`;
        }).join('') || `<p class="text-[11px] text-gray-500 italic p-2">${nQ ? 'Ничего не найдено' : (curGrp() === 'all' ? 'Заметок пока нет' : 'В этой группе пусто')}</p>`;
        $('np-colors').innerHTML = NCOL.map(c => `<i class="np-dot${cur && (cur.color || '') === c ? ' is-on' : ''}" data-c="${c}" style="--c:${c}" role="button" aria-label="Цвет"></i>`).join('');
        const pin = $('notes-panel').querySelector('[data-np="pin"]');
        pin.classList.toggle('is-on', !!(cur && cur.pinned));
        pin.textContent = cur && cur.pinned ? '📌 Закреплено' : '📌 Закрепить';
        const t = cur ? mdStrip(cur.text) : '';
        $('np-meta').textContent = cur ? `${t.trim() ? t.trim().split(/\s+/).length : 0} сл. · ${t.length} зн.` : '';
        if (!listOnly) renderGroups();
    }

    /* ---- вложения: картинки и ссылки ---- */
    function renderAtt() {
        const n = nCur(), box = $('np-att');
        const inl = $('np-edit').classList.contains('is-view') ? inlineIds(n) : new Set();
        const imgs = (n ? n.images || [] : []).filter(im => !inl.has(im.id)), lks = n ? n.links || [] : [];
        if (!imgs.length && !lks.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
        box.classList.remove('hidden');
        const hImgs = imgs.map(im => `<figure class="np-im"><img src="${esc(imgSrc(im.src))}" data-ap="zoom" data-aid="${esc(im.id)}" alt="Картинка в заметке" title="Нажми, чтобы увеличить"><button type="button" data-ap="imgdel" data-aid="${esc(im.id)}" title="Убрать эту картинку из заметки">🗑 Убрать</button></figure>`).join('');
        const hLks = lks.map(l => {
            const host = lkHost(l.url), href = lkNorm(l.url);
            const ico = l.img ? `<img class="np-lki" src="${esc(imgSrc(l.img))}" alt="">` : `<img class="np-lki np-fav" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="">`;
            return `<div class="np-lk">${ico}<a class="np-lkt" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="Открыть в новой вкладке"><b>${esc(l.title || host)}</b><small>${esc(host)} ↗</small></a><button type="button" data-ap="lkedit" data-aid="${esc(l.id)}" title="Изменить ссылку">✏️ Изменить</button><button type="button" class="is-danger" data-ap="lkdel" data-aid="${esc(l.id)}" title="Убрать ссылку">✕ Убрать</button></div>`;
        }).join('');
        box.innerHTML = (hImgs ? `<div class="np-imgs">${hImgs}</div>` : '') + (hLks ? `<div class="np-lks">${hLks}</div>` : '');
    }

    async function addImages(files) {
        const n = nCur(); if (!n) return showToast('Сначала создай заметку', 'info');
        files = [...files].filter(f => /^image\//i.test(f.type));
        if (!files.length) return;
        n.images = Array.isArray(n.images) ? n.images : [];
        let added = 0; const ids = [];
        for (const f of files) {
            if (n.images.length >= MAX_IMG) { showToast(`В одной заметке максимум ${MAX_IMG} картинок`, 'info'); break; }
            try { const id = nuid(); n.images.push({ id, src: await compressImage(f, 'photo') }); ids.push(id); added++; } catch (_) { showToast('Не удалось обработать картинку', 'error'); }
        }
        if (added) { insertImgTokens(n, ids); n.ts = Date.now(); persistSoon(); if (nCur() === n) { renderAtt(); renderView(); } renderNotes(); }
    }

    function zoomImg(src) {
        const o = document.createElement('div');
        o.className = 'np-zoom';
        o.innerHTML = `<img src="${esc(imgSrc(src))}" alt=""><button type="button">✕ Закрыть</button>`;
        function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
        function close() { o.remove(); document.removeEventListener('keydown', key, true); }
        o.addEventListener('click', close);
        document.addEventListener('keydown', key, true);
        document.body.appendChild(o);
    }

    function updateLinkPrev() {
        $('np-lk-prev').innerHTML = linkImg ? `<img src="${esc(imgSrc(linkImg))}" class="np-lki" alt="">` : '<span class="text-[11px] text-gray-500">Картинка не выбрана — возьмётся значок сайта</span>';
    }
    function openLinkForm(l) {
        linkEdit = l ? l.id : 'new'; linkImg = l ? l.img || '' : '';
        $('np-lk-url').value = l ? l.url || '' : ''; $('np-lk-title').value = l ? l.title || '' : '';
        updateLinkPrev(); $('np-linkform').classList.remove('hidden'); $('np-lk-url').focus();
    }
    function closeLinkForm() { linkEdit = null; linkImg = ''; const f = $('np-linkform'); if (f) f.classList.add('hidden'); }

    async function attAction(a, id) {
        const n = nCur();
        if (a === 'lkpick') return $('np-linkfile').click();
        if (a === 'lkclr') { linkImg = ''; return updateLinkPrev(); }
        if (a === 'lkcancel') return closeLinkForm();
        if (!n) return;
        if (a === 'zoom') { const im = (n.images || []).find(x => x.id === id); if (im) zoomImg(im.src); return; }
        if (a === 'imgdel') {
            if (!(await mhConfirm('Убрать эту картинку из заметки?', { title: 'Убрать картинку?', okText: 'Убрать', danger: true }))) return;
            n.images = (n.images || []).filter(x => x.id !== id); dropImgToken(n, id); n.ts = Date.now(); persistSoon(); renderAtt(); renderView(); renderNotes(); return;
        }
        if (a === 'lkedit') { const l = (n.links || []).find(x => x.id === id); if (l) openLinkForm(l); return; }
        if (a === 'lkdel') {
            if (!(await mhConfirm('Убрать эту ссылку из заметки?', { title: 'Убрать ссылку?', okText: 'Убрать', danger: true }))) return;
            n.links = (n.links || []).filter(x => x.id !== id); n.ts = Date.now(); persistSoon(); renderAtt(); renderNotes(); return;
        }
        if (a === 'lksave') {
            const url = lkNorm($('np-lk-url').value);
            if (!url) return showToast('Нужна ссылка вида https://сайт.com/…', 'error');
            const title = $('np-lk-title').value.trim().slice(0, 80);
            n.links = Array.isArray(n.links) ? n.links : [];
            if (linkEdit && linkEdit !== 'new') {
                const l = n.links.find(x => x.id === linkEdit);
                if (l) { l.url = url; l.title = title; l.img = linkImg; }
            } else {
                if (n.links.length >= MAX_LINKS) return showToast(`В одной заметке максимум ${MAX_LINKS} ссылок`, 'info');
                n.links.push({ id: nuid(), url, title, img: linkImg });
            }
            n.ts = Date.now(); persistSoon(); closeLinkForm(); renderAtt(); renderNotes();
        }
    }

    async function noteAction(a) {
        const p = $('notes-panel'), n = nCur(), ta = $('np-text');
        if (a === 'close') return closeNotes();
        if (a === 'min') { p.classList.toggle('is-min'); return; }
        if (a === 'back') { p.classList.remove('m-edit'); return; }
        if (a === 'new') {
            const g = curGrp();
            const note = { id: Date.now(), text: '', pinned: false, color: '', ts: Date.now() };
            if (g !== 'all' && g !== 'none') note.gid = g;
            data.quickNotes.push(note); nQ = ''; $('np-search').value = '';
            p.classList.add('m-edit');
            persistSoon(); selectNote(note.id); return;
        }
        if (a === 'export') {
            if (!data.quickNotes.length) return showToast('Заметок пока нет');
            const one = x => [
                (hasG(x) ? `[${gPath(x.gid)}] ` : '') + (x.icon ? x.icon + ' ' : '') + (x.title || ''),
                exTxt(x.text),
                ...(x.links || []).map(l => '🔗 ' + (l.title ? l.title + ' — ' : '') + l.url),
                (x.images || []).length ? `(картинок: ${x.images.length})` : ''
            ].filter(s => s && s.trim()).join('\n');
            downloadFile(`mirvel_notes_${todayStamp()}.txt`, data.quickNotes.map(one).join('\n\n----------\n\n'), 'text/plain;charset=utf-8');
            return;
        }
        if (a === 'undo' && lastDel) {
            data.quickNotes.push(lastDel); const id = lastDel.id; lastDel = null;
            $('np-undo').classList.add('hidden'); persistSoon(); selectNote(id); return;
        }
        /* --- группы --- */
        if (a === 'gnew' || a === 'gsub') {
            const parent = a === 'gsub' ? curGrp() : '';
            if (a === 'gsub' && (!gById(parent) || gDepth(parent) >= MAX_DEPTH)) return showToast('Глубже вкладывать нельзя', 'info');
            const name = await mhPrompt(a === 'gsub' ? `Подгруппа внутри «${gById(parent).name}»` : 'Название группы', { title: a === 'gsub' ? 'Новая подгруппа' : 'Новая группа', placeholder: 'Например: Хотелки, Идеи, Ссылки', okText: 'Создать', required: true });
            if (name === null) return;
            const nm = String(name).trim().slice(0, 40); if (!nm) return;
            const g = { id: 'g' + nuid(), name: nm, parent };
            groups().push(g);
            if (parent) { const pg = gById(parent); if (pg) pg.closed = false; }
            persistSoon(); setGroup(g.id); return;
        }
        if (a === 'gren' || a === 'gdel') {
            const g = gById(curGrp()); if (!g) return;
            if (a === 'gren') {
                const name = await mhPrompt('Новое название группы', { title: 'Переименовать группу', value: g.name, okText: 'Сохранить', required: true });
                if (name === null) return;
                const nm = String(name).trim().slice(0, 40); if (!nm) return;
                g.name = nm; persistSoon(); renderGroups(); renderNotes(); return;
            }
            const up = g.parent && gById(g.parent) ? g.parent : '';
            if (!(await mhConfirm(`Удалить группу «${g.name}»?\nЗаметки не пропадут — они переедут в ${up ? '«' + gById(up).name + '»' : '«Без группы»'}.`, { title: 'Удалить группу?', okText: 'Удалить', danger: true }))) return;
            gKids(g.id).forEach(k => { k.parent = up; });
            data.quickNotes.forEach(x => { if (x.gid === g.id) x.gid = up; });
            data.noteGroups = groups().filter(x => x !== g);
            persistSoon(); setGroup(up || 'all'); return;
        }
        if (!n) return;
        if (a === 'emoji') { $('np-emopop').classList.toggle('hidden'); return; }
        if ((a === 'todo' || a === 'check' || a === 'date') && $('np-edit').classList.contains('is-view')) setView(false);
        if (a === 'link') return openLinkForm(null);
        if (a === 'img') return $('np-file').click();
        if (a === 'pin') { n.pinned = !n.pinned; persistSoon(); renderNotes(); }
        else if (a === 'copy') {
            const txt = (n.title ? n.title + '\n' : '') + exTxt(n.text) + ((n.links || []).length ? '\n\n' + n.links.map(l => (l.title ? l.title + ': ' : '') + l.url).join('\n') : '');
            navigator.clipboard?.writeText(txt).then(() => showToast('Заметка скопирована 📋', 'success'), () => showToast('Не удалось скопировать', 'error'));
        }
        else if (a === 'check') {
            const s = ta.selectionStart ?? 0, ls = ta.value.lastIndexOf('\n', s - 1) + 1, le0 = ta.value.indexOf('\n', s), le = le0 < 0 ? ta.value.length : le0;
            const line = ta.value.slice(ls, le), m = line.match(/^(\s*- \[)([ xX])(\] .*)$/);
            if (!m) return showToast('Поставь курсор на строку с галочкой (кнопка «☑ Пункт списка»)', 'info');
            ta.value = ta.value.slice(0, ls) + m[1] + (m[2] === ' ' ? 'x' : ' ') + m[3] + ta.value.slice(le);
            ta.selectionStart = ta.selectionEnd = s; ta.focus();
            n.text = ta.value; n.ts = Date.now(); persistSoon(); renderNotes(true);
        }
        else if (a === 'date' || a === 'todo') {
            let add = a === 'date' ? new Date().toLocaleString(loc(), { dateStyle: 'medium', timeStyle: 'short' }) : '- [ ] ';
            const s = ta.selectionStart ?? ta.value.length;
            if (a === 'todo' && s > 0 && ta.value[s - 1] !== '\n') add = '\n' + add;   // пункт всегда с новой строки
            ta.value = ta.value.slice(0, s) + add + ta.value.slice(ta.selectionEnd ?? s);
            ta.selectionStart = ta.selectionEnd = s + add.length; ta.focus();
            n.text = ta.value; n.ts = Date.now(); persistSoon(); renderNotes();
        } else if (a === 'del') {
            const next = nSorted().find(x => x.id !== n.id);
            lastDel = n; data.quickNotes = data.quickNotes.filter(x => x.id !== n.id);
            persistSoon(); selectNote(next ? next.id : null, true); p.classList.remove('m-edit');
            $('np-undo').classList.remove('hidden');
            clearTimeout(undoTimer); undoTimer = setTimeout(() => $('np-undo').classList.add('hidden'), 6000);
        }
    }

    /* =====================================================
       2. ГЛАВНАЯ: приветствие, чипы, избранное, игра дня
       ===================================================== */
    function facts() {
        const cds = data.cds || [], vin = data.vinyls || [], games = data.games || [], stuff = data.stuff || [];
        const music = [...cds, ...vin], all = [...music, ...games, ...stuff];
        const out = [], priced = all.filter(i => num(i.price) > 0);
        if (priced.length) out.push(`💡 Средняя цена позиции в коллекции — ${Math.round(priced.reduce((s, i) => s + num(i.price), 0) / priced.length)} ₴`);
        const top = artistRows().sort((a, b) => b.count - a.count)[0];
        if (top && top.count > 1) out.push(`💡 Больше всего релизов у ${top.name}: ${top.count}`);
        const dated = music.filter(i => num(i.year) > 1900).sort((a, b) => a.year - b.year);
        if (dated.length) out.push(`💡 Самый старый релиз: «${dated[0].title}», ${dated[0].year} год`);
        const hrs = games.reduce((s, g) => s + num(g.hours), 0);
        if (hrs) out.push(`💡 В играх проведено ${Math.round(hrs)} ч`);
        const bl = games.filter(g => g.status === 'backlog').length;
        if (bl) out.push(`💡 В бэклоге ${bl} игр — может, сегодня одну из них?`);
        const last = [...all].sort((a, b) => num(b.id) - num(a.id))[0];
        if (last) out.push(`💡 Последнее добавление: «${last.title}»`);
        return out.length ? out : ['💡 Добавьте первые позиции — здесь появятся факты о вашей коллекции'];
    }
    let factIdx = 0;

    function renderHero() {
        const box = document.querySelector('#greeting-banner .relative.z-10.flex-grow');
        if (!box) return;
        const nameEl = $('display-name');
        let g = $('hero-greet');
        if (!g) {
            g = document.createElement('p'); g.id = 'hero-greet'; g.className = 'hero-greet';
            nameEl.closest('h2').insertAdjacentElement('beforebegin', g);
            $('display-artists')?.parentElement.classList.add('hidden');
        }
        const h = new Date().getHours();
        g.textContent = h < 5 ? 'Доброй ночи 🌙' : h < 12 ? 'Доброе утро ☀️' : h < 18 ? 'Добрый день 👋' : 'Добрый вечер 🌆';

        let ex = $('hero-extra');
        if (!ex) {
            ex = document.createElement('div'); ex.id = 'hero-extra'; box.appendChild(ex);
            ex.addEventListener('click', e => {
                const c = e.target.closest('[data-go]');
                if (c) return showPage(c.dataset.go);
                const a = e.target.closest('[data-artist]');
                if (a) { openCommandPalette(); $('palette-input').value = a.dataset.artist; renderPalette(); return; }
                if (e.target.closest('.hero-fact')) { factIdx++; renderHero(); }
            });
        }
        const days = Math.max(1, Math.ceil((Date.now() - num(data.since)) / 864e5));
        const cnt = k => (data[k] || []).length;
        const chips = [['cds', '💿'], ['vinyls', '💽'], ['games', '🎮'], ['stuff', '📦'], ['wishlists', '🎁']]
            .map(([k, ic]) => `<button type="button" class="hero-chip" data-go="${k}" title="${esc(PAGE_TITLES[k])}">${ic} ${cnt(k)}</button>`).join('');
        const arts = splitArtists(data.favoriteArtists).slice(0, 6)
            .map(a => `<button type="button" class="hero-chip is-artist" data-artist="${esc(a)}">♪ ${esc(a)}</button>`).join('');
        const fl = facts();
        ex.innerHTML = `<div class="hero-chips">${chips}<span class="hero-chip" style="cursor:default">📅 ${days} дн.</span></div>
            ${arts ? `<div class="hero-chips">${arts}</div>` : ''}
            <p class="hero-fact" title="Нажмите — другой факт">${esc(fl[factIdx % fl.length])}</p>`;
    }

    /* ---- «Игра дня» рядом с «Пластинкой дня» ---- */
    let gCur = null;
    const GST = { backlog: '🗓️ В планах', playing: '▶ В процессе', unfinished: '⏸ Недопройдено', completed: '✔ Пройдено', online: '🌐 Онлайн', sandbox: '🏖 Песочница', dropped: '⏸ Заброшено', skipped: '💤 Не в планах', app: '🧩 Приложение' };

    function dailyRow() {
        let row = $('daily-row');
        if (!row) {
            const potd = $('potd-widget');
            if (!potd) return null;
            row = document.createElement('div'); row.id = 'daily-row'; row.className = 'daily-row';
            potd.insertAdjacentElement('beforebegin', row); row.appendChild(potd);
        }
        return row;
    }

    /* Ротация: «мешок» из перемешанных игр — каждая выпадает по разу, потом мешок мешается заново (без повторов подряд).
       Скрытые игры (hidden) в ротации не участвуют вообще — даже при включённом фильтре «Показывать скрытые». */
    const GOTD_MS = 8000;
    let gBag = [], gTimer = null, gHover = false;

    function gotdPool() {
        const games = (data.games || []).filter(g => !g.hidden);
        const open = games.filter(g => !['completed', 'skipped', 'online', 'app'].includes(g.status));
        return open.length ? open : games;
    }
    function gotdNext(pool) {
        const ids = new Set(pool.map(g => g.id));
        gBag = gBag.filter(id => ids.has(id));                 // убрали удалённые и скрытые
        if (!gBag.length) {
            gBag = pool.map(g => g.id);
            for (let i = gBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [gBag[i], gBag[j]] = [gBag[j], gBag[i]]; }
            if (gBag.length > 1 && gBag[gBag.length - 1] === gCur) gBag.unshift(gBag.pop());   // не та же игра, что на экране
        }
        return gBag.pop();
    }

    /* таймер следующей смены; пока курсор над виджетом / вкладка скрыта / главная закрыта — ждём */
    function gotdSchedule() {
        clearTimeout(gTimer);
        gTimer = setTimeout(() => {
            const w = $('gotd-widget');
            if (!w || gHover || document.hidden || !w.offsetParent || w.contains(document.activeElement)) { if (w) { gotdRestartBar(w); gotdSchedule(); } return; }
            renderGotd(true);
        }, GOTD_MS);
    }
    function gotdRestartBar(w) { const b = w.querySelector('.gotd-bar'); if (b) { const n = b.cloneNode(); b.replaceWith(n); } }   // только полоска, без повторной анимации текста

    function gotdHTML(g) {
        const src = imgSrc(g.img);
        const logo = window.mhPlatLogo ? window.mhPlatLogo.pill(g.platform || 'Другое') : `<span class="text-cyan-300 text-sm">${esc(g.platform || 'Другое')}</span>`;
        const meta = [g.year ? esc(g.year) : '', GST[g.status] || ''].filter(Boolean).join(' · ');
        return `<div class="gotd-cover" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="">` : '🎮'}</div>
            <div class="min-w-0 flex-1 relative">
                <p class="text-xs text-gray-400">Игра дня</p>
                <h3 class="font-black text-xl truncate" title="${esc(g.title)}">${esc(g.title)}</h3>
                <div class="gotd-plat mt-1">${logo}${meta ? `<span class="text-cyan-300 text-sm truncate">${meta}</span>` : ''}</div>
                <div class="flex gap-2 mt-3 flex-wrap">
                    <button type="button" class="potd-btn is-primary" onclick="gotdOpen()">📖 Открыть</button>
                    <button type="button" class="potd-btn" onclick="gotdShuffle()">🔀 Другую</button>
                </div>
            </div>
            <span class="gotd-bar" aria-hidden="true"></span>`;
    }

    /* advance = true — взять следующую игру из мешка; false — оставить текущую (если она ещё подходит) */
    function renderGotd(advance) {
        const row = dailyRow(); if (!row) return;
        let el = $('gotd-widget');
        if (!el) {
            el = document.createElement('section'); el.id = 'gotd-widget'; el.className = 'glass gotd'; el.setAttribute('aria-label', 'Игра дня'); row.appendChild(el);
            el.addEventListener('mouseenter', () => { gHover = true; el.classList.add('is-paused'); });
            el.addEventListener('mouseleave', () => { gHover = false; el.classList.remove('is-paused'); gotdRestartBar(el); gotdSchedule(); });
        }
        const pool = gotdPool();
        if (!pool.length) {
            gCur = null; gBag = [];
            clearTimeout(gTimer); gTimer = null;
            el.innerHTML = `<div class="gotd-cover" aria-hidden="true">🎮</div><div class="min-w-0 flex-1 relative"><h3 class="font-black text-lg">Здесь появится игра дня</h3>
                <p class="text-gray-400 text-sm mt-1">Добавьте игры — хаб будет предлагать, во что сыграть сегодня.</p>
                <button type="button" class="potd-btn is-primary mt-3" onclick="openGameModal()">＋ Добавить игру</button></div>`;
            return;
        }
        let g = advance ? null : pool.find(x => x.id === gCur);
        const changed = !g;
        if (!g) { const id = gotdNext(pool); g = pool.find(x => x.id === id) || pool[0]; }
        gCur = g.id;
        if (!changed && el.dataset.gid === String(g.id) && el.dataset.logo === (window.mhPlatLogo ? '1' : '0')) return;   // ничего не поменялось — не мигаем
        const paint = () => {
            el.dataset.gid = String(g.id); el.dataset.logo = window.mhPlatLogo ? '1' : '0';
            el.innerHTML = gotdHTML(g);
            el.classList.remove('is-swapping');
            const homeEl = $('home');
            if (!homeEl || !homeEl.classList.contains('hidden')) void el.offsetWidth;   // принудительный пересчёт раскладки нужен для перезапуска анимации, только пока главная видна (иначе он тормозил другие вкладки)
            el.classList.add('is-swapping');   // перезапуск анимации появления и полосы таймера
        };
        paint();
        gotdSchedule();
    }
    window.gotdRender = () => renderGotd(false);
    window.gotdOpen = () => { if (gCur != null) { showPage('games'); window.openGameDetail?.(gCur); } };
    window.gotdShuffle = () => { renderGotd(true); };

    /* ---- Избранное ---- */
    const KINDS = {
        artist: ['🏅', 'Артист месяца'], album: ['💿', 'Альбом месяца'], track: ['🎵', 'Трек месяца'], game: ['🎮', 'Игра месяца'],
        song: ['❤️', 'Любимая песня'], clip: ['🎬', 'Клип'], link: ['🔗', 'Ссылка'], other: ['✨', 'Другое']
    };
    const ytId = u => {
        try {
            const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, '');
            if (h === 'youtu.be') return x.pathname.slice(1);
            if (/(^|\.)youtube\.com$/.test(h)) return x.searchParams.get('v') || '';
        } catch (e) {}
        return '';
    };
    const spotImg = s => imgSrc(s.img) || (ytId(s.url) ? `https://i.ytimg.com/vi/${encodeURIComponent(ytId(s.url))}/hqdefault.jpg` : '');

    function renderSpots() {
        let sec = $('spot-section');
        if (!sec) {
            const old = $('fav-link-artist')?.closest('.grid');
            if (!old) return;
            old.classList.add('hidden');
            sec = document.createElement('section'); sec.id = 'spot-section'; sec.className = 'glass p-6 md:p-8 rounded-3xl mb-10';
            old.insertAdjacentElement('beforebegin', sec);
            sec.addEventListener('click', e => {
                const ed = e.target.closest('[data-sp-edit]');
                if (ed) { e.preventDefault(); e.stopPropagation(); return openSpot(Number(ed.dataset.spEdit)); }
                if (e.target.closest('[data-sp-add]')) openSpot(null);
            });
            ['fav-input-artist', 'fav-input-album'].forEach(id => $(id)?.closest('.glass')?.classList.add('hidden'));
        }
        const list = data.spotlights || [];
        const cards = list.map(s => {
            const [ic, kindLab] = KINDS[s.kind] || KINDS.other, lab = (s.kind === 'other' && s.customLabel) || kindLab, src = spotImg(s), url = safeUrl(s.url);
            const inner = `<span class="sp-cover" aria-hidden="true">${src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ic}</span>
                <span class="sp-body"><span class="sp-kind">${ic} ${esc(lab)}</span><span class="sp-title block">${esc(s.title)}</span>${s.sub ? `<span class="sp-sub block">${esc(s.sub)}</span>` : ''}</span>
                <button type="button" class="sp-edit" data-sp-edit="${s.id}" aria-label="Изменить">✏️</button>`;
            return url ? `<a class="sp-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<div class="sp-card" data-sp-edit="${s.id}" role="button" tabindex="0">${inner}</div>`;
        }).join('');
        sec.innerHTML = `<div class="flex items-center justify-between gap-3 mb-5">
            <div><h3 class="text-gray-400 text-sm uppercase tracking-wider font-bold">⭐ Избранное</h3><p class="text-xs text-gray-500">Артист, альбом, трек, клип, игра или любая ссылка</p></div>
            <button type="button" class="hx-btn is-primary" data-sp-add>＋ Добавить</button></div>
            <div class="sp-grid">${cards}<button type="button" class="sp-card sp-add" data-sp-add>＋ Добавить в избранное</button></div>`;
    }

    let spEdit = null, spKind = 'artist', spImgData = '';
    function buildSpot() {
        const m = document.createElement('div');
        m.id = 'spot-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4';
        m.innerHTML = `<div class="glass no-hover w-full max-w-md p-7 space-y-4 max-h-[92vh] overflow-y-auto">
            <div class="flex items-center justify-between"><h2 id="sp-h" class="font-black">Избранное</h2>
                <button type="button" class="text-gray-400 hover:text-white text-xl" onclick="closeModal('spot-modal')" aria-label="Закрыть">✕</button></div>
            <div id="sp-kinds" class="flex flex-wrap gap-2"></div>
            <input id="sp-custom" maxlength="30" class="hx-in hidden" placeholder="Своя подпись: Фильм недели, Находка, Мечта…">
            <input id="sp-title" class="hx-in" placeholder="Название: трек, игра, клип…">
            <input id="sp-sub" class="hx-in" placeholder="Исполнитель или подпись (необязательно)">
            <input id="sp-url" class="hx-in" placeholder="🔗 Ссылка: YouTube, Spotify, Steam… (необязательно)">
            <div class="flex gap-2 items-center"><button type="button" id="sp-pick" class="hx-btn">📷 Картинка</button><button type="button" id="sp-clear" class="hx-btn hidden">Убрать</button>
                <span id="sp-note" class="text-[11px] text-gray-500">Для YouTube обложка подтянется сама</span></div>
            <input type="file" id="sp-file" accept="image/*" class="hidden">
            <div class="flex gap-2"><button type="button" id="sp-del" class="hx-btn is-danger hidden">Удалить</button><button type="button" id="sp-save" class="hx-btn is-primary flex-1">Сохранить</button></div></div>`;
        document.body.appendChild(m);
        $('sp-kinds').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { spKind = b.dataset.k; paintKinds(); } });
        $('sp-pick').onclick = () => $('sp-file').click();
        $('sp-file').onchange = async e => {
            const f = e.target.files[0]; if (!f) return;
            try { spImgData = await compress(f); $('sp-note').textContent = 'Картинка готова ✨'; $('sp-clear').classList.remove('hidden'); }
            catch (err) { showToast('Не удалось прочитать картинку', 'error'); }
            e.target.value = '';
        };
        $('sp-clear').onclick = () => { spImgData = ''; $('sp-clear').classList.add('hidden'); $('sp-note').textContent = 'Картинка убрана'; };
        $('sp-save').onclick = saveSpot;
        $('sp-del').onclick = () => { data.spotlights = data.spotlights.filter(x => x.id !== spEdit); save(); closeModal('spot-modal'); showToast('Удалено из избранного'); };
    }
    function paintKinds() {
        $('sp-kinds').innerHTML = Object.entries(KINDS).map(([k, [ic, lab]]) => `<button type="button" data-k="${k}" class="sp-kinds-btn${k === spKind ? ' is-on' : ''}">${ic} ${esc(lab)}</button>`).join('');
        const c = $('sp-custom');
        if (c) { c.classList.toggle('hidden', spKind !== 'other'); }
    }
    function openSpot(id) {
        const s = id ? data.spotlights.find(x => x.id === id) : null;
        spEdit = s ? s.id : null; spKind = s ? s.kind : 'track'; spImgData = s ? s.img || '' : '';
        $('sp-h').textContent = s ? 'Изменить избранное' : 'Добавить в избранное';
        $('sp-custom').value = s ? s.customLabel || '' : ''; $('sp-title').value = s ? s.title : ''; $('sp-sub').value = s ? s.sub || '' : ''; $('sp-url').value = s ? s.url || '' : '';
        $('sp-del').classList.toggle('hidden', !s); $('sp-clear').classList.toggle('hidden', !spImgData);
        $('sp-note').textContent = 'Для YouTube обложка подтянется сама';
        paintKinds();
        $('spot-modal').classList.remove('hidden');
        $('sp-title').focus();
    }
    function saveSpot() {
        const title = $('sp-title').value.trim();
        let url = $('sp-url').value.trim();
        if (!title && !url) return showToast('Введите название или ссылку', 'error');
        if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
        const rec = { kind: spKind, title: title || url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60), sub: $('sp-sub').value.trim(), url: safeUrl(url), img: spImgData, customLabel: spKind === 'other' ? $('sp-custom').value.trim().slice(0, 30) : '' };
        if (spEdit) Object.assign(data.spotlights.find(x => x.id === spEdit) || {}, rec);
        else data.spotlights.push({ id: Date.now(), ...rec });
        if (!commitOk()) return;
        closeModal('spot-modal');
        showToast('Сохранено в избранное ⭐', 'success');
    }
    const commitOk = () => { checkAchievements(); const ok = persistData(); updateUI(); return ok; };

    /* =====================================================
       3. РЕЙТИНГ АРТИСТОВ + ОКНО АРТИСТА
       ===================================================== */
    const art = { sort: 'count', q: '', all: false };
    function artistRows() {
        const m = new Map();
        [['cds', data.cds], ['vinyls', data.vinyls]].forEach(([t, arr]) => (arr || []).forEach(i => {
            const n = (i.artist || '').trim(); if (!n) return;
            const r = m.get(lc(n)) || { name: n, count: 0, spent: 0, rs: 0, rn: 0 };
            r.count++; r.spent += num(i.price);
            if (i.rating) { r.rs += i.rating; r.rn++; }
            m.set(lc(n), r);
        }));
        return [...m.values()];
    }

    window.mhArtistList = true;
    function renderArtists() {
        const grid = $('artist-stats-grid'); if (!grid) return;
        if (!$('art-ctl')) {
            const ctl = document.createElement('div'); ctl.id = 'art-ctl'; ctl.className = 'art-ctl';
            ctl.innerHTML = `<input id="art-q" type="search" placeholder="Найти артиста…" aria-label="Найти артиста">
                <div class="hx-seg" id="art-sort"><button type="button" data-s="count">Релизы</button><button type="button" data-s="spent">Потрачено</button><button type="button" data-s="rating">Оценка</button></div>`;
            grid.insertAdjacentElement('beforebegin', ctl);
            $('art-q').addEventListener('input', e => { art.q = lc(e.target.value); renderArtists(); });
            $('art-sort').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { art.sort = b.dataset.s; renderArtists(); } });
            grid.addEventListener('click', e => {
                if (e.target.closest('[data-more]')) { art.all = !art.all; return renderArtists(); }
                const r = e.target.closest('[data-art]'); if (r) window.showArtistStats(r.dataset.art);
            });
        }
        grid.className = 'art-list';
        $('art-sort').querySelectorAll('[data-s]').forEach(b => b.classList.toggle('is-on', b.dataset.s === art.sort));
        let rows = artistRows().filter(r => !art.q || lc(r.name).includes(art.q));
        const key = { count: r => r.count, spent: r => r.spent, rating: r => (r.rn ? r.rs / r.rn : 0) }[art.sort];
        rows.sort((a, b) => key(b) - key(a) || b.count - a.count || a.name.localeCompare(b.name));
        if (!rows.length) { grid.innerHTML = `<p class="hx-empty text-center">${art.q ? 'Никого не нашли' : 'Укажите исполнителей ваших релизов…'}</p>`; return; }
        const mx = Math.max(1, ...rows.map(key)), shown = art.all ? rows : rows.slice(0, 8);
        grid.innerHTML = shown.map(r => `<button type="button" class="art-row" data-art="${esc(r.name)}">
            <span class="hx-ava" style="--h:${hue(r.name)}">${esc(r.name[0].toUpperCase())}</span>
            <span class="art-main"><b>${esc(r.name)}</b><i class="art-bar"><u style="width:${Math.max(4, key(r) / mx * 100)}%"></u></i></span>
            <span class="art-num"><b>${r.count}</b> рел.</span>
            <span class="art-sub">${r.spent} ₴${r.rn ? ` · ★ ${(r.rs / r.rn).toFixed(1)}` : ''}</span></button>`).join('')
            + (rows.length > 8 ? `<button type="button" class="hx-btn mt-2 self-center" data-more>${art.all ? 'Свернуть' : `Показать всех (${rows.length})`}</button>` : '');
    }

    const showArtistBase = window.showArtistStats;
    window.showArtistStats = name => {
        showArtistBase(name);
        try {
            const n = lc(name);
            const rel = [...(data.cds || []).map(i => ({ ...i, _i: '💿' })), ...(data.vinyls || []).map(i => ({ ...i, _i: '💽' }))]
                .filter(i => lc(i.artist) === n).sort((a, b) => (num(a.year) || 9999) - (num(b.year) || 9999));
            $('artist-stats-title').innerHTML = `<span class="hx-ava" style="--h:${hue(name)}">${esc(name[0].toUpperCase())}</span> ${esc(name)}`;
            const rated = rel.filter(i => i.rating), yrs = rel.map(i => num(i.year)).filter(y => y > 1900);
            const tiles = [
                ['Ср. оценка', rated.length ? '★ ' + (rated.reduce((s, i) => s + i.rating, 0) / rated.length).toFixed(1) : '—'],
                ['Ср. цена', rel.length ? Math.round(rel.reduce((s, i) => s + num(i.price), 0) / rel.length) + ' ₴' : '—'],
                ['Годы', yrs.length ? (Math.min(...yrs) === Math.max(...yrs) ? Math.min(...yrs) : `${Math.min(...yrs)}–${Math.max(...yrs)}`) : '—'],
                ...(data.showScrobble ? [['Прослушано', rel.reduce((s, i) => s + num(i.playCount), 0) + ' раз']] : [])
            ];
            let ex = $('artist-extra');
            if (!ex) {
                const box = $('artist-stats-count').closest('.space-y-4');
                ex = document.createElement('div'); ex.id = 'artist-extra'; ex.className = 'grid grid-cols-2 gap-3';
                box.insertBefore(ex, box.children[1]);
            }
            ex.innerHTML = tiles.map(([l, v]) => `<div class="ax-tile"><small>${l}</small><b>${esc(v)}</b></div>`).join('');
            const list = $('artist-releases-list');
            list.innerHTML = rel.map(i => `<button type="button" class="ax-card" data-k="${i._i === '💿' ? 'cds' : 'vinyls'}" data-id="${esc(i.id)}" title="${esc(i.title)}">
                <span class="ax-cov">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy">` : `<span class="ax-ph">${i._i}</span>`}<span class="ax-fmt">${i._i === '💿' ? 'CD' : 'Винил'}</span></span>
                <b class="ax-t">${esc(i.title)}</b>
                <span class="ax-m">${i.year ? esc(i.year) : '—'}${i.rating ? ` · <span class="ax-star">★ ${esc(i.rating)}</span>` : ''}</span>
                <span class="ax-p">${esc(fmtPrice(i))}</span></button>`).join('')
                || '<p class="text-gray-500 text-xs italic">Релизов нет</p>';
            if (!list.dataset.bound) {
                list.dataset.bound = '1';
                list.addEventListener('click', e => {
                    const c = e.target.closest('.ax-card');
                    if (c && window.openMusicDetail) window.openMusicDetail(c.dataset.k, c.dataset.id);
                });
            }
        } catch (e) { console.warn('[hub2] artist modal:', e); }
    };

    /* =====================================================
       4. РАСШИРЕННАЯ СТАТИСТИКА
       ===================================================== */
    const SC = { backlog: ['#60a5fa', 'В планах'], playing: ['#fbbf24', 'В процессе'], unfinished: ['#f472b6', 'Недопройдено'], completed: ['#34d399', 'Пройдено'], online: ['#a78bfa', 'Онлайн'], sandbox: ['#fb923c', 'Песочница'], dropped: ['#f87171', 'Заброшено'], skipped: ['#64748b', 'Не в планах'], app: ['#2dd4bf', 'Приложение'], '': ['#9ca3af', 'Без статуса'] };
    const bars = (rows, color = 'linear-gradient(90deg, rgb(var(--theme-rgb)), #06b6d4)') => {
        const mx = Math.max(1, ...rows.map(r => r[1]));
        return rows.map(([l, v, t]) => `<div class="hx-row"><span class="hx-l" title="${esc(l)}">${esc(l)}</span><div class="hx-bar"><i style="width:${Math.max(3, v / mx * 100)}%;background:${color}"></i></div><b>${esc(t ?? v)}</b></div>`).join('')
            || '<p class="hx-empty">Пока нет данных</p>';
    };
    const card = (title, body) => `<div class="glass hx-card rounded-3xl"><h4>${title}</h4>${body}</div>`;

    function renderStatsPlus() {
        const root = $('analytics-plus'); if (!root) return;
        { const sec = root.closest('main > section'); if (sec && sec.classList.contains('hidden')) return; }   // страница не открыта — не считаем
        const cds = data.cds || [], vin = data.vinyls || [], games = data.games || [], stuff = data.stuff || [], wish = data.wishlists || [];
        const music = [...cds, ...vin], all = [...music, ...games, ...stuff];
        const value = all.reduce((s, i) => s + num(i.price), 0), priced = all.filter(i => num(i.price) > 0);
        const counted = games.filter(g => !['online', 'sandbox', 'skipped', 'app'].includes(g.status));
        const done = counted.filter(g => g.status === 'completed').length;
        const hours = games.reduce((s, g) => s + num(g.hours), 0);
        const wishVal = wish.reduce((s, i) => s + num(i.price), 0);

        const tiles = [
            ['Всего позиций', all.length], ['Общая стоимость', value + ' ₴'], ['Средняя цена', priced.length ? Math.round(value / priced.length) + ' ₴' : '—'],
            ['Игр пройдено', counted.length ? `${done} / ${counted.length}` : '—'], ['Часов в играх', hours ? fmtHours(hours) : '—'], ['В желаемом', wishVal + ' ₴']
        ].map(([l, v]) => `<div class="glass hx-tile"><small>${l}</small><b>${esc(v)}</b></div>`).join('');

        // игры по статусам
        const st = {};
        games.forEach(g => { const k = SC[g.status] ? g.status : ''; st[k] = (st[k] || 0) + 1; });
        const stEntries = Object.entries(st).sort((a, b) => b[1] - a[1]);
        const statusCard = card('🎮 Игры по статусам', games.length
            ? `<div class="hx-seg-bar">${stEntries.map(([k, n]) => `<i style="width:${n / games.length * 100}%;background:${SC[k][0]}" title="${SC[k][1]}: ${n}"></i>`).join('')}</div>
               <div class="hx-legend">${stEntries.map(([k, n]) => `<span style="--c:${SC[k][0]}">${SC[k][1]} · ${n}</span>`).join('')}</div>`
            : '<p class="hx-empty">Добавьте игры, чтобы увидеть бэклог</p>');

        const pl = {}; games.forEach(g => { const p = g.platform || 'Другое'; pl[p] = (pl[p] || 0) + 1; });
        const platCard = card('🕹️ Игры по платформам', bars(Object.entries(pl).sort((a, b) => b[1] - a[1]).slice(0, 6)));

        // оценки
        const rc = [0, 0, 0, 0, 0, 0];
        [...music, ...games].forEach(i => { if (i.rating >= 1 && i.rating <= 5) rc[i.rating]++; });
        const rmx = Math.max(1, ...rc);
        const rateCard = card('⭐ Распределение оценок', `<div class="hx-cols">${[1, 2, 3, 4, 5].map(n => `<div class="hx-col"><b>${rc[n]}</b><i style="height:${rc[n] / rmx * 100}%"></i>${n}★</div>`).join('')}</div>`);

        // пополнение по месяцам
        const now = new Date(), mk = [];
        for (let k = 11; k >= 0; k--) { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); mk.push({ key: d.getFullYear() * 12 + d.getMonth(), label: d.toLocaleDateString(loc(), { month: 'short' }), n: 0 }); }
        all.forEach(i => { if (num(i.id) < 1.4e12) return; const d = new Date(i.id), m = mk.find(x => x.key === d.getFullYear() * 12 + d.getMonth()); if (m) m.n++; });
        const mmx = Math.max(1, ...mk.map(m => m.n));
        const monthCard = card('📈 Пополнение по месяцам', `<div class="hx-cols">${mk.map(m => `<div class="hx-col"><b>${m.n || ''}</b><i style="height:${m.n / mmx * 100}%"></i>${esc(m.label.slice(0, 3))}</div>`).join('')}</div>`);

        // магазины
        const shops = new Map();
        all.forEach(i => { const w = (i.whereBought || '').trim(); if (!w || /^(Быстрое добавление|Перенос из)/.test(w)) return; const r = shops.get(lc(w)) || { n: w, c: 0, s: 0 }; r.c++; r.s += num(i.price); shops.set(lc(w), r); });
        const shopCard = card('🏪 Где покупаете', bars([...shops.values()].sort((a, b) => b.c - a.c).slice(0, 6).map(r => [r.n, r.c, `${r.c} · ${r.s}₴`])));

        const spendCard = card('💸 Артисты по тратам', bars(artistRows().sort((a, b) => b.spent - a.spent).slice(0, 5).filter(r => r.spent > 0).map(r => [r.name, r.spent, r.spent + '₴']), 'linear-gradient(90deg,#f59e0b,#ef4444)'));

        // желаемое
        const budget = num(data.hobbyBudget) || 2500, pr = {};
        wish.forEach(w => { const k = w.priority || 'Без приоритета'; pr[k] = (pr[k] || 0) + 1; });
        const wishCard = card('🎁 Желаемое', wish.length
            ? `<p class="text-xs text-gray-400 mb-3">${wish.length} поз. на ${wishVal} ₴ — при бюджете ${budget} ₴/мес. это ≈ ${(wishVal / budget).toFixed(1)} мес.</p>${bars(Object.entries(pr).sort((a, b) => b[1] - a[1]), 'linear-gradient(90deg,#f472b6,#a78bfa)')}`
            : '<p class="hx-empty">Список желаний пуст</p>');

        // цена за час: самые выгодные игры
        const phRows = games.map(g => [g, perHour(g)]).filter(r => r[1] != null).sort((a, b) => a[1] - b[1]);
        const phCard = card('💸 Цена за час игры', phRows.length
            ? `<p class="text-xs text-gray-400 mb-3">Самые выгодные: цена ÷ сыгранные часы</p>${bars(phRows.slice(0, 6).map(([g, v]) => [g.title, num(g.hours), fmtPerHour(v)]), 'linear-gradient(90deg,#10b981,#22d3ee)')}${phRows.length > 6 ? `<p class="text-xs text-gray-500 mt-3">Самая дорогая по часу: <b class="text-orange-300">${esc(phRows[phRows.length - 1][0].title)}</b> — ${fmtPerHour(phRows[phRows.length - 1][1])}</p>` : ''}`
            : '<p class="hx-empty">Нужны игры с ценой и сыгранными часами</p>');

        // тепловая карта: что и когда добавлялось за последний год (дата — из id)
        const DAY = 86400000, today = new Date(); today.setHours(0, 0, 0, 0);
        const start = new Date(today); start.setDate(start.getDate() - (52 * 7) - ((today.getDay() + 6) % 7));   // неделя с понедельника
        const byDay = new Map();
        all.forEach(i => { if (num(i.id) < 1.4e12) return; const d = new Date(i.id); d.setHours(0, 0, 0, 0); if (d < start || d > today) return; const k = d.getTime(); const r = byDay.get(k) || { n: 0, t: [] }; r.n++; if (r.t.length < 3) r.t.push(i.title || '—'); byDay.set(k, r); });
        let cells = '', months = '', total = 0, best = null, lastM = -1;
        for (let c = 0, d0 = start.getTime(); d0 <= today.getTime() + 6 * DAY; c++, d0 += 7 * DAY) {
            const mm = new Date(d0).getMonth();
            months += `<span>${mm !== lastM ? esc(new Date(d0).toLocaleDateString(loc(), { month: 'short' }).slice(0, 3)) : ''}</span>`; lastM = mm;
            for (let r = 0; r < 7; r++) {
                const t = d0 + r * DAY, dt = new Date(t); if (dt.getHours() === 23) dt.setHours(24);
                const key = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
                if (key > today.getTime()) { cells += '<i class="hm-c is-future"></i>'; continue; }
                const v = byDay.get(key); const n = v ? v.n : 0; total += n; if (n && (!best || n > best.n)) best = { n, key };
                const lv = !n ? '' : n >= 6 ? ' l4' : n >= 3 ? ' l3' : n >= 2 ? ' l2' : ' l1';
                const ttl = new Date(key).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) + (n ? ` — ${n} шт.: ${v.t.join(', ')}${v.n > 3 ? '…' : ''}` : '');
                cells += `<i class="hm-c${lv}" style="--col:${c}" title="${esc(ttl)}"></i>`;
            }
        }
        const heatCard = `<div class="glass hx-card rounded-3xl" style="grid-column:1/-1"><h4>🗓 Когда пополнялась коллекция</h4>
            <p class="hm-sum">За год добавлено <b>${total}</b> поз.${best ? ` · рекордный день — <b>${esc(new Date(best.key).toLocaleDateString(loc(), { day: 'numeric', month: 'long' }))}</b> (${best.n})` : ''}</p>
            <div class="hm-wrap"><div class="hm-months">${months}</div><div class="hm-grid">${cells}</div></div>
            <div class="hm-legend">меньше <i class="hm-c"></i><i class="hm-c l1"></i><i class="hm-c l2"></i><i class="hm-c l3"></i><i class="hm-c l4"></i> больше</div></div>`;

        const catCard = card('🧮 Состав коллекции', bars([['💿 CD', cds.length], ['💽 Винил', vin.length], ['🎮 Игры', games.length], ['📦 Вещи', stuff.length], ['🎁 Желаемое', wish.length]]));

        root.innerHTML = `<div class="hx-head"><h3 class="text-2xl font-black">✨ Расширенная статистика</h3><span class="text-xs text-gray-500">Игры, оценки, покупки, динамика</span></div>
            <div class="hx-tiles">${tiles}</div>
            <div class="hx-grid">${heatCard}${statusCard}${platCard}${catCard}${rateCard}${monthCard}${phCard}${shopCard}${spendCard}${wishCard}</div>`;
    }

    /* =====================================================
       5. ЯЗЫК (RU / EN / UK) — переключатель (перевод: i18n.js)
       ===================================================== */
    /* Сам перевод (словарь + движок) теперь в i18n-dict.js и i18n.js:
       они переводят весь интерфейс, а не только список из ~150 фраз. Здесь — только переключатель. */
    function applyLang(retry = false) {
        const lang = data.lang || 'ru';
        document.documentElement.lang = lang;
        document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('is-on', b.dataset.lang === lang));
        window.MirvelI18n?.apply(lang, retry && !window.MIRVEL_DICT);
    }
    window.setLang = l => { data.lang = l; persistData(); applyLang(true); updateUI(); };

    /* =====================================================
       6. НАСТРОЙКИ ИНТЕРФЕЙСА + СКРОББЛИНГ
       ===================================================== */
    function buildSettings() {
        const side = $('atm-btn-vinyl')?.closest('.glass')?.parentElement;
        if (side && !$('ui-card')) {
            const c = document.createElement('div');
            c.id = 'ui-card'; c.className = 'glass p-8 rounded-3xl space-y-4';
            c.innerHTML = `<h3 class="font-bold text-xl">🌐 Интерфейс</h3>
                <div><p class="text-xs text-gray-400 mb-2">Язык</p><div class="hx-seg"><button type="button" data-lang="ru">Русский</button><button type="button" data-lang="en">English</button><button type="button" data-lang="uk">Українська</button></div>
                <p class="text-[11px] text-gray-500 mt-2">Переводится весь интерфейс. Названия релизов, заметки и другие введённые вами данные остаются как есть.</p></div>
                <label class="flex items-start gap-3 text-sm text-gray-300 cursor-pointer"><input type="checkbox" id="opt-scrobble" class="accent-purple-500 mt-1">
                <span>Скробблинг прослушиваний 🎧<small class="block text-[11px] text-gray-500">Счётчик «Прослушано», кнопка 🎧, топ и сортировка по прослушиваниям. По умолчанию скрыт.</small></span></label>`;
            side.prepend(c);
            c.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
            $('opt-scrobble').addEventListener('change', e => { data.showScrobble = e.target.checked; save(); });
        }
        const sbar = document.querySelector('.sidebar .hidden.md\\:block.mt-auto');
        if (sbar && !$('lang-pill')) {
            const p = document.createElement('div'); p.id = 'lang-pill'; p.className = 'lang-pill';
            p.innerHTML = '<button type="button" data-lang="ru">RU</button><button type="button" data-lang="en">EN</button><button type="button" data-lang="uk">UA</button>';
            p.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
            sbar.appendChild(p);
        }
        const cb = $('opt-scrobble'); if (cb) cb.checked = !!data.showScrobble;
        document.body.classList.toggle('show-scrobble', !!data.showScrobble);
    }

    /* =====================================================
       Главная: плитка «Всего часов» (сюжет + онлайн по всем играм)
       ===================================================== */
    const HT = {
        ru: { unit: 'ч', games: n => `в ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'игре' : 'играх'}`, online: 'из них онлайн', none: 'Укажите часы на странице игры' },
        en: { unit: 'h', games: n => `across ${n} game${n === 1 ? '' : 's'}`, online: 'online', none: 'Add hours on a game page' },
        uk: { unit: 'год', games: n => `у ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'грі' : 'іграх'}`, online: 'з них онлайн', none: 'Вкажіть години на сторінці гри' }
    };
    const fmtHours = h => (h >= 100 ? Math.round(h) : Math.round(h * 10) / 10);

    function renderHoursTile() {
        const grid = $('stat-most-expensive')?.closest('.grid');
        if (!grid) return;
        if (!$('stat-hours-tile')) {
            const t = document.createElement('div');
            t.id = 'stat-hours-tile';
            t.className = 'glass p-6 rounded-3xl';
            t.innerHTML = `<p class="text-gray-500 text-xs uppercase font-bold tracking-wider">Всего часов ⏱</p>
                <h3 id="stat-total-hours" class="text-xl md:text-2xl font-black mt-2 text-emerald-400 truncate">0</h3>
                <p id="stat-hours-sub" class="text-[11px] text-gray-500 mt-1 truncate"></p>`;
            grid.appendChild(t);
        }
        const L = HT[data.lang] || HT.ru;
        const games = data.games || [];
        const story = games.reduce((n, g) => n + num(g.hours), 0);
        const total = story;
        const withHours = games.filter(g => num(g.hours) > 0).length;
        $('stat-total-hours').textContent = `${fmtHours(total)} ${L.unit}`;
        $('stat-hours-sub').textContent = total
            ? L.games(withHours)
            : L.none;
    }

    /* =====================================================
       Подключение
       ===================================================== */
    const renderBase = renderAll;
    renderAll = function () {
        renderBase();
        try {
            ensure(); buildSettings();
            if (pageShown('home')) { renderHero(); renderHoursTile(); renderGotd(); renderSpots(); renderArtists(); }
            renderStatsPlus(); applyLang();
        } catch (e) { console.warn('[hub2]', e); }
    };

    buildNotes();
    syncNotesBtn();
    buildSpot();

    // «Статистика»: контейнер для расширенных блоков
    const an = $('analytics');
    if (an && !$('analytics-plus')) { const d = document.createElement('div'); d.id = 'analytics-plus'; d.className = 'mt-10'; an.appendChild(d); }

    // палитра команд и горячая клавиша «M»
    const noteAct = PALETTE_ACTIONS.find(a => a.title === 'Быстрые заметки');
    if (noteAct) { noteAct.title = 'Заметки'; noteAct.hint = 'Плавающая панель (клавиша M)'; noteAct.run = () => openNotes(); }
    PALETTE_ACTIONS.push({ icon: '🎮', title: 'Игра дня', hint: 'Открыть выбранную на сегодня игру', run: () => { showPage('home'); setTimeout(() => window.gotdOpen(), 50); } });
    document.addEventListener('keydown', e => {
        if (e.code !== 'KeyM' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
        if (openModals().length || !$('command-palette').classList.contains('hidden')) return;
        e.preventDefault(); toggleNotes();
    });

    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 18-hub2.js', err); }

;/* 19-features.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const lc = s => String(s ?? '').trim().toLowerCase();

    /* данные могут подмениться (импорт, другая вкладка) — поэтому проверяем при каждом обращении */
    function ensure() {
        if (!Array.isArray(data.gameCollections)) data.gameCollections = [];
        if (!data.artistAvatars || typeof data.artistAvatars !== 'object' || Array.isArray(data.artistAvatars)) data.artistAvatars = {};
    }

    /* =====================================================
       7. Окна открываются сверху
       ===================================================== */
    const OVERLAYS = '[id="modal"], [id$="-modal"], #command-palette';
    const wasOpen = new WeakMap();

    function scrollToTop(m) {
        const go = () => {
            m.scrollTop = 0;
            m.querySelectorAll('*').forEach(el => { if (el.scrollTop) el.scrollTop = 0; });
        };
        go();
        requestAnimationFrame(go); // ещё раз — когда окно уже отрисовано
    }

    new MutationObserver(muts => {
        for (const mu of muts) {
            const m = mu.target;
            if (!(m instanceof Element) || !m.matches(OVERLAYS)) continue;
            const open = !m.classList.contains('hidden');
            const prev = wasOpen.get(m) || false;
            wasOpen.set(m, open);
            if (open && !prev) scrollToTop(m);
        }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });

    /* =====================================================
       8. Коллекции игр
       ===================================================== */
    let colSel = '';            // выбранная коллекция на странице игр ('' — все, 'none' — без коллекции)
    let formSel = new Set();    // коллекции, отмеченные в форме игры
    let pickId = null;          // игра, для которой открыто окно «В какие коллекции»

    const gameById = id => (data.games || []).find(x => x.id === Number(id));
    const itemCols = g => (Array.isArray(g?.collections) ? g.collections : []);
    const colList = () => { ensure(); return data.gameCollections; };
    const colById = id => colList().find(c => c.id === id);
    const colCount = id => (data.games || []).filter(g => itemCols(g).includes(id)).length;

    function addCollection(name) {
        name = String(name || '').trim().slice(0, 40);
        if (!name) return null;
        const ex = colList().find(c => lc(c.name) === lc(name));
        if (ex) return ex;
        const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name };
        data.gameCollections.push(c);
        return c;
    }

    async function deleteCollection(id) {
        const c = colById(id);
        if (!c) return;
        if (!(await mhConfirm(`Удалить коллекцию «${c.name}»?\nИгры останутся в библиотеке — пропадёт только эта группировка.`, { title: 'Удалить коллекцию?', okText: 'Удалить', danger: true }))) return;
        data.gameCollections = colList().filter(x => x.id !== id);
        (data.games || []).forEach(g => { if (Array.isArray(g.collections)) g.collections = g.collections.filter(x => x !== id); });
        if (colSel === id) colSel = '';
        formSel.delete(id);
        save();
        renderManage();
        renderFormChips();
    }

    const chipBtns = selected => colList().map(c =>
        `<button type="button" class="col-chip${selected.has(c.id) ? ' is-on' : ''}" data-cid="${esc(c.id)}" aria-pressed="${selected.has(c.id)}">📁 ${esc(c.name)}</button>`
    ).join('') || '<span class="text-xs text-gray-500 italic">Коллекций пока нет — создайте первую ниже</span>';

    /* ---------- Панель коллекций над списком игр ---------- */
    function ensureBar() {
        let bar = $('game-collections-bar');
        if (bar) return bar;
        const anchor = $('game-strip') || $('game-platform-filters');
        if (!anchor) return null;
        bar = document.createElement('div');
        bar.id = 'game-collections-bar';
        bar.className = 'col-bar';
        anchor.insertAdjacentElement('beforebegin', bar);
        bar.addEventListener('click', e => {
            if (e.target.closest('[data-col-manage]')) { openManage(); return; }
            const b = e.target.closest('[data-col]');
            if (!b) return;
            colSel = b.getAttribute('data-col');
            updateUI();
        });
        return bar;
    }

    function paintBar() {
        const bar = ensureBar();
        if (!bar) return;
        const all = data.games || [];
        const cols = colList();
        const loose = all.filter(g => !itemCols(g).some(id => colById(id))).length;
        const chip = (val, label, n) =>
            `<button type="button" class="gf-chip${colSel === val ? ' is-on' : ''}" data-col="${esc(val)}">${label} <span class="gp-count">${n}</span></button>`;
        bar.innerHTML = `<span class="gf-label">Коллекции</span>` +
            chip('', 'Все', all.length) +
            cols.map(c => chip(c.id, '📁 ' + esc(c.name), colCount(c.id))).join('') +
            (cols.length && loose ? chip('none', 'Без коллекции', loose) : '') +
            `<button type="button" class="gf-chip is-manage" data-col-manage>${cols.length ? '⚙ Управлять' : '＋ Создать коллекцию'}</button>`;
    }

    /* ---------- Кнопка 📁 и метки на карточках ---------- */
    function decorateCards() {
        const grid = $('games-grid');
        if (!grid) return;
        if (!grid.dataset.colBound) {
            grid.dataset.colBound = '1';
            grid.addEventListener('click', e => {
                const b = e.target.closest('[data-act="collect"]');
                const card = b?.closest('[data-gid]');
                if (card) openPicker(Number(card.dataset.gid));
            });
        }
        const byId = new Map((data.games || []).map(g => [String(g.id), g]));
        grid.querySelectorAll('[data-gid]:not([data-stub])').forEach(card => {
            if (card.querySelector('[data-act="collect"]')) return;
            const g = byId.get(card.dataset.gid);
            if (!g) return;
            const edit = card.querySelector('[data-act="edit"]');
            if (edit) {
                const b = document.createElement('button');
                b.type = 'button';
                b.dataset.act = 'collect';
                b.className = 'col-btn';
                b.textContent = '📁';
                b.title = 'Коллекции';
                b.setAttribute('aria-label', 'Коллекции');
                edit.parentElement.insertBefore(b, edit);
            }
            const names = itemCols(g).map(colById).filter(Boolean);
            const main = card.querySelector(':scope > .flex .min-w-0.flex-1');
            if (names.length && main) {
                const t = document.createElement('div');
                t.className = 'col-tags';
                t.innerHTML = names.slice(0, 3).map(c => `<span class="col-tag" title="${esc(c.name)}">📁 ${esc(c.name)}</span>`).join('') +
                    (names.length > 3 ? `<span class="col-tag">+${names.length - 3}</span>` : '');
                main.appendChild(t);
            }
        });
    }

    // карточки за первой порцией достраиваются при прокрутке (16-games.js → mhFillGameImgs): докладываем им кнопку 📁 и метки коллекций
    document.addEventListener('mh-game-cards-ready', () => { try { decorateCards(); } catch (_) {} });

    /* Фильтр по коллекции: на время отрисовки подставляем в data.games только нужные игры —
       заодно полоса бэклога и счётчики фильтров показывают цифры именно по этой коллекции. */
    const renderGamesBase = renderGames;
    const inCollection = g => colSel === 'none' ? !itemCols(g).some(id => colById(id)) : itemCols(g).includes(colSel);
    // Поиску нужен только результат. Не подменяем data.games и не запускаем повторно очередь прохождения.
    window.mhSearchGames = () => {
        const entries = (data.games || []).filter(g => (window.mhShowHidden || !g.hidden) && (!colSel || inCollection(g)));
        renderGamesBase(entries);
        decorateCards();
    };
    renderGames = function () {
        ensure();
        if (colSel && colSel !== 'none' && !colById(colSel)) colSel = '';
        const real = data.games;
        const filtered = colSel
            ? real.filter(inCollection)
            : null;
        try {
            if (filtered) data.games = filtered;
            renderGamesBase();
        } finally {
            data.games = real;
        }
        if ($('games')?.classList.contains('hidden')) return;
        paintBar();
        if (filtered && !filtered.length && $('games-grid')) {
            $('games-grid').innerHTML = `<div class="col-span-full glass no-hover rounded-3xl p-12 text-center text-gray-500 italic">В этой коллекции пока пусто. Добавьте игры кнопкой 📁 на карточке или в форме игры.</div>`;
        }
        decorateCards();
    };

    /* ---------- Окно «В какие коллекции добавить игру» ---------- */
    function buildPicker() {
        const m = document.createElement('div');
        m.id = 'game-collect-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[58] p-4';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.innerHTML = `
        <div class="glass no-hover w-full max-w-md rounded-3xl p-6 space-y-4">
            <h3 id="gc-title" class="text-lg font-black truncate">Коллекции</h3>
            <p class="text-sm text-gray-400">Нажмите на коллекцию, чтобы добавить или убрать игру. Одна игра может быть в нескольких.</p>
            <div id="gc-list" class="flex flex-wrap gap-2"></div>
            <div class="flex gap-2">
                <input id="gc-new" maxlength="40" placeholder="Новая коллекция (FNAF, Resident Evil…)" class="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-white text-sm">
                <button type="button" id="gc-add" class="gd-tool">＋</button>
            </div>
            <div class="flex gap-2">
                <button type="button" id="gc-manage" class="flex-1 bg-white/10 hover:bg-white/15 py-3 rounded-xl text-sm font-bold">⚙ Управлять</button>
                <button type="button" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon" onclick="closeModal('game-collect-modal')">Готово</button>
            </div>
        </div>`;
        document.body.appendChild(m);

        m.querySelector('#gc-list').addEventListener('click', e => {
            const b = e.target.closest('[data-cid]');
            const g = gameById(pickId);
            if (!b || !g) return;
            const set = new Set(itemCols(g));
            set.has(b.dataset.cid) ? set.delete(b.dataset.cid) : set.add(b.dataset.cid);
            g.collections = [...set];
            save();
            renderPicker();
        });
        const add = () => {
            const g = gameById(pickId);
            const c = addCollection($('gc-new').value);
            if (!c || !g) return;
            g.collections = [...new Set([...itemCols(g), c.id])];
            $('gc-new').value = '';
            save();
            renderPicker();
        };
        m.querySelector('#gc-add').onclick = add;
        m.querySelector('#gc-new').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        m.querySelector('#gc-manage').onclick = () => { closeModal('game-collect-modal'); openManage(); };
    }

    function renderPicker() {
        const g = gameById(pickId);
        if (!g) return;
        $('gc-title').textContent = `📁 ${g.title}`;
        $('gc-list').innerHTML = chipBtns(new Set(itemCols(g)));
    }

    function openPicker(id) {
        if (!gameById(id)) return;
        pickId = id;
        renderPicker();
        $('game-collect-modal').classList.remove('hidden');
        $('gc-new').focus();
    }

    /* ---------- Окно «Управление коллекциями» ---------- */
    function buildManage() {
        const m = document.createElement('div');
        m.id = 'collections-modal';
        m.className = 'hidden fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[58] p-4';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.innerHTML = `
        <div class="glass no-hover w-full max-w-md rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 class="text-lg font-black">📁 Коллекции игр</h3>
            <div class="flex gap-2">
                <input id="cm-new" maxlength="40" placeholder="Название новой коллекции…" class="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-white text-sm">
                <button type="button" id="cm-add" class="gd-tool">＋ Создать</button>
            </div>
            <div id="cm-list" class="space-y-2"></div>
            <p class="text-[11px] text-gray-500">Игры добавляются в коллекции кнопкой 📁 на карточке или в форме игры. Переименовать — измените название и нажмите Enter.</p>
            <button type="button" class="w-full bg-white/10 hover:bg-white/15 py-3 rounded-xl text-sm font-bold" onclick="closeModal('collections-modal')">Закрыть</button>
        </div>`;
        document.body.appendChild(m);

        const add = () => {
            const c = addCollection($('cm-new').value);
            if (!c) return;
            $('cm-new').value = '';
            save();
            renderManage();
            renderFormChips();
        };
        m.querySelector('#cm-add').onclick = add;
        m.querySelector('#cm-new').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        m.querySelector('#cm-list').addEventListener('click', e => {
            const d = e.target.closest('.col-del');
            if (d) deleteCollection(d.closest('[data-row]').dataset.row);
        });
        m.querySelector('#cm-list').addEventListener('change', e => {
            const row = e.target.closest('[data-row]');
            const c = row && colById(row.dataset.row);
            if (!c || !e.target.matches('input')) return;
            const name = e.target.value.trim().slice(0, 40);
            const dup = colList().some(x => x.id !== c.id && lc(x.name) === lc(name));
            if (!name || dup) { e.target.value = c.name; if (dup) showToast('Коллекция с таким названием уже есть'); return; }
            c.name = name;
            save();
            renderFormChips();
        });
        m.querySelector('#cm-list').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
    }

    function renderManage() {
        const box = $('cm-list');
        if (!box) return;
        box.innerHTML = colList().map(c =>
            `<div class="col-row" data-row="${esc(c.id)}"><span aria-hidden="true">📁</span><input value="${esc(c.name)}" maxlength="40" aria-label="Название коллекции">
             <span class="col-n">${colCount(c.id)} игр</span><button type="button" class="col-del" aria-label="Удалить коллекцию" title="Удалить коллекцию">✕</button></div>`
        ).join('') || '<p class="text-xs text-gray-500 italic py-2">Коллекций пока нет. Например: «FNAF», «Resident Evil», «Любимые на ночь».</p>';
    }

    function openManage() {
        renderManage();
        $('collections-modal').classList.remove('hidden');
        $('cm-new').focus();
    }

    /* ---------- Коллекции в форме игры ---------- */
    function renderFormChips() {
        const box = $('gx-col-chips');
        if (box) box.innerHTML = chipBtns(formSel);
    }

    function buildFormBlock() {
        if ($('gx-collections')) return;
        const anchor = $('gx-block');
        if (!anchor) return;
        const box = document.createElement('div');
        box.id = 'gx-collections';
        box.innerHTML = `
            <label class="text-[10px] text-gray-400 font-bold block uppercase mb-1.5">Коллекции</label>
            <div id="gx-col-chips" class="flex flex-wrap gap-2"></div>
            <div class="flex gap-2 mt-2">
                <input id="gx-col-new" maxlength="40" placeholder="Новая коллекция…" class="w-full bg-white/5 p-2.5 rounded-xl border border-white/10 text-white text-sm">
                <button type="button" id="gx-col-add" class="gd-tool">＋</button>
            </div>`;
        anchor.insertAdjacentElement('afterend', box);

        box.querySelector('#gx-col-chips').addEventListener('click', e => {
            const b = e.target.closest('[data-cid]');
            if (!b) return;
            formSel.has(b.dataset.cid) ? formSel.delete(b.dataset.cid) : formSel.add(b.dataset.cid);
            renderFormChips();
        });
        const add = () => {
            const c = addCollection($('gx-col-new').value);
            if (!c) return;
            formSel.add(c.id);
            $('gx-col-new').value = '';
            persistData();
            renderFormChips();
            updateUI();
        };
        box.querySelector('#gx-col-add').onclick = add;
        box.querySelector('#gx-col-new').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    }

    const openGameBase = window.openGameModal;
    window.openGameModal = (id = null) => {
        openGameBase(id);
        ensure();
        const item = id ? gameById(id) : null;
        formSel = new Set(itemCols(item).filter(colById));
        renderFormChips();
    };

    const saveGameBase = window.saveGameItem;
    window.saveGameItem = async (...args) => {
        ensure();
        const editId = Number($('game-edit-id').value) || null;
        const before = new Set((data.games || []).map(x => x.id));
        const sel = [...formSel];
        await saveGameBase(...args);
        const item = editId ? gameById(editId) : (data.games || []).find(x => !before.has(x.id));
        // форма осталась открытой — сохранение не прошло (например, нет названия)
        if (!item || !$('game-modal').classList.contains('hidden')) return;
        item.collections = sel.filter(colById);
        persistData();
        updateUI();
    };

    /* =====================================================
       9. Аватарки артистов
       ===================================================== */
    const avatarOf = name => {
        ensure();
        const v = data.artistAvatars[lc(name)];
        return typeof v === 'string' && /^data:image\//i.test(v) ? v : '';
    };

    /** Файл → квадратная JPEG-миниатюра (обрезка по центру), ~5–12 КБ — localStorage не забивается */
    function cropSquare(file, size = 160) {
        return new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onerror = () => reject(r.error);
            r.onload = () => {
                const img = new Image();
                img.onerror = () => reject(new Error('bad image'));
                img.onload = () => {
                    const side = Math.min(img.width, img.height);
                    const c = document.createElement('canvas');
                    c.width = c.height = size;
                    const ctx = c.getContext('2d');
                    ctx.fillStyle = '#0d0d14';
                    ctx.fillRect(0, 0, size, size);
                    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
                    resolve(c.toDataURL('image/jpeg', 0.82));
                };
                img.src = r.result;
            };
            r.readAsDataURL(file);
        });
    }

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.className = 'hidden';
    document.body.appendChild(fileInput);
    let onFile = null;
    fileInput.addEventListener('change', async () => {
        const f = fileInput.files[0];
        fileInput.value = '';
        if (!f || !onFile) return;
        try { onFile(await cropSquare(f)); }
        catch (e) { showToast('Не удалось прочитать картинку', 'error'); }
    });
    const pickPhoto = cb => { onFile = cb; fileInput.click(); };

    function paintAva(el, name, src = avatarOf(name)) {
        if (src) {
            el.classList.add('has-img');
            el.innerHTML = `<img src="${esc(src)}" alt="">`;
        } else {
            el.classList.remove('has-img');
            el.textContent = (String(name || '').trim()[0] || '🎤').toUpperCase();
        }
    }

    /* ---------- Список артистов на главной ---------- */
    function paintArtistList() {
        document.querySelectorAll('#artist-stats-grid .art-row[data-art]').forEach(row => {
            const ava = row.querySelector('.hx-ava');
            const src = avatarOf(row.dataset.art);
            if (ava && src) paintAva(ava, row.dataset.art, src);
        });
    }

    // сортировка / поиск / «Показать всех» перерисовывают список мимо renderAll — докрашиваем аватарки сами
    const artGrid = $('artist-stats-grid');
    if (artGrid) new MutationObserver(() => { try { paintArtistList(); } catch (e) {} }).observe(artGrid, { childList: true });

    const renderAllBase = renderAll;
    renderAll = function () {
        renderAllBase();
        try { paintArtistList(); } catch (e) { console.warn('[MIRVEL] avatars:', e); }
    };

    /* ---------- Окно артиста: загрузить / убрать фото ---------- */
    let curArtist = '';
    function setAvatar(name, src) {
        ensure();
        const key = lc(name);
        const prev = data.artistAvatars[key];
        if (src) data.artistAvatars[key] = src; else delete data.artistAvatars[key];
        if (!persistData()) { // память заполнена — откатываем
            if (prev) data.artistAvatars[key] = prev; else delete data.artistAvatars[key];
            return false;
        }
        updateUI();
        return true;
    }

    function ensureArtistCtl() {
        let ctl = $('artist-ava-ctl');
        if (ctl) return ctl;
        const h = $('artist-stats-title');
        if (!h) return null;
        ctl = document.createElement('div');
        ctl.id = 'artist-ava-ctl';
        h.insertAdjacentElement('afterend', ctl);
        ctl.addEventListener('click', e => {
            if (e.target.closest('[data-ava-set]')) {
                const name = curArtist;
                pickPhoto(src => { if (setAvatar(name, src)) { showToast('Фото артиста сохранено 📷', 'success'); window.showArtistStats(name); } });
            } else if (e.target.closest('[data-ava-del]')) {
                if (setAvatar(curArtist, '')) window.showArtistStats(curArtist);
            }
        });
        return ctl;
    }

    const showArtistBase = window.showArtistStats;
    window.showArtistStats = name => {
        showArtistBase(name);
        try {
            curArtist = name;
            const src = avatarOf(name);
            const ava = $('artist-stats-title')?.querySelector('.hx-ava');
            if (ava && src) paintAva(ava, name, src);
            const ctl = ensureArtistCtl();
            if (ctl) ctl.innerHTML = `<button type="button" class="gd-tool" data-ava-set>📷 ${src ? 'Сменить фото' : 'Добавить фото'}</button>` +
                (src ? `<button type="button" class="gd-tool is-danger" data-ava-del>Убрать</button>` : '');
        } catch (e) { console.warn('[MIRVEL] artist modal avatar:', e); }
    };

    /* ---------- Фото артиста прямо в форме релиза ---------- */
    let pendAva = '';       // выбранное, но ещё не сохранённое фото
    let pendClear = false;  // «Убрать» нажато — удалить при сохранении

    function paintFormAva() {
        const row = $('aa-row');
        if (!row) return;
        const name = $('item-artist').value;
        const src = pendAva || (pendClear ? '' : avatarOf(name));
        paintAva($('aa-prev'), name, src);
        $('aa-prev').style.setProperty('--h', [...String(name)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7));
        $('aa-clear').classList.toggle('hidden', !src);
        { const t = src ? 'Сменить фото артиста' : 'Фото артиста'; $('aa-pick').title = t; $('aa-pick').setAttribute('aria-label', t); }
        $('aa-note').textContent = pendAva ? 'Сохранится вместе с релизом' : pendClear ? 'Фото будет удалено при сохранении' : '';
    }

    function buildFormAva() {
        const input = $('item-artist');
        if (!input || $('aa-row')) return;
        const row = document.createElement('div');
        row.id = 'aa-row';
        row.className = 'aa-row';
        row.innerHTML = `<span id="aa-prev" class="hx-ava" aria-hidden="true"></span>
            <button type="button" id="aa-pick" class="ibtn" title="Фото артиста" aria-label="Фото артиста">📷</button>
            <button type="button" id="aa-clear" class="ibtn ib-red hidden" title="Убрать фото артиста" aria-label="Убрать фото артиста">🗑</button>
            <small id="aa-note"></small>`;
        input.insertAdjacentElement('afterend', row);
        input.addEventListener('input', paintFormAva);
        $('aa-pick').onclick = () => pickPhoto(src => { pendAva = src; pendClear = false; paintFormAva(); });
        $('aa-clear').onclick = () => { pendAva = ''; pendClear = true; paintFormAva(); };
    }

    const openItemBase = window.openModal;
    window.openModal = (type, id = null) => {
        openItemBase(type, id);
        pendAva = '';
        pendClear = false;
        paintFormAva();
    };

    const saveItemBase = window.saveItem;
    window.saveItem = async (...args) => {
        const artist = $('item-artist').value.trim();
        const photo = pendAva, clear = pendClear;
        await saveItemBase(...args);
        // форма осталась открытой — сохранение не прошло
        if (!$('modal').classList.contains('hidden') || !artist) return;
        if (photo) { if (setAvatar(artist, photo)) pendAva = ''; }
        else if (clear && avatarOf(artist)) { setAvatar(artist, ''); pendClear = false; }
    };

    /* =====================================================
       12. Избранное на главной: кнопка «свернуть до первого ряда»
       data.spotCollapsed = true/false (запоминается)
       ===================================================== */
    function applyFold() {
        const sec = $('spot-section');
        if (!sec) return;
        const cards = [...sec.querySelectorAll('.sp-grid > .sp-card')];
        cards.forEach(c => c.classList.remove('sp-fold'));
        const real = cards.filter(c => !c.classList.contains('sp-add'));
        const btn = sec.querySelector('[data-sp-fold]');
        if (btn) {
            btn.classList.toggle('hidden', real.length < 2);
            btn.textContent = data.spotCollapsed ? `▾ Показать все (${real.length})` : '▴ Только первый ряд';
            btn.setAttribute('aria-pressed', String(!!data.spotCollapsed));
        }
        if (!data.spotCollapsed || !real.length) return;
        cards.filter(c => c.classList.contains('sp-add')).forEach(c => c.classList.add('sp-fold')); // «＋» есть в шапке
        if (real[0].offsetParent === null) return; // страница скрыта — досчитаем, когда появится (ResizeObserver ниже)
        const top = real[0].offsetTop;
        real.forEach(c => { if (c.offsetTop > top + 2) c.classList.add('sp-fold'); });
    }

    function paintFold() {
        const sec = $('spot-section');
        if (!sec) return;
        if (!sec.dataset.foldBound) {
            sec.dataset.foldBound = '1';
            sec.addEventListener('click', e => {
                if (!e.target.closest('[data-sp-fold]')) return;
                data.spotCollapsed = !data.spotCollapsed;
                persistData();
                applyFold();
            });
            let w = 0;
            new ResizeObserver(() => {
                const nw = Math.round(sec.getBoundingClientRect().width);
                if (nw !== w) { w = nw; applyFold(); } // следим только за шириной — иначе свёртка сама вызовет пересчёт
            }).observe(sec);
        }
        if (!sec.querySelector('[data-sp-fold]')) {
            const add = sec.querySelector('.flex > [data-sp-add]');
            if (add) {
                const wrap = document.createElement('div');
                wrap.className = 'flex items-center gap-2 shrink-0';
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'hx-btn';
                b.dataset.spFold = '';
                b.style.padding = '7px 11px';
                b.style.fontSize = '12px';
                add.insertAdjacentElement('beforebegin', wrap);
                wrap.append(b, add);
            }
        }
        applyFold();
    }

    const renderAllFold = renderAll;
    renderAll = function () {
        renderAllFold();
        try { paintFold(); } catch (e) { console.warn('[MIRVEL] spot fold:', e); }
    };

    /* =====================================================
       Подключение
       ===================================================== */
    buildPicker();
    buildManage();
    buildFormBlock();
    buildFormAva();
    ensure();
    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 19-features.js', err); }

;/* 20-music-detail.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const KEYS = ['cds', 'vinyls'];
    const NAME = { cds: 'CD', vinyls: 'Винил' };
    const ICON = { cds: '💿', vinyls: '💽' };
    const MAX_PHOTOS = 10;
    const PHOTO_LABELS = ['Обложка', 'Задник', 'Внутри конверта', 'Диск / пластинка', 'Буклет / вкладыш', 'Корешок', 'Чек', 'Другое'];

    let cur = null;            // { key, id } открытого релиза
    let dirty = false;
    let noteTimer = null;
    let lastPhoto = null;      // последнее удалённое фото — можно вернуть
    let pendingReopen = null;  // после «Изменить» → «Сохранить» снова открываем страницу релиза
    let trFilter = 'all';      // фильтр трек-листа
    let trBulk = false;        // открыта ли панель «Вставить списком»
    let trOpen = false;        // раскрыт ли раздел «Трек-лист» (по умолчанию свёрнут; пустой — всегда раскрыт)
    let physOpen = false;      // открыта ли форма «Об издании»
    let lastTrack = null;      // последний удалённый трек — можно вернуть
    let seq = 0;
    const MAX_TRACKS = 120;

    const find = (key, id) => (data[key] || []).find(x => x.id === Number(id));
    const current = () => (cur ? find(cur.key, cur.id) : null);
    const photosOf = i => (Array.isArray(i?.photos) ? i.photos : []);
    const imgSrc = s => {
        const v = String(s || '');
        return /^data:image\//i.test(v) ? v : safeUrl(v);
    };

    /** как save(), но сообщает, прошла ли запись (фото могут упереться в лимит памяти) */
    function commit() {
        checkAchievements();
        const ok = persistData();
        updateUI();
        return ok;
    }

    function onHidden(el, fn) {
        new MutationObserver(() => { if (el.classList.contains('hidden')) fn(); })
            .observe(el, { attributes: true, attributeFilter: ['class'] });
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

    /* =====================================================
       Окно страницы релиза
       ===================================================== */
    const detail = document.createElement('div');
    detail.id = 'music-detail-modal';
    detail.className = 'hidden fixed inset-0 bg-black/70 backdrop-blur-md flex items-start sm:items-center justify-center z-[54] p-3 sm:p-4';
    detail.setAttribute('role', 'dialog');
    detail.setAttribute('aria-modal', 'true');
    detail.setAttribute('aria-label', 'Страница релиза');
    detail.innerHTML = '<div class="glass no-hover gd-panel w-full rounded-3xl p-5 sm:p-7 max-h-[94vh] overflow-y-auto border border-white/10 shadow-2xl"><div id="md-body"></div></div>';
    document.body.appendChild(detail);
    const body = detail.querySelector('#md-body');

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.multiple = true;
    fileInput.className = 'hidden';
    document.body.appendChild(fileInput);

    /* =====================================================
       Трек-лист: данные
       ===================================================== */
    const tracksOf = i => (Array.isArray(i?.tracks) ? i.tracks : []);
    const newTid = () => 't' + Date.now().toString(36) + (seq++).toString(36);
    const DUR_RE = /^\d{1,2}(?::\d{2}){1,2}$/;
    const durSec = s => DUR_RE.test(s || '') ? String(s).split(':').reduce((a, n) => a * 60 + Number(n), 0) : 0;
    const fmtDur = sec => {
        const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
        return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
    };
    const FLT = {
        all: () => true,
        fav: t => t.f,
        top: t => t.r >= 4,
        low: t => t.r >= 1 && t.r <= 2,
        none: t => !t.r
    };

    /** Строка-заголовок секции без «#»: «Сторона B», «Side A», «Disc 2», «LP 1 · Сторона A», «Бонус-треки» */
    const SECTION_RE = /^(?:(?:сторона|side|диск|disc|disk|cd|lp|пластинка|vinyl|record)\s*[A-Za-zА-Яа-я]?\d*(?:\s*[·:\-–—(].*)?|бонус[\w\- ]{0,30}|bonus[\w\- ]{0,30})\s*:?$/i;
    const SEC_TITLE = l => l.replace(/^#+\s*/, '').replace(/\s*:$/, '').slice(0, 80) || '—';

    /** Разбор текста «1. Название 3:45» построчно. Секции: «# Сторона B» или просто «Сторона B» / «Side B» / «Disc 2»;
        буквенные номера A1, A2, B1… тоже сами создают секции «Сторона A», «Сторона B». Блоки ``` и маркдаун чистятся. */
    function parseTracks(text) {
        const lines = String(text || '').split(/\r?\n/)
            .filter(l => !/^\s*```/.test(l))
            .map(l => l.replace(/^\s*(?:[-*•]\s+)/, '').replace(/\*\*|__|`/g, '').trim())
            .filter(Boolean);
        const isSec = l => l[0] === '#' || (SECTION_RE.test(l) && !/\d:\d{2}$/.test(l));
        const explicit = lines.some(isSec);
        const out = [];
        let side = '';
        lines.forEach(raw => {
            let s = raw;
            if (isSec(s)) { out.push({ id: newTid(), sep: true, t: SEC_TITLE(s) }); return; }
            if (/^\d{1,3}[.)]?$/.test(s)) return; // пустой шаблон «1. »
            const sm = /^([A-Za-z])(\d{1,2})\s*[.)\-–—]\s+/.exec(s);
            if (sm && !explicit) {
                const L = sm[1].toUpperCase();
                if (L !== side) { side = L; out.push({ id: newTid(), sep: true, t: `Сторона ${L}` }); }
            }
            s = s.replace(/^(?:\d{1,3}|[A-Za-z]\d{1,2})\s*[.)]\s+/, '').replace(/^(?:\d{1,3}|[A-Za-z]\d{1,2})\s+[-–—]\s+/, '');
            let d = '';
            const m = /[\s\t]+[(\[]?(\d{1,2}(?::\d{2}){1,2})[)\]]?$/.exec(s);
            if (m) { d = m[1]; s = s.slice(0, m.index).trim(); }
            s = s.slice(0, 120);
            if (s) out.push({ id: newTid(), t: s, d, r: 0, f: false });
        });
        return out;
    }

    /** Старый треклист из заметок («🎵 Треклист:» + строки до пустой строки) */
    function extractNoteTracks(note) {
        const lines = String(note || '').split('\n');
        const start = lines.findIndex(l => /^\s*🎵?\s*(трек-?лист|tracklist|track list)\s*:?\s*$/i.test(l));
        if (start < 0) return null;
        let end = start + 1;
        while (end < lines.length && lines[end].trim() && !/^\s*(💬|💿|🎵)/.test(lines[end])) end++;
        const tracks = parseTracks(lines.slice(start + 1, end).join('\n'));
        if (!tracks.length) return null;
        const rest = [...lines.slice(0, start), ...lines.slice(end)].join('\n').replace(/\n{3,}/g, '\n\n').trim();
        return { tracks, rest };
    }

    function trackStats(list) {
        const tr = list.filter(t => !t.sep);
        const rated = tr.filter(t => t.r > 0);
        const avg = rated.length ? rated.reduce((s, t) => s + t.r, 0) / rated.length : 0;
        const secs = tr.map(t => durSec(t.d));
        const total = tr.length && secs.every(s => s > 0) ? secs.reduce((a, b) => a + b, 0) : 0;
        const best = rated.reduce((b, t) => (!b || t.r > b.r ? t : b), null);
        return { count: tr.length, rated: rated.length, avg, favs: tr.filter(t => t.f).length, total, best };
    }

    function statsHTML(list) {
        const s = trackStats(list);
        if (!s.count) return '';
        return [
            `<span>${s.count} ${s.count === 1 ? 'трек' : 'треков'}</span>`,
            s.total ? `<span>⏱ ${fmtDur(s.total)}</span>` : '',
            s.rated ? `<span>★ <b>${s.avg.toFixed(1)}</b> средняя (${s.rated}/${s.count} оценено)</span>` : '<span>Оценок пока нет</span>',
            s.favs ? `<span>♥ <b style="color:#f472b6">${s.favs}</b> любимых</span>` : '',
            s.best && s.best.r >= 4 ? `<span>🔥 Лучший: <b style="color:#fff">${esc(s.best.t)}</b></span>` : ''
        ].filter(Boolean).join('');
    }

    function trackRowHTML(t, n, flt, single) {
        if (t.sep) {
            return flt === 'all' ? `<div class="tr-sep">
                <input class="tr-sep-t" data-tf="t" data-tid="${t.id}" value="${esc(t.t)}" maxlength="80" aria-label="Название секции">
                <span class="tr-ctl"><button type="button" class="tr-mini" data-act="trup" data-tid="${t.id}" aria-label="Выше">↑</button><button type="button" class="tr-mini" data-act="trdn" data-tid="${t.id}" aria-label="Ниже">↓</button><button type="button" class="tr-mini" data-act="trdel" data-tid="${t.id}" aria-label="Удалить секцию">✕</button></span>
            </div>` : '';
        }
        const r = t.r || 0;
        const cls = r >= 4 || t.f ? ' is-top' : (r >= 1 && r <= 2 ? ' is-low' : '');
        return `<div class="tr-row${cls}">
            <span class="tr-n">${n}</span>
            <input class="tr-t" data-tf="t" data-tid="${t.id}" value="${esc(t.t)}" maxlength="120" aria-label="Название трека">
            <input class="tr-d" data-tf="d" data-tid="${t.id}" value="${esc(t.d || '')}" maxlength="8" placeholder="0:00" inputmode="numeric" aria-label="Длительность">
            <span class="tr-ctl">
                <span class="tr-stars" role="group" aria-label="Оценка трека">${[1, 2, 3, 4, 5].map(k => `<button type="button" class="tr-star${r >= k ? ' is-on' : ''}" data-act="trrate" data-tid="${t.id}" data-v="${k}" aria-label="Оценка ${k}">★</button>`).join('')}</span>
                <button type="button" class="tr-fav${t.f ? ' is-on' : ''}" data-act="trfav" data-tid="${t.id}" aria-label="Любимый трек" aria-pressed="${t.f ? 'true' : 'false'}">♥</button>
                ${single || flt !== 'all' ? '' : `<button type="button" class="tr-mini" data-act="trup" data-tid="${t.id}" aria-label="Выше">↑</button><button type="button" class="tr-mini" data-act="trdn" data-tid="${t.id}" aria-label="Ниже">↓</button>`}
                <button type="button" class="tr-mini" data-act="trdel" data-tid="${t.id}" aria-label="Удалить трек">✕</button>
            </span>
        </div>`;
    }

    function tracksInner(i) {
        const list = tracksOf(i);
        const tr = list.filter(t => !t.sep);
        const imp = !tr.length ? extractNoteTracks(i.note) : null;
        const undo = lastTrack && lastTrack.key === cur?.key && lastTrack.id === i.id;
        let n = 0;
        const rows = list.map(t => {
            if (t.sep) return trackRowHTML(t, 0, trFilter, false);
            n++;
            return FLT[trFilter](t) ? trackRowHTML(t, n, trFilter, tr.length < 2) : '';
        }).join('');
        const FLT_LABELS = [['all', 'Все'], ['fav', '♥ Любимые'], ['top', '★ 4–5'], ['low', '👎 1–2'], ['none', 'Без оценки']];
        const st = trackStats(list);
        const open = trOpen || !tr.length;     // пустой список раскрыт — сразу можно добавлять треки
        const mini = tr.length ? [
            `<span>${st.count} ${st.count === 1 ? 'трек' : (st.count >= 2 && st.count <= 4 ? 'трека' : 'треков')}</span>`,
            st.rated ? `<span class="tr-mini-star">★ ${st.avg.toFixed(1)}</span>` : '',
            st.favs ? `<span class="tr-mini-fav">♥ ${st.favs}</span>` : ''
        ].filter(Boolean).join('') : '';
        return `
            <button type="button" class="tr-toggle" data-act="trtoggle" id="tr-toggle" aria-expanded="${open}" aria-controls="tr-body"${tr.length ? '' : ' aria-disabled="true"'}>
                <span class="gd-sec-title mb-0">🎵 Трек-лист</span>
                <span class="tr-mini-sum" id="tr-mini">${mini}</span>
                <span class="tr-chev" aria-hidden="true">▾</span>
            </button>
            <div class="tr-collapse${open ? ' is-open' : ''}" id="tr-body"${open ? '' : ' inert'}><div class="tr-collapse-in">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2 mt-3">
                <p class="gd-sec-title mb-0">
                    ${undo ? '<button type="button" class="gd-tool normal-case tracking-normal" data-act="trundo">↩ Вернуть трек</button>' : ''}</p>
                <div class="flex flex-wrap gap-2">
                    ${imp ? `<button type="button" class="gd-tool" data-act="trimport">📥 Перенести из заметок (${imp.tracks.filter(t => !t.sep).length})</button>` : ''}
                    <button type="button" class="gd-tool" data-act="trbulk">${trBulk ? 'Скрыть' : '📋 Вставить списком'}</button>
                    <button type="button" class="gd-tool" data-act="trsep" title="Заголовок: Сторона B, Диск 2…">＋ Секция</button>
                </div>
            </div>
            ${tr.length ? `<p id="tr-stats" class="tr-sum">${statsHTML(list)}</p>` : '<p class="text-xs text-gray-500">Добавь треки — и оценивай каждый: ★ 1–5 и ♥ для любимых.</p>'}
            ${tr.length > 3 ? `<div class="tr-flt">${FLT_LABELS.map(([k, t]) => `<button type="button" class="gd-pchip${trFilter === k ? ' is-on' : ''}" data-act="trflt" data-v="${k}">${t}</button>`).join('')}</div>` : ''}
            ${rows ? `<div class="tr-list">${rows}</div>` : (tr.length ? '<p class="text-xs text-gray-500 mt-3">В этом фильтре ничего нет.</p>' : '')}
            <div class="flex gap-2 mt-3">
                <input id="tr-new" class="gd-input" maxlength="120" placeholder="Название трека — Enter; можно вставить сразу весь список" aria-label="Новый трек">
                <button type="button" class="gd-tool shrink-0" data-act="tradd">＋ Трек</button>
            </div>
            ${trBulk ? `<div class="mt-3">
                <textarea id="tr-bulk" class="gd-input gd-note" style="min-height:140px" placeholder="Сторона A&#10;1. Название 3:45&#10;2. Другой трек 4:02&#10;Сторона B&#10;3. Ещё один 2:58"></textarea>
                <p id="tr-bulk-info" class="text-[11px] text-emerald-400 mt-1 min-h-[1em]"></p>
                <p class="text-[11px] text-gray-500 mt-1">Номера и время (3:45) подхватятся сами. «Сторона B», «Side A», «Disc 2», «# Любой заголовок» — станут секциями (A1, A2, B1… тоже разделят на стороны). Рамку из нейросети (три апострофа) можно не вырезать.</p>
                <div class="flex flex-wrap gap-2 mt-2">
                    <button type="button" class="gd-tool" data-act="trbulkgo" data-v="add">＋ Добавить в конец</button>
                    ${tr.length ? '<button type="button" class="gd-tool is-danger" data-act="trbulkgo" data-v="replace">Заменить список (оценки совпавших сохранятся)</button>' : ''}
                </div>
            </div>` : ''}
            </div></div>`;
    }

    function physInner(i) {
        const p = i.phys || {};
        const chips = [
            p.cat && `<span class="gd-chip" title="Номер по каталогу">🔢 ${esc(p.cat)}</span>`,
            p.bar && `<span class="gd-chip" title="Штрихкод">🏷️ ${esc(p.bar)}</span>`,
            p.country && `<span class="gd-chip" title="Страна прессинга">🌍 ${esc(p.country)}</span>`,
            p.num && `<span class="gd-chip" title="Номер экземпляра / тираж">🔖 ${esc(p.num)}</span>`,
            p.sleeve && `<span class="gd-chip" title="Состояние конверта / обложки">🖼️ Конверт ${esc(p.sleeve)}</span>`,
            p.sealed && '<span class="gd-chip is-ok">📦 Запечатан</span>',
            p.signed && '<span class="gd-chip is-gold">✍️ Автограф</span>',
            p.ltd && '<span class="gd-chip is-gold">💎 Лимитированное</span>'
        ].filter(Boolean);
        const inp = (k, label, ph, extra = '') => `<label class="block"><span class="ph-lbl">${label}</span><input class="gd-input" data-ph="${k}" maxlength="60" value="${esc(p[k] || '')}" placeholder="${ph}" ${extra}></label>`;
        const chk = (k, label) => `<label class="gd-part${p[k] ? ' is-on' : ''}"><input type="checkbox" class="hidden" data-ph="${k}"${p[k] ? ' checked' : ''}>${label}</label>`;
        const COND = ['M', 'NM', 'VG+', 'VG', 'G+', 'G', 'F', 'P'];
        return `
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p class="gd-sec-title mb-0">💿 Об издании</p>
                <button type="button" class="gd-tool" data-act="physedit">${physOpen ? '✓ Готово' : (chips.length ? '✏️ Изменить' : '＋ Заполнить')}</button>
            </div>
            ${physOpen ? `
                <div class="ph-grid">
                    ${inp('cat', 'Номер по каталогу', 'напр. 0602547 / SRX-123')}
                    ${inp('bar', 'Штрихкод', '4 006 ...')}
                    ${inp('country', 'Страна прессинга', 'EU, US, JP…')}
                    ${inp('num', 'Номер экземпляра / тираж', '123 / 500')}
                    <label class="block"><span class="ph-lbl">Состояние конверта</span><select class="gd-input" style="background:#0d0d14" data-ph="sleeve"><option value="">—</option>${COND.map(c => `<option${p.sleeve === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
                </div>
                <div class="flex flex-wrap gap-2 mt-3">${chk('sealed', '📦 Запечатан')}${chk('signed', '✍️ Автограф')}${chk('ltd', '💎 Лимитированное')}</div>`
                : (chips.length ? `<div class="flex flex-wrap gap-2">${chips.join('')}</div>`
                    : '<p class="text-xs text-gray-500">Каталожный номер, штрихкод, номер экземпляра — всё, что делает копию именно твоей.</p>')}`;
    }

    function refreshTracks() {
        const el = $('md-tracks'), item = current();
        if (el && item) el.innerHTML = tracksInner(item);
    }
    function refreshPhys() {
        const el = $('md-phys'), item = current();
        if (el && item) el.innerHTML = physInner(item);
    }

    function detailHTML(i, key) {
        const src = imgSrc(i.img);
        const photos = photosOf(i);
        const meta = [i.year, i.label, i.editionName, i.discs && `${i.discs} ${key === 'vinyls' ? 'LP' : 'CD'}`, i.formatDetails, i.condition && `состояние ${i.condition}`].filter(Boolean).map(esc).join(' • ');
        const link = safeUrl(i.url);
        const kb = Math.round(photos.reduce((s, p) => s + String(p.src || '').length, 0) * 0.75 / 1024);
        return `
        <div class="flex items-start gap-4 sm:gap-5 flex-col sm:flex-row">
            <div class="gd-cover">${src ? `<img src="${esc(src)}" alt="Обложка: ${esc(i.title)}">` : ICON[key]}</div>
            <div class="min-w-0 flex-1 w-full space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="gd-chip">${ICON[key]} ${NAME[key]}</span>
                    ${i.isCustom ? '<span class="gd-chip">✨ Кастомный</span>' : ''}
                    ${i.isGift ? '<span class="gd-chip">🎁 Подарок</span>' : ''}
                </div>
                <h3 class="text-2xl sm:text-3xl font-black leading-tight break-words" style="font-family:var(--font-display)">${esc(i.title)}</h3>
                ${i.artist ? `<p class="text-base text-purple-300 font-bold">${esc(i.artist)}</p>` : ''}
                ${meta ? `<p class="text-sm text-gray-400">${meta}</p>` : ''}
                <p class="text-sm text-cyan-400 font-bold font-mono"><span${isNoPrice(i) ? ` data-custom-price="${key}:${i.id}" class="custom-price-hint" title="Нажми, чтобы указать цену"` : ''}>${esc(fmtPrice(i))}</span>${i.whereBought ? ` <span class="text-gray-500 font-sans font-medium">· ${esc(i.whereBought)}</span>` : ''}</p>
                <div class="flex items-center gap-1" role="group" aria-label="Оценка">
                    ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="gd-star${(i.rating || 0) >= n ? ' is-on' : ''}" data-act="rate" data-v="${n}" aria-label="Оценка ${n}">★</button>`).join('')}
                </div>
            </div>
            <div class="flex sm:flex-col gap-2 shrink-0 self-end sm:self-start">
                <button type="button" class="gd-tool" data-act="share" data-k="${key}" data-id="${i.id}">📤 Поделиться</button>
                <button type="button" class="gd-tool" data-act="edit">✏️ Изменить</button>
                ${link ? `<a class="gd-tool text-center" href="${esc(link)}" target="_blank" rel="noopener noreferrer">🔗 Ссылка</a>` : ''}
                <button type="button" class="gd-tool is-danger" data-act="del">🗑 Удалить</button>
                <div class="flex gap-2 sm:justify-end">
                    <button type="button" class="gd-tool" data-act="nav" data-v="-1" aria-label="Предыдущий релиз" title="Предыдущий (←)">‹</button>
                    <button type="button" class="gd-tool" data-act="nav" data-v="1" aria-label="Следующий релиз" title="Следующий (→)">›</button>
                    <button type="button" class="gd-tool" data-act="close" aria-label="Закрыть">✕</button>
                </div>
            </div>
        </div>

        <div class="gd-sec mt-5" id="md-tracks">${tracksInner(i)}</div>

        <div class="gd-sec mt-5" id="md-phys">${physInner(i)}</div>

        <div class="gd-sec mt-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p class="gd-sec-title mb-0">Заметки и личное мнение</p>
                <span id="md-saved" class="text-[11px] text-gray-500"></span>
            </div>
            <textarea id="md-note" class="gd-input gd-note" placeholder="Впечатления, особенности диска и издания, что понравилось и что нет…">${esc(i.note || '')}</textarea>
            <div class="flex flex-wrap gap-2 mt-2">
                <button type="button" class="gd-tool" data-act="tpl" data-v="💬 Впечатления:\n">＋ Впечатления</button>
                <button type="button" class="gd-tool" data-act="tpl" data-v="💿 Об издании:\nЛейбл: \nНомер по каталогу: \nСтрана / год прессинга: \n">＋ Об издании</button>
            </div>
        </div>

        <div class="gd-sec mt-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="gd-sec-title mb-0">Фото (${photos.length}/${MAX_PHOTOS})${kb ? ` · ~${kb} КБ` : ''}
                    ${lastPhoto && lastPhoto.key === key && lastPhoto.id === i.id ? '<button type="button" class="gd-tool ml-2 normal-case tracking-normal" data-act="undophoto">↩ Вернуть фото</button>' : ''}</p>
                <label class="text-xs text-gray-400 flex items-center gap-2">Что на фото:
                    <select id="md-photo-label" class="bg-[#0d0d14] text-white text-xs p-2 rounded-lg border border-white/10">${PHOTO_LABELS.map(l => `<option>${esc(l)}</option>`).join('')}</select>
                </label>
            </div>
            <div class="gd-photos">
                ${photos.map((p, idx) => `
                    <figure class="gd-photo" data-act="zoom" data-idx="${idx}">
                        <img src="${esc(imgSrc(p.src))}" alt="${esc(p.label || 'Фото')}" loading="lazy">
                        <figcaption class="gd-photo-cap">${esc(p.label || 'Фото')}</figcaption>
                        <div class="gd-photo-act">
                            <button type="button" data-act="cover" data-idx="${idx}" title="Сделать обложкой" aria-label="Сделать обложкой">🖼️</button>
                            <button type="button" data-act="delphoto" data-idx="${idx}" title="Удалить фото" aria-label="Удалить фото">🗑</button>
                        </div>
                    </figure>`).join('')}
                ${photos.length < MAX_PHOTOS ? '<button type="button" class="gd-photo-add" data-act="addphoto"><span aria-hidden="true">📷</span><span>Добавить фото</span></button>' : ''}
            </div>
            <p class="text-[11px] text-gray-500 mt-2">Фото сжимаются и хранятся в памяти браузера вместе с коллекцией — попадут и в бэкап (.json).</p>
        </div>`;
    }

    function renderDetail() {
        const item = current();
        if (!item) { detail.classList.add('hidden'); return; }
        flushNote();
        const sc = detail.firstElementChild; const top = sc ? sc.scrollTop : 0;
        body.innerHTML = detailHTML(item, cur.key);
        if (sc) sc.scrollTop = top;
    }

    /** соседние релизы — в том порядке, в каком карточки стоят в сетке (с учётом поиска и сортировки) */
    function go(dir) {
        if (!cur) return;
        flushNote();
        const gid = cur.key === 'cds' ? 'cd-grid' : 'vinyl-grid';
        let ids = [...new Set([...document.querySelectorAll(`#${gid} [data-mid]`)].map(c => Number(c.dataset.mid)))];
        if (!ids.includes(cur.id)) ids = (data[cur.key] || []).map(x => x.id);
        if (ids.length < 2) return;
        const next = ids[(ids.indexOf(cur.id) + dir + ids.length) % ids.length];
        openDetail(cur.key, next);
        if (detail.firstElementChild) detail.firstElementChild.scrollTop = 0;
    }
    document.addEventListener('keydown', e => {
        if (detail.classList.contains('hidden') || !lightbox.classList.contains('hidden')) return;
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
        const t = e.target;
        if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
        const sh = document.getElementById('share-card-modal');
        if (sh && !sh.classList.contains('hidden')) return;
        e.preventDefault();
        go(e.key === 'ArrowLeft' ? -1 : 1);
    });

    function openDetail(key, id) {
        if (!KEYS.includes(key) || !find(key, id)) return;
        if (!cur || cur.key !== key || cur.id !== Number(id)) { trFilter = 'all'; trBulk = false; trOpen = false; physOpen = false; }
        cur = { key, id: Number(id) };
        renderDetail();
        detail.classList.remove('hidden');
    }
    window.openMusicDetail = openDetail;

    function flushNote() {
        clearTimeout(noteTimer);
        const item = current();
        if (!dirty || !item) { dirty = false; return; }
        const ta = $('md-note');
        if (ta) item.note = ta.value;
        dirty = false;
        persistData();
        const flag = $('md-saved');
        if (flag) flag.textContent = 'Сохранено ✓';
    }

    body.addEventListener('input', e => {
        if (e.target.id === 'tr-bulk') {
            const info = $('tr-bulk-info'), ps = parseTracks(e.target.value);
            const n = ps.filter(t => !t.sep).length, m = ps.length - n;
            if (info) info.textContent = n ? `Распознано: ${n} треков${m ? `, секций: ${m}` : ''}` : '';
            return;
        }
        if (e.target.id !== 'md-note') return;
        dirty = true;
        const flag = $('md-saved');
        if (flag) flag.textContent = 'Сохраняю…';
        clearTimeout(noteTimer);
        noteTimer = setTimeout(flushNote, 600);
    });

    /* ---------- Трек-лист и «Об издании»: правка полей и Enter ---------- */
    body.addEventListener('change', e => {
        const item = current(), el = e.target;
        if (!item) return;
        if (el.dataset.tf) {
            const t = tracksOf(item).find(x => x.id === el.dataset.tid);
            if (!t) return;
            if (el.dataset.tf === 't') {
                const v = el.value.trim().slice(0, t.sep ? 80 : 120);
                if (v) t.t = v; else el.value = t.t;
            } else {
                const v = el.value.trim();
                t.d = DUR_RE.test(v) ? v : '';
                el.value = t.d;
                const st = $('tr-stats'); if (st) st.innerHTML = statsHTML(tracksOf(item));
            }
            persistData();
        } else if (el.dataset.ph) {
            if (!item.phys || typeof item.phys !== 'object') item.phys = {};
            if (el.type === 'checkbox') { item.phys[el.dataset.ph] = el.checked; el.closest('label')?.classList.toggle('is-on', el.checked); }
            else item.phys[el.dataset.ph] = el.value.trim().slice(0, 60);
            persistData();
        }
    });
    body.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.id === 'tr-new') { e.preventDefault(); addTrackFromInput(); }
        else if (e.key === 'Enter' && e.target.dataset && e.target.dataset.tf) e.target.blur();
    });

    function addTrackFromInput() {
        const item = current(), inp = $('tr-new');
        if (!item || !inp) return;
        addParsed(parseTracks(inp.value));
    }

    /** добавить в конец разобранные треки/секции (из поля ввода, из вставки или из панели «списком») */
    function addParsed(parsed) {
        const item = current();
        if (!item) return;
        if (!parsed.length) { $('tr-new')?.focus(); return; }
        const list = tracksOf(item);
        if (list.length >= MAX_TRACKS) { showToast(`Максимум ${MAX_TRACKS} треков на релиз`, 'error'); return; }
        item.tracks = [...list, ...parsed].slice(0, MAX_TRACKS);
        trOpen = true;
        persistData(); refreshTracks();
        if (parsed.length > 1) showToast(`Добавлено треков: ${parsed.filter(t => !t.sep).length} 🎵`, 'success');
        $('tr-new')?.focus();
    }

    /* вставка многострочного списка прямо в поле «Название трека» — раньше переносы строк терялись и всё слипалось в один трек */
    body.addEventListener('paste', e => {
        if (e.target.id !== 'tr-new') return;
        const txt = ((e.clipboardData || window.clipboardData)?.getData('text')) || '';
        if (!/\r?\n/.test(txt.trim())) return;
        e.preventDefault();
        addParsed(parseTracks(txt));
    });

    onHidden(detail, () => {
        const wasOpen = cur != null;
        flushNote();
        cur = null;
        if (wasOpen) updateUI();
    });
    window.addEventListener('pagehide', flushNote);

    async function addPhotos(files) {
        const item = current();
        if (!item) return;
        flushNote();
        const list = [...files].filter(f => f.type.startsWith('image/'));
        const room = MAX_PHOTOS - photosOf(item).length;
        if (!list.length) return;
        if (room <= 0) { showToast(`Максимум ${MAX_PHOTOS} фото на релиз`, 'error'); return; }
        const label = $('md-photo-label')?.value || 'Фото';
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
        else if (added) showToast(`Фото добавлено: ${added} 📷`, 'success');
        renderDetail();
    }
    fileInput.addEventListener('change', () => { addPhotos(fileInput.files); fileInput.value = ''; });

    detail.addEventListener('click', async e => {
        const act = e.target.closest('[data-act]');
        const item = current();
        if (!act || !item) return;
        const v = act.dataset.v;
        const idx = Number(act.dataset.idx);
        switch (act.dataset.act) {
            case 'close': detail.classList.add('hidden'); break;
            case 'edit': {
                const k = cur.key, id = item.id;
                pendingReopen = { key: k, id };
                detail.classList.add('hidden');
                openModal(k, id);
                break;
            }
            case 'del': {
                // без подтверждения: ошибочное удаление можно вернуть кнопкой «↩ Вернуть» внизу экрана
                const k = cur.key, id = item.id;
                dirty = false;
                detail.classList.add('hidden');
                data[k] = (data[k] || []).filter(x => x.id !== id);
                save();
                break;
            }
            case 'rate':
                item.rating = item.rating === Number(v) ? 0 : Number(v);
                commit(); renderDetail(); break;
            case 'tpl': {
                const ta = $('md-note');
                if (!ta) break;
                ta.value = ta.value.trim() ? `${ta.value.replace(/\s+$/, '')}\n\n${v}` : v;
                ta.focus();
                ta.setSelectionRange(ta.value.length, ta.value.length);
                ta.dispatchEvent(new Event('input', { bubbles: true }));
                break;
            }
            /* ----- трек-лист ----- */
            case 'trrate': case 'trfav': case 'trdel': case 'trup': case 'trdn': {
                const list = [...tracksOf(item)];
                const k = list.findIndex(x => x.id === act.dataset.tid);
                if (k < 0) break;
                const t = list[k], a = act.dataset.act;
                if (a === 'trrate') t.r = t.r === Number(v) ? 0 : Number(v);
                else if (a === 'trfav') t.f = !t.f;
                else if (a === 'trdel') { lastTrack = { key: cur.key, id: item.id, track: t, idx: k }; list.splice(k, 1); trOpen = true; }
                else {
                    const to = a === 'trup' ? k - 1 : k + 1;
                    if (to < 0 || to >= list.length) break;
                    [list[k], list[to]] = [list[to], list[k]];
                }
                item.tracks = list;
                persistData(); refreshTracks();
                break;
            }
            case 'trundo': {
                if (!lastTrack || lastTrack.key !== cur.key || lastTrack.id !== item.id) break;
                const list = [...tracksOf(item)];
                if (list.length >= MAX_TRACKS) break;
                list.splice(Math.min(lastTrack.idx, list.length), 0, lastTrack.track);
                item.tracks = list; lastTrack = null;
                persistData(); refreshTracks();
                break;
            }
            case 'tradd': addTrackFromInput(); break;
            case 'trsep': {
                const list = tracksOf(item);
                if (list.length >= MAX_TRACKS) break;
                const n = list.filter(x => x.sep).length;
                item.tracks = [...list, { id: newTid(), sep: true, t: n ? `Секция ${n + 1}` : 'Сторона A' }];
                persistData(); refreshTracks();
                break;
            }
            case 'trbulk': trBulk = !trBulk; refreshTracks(); if (trBulk) $('tr-bulk')?.focus(); break;
            case 'trbulkgo': {
                const parsed = parseTracks($('tr-bulk')?.value);
                if (!parsed.length) { showToast('Нечего добавлять — вставь список треков', 'error'); break; }
                if (v === 'replace') {
                    // оценки и ♥ у треков с тем же названием сохраняем
                    const old = new Map(tracksOf(item).filter(x => !x.sep).map(x => [x.t.toLowerCase(), x]));
                    parsed.forEach(t => { const o = !t.sep && old.get(t.t.toLowerCase()); if (o) { t.r = o.r || 0; t.f = !!o.f; if (!t.d) t.d = o.d || ''; } });
                    item.tracks = parsed.slice(0, MAX_TRACKS);
                } else item.tracks = [...tracksOf(item), ...parsed].slice(0, MAX_TRACKS);
                trBulk = false; trOpen = true;
                persistData(); refreshTracks();
                showToast(`Треков в списке: ${tracksOf(item).filter(x => !x.sep).length} 🎵`, 'success');
                break;
            }
            case 'trimport': {
                const imp = extractNoteTracks(item.note);
                if (!imp) break;
                item.tracks = imp.tracks.slice(0, MAX_TRACKS);
                item.note = imp.rest;
                const ta = $('md-note'); if (ta) ta.value = imp.rest;
                dirty = false; clearTimeout(noteTimer);
                trOpen = true; persistData(); refreshTracks();
                showToast(`Перенёс треков из заметок: ${imp.tracks.filter(x => !x.sep).length} 🎵`, 'success');
                break;
            }
            case 'trflt': trFilter = v; refreshTracks(); break;
            case 'trtoggle': {
                // без перерисовки: меняем класс на месте — работает плавная анимация высоты
                if (act.getAttribute('aria-disabled') === 'true') break;
                trOpen = !trOpen;
                const b = $('tr-body');
                act.setAttribute('aria-expanded', String(trOpen));
                if (b) { b.classList.toggle('is-open', trOpen); if (trOpen) b.removeAttribute('inert'); else b.setAttribute('inert', ''); }
                break;
            }
            case 'nav': go(Number(v)); break;
            case 'physedit': physOpen = !physOpen; refreshPhys(); break;
            case 'addphoto': fileInput.click(); break;
            case 'zoom':
                if (!e.target.closest('.gd-photo-act')) openLightbox(cur.key, item.id, idx);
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
                e.stopPropagation();
                const removed = photosOf(item)[idx];
                if (!removed) break;
                lastPhoto = { key: cur.key, id: item.id, photo: removed, idx };
                item.photos = photosOf(item).filter((_, k) => k !== idx);
                commit(); renderDetail();
                break;
            }
            case 'undophoto': {
                if (!lastPhoto || lastPhoto.key !== cur.key || lastPhoto.id !== item.id) break;
                const list = [...photosOf(item)];
                if (list.length >= MAX_PHOTOS) { showToast(`Максимум ${MAX_PHOTOS} фото на релиз`, 'error'); break; }
                list.splice(Math.min(lastPhoto.idx, list.length), 0, lastPhoto.photo);
                item.photos = list;
                lastPhoto = null;
                commit(); renderDetail();
                break;
            }
        }
    });

    /* =====================================================
       Лайтбокс
       ===================================================== */
    const lightbox = document.createElement('div');
    lightbox.id = 'music-lightbox-modal';
    lightbox.className = 'hidden fixed inset-0 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center z-[60] p-4 gap-3';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Просмотр фото');
    lightbox.innerHTML = `
        <img id="ml-img" class="gl-img" alt="">
        <p id="ml-cap" class="text-sm text-gray-300 font-bold text-center"></p>
        <button type="button" id="ml-prev" class="gl-nav" style="left:16px" aria-label="Предыдущее">‹</button>
        <button type="button" id="ml-next" class="gl-nav" style="right:16px" aria-label="Следующее">›</button>
        <button type="button" id="ml-close" class="absolute top-4 right-4 gd-tool" aria-label="Закрыть">✕</button>`;
    document.body.appendChild(lightbox);

    const lb = { key: null, id: null, idx: 0 };
    function renderLightbox() {
        const photos = photosOf(find(lb.key, lb.id));
        if (!photos.length) { lightbox.classList.add('hidden'); return; }
        lb.idx = (lb.idx + photos.length) % photos.length;
        const p = photos[lb.idx];
        $('ml-img').src = imgSrc(p.src);
        $('ml-img').alt = p.label || 'Фото';
        $('ml-cap').textContent = `${p.label || 'Фото'} · ${lb.idx + 1} / ${photos.length}`;
        const multi = photos.length > 1;
        $('ml-prev').classList.toggle('hidden', !multi);
        $('ml-next').classList.toggle('hidden', !multi);
    }
    function openLightbox(key, id, idx) {
        lb.key = key; lb.id = id; lb.idx = idx || 0;
        renderLightbox();
        lightbox.classList.remove('hidden');
    }
    $('ml-prev').onclick = () => { lb.idx--; renderLightbox(); };
    $('ml-next').onclick = () => { lb.idx++; renderLightbox(); };
    $('ml-close').onclick = () => lightbox.classList.add('hidden');
    onHidden(lightbox, () => { $('ml-img').removeAttribute('src'); });
    document.addEventListener('keydown', e => {
        if (lightbox.classList.contains('hidden')) return;
        if (e.key === 'ArrowLeft') { lb.idx--; renderLightbox(); }
        else if (e.key === 'ArrowRight') { lb.idx++; renderLightbox(); }
    });

    /* =====================================================
       Подключение: клик по карточке, возврат после редактирования, поиск Ctrl+K
       ===================================================== */
    ['cd-grid', 'vinyl-grid'].forEach(gid => {
        $(gid)?.addEventListener('click', e => {
            if (e.target.closest('button, a, input, select, textarea')) return;
            const card = e.target.closest('[data-mid]');
            if (card) openDetail(card.dataset.mkey, card.dataset.mid);
        });
    });

    const saveItemBase = window.saveItem;
    window.saveItem = async (...args) => {
        const key = $('edit-type').value;
        const id = Number($('edit-id').value) || null;
        const re = pendingReopen && pendingReopen.key === key && pendingReopen.id === id ? pendingReopen : null;
        await saveItemBase(...args);
        // форма закрылась — сохранение прошло, возвращаемся на страницу релиза
        if (re && $('modal').classList.contains('hidden')) {
            pendingReopen = null;
            openDetail(re.key, re.id);
        }
    };

    if (typeof jumpToItem === 'function') {
        const jumpBase = jumpToItem;
        jumpToItem = function (sec, item) {
            if (KEYS.includes(sec.key)) { showPage(sec.page); openDetail(sec.key, item.id); return; }
            jumpBase(sec, item);
        };
    }

    updateUI();
})();

/* =========================================================
   «Поделиться»: красивая карточка для истории (1080×1920) из обложки, названия и оценки.
   Кнопка есть на странице релиза и на странице игры (data-act="share" data-k="cds|vinyls|games" data-id).
   ========================================================= */
(() => {
    const W = 1080, H = 1920;
    const $ = id => document.getElementById(id);
    const FONT_D = "'Unbounded', 'Inter', system-ui, sans-serif";
    const FONT_U = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
    const safeImg = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : safeUrl(v); };
    const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });

    function rrect(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }
    /* картинка «cover»: заполняет прямоугольник без искажений */
    function drawCover(c, im, x, y, w, h) {
        const s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s;
        c.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }
    /* перенос по словам; false во втором значении — не поместилось в maxLines */
    function wrap(c, text, maxW, maxLines) {
        const words = String(text).split(/\s+/).filter(Boolean), lines = [];
        let line = '';
        for (const w of words) {
            const t = line ? line + ' ' + w : w;
            if (c.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; }
        }
        if (line) lines.push(line);
        if (lines.length <= maxLines) return { lines, ok: true };
        const cut = lines.slice(0, maxLines);
        let last = cut[maxLines - 1];
        while (last.length > 1 && c.measureText(last + '…').width > maxW) last = last.slice(0, -1);
        cut[maxLines - 1] = last.replace(/[\s.,;:–-]+$/, '') + '…';
        return { lines: cut, ok: false };
    }

    async function build(o) {
        try { await Promise.all([`800 80px Unbounded`, `700 46px Inter`].map(f => document.fonts.load(f, 'Аa').catch(() => {}))); } catch (_) {}
        let cover = null;
        if (o.img) { try { cover = await load(o.img); } catch (_) {} }
        const rgb = (getComputedStyle(document.body).getPropertyValue('--theme-rgb') || '139, 92, 246').trim();

        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const c = cv.getContext('2d');
        c.imageSmoothingQuality = 'high';

        /* фон: размытая обложка (уменьшаем и растягиваем — работает и там, где нет ctx.filter) */
        c.fillStyle = '#05050a'; c.fillRect(0, 0, W, H);
        if (cover) {
            let tiny = document.createElement('canvas'); tiny.width = 18; tiny.height = 32;
            tiny.getContext('2d').drawImage(cover, 0, 0, 18, 32);        // грубо — зато вся картинка превращается в мягкие цветовые пятна
            const mid = document.createElement('canvas'); mid.width = 90; mid.height = 160;
            const mc = mid.getContext('2d'); mc.imageSmoothingQuality = 'high'; mc.drawImage(tiny, 0, 0, 90, 160);
            c.drawImage(mid, 0, 0, W, H);
        } else {
            const g = c.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, `rgba(${rgb}, 0.55)`); g.addColorStop(1, 'rgba(6, 182, 212, 0.35)');
            c.fillStyle = g; c.fillRect(0, 0, W, H);
        }
        const shade = c.createLinearGradient(0, 0, 0, H);
        shade.addColorStop(0, 'rgba(3,3,7,0.55)'); shade.addColorStop(0.5, 'rgba(3,3,7,0.62)'); shade.addColorStop(1, 'rgba(3,3,7,0.9)');
        c.fillStyle = shade; c.fillRect(0, 0, W, H);
        const glow = c.createRadialGradient(W / 2, 700, 80, W / 2, 700, 760);
        glow.addColorStop(0, `rgba(${rgb}, 0.28)`); glow.addColorStop(1, `rgba(${rgb}, 0)`);
        c.fillStyle = glow; c.fillRect(0, 0, W, H);

        /* обложка */
        /* у игры с данными обложка меньше — внизу нужно место для статов и дополнений */
        const rich = !!(o.stats && o.stats.length);
        const tk = !rich && !!(o.tracks && o.tracks.length);   // у релиза есть оценённые треки → компактная обложка + список лучших
        const compact = rich || tk;
        const roomy = rich && !(o.dlcs && o.dlcs.length);   // без дополнений места больше — обложка крупнее
        const S = rich ? (roomy ? 640 : 500) : tk ? 560 : 840, cx = (W - S) / 2, cy = rich ? (roomy ? 150 : 110) : tk ? 120 : 250;
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 90; c.shadowOffsetY = 36;
        rrect(c, cx, cy, S, S, 44); c.fillStyle = '#0d0d14'; c.fill();
        c.restore();
        c.save(); rrect(c, cx, cy, S, S, 44); c.clip();
        if (cover) drawCover(c, cover, cx, cy, S, S);
        else {
            const g = c.createLinearGradient(cx, cy, cx + S, cy + S);
            g.addColorStop(0, `rgba(${rgb}, 0.6)`); g.addColorStop(1, 'rgba(6, 182, 212, 0.4)');
            c.fillStyle = g; c.fillRect(cx, cy, S, S);
            c.font = `300px ${FONT_U}`; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillStyle = '#fff'; c.fillText(o.icon, W / 2, cy + S / 2 + 10);
        }
        c.restore();
        rrect(c, cx, cy, S, S, 44); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.18)'; c.stroke();

        /* значок формата / платформы */
        c.textBaseline = 'alphabetic'; c.textAlign = 'center';
        let y = cy + S + (compact ? 76 : 84);
        c.font = `800 38px ${FONT_U}`;
        const badge = `${o.icon}  ${o.badge}`;
        const bw = Math.min(W - 160, c.measureText(badge).width + 64);
        rrect(c, (W - bw) / 2, y - 44, bw, 66, 33);
        c.fillStyle = `rgba(${rgb}, 0.28)`; c.fill(); c.lineWidth = 2; c.strokeStyle = `rgba(${rgb}, 0.8)`; c.stroke();
        c.fillStyle = '#fff'; c.fillText(badge, W / 2, y);

        /* название (подбираем размер, чтобы влезло в 3 строки) */
        y += compact ? 104 : 120;
        let size = compact ? 66 : 82, res;
        for (const s of (compact ? [66, 58, 50, 44] : [82, 70, 60, 50])) {
            size = s; c.font = `800 ${s}px ${FONT_D}`;
            res = wrap(c, o.title, 900, rich ? 2 : 3);
            if (res.ok) break;
        }
        c.fillStyle = '#fff';
        res.lines.forEach((ln, i) => c.fillText(ln, W / 2, y + i * size * 1.18));
        y += (res.lines.length - 1) * size * 1.18;

        if (o.sub) {
            y += 76; c.font = `700 48px ${FONT_U}`; c.fillStyle = '#c4b5fd';
            const r2 = wrap(c, o.sub, 900, 1); c.fillText(r2.lines[0], W / 2, y);
        }
        if (o.meta) {
            y += compact ? 52 : 56; c.font = `500 ${compact ? 32 : 34}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.55)';
            const r3 = wrap(c, o.meta, 900, 1); c.fillText(r3.lines[0], W / 2, y);
        }

        /* оценка */
        const rating = Math.max(0, Math.min(5, Number(o.rating) || 0));
        if (rating) {
            const fs = compact ? 64 : 92, step = compact ? 78 : 112;
            const sy = compact ? y + 92 : Math.max(y + 130, 1690);
            c.font = `900 ${fs}px ${FONT_U}`; c.textAlign = 'left';
            const x0 = (W - step * 5) / 2 + (compact ? 6 : 8);
            for (let i = 0; i < 5; i++) {
                c.fillStyle = i < rating ? '#facc15' : 'rgba(255,255,255,0.2)';
                if (i < rating) { c.shadowColor = 'rgba(250,204,21,0.55)'; c.shadowBlur = compact ? 18 : 26; }
                c.fillText('★', x0 + i * step, sy);
                c.shadowBlur = 0; c.shadowColor = 'transparent';
            }
            c.textAlign = 'center';
            y = sy;
        }

        /* лучшие треки (только у CD / винила): оценённые и любимые */
        if (tk) {
            const rowH = 64, rowGap = 10, foot = H - 125;
            let dy = y + (rating ? 80 : 70);
            c.textAlign = 'left'; c.font = `800 26px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.6)';
            c.fillText('🎵 ЛУЧШИЕ ТРЕКИ', 90, dy); dy += 24;
            const fit = Math.max(1, Math.floor((foot - dy + rowGap) / (rowH + rowGap)));
            o.tracks.slice(0, Math.min(fit, 5)).forEach((t, k) => {
                rrect(c, 90, dy, 900, rowH, 20);
                c.fillStyle = t.r >= 4 ? 'rgba(250,204,21,0.09)' : 'rgba(255,255,255,0.06)'; c.fill();
                c.lineWidth = 2; c.strokeStyle = t.r >= 4 ? 'rgba(250,204,21,0.35)' : 'rgba(255,255,255,0.12)'; c.stroke();
                c.textAlign = 'left'; c.font = `900 28px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.35)';
                c.fillText(String(k + 1), 118, dy + 43);
                let rx = 990 - 24; c.textAlign = 'right'; c.font = `900 30px ${FONT_U}`;
                if (t.r) { const st = '★ ' + t.r; c.fillStyle = '#facc15'; c.fillText(st, rx, dy + 43); rx -= c.measureText(st).width + 22; }
                if (t.f) { c.fillStyle = '#f472b6'; c.fillText('♥', rx, dy + 43); rx -= 52; }
                c.textAlign = 'left'; c.font = `700 30px ${FONT_U}`; c.fillStyle = '#fff';
                c.fillText(wrap(c, t.t, rx - 164, 1).lines[0], 164, dy + 43);
                dy += rowH + rowGap;
            });
            c.textAlign = 'center';
        }

        /* плитки со статами + дополнения (только у игр) */
        if (rich) {
            c.textAlign = 'left';
            const gap = 24, tw = Math.floor((900 - gap * 2) / 3), th = 158;
            const rows = Math.ceil(o.stats.length / 3);
            let ty = y + 50;
            o.stats.forEach((t, i) => {
                const r = Math.floor(i / 3), inRow = Math.min(3, o.stats.length - r * 3);
                const x = (W - (tw * inRow + gap * (inRow - 1))) / 2 + (i % 3) * (tw + gap), yy = ty + r * (th + gap);
                rrect(c, x, yy, tw, th, 28);
                c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
                c.lineWidth = 2; c.strokeStyle = t.accent ? `rgba(${t.accent}, 0.55)` : 'rgba(255,255,255,0.14)'; c.stroke();
                c.font = `800 21px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.5)';
                c.fillText(String(t.label).toUpperCase(), x + 24, yy + 40, tw - 40);
                let fs = 46; c.font = `900 ${fs}px ${FONT_U}`;
                while (fs > 26 && c.measureText(t.value).width > tw - 44) { fs -= 2; c.font = `900 ${fs}px ${FONT_U}`; }
                c.fillStyle = t.color || '#fff';
                c.fillText(t.value, x + 24, yy + 96, tw - 40);
                if (t.sub) {
                    c.font = `600 22px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.45)';
                    c.fillText(wrap(c, t.sub, tw - 44, 1).lines[0], x + 24, yy + 134);
                }
            });
            y = ty + rows * th + (rows - 1) * gap;

            const dl = o.dlcs || [];
            if (dl.length) {
                const foot = H - 125, rowH = 54, rowGap = 8;
                let dy = y + 56;
                c.font = `800 26px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.6)';
                c.fillText(`🧩 ДОПОЛНЕНИЯ · ${o.dlcOwned}/${dl.length}`, 90, dy);
                dy += 22;
                let fit = Math.max(1, Math.floor((foot - dy + rowGap) / (rowH + rowGap)));
                const show = dl.length > fit ? fit - 1 : dl.length;     // последний слот — «ещё N»
                dl.slice(0, Math.max(0, show)).forEach(d => {
                    rrect(c, 90, dy, 900, rowH, 18);
                    c.fillStyle = d.owned ? 'rgba(52,211,153,0.10)' : 'rgba(255,255,255,0.04)'; c.fill();
                    c.lineWidth = 2; c.strokeStyle = d.owned ? 'rgba(52,211,153,0.4)' : 'rgba(255,255,255,0.12)';
                    if (!d.owned) c.setLineDash([8, 8]);
                    c.stroke(); c.setLineDash([]);
                    c.font = `900 30px ${FONT_U}`; c.fillStyle = d.owned ? '#34d399' : 'rgba(255,255,255,0.35)';
                    c.textAlign = 'left'; c.fillText(d.owned ? '✓' : '○', 114, dy + 37);
                    c.font = `700 28px ${FONT_U}`; c.fillStyle = d.owned ? '#fff' : 'rgba(255,255,255,0.6)';
                    let right = d.tag || '';
                    c.font = `800 22px ${FONT_U}`;
                    const rw = right ? c.measureText(right).width : 0;
                    c.font = `700 28px ${FONT_U}`;
                    c.fillText(wrap(c, d.title, 900 - 90 - rw - 40, 1).lines[0], 164, dy + 37);
                    if (right) {
                        c.font = `800 22px ${FONT_U}`; c.textAlign = 'right';
                        c.fillStyle = d.done ? '#facc15' : 'rgba(255,255,255,0.5)';
                        c.fillText(right, 990 - 24, dy + 36);
                        c.textAlign = 'left';
                    }
                    dy += rowH + rowGap;
                });
                if (show < dl.length) {
                    c.font = `700 24px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.5)'; c.textAlign = 'center';
                    c.fillText(`+ ещё ${dl.length - Math.max(0, show)}`, W / 2, dy + 34);
                }
            }
            c.textAlign = 'center';
        }

        /* подпись: ник из настроек (если не задан — название сайта) */
        const nick = String(data.name || '').trim() || 'MIRVEL HUB';
        let nfs = 30; c.textAlign = 'center';
        try { c.letterSpacing = '4px'; } catch (_) {}
        c.font = `800 ${nfs}px ${FONT_D}`;
        while (nfs > 18 && c.measureText(nick).width > 820) { nfs -= 2; c.font = `800 ${nfs}px ${FONT_D}`; }
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.fillText(nick, W / 2 + 2, H - 70);
        try { c.letterSpacing = '0px'; } catch (_) {}
        return cv;
    }

    /* ---------- Окно предпросмотра ---------- */
    let modal = null, url = null, blob = null, fileName = 'card.png';
    function ensureModal() {
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'share-card-modal';
        modal.className = 'hidden fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[70] p-4';
        modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
            <div class="glass no-hover w-full max-w-sm rounded-3xl p-5 space-y-3 max-h-[96vh] overflow-y-auto">
                <h3 class="text-lg font-black">Карточка для истории</h3>
                <img id="share-card-img" alt="Карточка для истории" class="w-full rounded-2xl border border-white/10" style="max-height:62vh; object-fit:contain; background:#05050a">
                <div class="flex gap-2">
                    <button type="button" id="share-card-save" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">⬇ Скачать PNG</button>
                    <button type="button" id="share-card-send" class="hidden flex-1 bg-white/10 hover:bg-white/15 py-3 rounded-xl font-bold">📤 Поделиться</button>
                </div>
                <button type="button" class="w-full text-gray-400 hover:text-white text-sm py-1" onclick="closeModal('share-card-modal')">Закрыть</button>
            </div>`;
        document.body.appendChild(modal);
        $('share-card-save').onclick = () => {
            if (!blob) return;
            const a = document.createElement('a'); a.href = url; a.download = fileName;
            document.body.appendChild(a); a.click(); a.remove();
        };
        $('share-card-send').onclick = async () => {
            if (!blob) return;
            try { await navigator.share({ files: [new File([blob], fileName, { type: 'image/png' })] }); }
            catch (e) { if (e && e.name !== 'AbortError') showToast('Не удалось поделиться — скачайте картинку', 'error'); }
        };
        new MutationObserver(() => {
            if (modal.classList.contains('hidden') && url) { URL.revokeObjectURL(url); url = null; blob = null; $('share-card-img').removeAttribute('src'); }
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });
        return modal;
    }

    /* ---------- статы и дополнения игры для карточки ---------- */
    const G_STATUS = {
        backlog: ['🗓️', 'В планах'], playing: ['▶', 'В процессе'], unfinished: ['⏸', 'Недопройдено'], completed: ['✔', 'Пройдено'], online: ['🌐', 'Онлайн-игра'],
        sandbox: ['🏖', 'Песочница'], dropped: ['⏸', 'Заброшено'], skipped: ['💤', 'Не в планах'], app: ['🧩', 'Приложение']
    };
    const DLC_TYPE = { dlc: 'Дополнение', story: 'Сюжетное', pass: 'Пропуск', cosmetic: 'Косметика', ost: 'Саундтрек', other: 'Другое' };
    const hrsTxt = h => `${Math.round((Number(h) || 0) * 10) / 10} ч`;
    const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
    const dayDiff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

    function gameCardData(g) {
        const stats = [];
        const hrs = Number(g.hours) || 0;
        const all = window.mhGameTotalHours ? Number(window.mhGameTotalHours(g)) || hrs : hrs;
        if (all > 0) stats.push({ label: 'Часов в игре', value: hrsTxt(all), sub: all > hrs && hrs > 0 ? `эта версия: ${hrsTxt(hrs)}` : '', accent: '139, 92, 246' });

        const st = G_STATUS[g.status];
        if (st) stats.push({ label: 'Статус', value: `${st[0]} ${st[1]}`, color: g.status === 'completed' ? '#86efac' : '#fff' });

        const tTotal = Number(g.trophyTotal) || 0, tDone = Number(g.trophyDone) || 0;
        const tFull = g.trophy === 'full' || (tTotal > 0 && tDone >= tTotal);
        if (g.trophy) {
            const fam = ((window.mhGamePlat?.PLATFORMS || []).find(p => p[0] === g.platform) || [])[2];
            stats.push({
                label: fam === 'ps' ? 'Трофеи' : 'Достижения',
                value: tFull ? (fam === 'ps' ? '🏆 Платина' : '🏆 100%') : tTotal ? `${Math.min(100, Math.round(tDone / tTotal * 100))}%` : String(tDone),
                sub: tTotal ? `${Math.min(tDone, tTotal)} из ${tTotal}` : '', color: tFull ? '#facc15' : '#fff', accent: tFull ? '250, 204, 21' : ''
            });
        }

        const dlcs = (Array.isArray(g.dlcs) ? g.dlcs : []).filter(d => d && d.title)
            .map(d => {
                const done = d.status === 'completed' || !!d.done;
                const play = d.type === 'story' || d.type === 'dlc';
                return { title: String(d.title), owned: !!d.owned, done: done && !!d.owned, tag: done && d.owned ? '✔ Пройдено' : (DLC_TYPE[d.type] || '') , play };
            })
            .sort((a, b) => (b.owned - a.owned) || (b.done - a.done));
        const dlcOwned = dlcs.filter(d => d.owned).length;
        if (dlcs.length) {
            const pl = dlcs.filter(d => d.owned && d.play), pd = pl.filter(d => d.done).length;
            stats.push({ label: 'Дополнения', value: `${dlcOwned} / ${dlcs.length}`, sub: pl.length ? `пройдено ${pd} из ${pl.length}` : 'есть / всего', accent: '52, 211, 153' });
        }

        if (g.finishedAt && dmy(g.finishedAt)) {
            const d = g.startedAt && g.startedAt !== g.finishedAt ? dayDiff(g.startedAt, g.finishedAt) : 0;
            stats.push({ label: 'Пройдено', value: dmy(g.finishedAt), sub: d > 0 ? `за ${d} дн.` : '' });
        } else if (g.startedAt && dmy(g.startedAt)) stats.push({ label: 'Начато', value: dmy(g.startedAt) });

        if (g.id && g.id > 1e12) {
            const days = Math.max(0, Math.floor((Date.now() - g.id) / 864e5));
            stats.push({ label: 'В коллекции', value: days < 1 ? 'сегодня' : days < 60 ? `${days} дн.` : `${Math.round(days / 30)} мес.`, sub: new Date(g.id).toLocaleDateString('ru-RU') });
        }
        stats.push({ label: 'Формат', value: g.digital ? '☁️ Цифра' : '💿 Диск', sub: [g.edition, g.hasOnline ? '🌐 онлайн' : '', g.coop ? '🤝 коп' : ''].filter(Boolean).join(' · ') });

        return { stats: stats.slice(0, 6), dlcs, dlcOwned };
    }

    /* оценённые или любимые треки: сначала любимые с высокой оценкой */
    function topTracks(it) {
        return (Array.isArray(it.tracks) ? it.tracks : []).filter(t => t && !t.sep && (t.r > 0 || t.f))
            .sort((a, b) => (b.r || 0) - (a.r || 0) || (b.f ? 1 : 0) - (a.f ? 1 : 0));
    }

    async function share(item, key) {
        if (!item) return;
        const isGame = key === 'games';
        const o = isGame
            ? { img: safeImg(item.img), icon: '🎮', badge: item.platform || 'Игра', title: item.title || 'Без названия', sub: '', meta: [item.year, item.developer, item.publisher].filter(Boolean).join(' • '), rating: item.rating, ...gameCardData(item) }
            : { img: safeImg(item.img), icon: key === 'cds' ? '💿' : '💽', badge: key === 'cds' ? 'CD' : 'VINYL', title: item.title || 'Без названия', sub: item.artist || '', meta: [item.year, item.label].filter(Boolean).join(' • '), rating: item.rating, tracks: topTracks(item) };
        try {
            showToast('Собираю карточку…');
            const cv = await build(o);
            const b = await new Promise(res => cv.toBlob(res, 'image/png'));
            if (!b) throw new Error('toBlob');
            ensureModal();
            if (url) URL.revokeObjectURL(url);
            blob = b; url = URL.createObjectURL(b);
            fileName = `${(o.sub ? o.sub + ' - ' : '') + o.title}`.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) + '.png';
            $('share-card-img').src = url;
            const canSend = !!(navigator.canShare && navigator.canShare({ files: [new File([b], 'x.png', { type: 'image/png' })] }));
            $('share-card-send').classList.toggle('hidden', !canSend);
            modal.classList.remove('hidden');
        } catch (e) {
            console.warn('[MIRVEL] share card:', e);
            showToast('Не удалось собрать карточку', 'error');
        }
    }
    window.shareCard = share;

    document.addEventListener('click', e => {
        const btn = e.target.closest?.('[data-act="share"]');
        if (!btn || !btn.closest('#music-detail-modal, #game-detail-modal')) return;
        const key = btn.dataset.k;
        share((data[key] || []).find(x => x.id === Number(btn.dataset.id)), key);
    });
})();
} catch (err) { console.error('[MIRVEL] 20-music-detail.js', err); }

;/* 21-optimize.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const MIN_LEN = 40000;                         // мельче ~30 КБ не трогаем
    const isImg = v => typeof v === 'string' && v.startsWith('data:image/') && v.length > MIN_LEN;

    /* все картинки в данных: [{ holder, key, preset }] */
    function collect() {
        const out = [];
        (function walk(node, parentKey) {
            if (Array.isArray(node)) { node.forEach((x, i) => walk(x, parentKey)); return; }
            if (!node || typeof node !== 'object') return;
            for (const k of Object.keys(node)) {
                const v = node[k];
                if (isImg(v)) out.push({ holder: node, key: k, preset: k === 'bannerImg' || k === 'imgBanner' ? 'banner' : (k === 'src' && (parentKey === 'photos' || parentKey === 'shots')) ? 'photo' : 'cover' });
                else if (v && typeof v === 'object') walk(v, k);
            }
        })(data, '');
        return out;
    }

    async function shrink(src, preset) {
        const blob = await (await fetch(src)).blob();
        return compressImage(blob, preset);
    }

    function overlay() {
        const o = document.createElement('div');
        o.id = 'optimize-overlay';
        o.className = 'fixed inset-0 bg-black/80 flex items-center justify-center z-[90] p-4';
        o.innerHTML = `<div class="glass no-hover w-full max-w-sm rounded-3xl p-6 space-y-3 text-center">
            <h3 class="text-lg font-black">🗜️ Сжимаю фото…</h3>
            <div class="meter"><div id="opt-bar" class="meter-fill" style="width:0%"></div></div>
            <p id="opt-text" class="text-xs text-gray-400">Не закрывайте вкладку</p></div>`;
        document.body.appendChild(o);
        return o;
    }

    async function optimizeAll() {
        const list = collect();
        if (!list.length) { showToast('Тяжёлых фото нет — сжимать нечего 👌'); return; }
        const before = list.reduce((n, r) => n + r.holder[r.key].length, 0);
        if (!(await mhConfirm(`Найдено фото: ${list.length} (≈ ${fmtBytes(before * 0.75)}).\n\nСначала скачается бэкап (.json), потом фото уменьшатся: обложки до 480 px, фото в галерее до 1100 px, баннер до 1280 px. Продолжить?`, { title: 'Сжать фото?', okText: 'Сжать' }))) return;
        try { exportData(); } catch (_) {}
        const o = overlay();
        let saved = 0, done = 0, failed = 0;
        for (const r of list) {
            try {
                const old = r.holder[r.key];
                const next = await shrink(old, r.preset);
                if (next.length < old.length * 0.9) { r.holder[r.key] = next; saved += old.length - next.length; }
            } catch (e) { failed++; }
            done++;
            $('opt-bar').style.width = `${Math.round(done / list.length * 100)}%`;
            $('opt-text').textContent = `${done} из ${list.length} · сэкономлено ${fmtBytes(saved * 0.75)}`;
            if (done % 3 === 0) await new Promise(r => setTimeout(r, 0));
        }
        o.remove();
        save();
        await window.MirvelStore?.flush?.();
        showToast(`Готово: освобождено <strong>${fmtBytes(saved * 0.75)}</strong>${failed ? ` (не удалось: ${failed})` : ''} ✨`, 'success');
    }
    window.optimizeAllPhotos = optimizeAll;

    /* ---------- Блок в «Настройках» ---------- */
    function build() {
        const anchor = $('last-backup-text')?.parentElement;
        if (!anchor || $('opt-box')) return;
        const box = document.createElement('div');
        box.id = 'opt-box';
        box.className = 'space-y-2 pt-1';
        box.innerHTML = `<p id="opt-mode" class="text-[11px]"></p>
            <p id="opt-info" class="text-[11px] text-gray-500"></p>
            <button type="button" id="opt-btn" class="w-full bg-white/5 border border-white/10 py-2.5 rounded-xl text-xs font-bold hover:bg-white/10 transition">🗜️ Сжать все фото</button>`;
        anchor.appendChild(box);
        $('opt-btn').onclick = optimizeAll;
    }

    function refresh() {
        build();
        if (!$('opt-box') || $('profile').classList.contains('hidden')) return;
        const S = window.MirvelStore;
        const mode = $('opt-mode');
        if (S && S.mode === 'idb') {
            mode.className = 'text-[11px] text-emerald-300';
            mode.textContent = '✅ Хранилище: IndexedDB (большой лимит)';
        } else {
            mode.className = 'text-[11px] text-amber-300';
            mode.textContent = S
                ? `⚠️ Запасной режим: localStorage, лимит ~5 МБ. Причина: ${S.fallbackReason || 'IndexedDB недоступна'}. Проверьте: не приватное ли окно, не запрещено ли хранение данных сайтов; лучше открывать хаб по https/http, а не файлом.`
                : '⚠️ 00-storage.js не загрузился — работает старый режим на 5 МБ. Нажмите Ctrl+F5 и проверьте, что файл лежит в папке js/.';
        }
        const imgs = collect();
        const bytes = imgs.reduce((n, r) => n + r.holder[r.key].length, 0);
        $('opt-info').textContent = imgs.length ? `Тяжёлых фото: ${imgs.length} (≈ ${fmtBytes(bytes * 0.75)})` : 'Тяжёлых фото нет';
    }

    const renderBase = renderAll;
    renderAll = function () { renderBase(); refresh(); };
    refresh();
})();
} catch (err) { console.error('[MIRVEL] 21-optimize.js', err); }

;/* 22-wishlist.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    // фон тега из inline-стиля → переменная --tc, дальше рисует wishlist.css
    function tint() {
        document.querySelectorAll('#filter-tags button, #available-tags-list button, #manage-tags-list span[style], #wishlist-grid .release-card span[style*="background-color"]').forEach(el => {
            const c = el.style.backgroundColor;
            if (!c) return;
            el.style.setProperty('--tc', c);
            el.style.backgroundColor = '';
            el.classList.add('wl-tag');
        });
    }
    $('hobby-budget-slider')?.closest('.glass')?.classList.add('wl-budget');
    const obs = new MutationObserver(tint);
    ['filter-tags', 'available-tags-list', 'manage-tags-list', 'wishlist-grid'].forEach(id => $(id) && obs.observe($(id), { childList: true }));
    tint();
})();
} catch (err) { console.error('[MIRVEL] 22-wishlist.js', err); }

;/* 23-sounds.js */
try {
(() => {
    const $ = id => document.getElementById(id);
    const MODAL_SEL = '[id="modal"], [id$="-modal"], #command-palette';
    const CARD_SEL = '.release-card, .release-container, .game-card, .ax-card, [data-gid]';
    const CLICK_SEL = 'button, a[href], [role="button"], summary, .opt-card, .gx-fam, .gx-plat';

    const isOn = () => data.uiSounds !== false;
    const style = () => (['needle', 'sleeve'].includes(data.uiSoundStyle) ? data.uiSoundStyle : 'both');
    const volume = () => { const v = Number(data.uiSoundVol); return Math.max(0, Math.min(100, Number.isFinite(v) ? v : 50)) / 100; };
    const level = () => Math.pow(volume(), 2) * 0.7;           // квадратичная шкала: у малых значений действительно тихо

    /* ---------- Синтез ---------- */
    let noise = null;
    function noiseBuf(ctx) {
        if (noise && noise.sampleRate === ctx.sampleRate) return noise;
        const len = Math.floor(ctx.sampleRate * 0.7), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        return (noise = b);
    }
    const rnd = (a, b) => a + Math.random() * (b - a);

    const voices = {
        /* щелчок иглы: короткий «поп» шума + мягкий низкий толчок */
        tick(ctx, out, L, t = ctx.currentTime) {
            const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx);
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(2600, 3800); bp.Q.value = 0.9;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.9 * L), t + 0.002);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
            src.connect(bp); bp.connect(g); g.connect(out);
            src.start(t, rnd(0, 0.4), 0.05);

            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.setValueAtTime(rnd(130, 170), t);
            o.frequency.exponentialRampToValueAtTime(55, t + 0.05);
            const g2 = ctx.createGain();
            g2.gain.setValueAtTime(0.0001, t);
            g2.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.32 * L), t + 0.004);
            g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
            o.connect(g2); g2.connect(out);
            o.start(t); o.stop(t + 0.1);
        },
        /* шелест бумажного конверта: шум с «дрожащей» огибающей */
        rustle(ctx, out, L, t = ctx.currentTime) {
            const dur = rnd(0.2, 0.26);
            const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx);
            const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(3800, 5200); bp.Q.value = 0.4;
            const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8000;
            const g = ctx.createGain(), P = Math.max(0.0002, 0.5 * L);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(P, t + 0.018);
            g.gain.exponentialRampToValueAtTime(P * 0.25, t + 0.06);
            g.gain.exponentialRampToValueAtTime(P * 0.85, t + 0.095);
            g.gain.exponentialRampToValueAtTime(P * 0.2, t + 0.14);
            g.gain.exponentialRampToValueAtTime(P * 0.5, t + 0.165);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            src.connect(hp); hp.connect(bp); bp.connect(lp); lp.connect(g); g.connect(out);
            src.start(t, rnd(0, 0.4), dur + 0.05);
        }
    };

    /* ---------- Воспроизведение ---------- */
    let armed = false;                      // не играем во время начальной загрузки страницы
    const last = { tick: 0, rustle: 0 };

    function play(kind, { force = false } = {}) {
        if (!force && (!armed || !isOn() || document.hidden)) return;
        const L = level();
        if (!L) return;
        const st = style();
        const real = st === 'needle' ? 'tick' : st === 'sleeve' ? 'rustle' : kind;
        const now = performance.now();
        if (!force && now - last[real] < (real === 'tick' ? 45 : 140)) return;
        last[real] = now;
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;   // до первого клика браузер всё равно не даст играть звук, а контекст создавать при старте — лишние ~60 мс
        try {
            const ctx = getAudioCtx();
            voices[real](ctx, ctx.destination, L);
        } catch (e) { /* аудио недоступно — молча пропускаем */ }
    }

    /* Клики: карточки — шелест (достаём конверт с полки), всё остальное — щелчок */
    document.addEventListener('click', e => {
        const t = e.target;
        if (!(t instanceof Element) || t.closest('[data-no-sound], .nav-btn, #share-card-modal')) return;
        const hit = t.closest(`${CLICK_SEL}, ${CARD_SEL}`);
        if (!hit || hit.disabled) return;
        play(hit.matches(CLICK_SEL) ? 'tick' : 'rustle');
    }, true);

    /* Открытие окон (релиз, игра, редактор…) */
    new MutationObserver(recs => {
        let opened = false;
        for (const r of recs) {
            const el = r.target;
            if (!el.matches || !el.matches(MODAL_SEL)) continue;
            if ((r.oldValue || '').split(/\s+/).includes('hidden') && !el.classList.contains('hidden')) opened = true;
        }
        if (opened && performance.now() - last.rustle > 250) play('rustle');
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

    /* Переход между страницами */
    const showPageBase = showPage;
    // звук — уже после того, как страница нарисована: первое создание AudioContext стоит десятки мс и раньше задерживало показ страницы
    showPage = function (...args) { const r = showPageBase.apply(this, args); requestAnimationFrame(() => setTimeout(() => play('rustle'), 0)); return r; };

    document.addEventListener('mirvel-ready', () => setTimeout(() => { armed = true; }, 1200), { once: true });

    /* ---------- Настройки ---------- */
    const STYLES = [['both', 'Оба'], ['needle', 'Щелчок иглы'], ['sleeve', 'Шелест конверта']];

    function buildSettings() {
        const card = $('ui-card');
        if (!card || $('snd-box')) return;
        const box = document.createElement('div');
        box.id = 'snd-box';
        box.className = 'space-y-3 pt-4 border-t border-white/5';
        box.innerHTML = `
            <label class="flex items-start gap-3 text-sm text-gray-300 cursor-pointer"><input type="checkbox" id="opt-sounds" class="accent-purple-500 mt-1">
                <span>Звуки интерфейса 🔊<small class="block text-[11px] text-gray-500">Тихий щелчок иглы и шелест конверта при нажатиях и переходах. Всё синтезируется в браузере.</small></span></label>
            <div id="snd-opts" class="space-y-3">
                <div class="hx-seg" id="snd-style">${STYLES.map(([k, l]) => `<button type="button" data-snd-style="${k}">${l}</button>`).join('')}</div>
                <div class="flex items-center gap-3 text-xs text-gray-400">
                    <span class="shrink-0">Громкость</span>
                    <input type="range" id="opt-sound-vol" min="0" max="100" step="5" class="flex-1" aria-label="Громкость звуков интерфейса">
                    <output id="snd-vol-out" class="w-9 text-right font-mono text-gray-300"></output>
                </div>
                <button type="button" id="snd-test" data-no-sound class="text-xs px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition">▶ Проверить звук</button>
            </div>`;
        card.appendChild(box);

        $('opt-sounds').addEventListener('change', e => { data.uiSounds = e.target.checked; save(); if (e.target.checked) play('tick', { force: true }); });
        $('snd-style').addEventListener('click', e => {
            const b = e.target.closest('[data-snd-style]'); if (!b) return;
            data.uiSoundStyle = b.dataset.sndStyle; save(); preview();
        });
        const vol = $('opt-sound-vol');
        vol.addEventListener('input', () => { data.uiSoundVol = Number(vol.value); $('snd-vol-out').textContent = vol.value + '%'; });
        vol.addEventListener('change', () => { save(); preview(); });
        $('snd-test').addEventListener('click', preview);
    }

    function preview() {
        play('tick', { force: true });
        setTimeout(() => play('rustle', { force: true }), style() === 'both' ? 380 : 420);
    }

    function sync() {
        buildSettings();
        if (!$('snd-box')) return;
        $('opt-sounds').checked = isOn();
        $('snd-opts').classList.toggle('opacity-40', !isOn());
        $('snd-style').querySelectorAll('[data-snd-style]').forEach(b => b.classList.toggle('is-on', b.dataset.sndStyle === style()));
        const vol = $('opt-sound-vol'), v = Math.round(volume() * 100);
        if (document.activeElement !== vol) vol.value = v;
        $('snd-vol-out').textContent = v + '%';
    }

    const renderBase = renderAll;
    renderAll = function () { renderBase(); sync(); };

    window.MirvelSounds = { play, preview, voices, level };
    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 23-sounds.js', err); }

;/* 24-share-collection.js */
try {
(() => {
    'use strict';
    const FORMATS = { story: { w: 1080, h: 1920 }, wide: { w: 1920, h: 1080 } };
    const $ = id => document.getElementById(id);
    const FONT_D = "'Unbounded', 'Inter', system-ui, sans-serif";
    const FONT_U = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";
    const LANGS = ['ru', 'en', 'uk'];
    const lang = () => { try { return LANGS.includes(data.lang) ? data.lang : 'ru'; } catch (_) { return 'ru'; } };
    const locale = () => ({ ru: 'ru-RU', en: 'en-US', uk: 'uk-UA' })[lang()];
    const num = v => Number(v) || 0;
    const lc = s => String(s || '').trim().toLowerCase();
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    /* ---------- Тексты на самой картинке ---------- */
    const KINDS = {
        cds:    { icon: '💿', title: { ru: 'CD', en: 'CD', uk: 'CD' } },
        vinyls: { icon: '💽', title: { ru: 'ВИНИЛ', en: 'VINYL', uk: 'ВІНІЛ' } },
        games:  { icon: '🎮', title: { ru: 'ИГРЫ', en: 'GAMES', uk: 'ІГРИ' } }
    };
    const T = {
        ru: { label: 'МОЯ КОЛЛЕКЦИЯ', more: n => `и ещё ${n}`, done: 'пройдено', avg: 'средняя оценка', spent: 'потрачено',
              releases: ['релиз', 'релиза', 'релизов'], artists: ['исполнитель', 'исполнителя', 'исполнителей'], games: ['игра', 'игры', 'игр'],
              platforms: ['платформа', 'платформы', 'платформ'] },
        en: { label: 'MY COLLECTION', more: n => `and ${n} more`, done: 'completed', avg: 'avg. rating', spent: 'spent',
              releases: ['release', 'releases', 'releases'], artists: ['artist', 'artists', 'artists'], games: ['game', 'games', 'games'],
              platforms: ['platform', 'platforms', 'platforms'] },
        uk: { label: 'МОЯ КОЛЕКЦІЯ', more: n => `і ще ${n}`, done: 'пройдено', avg: 'середня оцінка', spent: 'витрачено',
              releases: ['реліз', 'релізи', 'релізів'], artists: ['виконавець', 'виконавці', 'виконавців'], games: ['гра', 'гри', 'ігор'],
              platforms: ['платформа', 'платформи', 'платформ'] }
    };
    const TA = {
        ru: { label: 'МОИ ДОСТИЖЕНИЯ', title: 'ПЛАТИНЫ', plat: ['платина', 'платины', 'платин'], achs: ['ачивка', 'ачивки', 'ачивок'], level: 'трофейный уровень', recent: 'ПОСЛЕДНИЕ ПЛАТИНЫ',
              empty: 'Платин пока нет', hint: 'Закрой все ачивки в списке игры — и она появится в витрине.' },
        en: { label: 'MY ACHIEVEMENTS', title: 'PLATINUMS', plat: ['platinum', 'platinums', 'platinums'], achs: ['achievement', 'achievements', 'achievements'], level: 'trophy level', recent: 'LATEST PLATINUMS',
              empty: 'No platinums yet', hint: 'Complete every achievement in a game’s list and it will show up here.' },
        uk: { label: 'МОЇ ДОСЯГНЕННЯ', title: 'ПЛАТИНИ', plat: ['платина', 'платини', 'платин'], achs: ['ачівка', 'ачівки', 'ачівок'], level: 'трофейний рівень', recent: 'ОСТАННІ ПЛАТИНИ',
              empty: 'Платин поки немає', hint: 'Закрий усі ачівки в списку гри — і вона з’явиться у вітрині.' }
    };
    function plural(n, forms) {
        n = Math.abs(Math.round(n));
        if (lang() === 'en') return n === 1 ? forms[0] : forms[1];
        const m10 = n % 10, m100 = n % 100;
        if (m10 === 1 && m100 !== 11) return forms[0];
        if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
        return forms[2];
    }
    const tr = s => { try { return window.MirvelI18n ? window.MirvelI18n.tr(s) : s; } catch (_) { return s; } };

    /* ---------- Загрузка картинок ---------- */
    const safeImg = s => { const v = String(s || ''); return /^data:image\//i.test(v) ? v : (typeof safeUrl === 'function' ? safeUrl(v) : ''); };
    const imgCache = new Map();
    function loadImg(src) {
        if (!src) return Promise.resolve(null);
        if (imgCache.has(src)) return imgCache.get(src);
        const p = new Promise(res => {
            const im = new Image();
            if (!/^data:/i.test(src)) im.crossOrigin = 'anonymous';     // без CORS картинка «испортила» бы холст — тогда просто рисуем заглушку
            im.onload = () => res(im);
            im.onerror = () => res(null);
            im.src = src;
        });
        if (imgCache.size > 400) imgCache.clear();
        imgCache.set(src, p);
        return p;
    }

    /* ---------- Своё фото для фона (хранится отдельно от данных сайта и НЕ сжимается) ---------- */
    const photo = { img: null, url: null };
    let photoReady = null;
    function bgDb() {
        return new Promise((res, rej) => {
            if (!window.indexedDB) return rej(new Error('no idb'));
            const r = indexedDB.open('mirvel_share_bg', 1);
            r.onupgradeneeded = () => r.result.createObjectStore('kv');
            r.onsuccess = () => res(r.result);
            r.onerror = () => rej(r.error);
        });
    }
    async function bgGet() {
        try {
            const db = await bgDb();
            return await new Promise(res => {
                const q = db.transaction('kv', 'readonly').objectStore('kv').get('photo');
                q.onsuccess = () => res(q.result || null);
                q.onerror = () => res(null);
            });
        } catch (_) { return null; }
    }
    async function bgPut(blob) {
        try {
            const db = await bgDb();
            await new Promise((res, rej) => {
                const tx = db.transaction('kv', 'readwrite');
                if (blob) tx.objectStore('kv').put(blob, 'photo'); else tx.objectStore('kv').delete('photo');
                tx.oncomplete = () => res();
                tx.onerror = () => rej(tx.error);
                tx.onabort = () => rej(tx.error);
            });
            return true;
        } catch (_) { return false; }
    }
    function setPhoto(blob) {
        return new Promise(res => {
            const u = URL.createObjectURL(blob);
            const im = new Image();
            im.onload = () => { if (photo.url) URL.revokeObjectURL(photo.url); photo.url = u; photo.img = im; res(true); };
            im.onerror = () => { URL.revokeObjectURL(u); res(false); };
            im.src = u;
        });
    }
    function ensurePhoto() {
        if (!photoReady) photoReady = (async () => { const b = await bgGet(); if (b) await setPhoto(b); })().then(() => { if (modal) syncControls(); });
        return photoReady;
    }

    /* ---------- Рисование ---------- */
    function rrect(c, x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        c.beginPath(); c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }
    /* «cover»-вставка. Большие картинки сначала уменьшаются вдвое по шагам — так нет зубцов и «шакалов» даже в Safari/Firefox */
    function drawCover(c, im, x, y, w, h) {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        if (!iw || !ih) return;
        const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
        let src = im, cx = (iw - sw) / 2, cy = (ih - sh) / 2, cw = sw, ch = sh;
        while (cw > w * 2 && ch > h * 2) {
            const nw = Math.max(1, Math.ceil(cw / 2)), nh = Math.max(1, Math.ceil(ch / 2));
            const t = document.createElement('canvas'); t.width = nw; t.height = nh;
            const tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high';
            tc.drawImage(src, cx, cy, cw, ch, 0, 0, nw, nh);
            src = t; cx = 0; cy = 0; cw = nw; ch = nh;
        }
        c.imageSmoothingQuality = 'high';
        c.drawImage(src, cx, cy, cw, ch, x, y, w, h);
    }
    /* Быстрое размытие по Гауссу: три прохода «коробочного» размытия на уменьшенной копии */
    function blurH(src, dst, w, h, r) {
        const d = r * 2 + 1;
        for (let y = 0; y < h; y++) {
            const row = y * w * 4;
            for (let ch = 0; ch < 3; ch++) {
                let sum = 0;
                for (let i = -r; i <= r; i++) sum += src[row + Math.min(w - 1, Math.max(0, i)) * 4 + ch];
                for (let x = 0; x < w; x++) {
                    dst[row + x * 4 + ch] = sum / d;
                    sum += src[row + Math.min(w - 1, x + r + 1) * 4 + ch] - src[row + Math.max(0, x - r) * 4 + ch];
                }
            }
        }
    }
    function blurV(src, dst, w, h, r) {
        const d = r * 2 + 1, st = w * 4;
        for (let x = 0; x < w; x++) {
            for (let ch = 0; ch < 3; ch++) {
                const col = x * 4 + ch;
                let sum = 0;
                for (let i = -r; i <= r; i++) sum += src[Math.min(h - 1, Math.max(0, i)) * st + col];
                for (let y = 0; y < h; y++) {
                    dst[y * st + col] = sum / d;
                    sum += src[Math.min(h - 1, y + r + 1) * st + col] - src[Math.max(0, y - r) * st + col];
                }
            }
        }
    }
    function boxBlur(ctx, w, h, r, passes) {
        let id;
        try { id = ctx.getImageData(0, 0, w, h); } catch (_) { return false; }
        const a = id.data, b = new Uint8ClampedArray(a.length);
        for (let i = 3; i < b.length; i += 4) b[i] = 255;
        for (let p = 0; p < passes; p++) { blurH(a, b, w, h, r); blurV(b, a, w, h, r); }
        ctx.putImageData(id, 0, 0);
        return true;
    }
    function blurInto(c, im, W, H, blur) {
        const k = blur < 14 ? 2 : blur < 30 ? 4 : 7;
        const sw = Math.ceil(W / k), sh = Math.ceil(H / k);
        const t = document.createElement('canvas'); t.width = sw; t.height = sh;
        const tc = t.getContext('2d');
        tc.fillStyle = '#05050a'; tc.fillRect(0, 0, sw, sh);
        drawCover(tc, im, 0, 0, sw, sh);
        const ok = boxBlur(tc, sw, sh, Math.max(1, Math.round(blur / k)), 3);
        if (!ok && 'filter' in c) {          // запасной путь, если браузер не дал прочитать пиксели
            c.filter = `blur(${blur}px)`;
            drawCover(c, im, -blur * 2, -blur * 2, W + blur * 4, H + blur * 4);
            c.filter = 'none';
            return;
        }
        c.imageSmoothingQuality = 'high';
        c.drawImage(t, 0, 0, W, H);
    }
    /* лёгкое «зерно» поверх размытия — убирает полосы в плавных градиентах */
    function addNoise(c, W, H) {
        const n = document.createElement('canvas'); n.width = n.height = 128;
        const nc = n.getContext('2d'), id = nc.createImageData(128, 128);
        for (let i = 0; i < id.data.length; i += 4) { const v = (Math.random() * 255) | 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 9; }
        nc.putImageData(id, 0, 0);
        c.fillStyle = c.createPattern(n, 'repeat'); c.fillRect(0, 0, W, H);
    }
    function wrap(c, text, maxW, maxLines) {
        const words = String(text).split(/\s+/).filter(Boolean), lines = [];
        let line = '';
        for (const w of words) {
            const t = line ? line + ' ' + w : w;
            if (c.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; }
        }
        if (line) lines.push(line);
        if (lines.length <= maxLines) return lines;
        const cut = lines.slice(0, maxLines);
        let last = cut[maxLines - 1];
        while (last.length > 1 && c.measureText(last + '…').width > maxW) last = last.slice(0, -1);
        cut[maxLines - 1] = last.replace(/[\s.,;:–-]+$/, '') + '…';
        return cut;
    }
    /* подбирает размер шрифта, чтобы строка влезла в maxW */
    function fit(c, text, weight, family, size, minSize, maxW) {
        for (let s = size; s >= minSize; s -= 2) { c.font = `${weight} ${s}px ${family}`; if (c.measureText(text).width <= maxW) return s; }
        c.font = `${weight} ${minSize}px ${family}`; return minSize;
    }
    /* обрезает строку многоточием, если она всё равно не влезла (шрифт уже выставлен) */
    function clip(c, text, maxW) {
        let t = String(text == null ? '' : text);
        if (c.measureText(t).width <= maxW) return t;
        while (t.length > 1 && c.measureText(t + '…').width > maxW) t = t.slice(0, -1);
        return t.replace(/[\s.,;:–-]+$/, '') + '…';
    }
    const hue = s => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
    const hexToRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return ''; const n = parseInt(m[1], 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };
    const rgbToHex = s => '#' + String(s).split(',').map(v => clamp(Number(v) || 0, 0, 255).toString(16).padStart(2, '0')).join('');

    /* Подбирает столбцы×строки так, чтобы плитки получились как можно крупнее */
    function layoutGrid(n, bw, bh, gap, maxCell) {
        let best = null;
        for (let cols = 1; cols <= n; cols++) {
            const rows = Math.ceil(n / cols);
            const cell = Math.floor(Math.min((bw - gap * (cols - 1)) / cols, (bh - gap * (rows - 1)) / rows));
            if (cell < 1) continue;
            const fill = n / (cols * rows);
            if (!best || cell > best.cell || (cell === best.cell && fill > best.fill)) best = { cols, rows, cell, fill };
        }
        if (!best) { const cols = Math.min(n, 20); best = { cols, rows: Math.ceil(n / cols), cell: 10, fill: 1 }; }
        best.cell = Math.min(best.cell, maxCell);
        return best;
    }

    function chip(c, txt, x, y, fs, color, anchor) {
        c.font = `800 ${fs}px ${FONT_U}`; c.textAlign = 'left'; c.textBaseline = 'middle';
        const w = c.measureText(txt).width + fs * 1.1, h = fs * 1.7;
        const bx = anchor === 'center' ? x - w / 2 : anchor === 'right' ? x - w : x;
        rrect(c, bx, y, w, h, h / 2); c.fillStyle = 'rgba(0,0,0,0.72)'; c.fill();
        c.fillStyle = color; c.fillText(txt, bx + fs * 0.55, y + h / 2 + 1);
        c.textBaseline = 'alphabetic';
    }
    function drawCheck(c, cx, cy, r) {
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = '#10b981'; c.fill();
        c.lineWidth = Math.max(1.5, r * 0.14); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.stroke();
        c.beginPath(); c.moveTo(cx - r * 0.42, cy + r * 0.02); c.lineTo(cx - r * 0.1, cy + r * 0.34); c.lineTo(cx + r * 0.46, cy - r * 0.3);
        c.lineWidth = Math.max(2, r * 0.24); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke();
        c.lineCap = 'butt';
    }

    /* Плашка платформы: логотип + название — на плитке ЛЮБОГО размера (на мелких всё уменьшается, но не пропадает).
       Если логотип не загрузился, рисуется цветной кружок с первой буквой. */
    function platPill(c, platform, logos, x, y, s, circle, capTop) {
        const L = window.mhPlatLogo;
        const m = L ? L.meta(platform) : { key: 'other', color: '#a78bfa', label: String(platform || ''), code: String(platform || '').slice(0, 5).toUpperCase() };
        const im = logos && logos[m.key];
        const fs0 = s >= 130 ? Math.max(11, Math.round(s * 0.07)) : Math.max(6, Math.round(s * 0.085));
        const maxW = s * 0.94;
        let fs = fs0, txt = '', h = 0, d = 0, pad = 0, w = 0;
        for (; fs >= 6; fs--) {
            h = Math.round(fs * 1.9); d = h - 4; pad = Math.round(fs * 0.55);
            c.font = `800 ${fs}px ${FONT_U}`;
            const room = maxW - 2 - d - pad * 1.7;
            const cands = s >= 200 ? [m.label, m.code] : [m.code];
            txt = cands.find(t => t && c.measureText(t).width <= room) || '';
            if (txt) break;
        }
        if (!txt) {                                  // совсем тесно: укорачиваем код, но не убираем название
            fs = 6; h = Math.round(fs * 1.9); d = h - 4; pad = Math.round(fs * 0.55);
            c.font = `800 ${fs}px ${FONT_U}`;
            txt = wrap(c, m.code || m.label, Math.max(8, maxW - 2 - d - pad * 1.7), 1)[0] || '';
        }
        c.font = `800 ${fs}px ${FONT_U}`;
        w = 2 + d + pad * 0.7 + c.measureText(txt).width + pad * 1.2;
        const gapB = s * 0.05;
        const bottom = capTop != null ? capTop - s * 0.02 : y + s - gapB;
        const bx = circle ? x + s / 2 - w / 2 : x + Math.min(gapB, Math.max(2, s - w - 2));
        const by = circle ? y + s * 0.8 : bottom - h;
        rrect(c, bx, by, w, h, h / 2); c.fillStyle = 'rgba(0,0,0,0.74)'; c.fill();
        c.lineWidth = Math.max(1, Math.min(1.5, fs / 6)); c.strokeStyle = m.color; c.globalAlpha = 0.7; c.stroke(); c.globalAlpha = 1;
        c.imageSmoothingQuality = 'high';
        if (im) c.drawImage(im, bx + 2, by + 2, d, d);
        else {
            c.beginPath(); c.arc(bx + 2 + d / 2, by + 2 + d / 2, d / 2, 0, Math.PI * 2); c.fillStyle = m.color; c.fill();
            c.font = `800 ${Math.max(6, Math.round(d * 0.6))}px ${FONT_U}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(String(m.label || '?').charAt(0).toUpperCase(), bx + 2 + d / 2, by + 2 + d / 2 + 1);
        }
        c.font = `800 ${fs}px ${FONT_U}`; c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(txt, bx + 2 + d + pad * 0.7, by + h / 2 + 1);
        c.textBaseline = 'alphabetic';
        return true;
    }

    const ROUND = { sq: 0, soft: 0.07, round: 0.2 };
    function drawTile(c, item, im, x, y, s, o) {
        const circle = o.round === 'circle';
        const r = circle ? s / 2 : Math.round(s * (ROUND[o.round] ?? 0.07));
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = Math.max(6, s * 0.09); c.shadowOffsetY = Math.max(2, s * 0.03);
        rrect(c, x, y, s, s, r); c.fillStyle = '#0d0d14'; c.fill();
        c.restore();
        c.save(); rrect(c, x, y, s, s, r); c.clip();
        if (im) drawCover(c, im, x, y, s, s);
        else {
            const h = hue(item.title || '');
            const g = c.createLinearGradient(x, y, x + s, y + s);
            g.addColorStop(0, `hsl(${h} 55% 30%)`); g.addColorStop(1, `hsl(${(h + 45) % 360} 60% 16%)`);
            c.fillStyle = g; c.fillRect(x, y, s, s);
            c.textAlign = 'center'; c.textBaseline = 'middle';
            let ty = y + s / 2;
            if (s >= 200) { c.font = `${Math.round(s * 0.26)}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(o.icon, x + s / 2, y + s * 0.34); ty = y + s * 0.66; }
            const fs = Math.max(11, Math.round(s * 0.105));
            c.font = `800 ${fs}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.92)';
            const lines = wrap(c, item.title || '', s * (circle ? 0.62 : 0.84), s >= 200 ? 3 : 4);
            const lh = fs * 1.2, top = ty - ((lines.length - 1) * lh) / 2;
            lines.forEach((ln, i) => c.fillText(ln, x + s / 2, top + i * lh));
            c.textBaseline = 'alphabetic';
        }

        /* названия на плитках (внизу, на тёмной подложке) */
        const captions = o.titles && !circle && s >= 110;
        let capTop = null;      // верх подложки с названием — плашку платформы ставим над ней
        if (captions) {
            const fs = Math.max(12, Math.round(s * 0.085)), pad = Math.round(s * 0.05);
            c.font = `800 ${fs}px ${FONT_U}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
            const rows = wrap(c, item.title || '', s * 0.88, s >= 260 ? 2 : 1).map(t => ({ t, f: fs, w: 800, col: '#fff' }));
            const subTxt = item.sub || (o.isGames ? (item.platform || '') : (item.artist || ''));
            if (subTxt && s >= (item.sub ? 150 : 200)) {
                const sf = Math.round(fs * 0.82);
                c.font = `700 ${sf}px ${FONT_U}`;
                rows.push({ t: wrap(c, subTxt, s * 0.88, 1)[0], f: sf, w: 700, col: 'rgba(255,255,255,0.72)' });
            }
            const lh = f => f * 1.22, total = rows.reduce((a, q) => a + lh(q.f), 0), gh = total + pad * 2.4;
            const gr = c.createLinearGradient(0, y + s - gh, 0, y + s);
            gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0.88)');
            c.fillStyle = gr; c.fillRect(x, y + s - gh, s, gh);
            capTop = y + s - gh;
            let yy = y + s - pad - total;
            rows.forEach(q => { c.font = `${q.w} ${q.f}px ${FONT_U}`; c.fillStyle = q.col; yy += lh(q.f); c.fillText(q.t, x + s / 2, yy - q.f * 0.22); });
        }
        c.restore();
        rrect(c, x, y, s, s, r); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke();

        /* значки */
        if (o.rating && s >= 110 && num(item.rating) > 0) {
            const fs = Math.max(12, Math.round(s * 0.095)), txt = `★ ${Math.min(5, num(item.rating))}`;
            if (circle) chip(c, txt, x + s / 2, y + s * 0.07, fs, '#facc15', 'center');
            else chip(c, txt, x + s * 0.05, y + s * 0.05, fs, '#facc15', 'left');
        }
        if (item.badge && s >= 90) {                      // значок платины на плитке витрины достижений
            const rr = Math.max(10, s * 0.07), bx = circle ? x + s * 0.85 : x + s - s * 0.05 - rr, by = circle ? y + s * 0.15 : y + s * 0.05 + rr;
            c.beginPath(); c.arc(bx, by, rr, 0, Math.PI * 2); c.fillStyle = 'rgba(8,47,73,0.92)'; c.fill();
            c.lineWidth = Math.max(1.5, rr * 0.12); c.strokeStyle = '#67e8f9'; c.stroke();
            c.font = `${Math.round(rr * 1.15)}px ${FONT_U}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
            c.fillText(item.badge, bx, by + 1);
        }
        if (o.isGames && o.completed && s >= 90 && item.status === 'completed') {
            const rr = Math.max(9, s * 0.062);
            if (circle) drawCheck(c, x + s * 0.85, y + s * 0.15, rr);
            else drawCheck(c, x + s - s * 0.05 - rr, y + s * 0.05 + rr, rr);
        }
        if (o.isGames && o.platformChip && item.platform) {
            const logo = platPill(c, item.platform, o.logos, x, y, s, circle, capTop);
            if (!logo && s >= 130 && !captions) {          // логотип не загрузился — старая текстовая плашка
                const fs = Math.max(12, Math.round(s * 0.075));
                c.font = `800 ${fs}px ${FONT_U}`;
                const txt = wrap(c, item.platform, s * 0.8 - fs * 1.1, 1)[0];
                if (circle) chip(c, txt, x + s / 2, y + s * 0.8, fs, '#c4b5fd', 'center');
                else chip(c, txt, x + s * 0.05, y + s - fs * 1.7 - s * 0.05, fs, '#c4b5fd', 'left');
            }
        }
        c.textBaseline = 'alphabetic';
    }

    function drawBackground(c, W, H, o, imgs, rgb) {
        c.fillStyle = o.bg === 'solid' ? o.bgColor : '#05050a'; c.fillRect(0, 0, W, H);
        let src = null, sharp = false;
        if (o.bg === 'photo') src = photo.img;
        if (o.bg === 'cover' || (o.bg === 'photo' && !src)) src = imgs.find(Boolean) || null;
        if (src) {
            const blur = (o.bg === 'photo' && photo.img) ? o.blur.photo : o.blur.cover;
            if (blur < 1) { drawCover(c, src, 0, 0, W, H); sharp = true; }
            else blurInto(c, src, W, H, blur);
        } else if (o.bg !== 'solid') {
            const g = c.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, `rgba(${rgb}, 0.55)`); g.addColorStop(1, 'rgba(6, 182, 212, 0.35)');
            c.fillStyle = g; c.fillRect(0, 0, W, H);
        }
        const d = clamp(o.dim, 0, 100) / 100;
        const shade = c.createLinearGradient(0, 0, 0, H);
        shade.addColorStop(0, `rgba(3,3,7,${Math.max(0, d - 0.1)})`);
        shade.addColorStop(0.5, `rgba(3,3,7,${d})`);
        shade.addColorStop(1, `rgba(3,3,7,${Math.min(0.97, d + 0.22)})`);
        c.fillStyle = shade; c.fillRect(0, 0, W, H);
        const gx = W > H ? W * 0.5 : W / 2, gy = W > H ? H * 0.5 : 420, gr = W > H ? 900 : 700;
        const glow = c.createRadialGradient(gx, gy, 60, gx, gy, gr);
        glow.addColorStop(0, `rgba(${rgb}, 0.3)`); glow.addColorStop(1, `rgba(${rgb}, 0)`);
        c.fillStyle = glow; c.fillRect(0, 0, W, H);
        if (!sharp) addNoise(c, W, H);
    }

    function statsRow(c, stats, W, py, ph) {
        rrect(c, 60, py, W - 120, ph, 40);
        c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
        c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke();
        const cw = (W - 120) / stats.length;
        stats.forEach((s, i) => {
            const cx = 60 + cw * i + cw / 2;
            if (i) { c.beginPath(); c.moveTo(60 + cw * i, py + 36); c.lineTo(60 + cw * i, py + ph - 36); c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; c.stroke(); }
            fit(c, s.v, 800, FONT_D, 74, 28, cw - 36);
            c.fillStyle = s.color || '#fff'; c.fillText(clip(c, s.v, cw - 36), cx, py + 92);
            fit(c, s.l, 600, FONT_U, 28, 18, cw - 28);
            c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillText(clip(c, s.l, cw - 28), cx, py + 138);
        });
    }
    function statsCol(c, stats, x, y, w) {
        const ch = 124, gap = 16;
        stats.forEach((s, i) => {
            const yy = y + i * (ch + gap), cx = x + w / 2;
            rrect(c, x, yy, w, ch, 32);
            c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
            c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke();
            fit(c, s.v, 800, FONT_D, 60, 26, w - 40);
            c.fillStyle = s.color || '#fff'; c.fillText(clip(c, s.v, w - 40), cx, yy + 70);
            fit(c, s.l, 600, FONT_U, 26, 16, w - 40);
            c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillText(clip(c, s.l, w - 40), cx, yy + 106);
        });
    }

    /* панель «последние платины»: название слева, дата справа */
    function recentPanel(c, rows, label, x, y, w, fs) {
        const rh = Math.round(fs * 1.8), head = Math.round(fs * 2.1), pad = Math.round(fs * 0.8);
        const h = head + rows.length * rh + Math.round(pad * 0.6);
        rrect(c, x, y, w, h, 32); c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
        c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.14)'; c.stroke();
        c.textBaseline = 'alphabetic'; c.textAlign = 'left';
        try { c.letterSpacing = '4px'; } catch (_) {}
        c.font = `800 ${Math.round(fs * 0.68)}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.5)';
        c.fillText(label, x + pad * 1.5, y + head * 0.72);
        try { c.letterSpacing = '0px'; } catch (_) {}
        rows.forEach((r, i) => {
            const yy = y + head + i * rh + rh * 0.66;
            if (i) { c.beginPath(); c.moveTo(x + pad * 1.5, y + head + i * rh); c.lineTo(x + w - pad * 1.5, y + head + i * rh); c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 1.5; c.stroke(); }
            c.font = `800 ${Math.round(fs * 0.92)}px ${FONT_U}`; c.textAlign = 'right'; c.fillStyle = '#67e8f9';
            const dw = r.date ? c.measureText(r.date).width : 0;
            if (r.date) c.fillText(r.date, x + w - pad * 1.5, yy);
            c.font = `700 ${fs}px ${FONT_U}`; c.textAlign = 'left'; c.fillStyle = '#fff';
            c.fillText(clip(c, r.title, w - pad * 3 - dw - (dw ? 18 : 0)), x + pad * 1.5, yy);
        });
        c.textAlign = 'center';
        return h;
    }

    async function build(o) {
        try { await Promise.race([Promise.all([`800 80px Unbounded`, `700 40px Inter`].map(f => document.fonts.load(f, 'Аa').catch(() => {}))), new Promise(r => setTimeout(r, 1200))]); } catch (_) {}
        const t = T[lang()];
        const { w: W, h: H } = FORMATS[o.format] || FORMATS.story;
        const wide = W > H;
        const themeRgb = (getComputedStyle(document.body).getPropertyValue('--theme-rgb') || '139, 92, 246').trim();
        const rgb = hexToRgb(o.accent) || themeRgb;
        const light = rgb.split(',').map(v => Math.round((Number(v) || 0) + (255 - (Number(v) || 0)) * 0.55)).join(', ');
        const imgs = await Promise.all(o.items.map(i => loadImg(safeImg(i.img))));
        if (o.bg === 'photo') await ensurePhoto();
        o.logos = (o.isGames && o.platformChip && window.mhPlatLogo) ? await window.mhPlatLogo.load(o.items.map(i => i.platform || '')) : {};

        // повышенная чёткость: холст в несколько раз больше, рисуем в тех же логических координатах (лимит ~16 Мпикс — для iOS)
        const SS = Math.max(1, Math.min(3, Math.floor(Math.sqrt(16e6 / (W * H)) * 4) / 4));
        const cv = document.createElement('canvas'); cv.width = Math.round(W * SS); cv.height = Math.round(H * SS);
        const c = cv.getContext('2d');
        c.scale(SS, SS);
        c.imageSmoothingQuality = 'high';
        drawBackground(c, W, H, o, imgs, rgb);

        const titleText = (o.title || '').trim() || `${o.kind.icon} ${o.kind.title[lang()]}`;
        let grid, moreAt, brandAt;
        c.textBaseline = 'alphabetic';

        if (!wide) {
            c.textAlign = 'center';
            try { c.letterSpacing = '8px'; } catch (_) {}
            c.font = `800 28px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.55)';
            c.fillText(o.label || t.label, W / 2, 138);
            try { c.letterSpacing = '0px'; } catch (_) {}
            fit(c, titleText, 800, FONT_D, 124, 50, 940);
            c.fillStyle = '#fff'; c.fillText(clip(c, titleText, 940), W / 2, 285);
            let y = 285;
            if (o.sub) { y += 70; fit(c, o.sub, 700, FONT_U, 44, 24, 900); c.fillStyle = `rgb(${light})`; c.fillText(clip(c, o.sub, 900), W / 2, y); }
            const py = y + 56, ph = 176;
            if (o.stats.length) statsRow(c, o.stats, W, py, ph);
            let blockBottom = o.stats.length ? py + ph : y;
            if (o.recent && o.recent.length) { const pt = blockBottom + 28; blockBottom = pt + recentPanel(c, o.recent, o.recentLabel, 60, pt, W - 120, 30); }
            const gridTop = blockBottom + 56;
            const bottom = o.hidden > 0 ? 200 : 145;
            grid = { x: 60, y: gridTop, w: W - 120, h: H - bottom - gridTop };
            moreAt = [W / 2, H - 135]; brandAt = [W / 2, H - 70];
        } else {
            const px = 80, pw = 520, cx = px + pw / 2;
            c.textAlign = 'center';
            try { c.letterSpacing = '8px'; } catch (_) {}
            c.font = `800 26px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.55)';
            c.fillText(clip(c, o.label || t.label, pw), cx, 120);
            try { c.letterSpacing = '0px'; } catch (_) {}
            fit(c, titleText, 800, FONT_D, 100, 38, pw);
            c.fillStyle = '#fff'; c.fillText(clip(c, titleText, pw), cx, 238);
            let y = 238;
            if (o.sub) { y += 62; fit(c, o.sub, 700, FONT_U, 38, 20, pw); c.fillStyle = `rgb(${light})`; c.fillText(clip(c, o.sub, pw), cx, y); }
            let colBottom = y + 44;
            if (o.stats.length) { statsCol(c, o.stats, px, y + 44, pw); colBottom = y + 44 + o.stats.length * 140 - 16; }
            if (o.recent && o.recent.length) recentPanel(c, o.recent, o.recentLabel, px, colBottom + 24, pw, 24);
            grid = { x: 680, y: 70, w: W - 680 - 70, h: H - 140 };
            moreAt = [cx, H - 120]; brandAt = [cx, H - 58];
        }

        /* мозаика обложек */
        const n = o.items.length;
        if (!n) {      // фильтр ничего не нашёл
            c.textAlign = 'center';
            if (o.emptyMsg) {
                const cx0 = grid.x + grid.w / 2, cy0 = grid.y + grid.h / 2;
                c.font = `${wide ? 90 : 120}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText('🏆', cx0, cy0 - 40);
                c.font = `800 ${wide ? 44 : 52}px ${FONT_D}`; c.fillStyle = '#fff'; c.fillText(clip(c, o.emptyMsg.t, grid.w - 40), cx0, cy0 + 50);
                c.font = `600 ${wide ? 28 : 32}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.6)';
                wrap(c, o.emptyMsg.h, Math.min(grid.w - 60, 760), 3).forEach((ln, i) => c.fillText(ln, cx0, cy0 + 110 + i * 42));
            } else {
                c.font = `700 40px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.5)';
                c.fillText('—', grid.x + grid.w / 2, grid.y + grid.h / 2);
            }
        } else {
            const gapBase = n <= 4 ? 28 : n <= 16 ? 20 : n <= 36 ? 14 : n <= 64 ? 10 : n <= 120 ? 7 : 5;
            const gap = Math.max(2, Math.round(gapBase * ({ tight: 0.45, normal: 1, wide: 1.7 }[o.gap] || 1)));
            const L = layoutGrid(n, grid.w, grid.h, gap, 480);
            const gridH = L.rows * L.cell + (L.rows - 1) * gap;
            const gy = grid.y + Math.max(0, (grid.h - gridH) / 2);
            o.items.forEach((item, i) => {
                const r = Math.floor(i / L.cols), col = i % L.cols;
                const inRow = r === L.rows - 1 ? n - r * L.cols : L.cols;
                const rowW = inRow * L.cell + (inRow - 1) * gap;
                const x0 = grid.x + (grid.w - rowW) / 2;
                drawTile(c, item, imgs[i], x0 + col * (L.cell + gap), gy + r * (L.cell + gap), L.cell, o);
            });
        }

        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        if (o.hidden > 0) {
            c.font = `700 ${wide ? 30 : 34}px ${FONT_U}`; c.fillStyle = 'rgba(255,255,255,0.7)';
            c.fillText(t.more(o.hidden), moreAt[0], moreAt[1]);
        }
        /* подпись */
        c.font = `800 30px ${FONT_D}`; c.fillStyle = 'rgba(255,255,255,0.4)';
        try { c.letterSpacing = '6px'; } catch (_) {}
        c.fillText('MIRVEL HUB', brandAt[0], brandAt[1]);
        try { c.letterSpacing = '0px'; } catch (_) {}
        return cv;
    }

    /* ---------- Настройки (запоминаются в браузере) ---------- */
    const LS_OPTS = 'mirvel_share_opts';
    const DEF = {
        format: 'story', order: 'best', aorder: 'recent', seed: 1, grid: 'auto', gap: 'normal', round: 'soft',
        bg: 'cover', blur: { cover: 60, photo: 0 }, dim: 70, bgColor: '#0b0b14', accent: '',
        titles: false, rating: true, platformChip: true, completed: true, withCover: false, minRating: 0,
        stats: true, price: false, name: true, title: '', caption: ''
    };
    const ENUM = {
        format: Object.keys(FORMATS), order: ['best', 'recent', 'alpha', 'price', 'random'], aorder: ['recent', 'oldest', 'alpha', 'random'],
        grid: ['auto', '3', '4', '5', '6', '7', '8', '10', '12', 'all'],
        gap: ['tight', 'normal', 'wide'], round: ['sq', 'soft', 'round', 'circle'], bg: ['cover', 'photo', 'grad', 'solid']
    };
    const clone = v => JSON.parse(JSON.stringify(v));
    const opt = Object.assign(clone(DEF), { key: 'vinyls', type: 'games', platform: '', status: '' });
    (function loadOpts() {
        try {
            const s = JSON.parse(localStorage.getItem(LS_OPTS) || 'null');
            if (!s || typeof s !== 'object') return;
            for (const k of Object.keys(DEF)) {
                if (!(k in s)) continue;
                if (k === 'blur') {
                    if (s.blur && typeof s.blur === 'object') opt.blur = { cover: clamp(num(s.blur.cover), 0, 100), photo: clamp(num(s.blur.photo), 0, 100) };
                } else if (typeof s[k] === typeof DEF[k] && (!ENUM[k] || ENUM[k].includes(s[k]))) opt[k] = s[k];
            }
            opt.dim = clamp(num(opt.dim), 0, 95);
            if (!/^#[0-9a-f]{6}$/i.test(opt.bgColor)) opt.bgColor = DEF.bgColor;
            if (opt.accent && !/^#[0-9a-f]{6}$/i.test(opt.accent)) opt.accent = '';
            opt.title = String(opt.title).slice(0, 24); opt.caption = String(opt.caption).slice(0, 40);
        } catch (_) {}
    })();
    function saveOpts() {
        try { const o = {}; for (const k of Object.keys(DEF)) o[k] = opt[k]; localStorage.setItem(LS_OPTS, JSON.stringify(o)); } catch (_) {}
    }

    /* ---------- Данные для карточки ---------- */
    const STATUS_LABEL = { backlog: 'В планах', playing: 'В процессе', unfinished: 'Недопройдено', completed: 'Пройдено', online: 'Онлайн-игра', sandbox: 'Песочница', dropped: 'Заброшено', skipped: 'Не в планах', app: 'Приложение' };

    function filtered() {
        let list = (data[opt.key] || []).slice();
        if (opt.key === 'games') {
            list = list.filter(g => !isGameHidden(g));
            if (opt.platform) list = list.filter(g => (g.platform || '') === opt.platform);
            if (opt.status) list = list.filter(g => (g.status || '') === opt.status);
        }
        if (opt.minRating > 0) list = list.filter(i => num(i.rating) >= opt.minRating);
        if (opt.withCover) list = list.filter(i => safeImg(i.img));
        return list;
    }
    function prng(seed) {
        let a = seed >>> 0;
        return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function ordered(list) {
        const hasImg = i => (safeImg(i.img) ? 1 : 0);
        const byTitle = (a, b) => String(a.title || '').localeCompare(String(b.title || ''), locale());
        const sorters = {
            best: (a, b) => num(b.rating) - num(a.rating) || hasImg(b) - hasImg(a) || num(b.id) - num(a.id),
            recent: (a, b) => num(b.id) - num(a.id),
            alpha: byTitle,
            price: (a, b) => num(b.price) - num(a.price) || byTitle(a, b)
        };
        if (opt.order === 'random') {
            const r = prng(opt.seed * 7919 + 13);
            for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
            return list;
        }
        return list.sort(sorters[opt.order] || sorters.best);
    }

    /* ---------- Витрина достижений: платины игр ---------- */
    const fmtDate = ts => { try { return ts ? new Date(ts).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; } catch (_) { return ''; } };
    function platinums() {
        return (data.games || []).filter(g => !isGameHidden(g) && g.trophy === 'full' && num(g.trophyTotal) > 0)
            .map(g => Object.assign({}, g, { _ts: num(g.platAt) }));
    }
    function describeAch() {
        const ta = TA[lang()];
        const all = platinums();
        const byTitle = (a, b) => String(a.title || '').localeCompare(String(b.title || ''), locale());
        let sorted = all.slice();
        if (opt.aorder === 'random') {
            const r = prng(opt.seed * 7919 + 13);
            for (let i = sorted.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sorted[i], sorted[j]] = [sorted[j], sorted[i]]; }
        } else if (opt.aorder === 'alpha') sorted.sort(byTitle);
        else if (opt.aorder === 'oldest') sorted.sort((a, b) => (a._ts || 9e15) - (b._ts || 9e15) || byTitle(a, b));
        else sorted.sort((a, b) => b._ts - a._ts || byTitle(a, b));
        const cap = opt.grid === 'auto' ? 49 : opt.grid === 'all' ? 300 : Number(opt.grid) ** 2;
        const shown = sorted.slice(0, cap).map(g => ({ id: g.id, title: g.title, platform: g.platform, img: g.img, rating: g.rating, status: g.status, sub: fmtDate(g._ts), badge: '💎' }));
        let dlcPlat = 0;
        (data.games || []).forEach(g => (g.achGroups || []).forEach(x => { if (x.platAt && x.key !== 'base') dlcPlat++; }));
        const platTotal = all.length + dlcPlat;
        const doneAch = (data.games || []).reduce((n, g) => n + (g.achList || []).filter(a => a && a.done).length, 0);
        const stats = [{ v: String(platTotal), l: plural(platTotal, ta.plat), color: '#67e8f9' }];
        if (doneAch) stats.push({ v: String(doneAch), l: plural(doneAch, ta.achs), color: '#fbbf24' });
        let tp = null; try { tp = window.mhTrophyPoints ? window.mhTrophyPoints() : null; } catch (_) {}
        if (tp && tp.any) stats.push({ v: (lang() === 'en' ? 'Lv. ' : 'Ур. ') + tp.level, l: ta.level, color: '#c4b5fd' });
        const wide = opt.format === 'wide';
        const recent = sorted.slice().sort((a, b) => b._ts - a._ts).filter(g => g._ts).slice(0, wide ? 2 : 3).map(g => ({ title: g.title, date: fmtDate(g._ts) }));
        const subParts = [];
        if (opt.caption.trim()) subParts.push(opt.caption.trim());
        if (opt.name) { const n = String(data.name || '').trim(); if (n) subParts.push(n); }
        return {
            kind: { icon: '🏆', title: { ru: ta.title, en: ta.title, uk: ta.title } }, icon: '🏆', isGames: true, isAch: true, format: opt.format,
            items: shown, hidden: Math.max(0, sorted.length - shown.length),
            stats: opt.stats ? (wide ? stats.slice(0, 3) : stats) : [], sub: subParts.join(' · '),
            recent: opt.stats ? recent : [], recentLabel: ta.recent, label: ta.label,
            emptyMsg: all.length ? null : { t: ta.empty, h: ta.hint },
            order: opt.aorder, gap: opt.gap, round: opt.round, bg: opt.bg, blur: opt.blur, dim: opt.dim, bgColor: opt.bgColor, accent: opt.accent,
            titles: true, rating: opt.rating, platformChip: opt.platformChip, completed: false, title: opt.title
        };
    }

    function describe() {
        if (opt.key === 'games' && opt.type === 'ach') return describeAch();
        const all = filtered(), t = T[lang()], isGames = opt.key === 'games';
        const sorted = ordered(all.slice());
        const cap = opt.grid === 'auto' ? 49 : opt.grid === 'all' ? 300 : Number(opt.grid) ** 2;
        const shown = sorted.slice(0, cap);
        const rated = all.filter(i => num(i.rating) > 0);
        const spent = all.reduce((s, i) => s + num(i.price), 0);
        const stats = [{ v: String(all.length), l: plural(all.length, isGames ? t.games : t.releases) }];
        if (isGames) {
            const done = all.filter(g => g.status === 'completed').length;
            if (done) stats.push({ v: String(done), l: t.done, color: '#34d399' });
            const plats = new Set(all.map(g => lc(g.platform)).filter(Boolean)).size;
            if (!opt.platform && plats > 1) stats.push({ key: 'platforms', v: String(plats), l: plural(plats, t.platforms), color: '#c4b5fd' });
        } else {
            const artists = new Set(all.map(i => lc(i.artist)).filter(Boolean)).size;
            if (artists) stats.push({ v: String(artists), l: plural(artists, t.artists) });
        }
        if (rated.length) stats.push({ v: `${(rated.reduce((s, i) => s + num(i.rating), 0) / rated.length).toFixed(1)} ★`, l: t.avg, color: '#facc15' });
        if (opt.price && spent > 0) stats.push({ v: `${Math.round(spent).toLocaleString(locale())} ₴`, l: t.spent, color: '#22d3ee' });
        if (stats.length > 4) { const i = stats.findIndex(s => s.key === 'platforms'); if (i >= 0) stats.splice(i, 1); }

        const subParts = [];
        if (isGames && opt.platform) subParts.push(opt.platform);
        if (isGames && opt.status) subParts.push(tr(STATUS_LABEL[opt.status] || opt.status));
        if (opt.caption.trim()) subParts.push(opt.caption.trim());
        if (opt.name) { const n = String(data.name || '').trim(); if (n) subParts.push(n); }
        return {
            kind: KINDS[opt.key], icon: KINDS[opt.key].icon, isGames, format: opt.format,
            items: shown, hidden: Math.max(0, sorted.length - shown.length),
            stats: opt.stats ? stats : [], sub: subParts.join(' · '),
            order: opt.order, gap: opt.gap, round: opt.round, bg: opt.bg, blur: opt.blur, dim: opt.dim, bgColor: opt.bgColor, accent: opt.accent,
            titles: opt.titles, rating: opt.rating, platformChip: opt.platformChip, completed: opt.completed, title: opt.title
        };
    }

    /* ---------- Окно предпросмотра ---------- */
    let modal = null, url = null, blob = null, token = 0, timer = null;

    const seg = (id, rows) => `<div class="hx-seg flex-wrap" id="${id}">${rows.map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join('')}</div>`;
    const chk = (id, label, cls = '') => `<label class="flex items-center gap-2 text-sm text-gray-300 cursor-pointer ${cls}"><input type="checkbox" id="${id}" class="accent-purple-500"> ${label}</label>`;
    const LBL = 'text-[10px] uppercase font-black tracking-widest text-gray-500 mb-2';
    const HINT = 'text-[11px] text-gray-500 mt-1.5';
    const SEL = 'w-full bg-white/5 p-2.5 rounded-xl border border-white/10 text-white text-sm';
    const BTN = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white px-3 py-2 rounded-xl text-sm font-bold transition-all';

    const SEGS = { 'sc-type': 'type', 'sc-aorder': 'aorder', 'sc-format': 'format', 'sc-order': 'order', 'sc-grid': 'grid', 'sc-bg': 'bg', 'sc-round': 'round', 'sc-gap': 'gap' };
    const CHKS = { 'sc-titles': 'titles', 'sc-rating': 'rating', 'sc-chip': 'platformChip', 'sc-done': 'completed', 'sc-cover': 'withCover', 'sc-stats': 'stats', 'sc-name': 'name', 'sc-price': 'price' };
    const TXTS = { 'sc-title': 'title', 'sc-caption': 'caption' };

    function ensureModal() {
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'share-collection-modal';
        modal.className = 'hidden fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[70] p-4';
        modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
        modal.innerHTML = `
            <div class="glass no-hover w-full max-w-5xl rounded-3xl p-5 sm:p-6 max-h-[96vh] overflow-y-auto">
                <div class="flex items-center justify-between gap-3 mb-4">
                    <h3 class="text-lg font-black">Картинка для истории и рабочего стола</h3>
                    <button type="button" class="text-gray-400 hover:text-white px-2 py-1" onclick="closeModal('share-collection-modal')" aria-label="Закрыть">✕</button>
                </div>
                <div class="flex flex-col sm:flex-row gap-5">
                    <div id="sc-prev" class="shrink-0 mx-auto w-full" style="max-width:300px">
                        <img id="sc-img" alt="" class="w-full rounded-2xl border border-white/10 transition-opacity" style="aspect-ratio:9/16; object-fit:contain; background:#05050a">
                    </div>
                    <div class="flex-1 min-w-0 space-y-4">
                        ${seg('sc-tabs', [['main', 'Основное'], ['bg', 'Фон'], ['tiles', 'Плитки'], ['text', 'Текст']])}

                        <div data-panel="main" class="space-y-4">
                            <div id="sc-type-box" class="hidden"><p class="${LBL}">Что показать</p>${seg('sc-type', [['games', '🎮 Игры'], ['ach', '🏆 Достижения']])}
                                <p class="${HINT}" id="sc-type-hint"></p></div>
                            <div><p class="${LBL}">Формат</p>${seg('sc-format', [['story', '📱 Телефон 1080×1920'], ['wide', '🖥️ ПК 1920×1080']])}<p class="${HINT}">Телефон — для истории, ПК — для обоев.</p></div>
                            <div id="sc-aorder-box" class="hidden"><p class="${LBL}">Порядок платин</p>${seg('sc-aorder', [['recent', 'Сначала свежие'], ['oldest', 'Сначала старые'], ['alpha', 'По алфавиту'], ['random', '🎲 Случайно']])}</div>
                            <div id="sc-order-box"><p class="${LBL}">Порядок</p>${seg('sc-order', [['best', 'Лучшие по оценке'], ['recent', 'Недавно добавленные'], ['alpha', 'По алфавиту'], ['price', 'Сначала дорогие'], ['random', '🎲 Случайно']])}</div>
                            <div><p class="${LBL}">Сколько обложек (сетка)</p>${seg('sc-grid', [['auto', 'Авто'], ['3', '3×3'], ['4', '4×4'], ['5', '5×5'], ['6', '6×6'], ['7', '7×7'], ['8', '8×8'], ['10', '10×10'], ['12', '12×12'], ['all', 'Все']])}<p class="${HINT}">«Авто» — до 49 обложек, плитки покрупнее.</p></div>
                            <div id="sc-games" class="sc-only-games grid grid-cols-2 gap-3 hidden">
                                <div><p class="${LBL}">Платформа</p><select id="sc-platform" class="${SEL}"></select></div>
                                <div><p class="${LBL}">Статус</p><select id="sc-status" class="${SEL}"></select></div>
                            </div>
                            <details id="sc-more" class="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"><summary class="cursor-pointer text-sm font-bold text-gray-300 select-none">Ещё настройки</summary>
                            <div class="grid grid-cols-2 gap-3 items-end mt-3">
                                <div><p class="${LBL}">Оценка</p><select id="sc-minrating" class="${SEL}"><option value="0">Любая</option><option value="3">★ 3 и выше</option><option value="4">★ 4 и выше</option><option value="5">Только ★ 5</option></select></div>
                                ${chk('sc-cover', 'Только с обложками', 'pb-2.5')}
                            </div></details>
                        </div>

                        <div data-panel="bg" class="space-y-4 hidden">
                            <div><p class="${LBL}">Фон</p>${seg('sc-bg', [['cover', 'Размытая обложка'], ['photo', '🖼️ Своё фото'], ['grad', 'Градиент'], ['solid', 'Цвет']])}</div>
                            <div id="sc-photo-box" class="space-y-2 hidden">
                                <div class="flex flex-wrap gap-2">
                                    <button type="button" id="sc-photo-pick" class="${BTN}">📁 Выбрать фото</button>
                                    <button type="button" id="sc-photo-del" class="${BTN} hidden">✕ Убрать</button>
                                    <input type="file" id="sc-photo-file" accept="image/*" class="hidden">
                                </div>
                                <p class="text-[11px] text-gray-500">Фото хранится только в этом браузере и не сжимается. Для чёткого фона лучше крупное (от 1920 px).</p>
                            </div>
                            <div id="sc-blur-box"><p class="${LBL}">Размытие: <span id="sc-blur-v"></span></p><input type="range" id="sc-blur" min="0" max="100" class="w-full accent-purple-500"></div>
                            <div><p class="${LBL}">Затемнение: <span id="sc-dim-v"></span></p><input type="range" id="sc-dim" min="0" max="95" class="w-full accent-purple-500"></div>
                            <div id="sc-color-box" class="hidden"><p class="${LBL}">Цвет фона</p><input type="color" id="sc-bgcolor" class="w-14 h-10 rounded-lg bg-transparent border border-white/10 cursor-pointer"></div>
                            <div><p class="${LBL}">Акцентный цвет</p>
                                <div class="flex items-center gap-2"><input type="color" id="sc-accent" class="w-14 h-10 rounded-lg bg-transparent border border-white/10 cursor-pointer"><button type="button" id="sc-accent-reset" class="${BTN}">Как в теме</button></div>
                            </div>
                        </div>

                        <div data-panel="tiles" class="space-y-4 hidden">
                            <div><p class="${LBL}">Форма плиток</p>${seg('sc-round', [['sq', 'Квадрат'], ['soft', 'Мягкие'], ['round', 'Круглые'], ['circle', 'Круг']])}</div>
                            <div><p class="${LBL}">Расстояние</p>${seg('sc-gap', [['tight', 'Плотно'], ['normal', 'Обычное'], ['wide', 'Свободно']])}</div>
                            <div class="space-y-2">
                                ${chk('sc-titles', 'Названия на плитках')}
                                ${chk('sc-rating', 'Оценка ★ на плитках')}
                                ${chk('sc-chip', 'Логотип платформы на плитках (игры)', 'sc-only-games hidden')}
                                ${chk('sc-done', 'Отметка ✓ у пройденных (игры)', 'sc-only-games hidden')}
                            </div>
                            <p class="text-[11px] text-gray-500">Значки и названия появляются только на достаточно крупных плитках — на мелких мозаиках они не нужны.</p>
                        </div>

                        <div data-panel="text" class="space-y-4 hidden">
                            <div><p class="${LBL}">Свой заголовок</p><input type="text" id="sc-title" maxlength="24" placeholder="по умолчанию — название раздела" class="${SEL}"></div>
                            <div><p class="${LBL}">Своя подпись</p><input type="text" id="sc-caption" maxlength="40" placeholder="например: топ 2026" class="${SEL}"></div>
                            <div class="space-y-2">
                                ${chk('sc-stats', 'Показать панель с цифрами')}
                                ${chk('sc-name', 'Показать моё имя')}
                                ${chk('sc-price', 'Показать сумму трат')}
                            </div>
                        </div>

                        <div class="flex gap-2 pt-1">
                            <button type="button" id="sc-save" class="flex-1 bg-purple-600 hover:bg-purple-500 py-3 rounded-xl font-bold text-white btn-neon">⬇ Скачать PNG</button>
                            <button type="button" id="sc-send" class="hidden flex-1 bg-white/10 hover:bg-white/15 py-3 rounded-xl font-bold">📤 Поделиться</button>
                            <button type="button" id="sc-reset" class="${BTN}" title="Сбросить настройки картинки">↺</button>
                        </div>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(modal);
        if (!document.getElementById('sc-css')) {
            const st = document.createElement('style'); st.id = 'sc-css';
            st.textContent = '@media(max-width:639px){#sc-prev{position:sticky;top:-8px;z-index:5;padding:6px 0;background:rgba(14,12,24,.96)}#sc-img{max-height:34vh;width:auto!important;margin:0 auto;display:block}}#sc-more>summary{list-style:none}#sc-more[open]>summary{margin-bottom:2px}';
            document.head.appendChild(st);
        }

        $('sc-tabs').addEventListener('click', e => {
            const b = e.target.closest('[data-v]'); if (!b) return;
            $('sc-tabs').querySelectorAll('[data-v]').forEach(x => x.classList.toggle('is-on', x === b));
            modal.querySelectorAll('[data-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.panel !== b.dataset.v));
        });
        $('sc-tabs').querySelector('[data-v="main"]').classList.add('is-on');

        Object.keys(SEGS).forEach(id => $(id).addEventListener('click', e => {
            const b = e.target.closest('[data-v]'); if (!b) return;
            const k = SEGS[id];
            if (k === 'order' && b.dataset.v === 'random' && opt.order === 'random') opt.seed++;     // повторное нажатие — перемешать заново
            opt[k] = b.dataset.v; saveOpts(); syncControls(); refresh();
        }));
        Object.keys(CHKS).forEach(id => $(id).addEventListener('change', e => { opt[CHKS[id]] = e.target.checked; saveOpts(); refresh(); }));
        Object.keys(TXTS).forEach(id => $(id).addEventListener('input', e => { opt[TXTS[id]] = e.target.value; saveOpts(); refresh(); }));
        $('sc-platform').addEventListener('change', e => { opt.platform = e.target.value; refresh(); });
        $('sc-status').addEventListener('change', e => { opt.status = e.target.value; refresh(); });
        $('sc-minrating').addEventListener('change', e => { opt.minRating = Number(e.target.value) || 0; saveOpts(); refresh(); });
        $('sc-blur').addEventListener('input', e => { opt.blur[opt.bg === 'photo' && photo.img ? 'photo' : 'cover'] = Number(e.target.value); $('sc-blur-v').textContent = e.target.value; saveOpts(); refresh(); });
        $('sc-dim').addEventListener('input', e => { opt.dim = Number(e.target.value); $('sc-dim-v').textContent = e.target.value + '%'; saveOpts(); refresh(); });
        $('sc-bgcolor').addEventListener('input', e => { opt.bgColor = e.target.value; saveOpts(); refresh(); });
        $('sc-accent').addEventListener('input', e => { opt.accent = e.target.value; saveOpts(); refresh(); });
        $('sc-accent-reset').addEventListener('click', () => { opt.accent = ''; saveOpts(); syncControls(); refresh(); });

        $('sc-photo-pick').addEventListener('click', () => $('sc-photo-file').click());
        $('sc-photo-file').addEventListener('change', async e => {
            const f = e.target.files && e.target.files[0]; e.target.value = '';
            if (!f) return;
            if (!/^image\//i.test(f.type)) { showToast('Нужна картинка (JPG, PNG, WebP)', 'error'); return; }
            if (!(await setPhoto(f))) { showToast('Не удалось открыть это фото', 'error'); return; }
            await bgPut(f);
            photoReady = Promise.resolve();
            opt.bg = 'photo'; saveOpts(); syncControls(); refresh();
        });
        $('sc-photo-del').addEventListener('click', async () => {
            if (photo.url) URL.revokeObjectURL(photo.url);
            photo.img = null; photo.url = null;
            await bgPut(null);
            if (opt.bg === 'photo') opt.bg = 'cover';
            saveOpts(); syncControls(); refresh();
        });

        $('sc-reset').addEventListener('click', () => { Object.assign(opt, clone(DEF)); saveOpts(); syncControls(); refresh(); });
        $('sc-save').onclick = () => {
            if (!blob) return;
            const a = document.createElement('a'); a.href = url; a.download = `mirvel-${fname()}-${opt.format}.png`;
            document.body.appendChild(a); a.click(); a.remove();
        };
        $('sc-send').onclick = async () => {
            if (!blob) return;
            try { await navigator.share({ files: [new File([blob], `mirvel-${fname()}-${opt.format}.png`, { type: 'image/png' })] }); }
            catch (e) { if (e && e.name !== 'AbortError') showToast('Не удалось поделиться — скачайте картинку', 'error'); }
        };
        modal.addEventListener('mousedown', e => { if (e.target === modal) closeModal('share-collection-modal'); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal('share-collection-modal'); });
        new MutationObserver(() => {
            if (modal.classList.contains('hidden')) token++;
            if (modal.classList.contains('hidden') && url) { URL.revokeObjectURL(url); url = null; blob = null; $('sc-img').removeAttribute('src'); }
        }).observe(modal, { attributes: true, attributeFilter: ['class'] });
        return modal;
    }

    const fname = () => (opt.key === 'games' && opt.type === 'ach' ? 'achievements' : opt.key);
    function syncControls() {
        if (!modal) return;
        Object.keys(SEGS).forEach(id => $(id).querySelectorAll('[data-v]').forEach(b => b.classList.toggle('is-on', b.dataset.v === opt[SEGS[id]])));
        Object.keys(CHKS).forEach(id => { $(id).checked = !!opt[CHKS[id]]; });
        Object.keys(TXTS).forEach(id => { if ($(id).value !== opt[TXTS[id]]) $(id).value = opt[TXTS[id]]; });
        $('sc-minrating').value = String(opt.minRating);
        const bk = opt.bg === 'photo' && photo.img ? 'photo' : 'cover';
        $('sc-blur').value = opt.blur[bk]; $('sc-blur-v').textContent = opt.blur[bk];
        $('sc-dim').value = opt.dim; $('sc-dim-v').textContent = opt.dim + '%';
        $('sc-bgcolor').value = opt.bgColor;
        let themeRgb = '139, 92, 246';
        try { themeRgb = (getComputedStyle(document.body).getPropertyValue('--theme-rgb') || themeRgb).trim() || themeRgb; } catch (_) {}
        $('sc-accent').value = opt.accent || rgbToHex(themeRgb);
        $('sc-photo-box').classList.toggle('hidden', opt.bg !== 'photo');
        $('sc-photo-del').classList.toggle('hidden', !photo.img);
        $('sc-blur-box').classList.toggle('hidden', opt.bg !== 'cover' && opt.bg !== 'photo');
        $('sc-color-box').classList.toggle('hidden', opt.bg !== 'solid');
        const isG = opt.key === 'games', isA = isG && opt.type === 'ach';
        $('sc-type-box').classList.toggle('hidden', !isG);
        $('sc-type-hint').textContent = isA ? 'Витрина платин: обложки, трофейный уровень, число ачивок и последние платины.' : 'Мозаика обложек всей коллекции игр.';
        $('sc-aorder-box').classList.toggle('hidden', !isA);
        $('sc-order-box').classList.toggle('hidden', isA);
        $('sc-more').classList.toggle('hidden', isA);
        const wide = opt.format === 'wide';
        $('sc-prev').style.maxWidth = wide ? '480px' : '300px';
        $('sc-img').style.aspectRatio = wide ? '16/9' : '9/16';
    }

    function fillGameFilters() {
        const isGames = opt.key === 'games' && opt.type !== 'ach';
        modal.querySelectorAll('.sc-only-games').forEach(el => el.classList.toggle('hidden', !isGames));
        if (!isGames) return;
        const games = (data.games || []).filter(g => !isGameHidden(g));
        const plats = [...new Set(games.map(g => g.platform).filter(Boolean))].sort((a, b) => a.localeCompare(b, locale()));
        const sts = Object.keys(STATUS_LABEL).filter(k => games.some(g => g.status === k));
        if (opt.platform && !plats.includes(opt.platform)) opt.platform = '';
        if (opt.status && !sts.includes(opt.status)) opt.status = '';
        const optH = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
        $('sc-platform').innerHTML = optH('', 'Все платформы', opt.platform) + plats.map(p => optH(p, p, opt.platform)).join('');
        $('sc-status').innerHTML = optH('', 'Любой статус', opt.status) + sts.map(k => optH(k, STATUS_LABEL[k], opt.status)).join('');
    }

    function refresh() {
        clearTimeout(timer);
        timer = setTimeout(render, 110);
    }
    async function render() {
        const my = ++token;
        const img = $('sc-img');
        img.style.opacity = '0.45';
        try {
            const cv = await build(describe());
            const b = await new Promise(res => cv.toBlob(res, 'image/png'));
            if (!b) throw new Error('toBlob');
            if (my !== token || modal.classList.contains('hidden')) return;     // выбрали другую версию или окно уже закрыли
            if (url) URL.revokeObjectURL(url);
            blob = b; url = URL.createObjectURL(b);
            img.src = url;
            const canSend = !!(navigator.canShare && navigator.canShare({ files: [new File([b], 'x.png', { type: 'image/png' })] }));
            $('sc-send').classList.toggle('hidden', !canSend);
        } catch (e) {
            console.warn('[MIRVEL] share collection:', e);
            showToast('Не удалось собрать карточку', 'error');
        } finally { if (my === token) img.style.opacity = '1'; }
    }

    function open(key, type) {
        if (!KINDS[key]) return;
        const ach = key === 'games' && type === 'ach';
        if (!ach && !(data[key] || []).length) { showToast('В коллекции пока пусто'); return; }
        if (opt.key !== key) { opt.platform = ''; opt.status = ''; }
        opt.key = key; opt.type = ach ? 'ach' : 'games';
        ensureModal();
        fillGameFilters();
        syncControls();
        modal.classList.remove('hidden');
        ensurePhoto();
        render();
    }
    window.shareCollection = open;

    /* ---------- Кнопка «Поделиться» в шапках страниц ---------- */
    function addButtons() {
        ['cds', 'vinyls', 'games'].forEach(key => {
            const bar = document.querySelector(`#${key} > div:first-child > div:last-child`);
            if (!bar || bar.querySelector('[data-share-col]')) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.shareCol = key;
            b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white p-3 rounded-xl text-sm font-bold transition-all';
            b.title = 'Картинка для истории и рабочего стола';
            b.textContent = '📤 Поделиться';
            b.addEventListener('click', () => open(key, 'games'));
            bar.insertBefore(b, bar.firstChild);
        });
    }

    function addAchButton() {
        const bar = document.querySelector('#achievements > div:first-child');
        if (!bar || bar.querySelector('[data-share-ach]')) return;
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.shareAch = '1';
        b.className = 'bg-white/5 border border-white/10 hover:bg-white/10 text-white px-4 py-3 rounded-xl text-sm font-bold transition-all shrink-0';
        b.title = 'Картинка с платинами и достижениями';
        b.textContent = '📤 Поделиться';
        b.addEventListener('click', () => open('games', 'ach'));
        bar.appendChild(b);
    }

    const renderBase = renderAll;
    renderAll = function () { renderBase(); addButtons(); addAchButton(); };
    addButtons(); addAchButton();
    updateUI();
})();
} catch (err) { console.error('[MIRVEL] 24-share-collection.js', err); }
