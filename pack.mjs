/**
 * Необязательная сборка статических пакетов MIRVEL HUB. Запуск из корня проекта: node pack.mjs
 * Порядок задаёт SCRIPTS. Стили идут в порядке #mh-css-sources. Пакеты генерируются из исходных файлов.
 * Без npm, сети, eval и изменений области видимости глобальных переменных.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Script } from 'node:vm';
const js = new URL('./js/', import.meta.url);
const read = name => readFileSync(new URL(name, js), 'utf8');
const loader = read('00-storage.js');
const build = loader.match(/const BUILD = '([\d.]+)'/)[1];
const list = loader.match(/const SCRIPTS = \[([\s\S]+?)\];/)[1];
const files = [...list.matchAll(/['"]([\w.-]+\.js)['"]/g)].map(m => m[1]);
if (!files.length || new Set(files).size !== files.length || list.replace(/['"][\w.-]+\.js['"]|[\s,]/g, '')) throw Error('Проверь массив SCRIPTS');
const stops = new Set(['03-achievements.js', '12-app.js', 'i18n.js', '24-share-collection.js',
    '40-games-extras.js', '54-tags.js', '72-play-queue.js', files.at(-1)]);
const dictionary = 'i18n-dict.js';
if (!files.includes(dictionary) || files.indexOf(dictionary) + 1 !== files.indexOf('i18n.js')) throw Error('Проверь порядок i18n');
new Script(read(dictionary), { filename: dictionary });
const groups = [];
const output = new Map();
let start = 0;
for (const [index, file] of files.entries()) {
    if (!stops.has(file)) continue;
    const end = index + 1;
    const name = 'packs/hub-' + String(groups.length + 1).padStart(2, '0') + '.js';
    const code = files.slice(start, end).filter(f => f !== dictionary).map(f => {
        const src = read(f).trim();
        new Script(src, { filename: f });
        // Заголовок автора остаётся в исходном файле. Сохраняем лицензии, шаблоны HTML и переносы строк.
        const body = src.replace(/^\/\*(?![!*])(?:(?!\*\/)[\s\S])*?\*\/\s*/, h =>
            /copyright|license|@preserve|SPDX/i.test(h) ? h : '');
        // Независимые модули в самовызывающихся функциях не должны останавливать друг друга при ошибке.
        const unit = body.startsWith('(() => {') && body.endsWith('})();')
            ? `try {\n${body}\n} catch (err) { console.error('[MIRVEL] ${f}', err); }` : body;
        return `\n;/* ${f} */\n${unit}\n`;
    }).join('');
    new Script(code, { filename: name });
    groups.push([name, start, end]);
    output.set(name, code);
    start = end;
}
const marker = /^    const PACKS = .*; \/\/ generated$/m;
if (!marker.test(loader)) throw Error('Не найдена строка PACKS');
const updated = loader.replace(marker, '    const PACKS = ' + JSON.stringify({build, groups}) + '; // generated');
new Script(updated);
const html = read('../index.html');
if (!html.includes('src="js/00-storage.js?v=' + build + '"')) throw Error('Версии в index.html и BUILD должны совпадать');
const cssList = html.match(/<template id="mh-css-sources">([\s\S]*?)<\/template>/)?.[1] || '';
const cssFiles = [...cssList.matchAll(/href="(css\/[\w.-]+\.css)\?v=[\d.]+"/g)].map(m => m[1]);
if (!cssFiles.length || cssFiles.length !== (cssList.match(/<link\b/g) || []).length ||
    new Set(cssFiles).size !== cssFiles.length || cssFiles.includes('css/hub.pack.css')) throw Error('Проверь #mh-css-sources');
const css = cssFiles.map(name => {
    const text = read('../' + name);
    if (/@(import|charset|namespace)\b/i.test(text)) throw Error('Проверь директивы в ' + name);
    return text;
}).join('\n\n');
const cssLink = /(<link id="mh-css-pack" rel="stylesheet" href="css\/hub\.pack\.css\?v=)[\d.]+"/;
if (!cssLink.test(html)) throw Error('В index.html отсутствует #mh-css-pack');
const nextHtml = html.replace(cssLink, (_, prefix) => prefix + build + '"');
mkdirSync(new URL('packs/', js), { recursive: true });
writeFileSync(new URL('../css/hub.pack.css', js), css);
if (nextHtml !== html) writeFileSync(new URL('../index.html', js), nextHtml);
for (const [name, code] of output) writeFileSync(new URL(name, js), code);
writeFileSync(new URL('00-storage.js', js), updated);
console.log('MIRVEL HUB v' + build, (files.length - 1) + ' модуль → ' + groups.length + ' пакетов + отдельный словарь, CSS: ' + cssFiles.length + ' → 1');
