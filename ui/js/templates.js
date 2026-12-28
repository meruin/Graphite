// Ready-made pages
import { uid, day, niceDay } from './util.js'
import { menu } from './ui.js'
import { add, app } from './store.js'
import { block } from './blocks.js'
import { column, option, row } from './cells.js'
const T = s => s.replace(/^\n+|\n+$/g, '').split('\n').map(l => { const p = l.match(/^\s*/)[0].length / 2, x = l.trimStart(), m = x.match(/^(#{1,3}|\[\]|-|>|!|1\.|>>)\s(.*)$/); if (x === '~') return block(); return m ? block({ '#': 'h1', '##': 'h2', '###': 'h3', '[]': 'todo', '-': 'ul', '>': 'quote', '!': 'call', '1.': 'ol', '>>': 'toggle' }[m[1]], m[2], { in: p, ...(m[1] === '[]' && { done: false }) }) : block('p', x, { in: p }) })
const table = (cols, rows, views) => { const r = rows.map(v => row(Object.fromEntries(v.map((x, i) => { const c = cols[i]; return [c.id, c.type === 'select' && x ? c.opts.find(o => o.name === x).id : c.type === 'multi' && x ? x.split(',').map(n => c.opts.find(o => o.name === n).id) : x] }).filter(x => x[1] !== '')))); return block('db', '', { db: { cols, rows: r, view: 0, views: views(cols) } }) }, pick = (n, ...o) => column(n, 'select', { opts: o.map(([x, c]) => option(x, 0, c)) }), tv = (name = 'Table') => ({ id: uid(), type: 'table', name }), bv = (by, name = 'Board') => ({ id: uid(), type: 'board', name, by })
const note = (x, y, color, html, w = 230, h = 150, more = {}) => ({ id: uid(), t: 'note', x, y, w, h, color, html, ...more }), text = (x, y, html, size = 30, w = 420) => ({ id: uid(), t: 'text', x, y, w, h: size * 1.4, html, size }), shape = (x, y, s, color, html, w = 170, h = 90) => ({ id: uid(), t: 'shape', x, y, w, h, shape: s, color, fill: 'soft', html }), line = (a, b, more = {}) => ({ id: uid(), t: 'line', a: { id: a.id }, b: { id: b.id }, kind: 'curve', cb: 'arrow', ca: '', w: 2.5, color: '', ...more }), frame = (x, y, w, h, name) => ({ id: uid(), t: 'frame', x, y, w, h, name })
export const TEMPLATES = [
  ['Meeting notes', '🗣️', () => ({ blocks: [...T(`! ${niceDay(day())} · Who was there: \n## What it is about\n- \n## Notes\n- \n## Decided\n- \n## To do\n[] `)] })],
  ['Week plan', '🗓️', () => ({ blocks: T(`## This week's goal\n! The one thing that has to happen\n## Monday\n[] \n## Tuesday\n[] \n## Wednesday\n[] \n## Thursday\n[] \n## Friday\n[] \n## Weekend\n[] `) })],
  ['Project board', '🚀', () => { const s = pick('Status', ['To do', 'grey'], ['Doing', 'blue'], ['Done', 'green']), c = [column('Task'), s, pick('Priority', ['High', 'red'], ['Normal', 'yellow'], ['Low', 'grey']), column('Due', 'date'), column('Progress', 'bar')]; return { blocks: [...T('## What we want to reach\n~'), table(c, [['Write down the idea', 'Done', 'Normal', '', 100], ['Make a first version', 'Doing', 'High', day(new Date(Date.now() + 5 * 864e5)), 40], ['Show it to someone', 'To do', 'Normal', '', 0]], () => [bv(s.id), tv()]), block()] } }],
  ['Reading list', '📚', () => { const s = pick('Status', ['Want to read', 'grey'], ['Reading', 'blue'], ['Finished', 'green']), c = [column('Book'), column('Author'), s, column('Pages', 'num'), column('Finished', 'date')]; return { blocks: [table(c, [['', '', 'Want to read', '', ''], ['', '', 'Want to read', '', '']], () => [tv(), bv(s.id)]), ...T('## Best quotes\n> ')] } }],
  ['Budget', '💰', () => { const c = [column('What'), pick('Kind', ['Home', 'blue'], ['Food', 'green'], ['Fun', 'pink'], ['Travel', 'orange'], ['Other', 'grey']), column('Amount', 'num'), column('Date', 'date'), column('Paid', 'check')]; return { blocks: [...T('The sum is under the Amount column.'), table(c, [['Rent', 'Home', '', '', ''], ['Groceries', 'Food', '', '', '']], () => [tv()]), block()] } }],
  ['Brainstorm', '💡', () => { const root = { id: uid(), text: 'The question', kids: ['Idea one', 'Idea two', 'Idea three'].map(t => ({ id: uid(), text: t, kids: [] })) }; return { mode: 'canvas', items: [text(0, 0, 'Brainstorm', 44), { id: uid(), t: 'mind', x: 0, y: 110, root, color: 'teal' }, note(520, 90, 'yellow', '<b>Crazy ideas</b><br>No idea is too strange here.'), note(780, 90, 'green', '<b>Keep</b>'), note(520, 270, 'pink', '<b>Maybe</b>'), note(780, 270, 'blue', '<b>Next step</b>')] } }],
  ['Flowchart', '🔀', () => { const a = shape(0, 0, 'oval', 'green', 'Start'), b = shape(0, 160, 'round', 'blue', 'Do something'), c = shape(-20, 320, 'diamond', 'yellow', 'Did it work?', 210, 130), d = shape(0, 530, 'oval', 'green', 'Finished'), e = shape(300, 340, 'round', 'red', 'Fix it'); return { mode: 'canvas', items: [a, b, c, d, e, line(a, b), line(b, c), line(c, d, { text: 'Yes' }), line(c, e, { text: 'No' }), line(e, b, { kind: 'elbow' })] } }],
  ['Pros and cons', '⚖️', () => ({ mode: 'canvas', items: [frame(-30, -30, 380, 470, 'For'), frame(400, -30, 380, 470, 'Against'), note(0, 10, 'green', '', 320, 120), note(0, 150, 'green', '', 320, 120), note(430, 10, 'red', '', 320, 120), note(430, 150, 'red', '', 320, 120)] })],
  ['Slides', '🎬', () => { const f = [0, 1, 2].map(i => frame(i * 1060, 0, 960, 540, ['Title', 'The idea', 'Thank you'][i])); return { mode: 'canvas', items: [...f, text(110, 190, '<b>Title of your talk</b>', 64, 760), text(114, 300, 'Your name', 28, 500), text(1160, 70, '<b>The idea</b>', 48, 700), note(1160, 180, 'teal', 'First point', 240, 260, { size: 22 }), note(1440, 180, 'violet', 'Second point', 240, 260, { size: 22 }), note(1720, 180, 'orange', 'Third point', 240, 260, { size: 22 }), text(2380, 220, '<b>Thank you!</b>', 64, 600)] } }]
]
export function newFrom(at) { menu(at.left, at.bottom + 6, TEMPLATES.map(([n, e, f]) => ['page', n, () => app.go('page', add({ title: n, icon: e, ...f() }).id)])); document.querySelectorAll('.menu button').forEach((b, i) => b.querySelector('.i').replaceWith(Object.assign(document.createElement('em'), { className: 'emj', textContent: TEMPLATES[i][1] }))) }
export function welcome() {
  const p = add({ title: 'Welcome to Graphite', icon: '👋', blocks: T(`Everything you write is a <b>block</b>. Press Enter for a new one and type <code>/</code> to see all kinds.
## Try it
[] Tick this box
[] Type <code>/</code> on an empty line and pick a table
[] Select some text to make it <b>bold</b>, <mark data-c="yellow">highlighted</mark> or a link
[] Drag a block with the dots on its left
[] Press <b>Canvas</b> at the top to see this page on a drawing board
## Good to know
- <b>Ctrl+K</b> finds anything
- <b>@</b> or <b>[[</b> links to another page
- <b>Today</b> on the left opens your journal
- All to-dos from every page are in <b>Tasks</b>
>> More shortcuts
  <code>#</code> and a space makes a heading, <code>-</code> a list, <code>[]</code> a to-do, <code>></code> a quote
  <code>**bold**</code>, <code>*italic*</code>, <code>\`code\`</code> and <code>==highlight==</code> work while you type
  Ctrl+D duplicates a block, Alt+Shift+↑ and ↓ move it, Tab moves it to the right
! Your pages are saved on this PC all the time. Older versions are in the menu at the top right.`) }); const a = note(780, 10, 'yellow', 'This is a note. Double-click it to write.'), b = shape(800, 230, 'round', 'teal', 'Drag from a dot to connect things', 200, 90); p.items = [{ id: uid(), t: 'doc', x: 0, y: 0, w: 720, h: 200 }, a, b, line(a, b), { id: uid(), t: 'mind', x: 780, y: 390, color: 'violet', root: { id: uid(), text: 'Mind map', kids: [{ id: uid(), text: 'Tab adds a branch', kids: [] }, { id: uid(), text: 'Enter adds another', kids: [] }] } }]; return p
}
