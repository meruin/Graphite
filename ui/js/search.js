// Ctrl+K: find a page or do something
import { h, icon } from './util.js'
import { search, nameOf, app, openJournal, add, findTitle } from './store.js'
import { pageIcon } from './pageview.js'
let open = null
export function quick() {
  if (open) return open.close(); let i = 0, items = []; const input = h('input', { placeholder: 'Search pages or type a command', 'aria-label': 'Search', spellcheck: 'false' }), list = h('div', { class: 'ql', role: 'listbox' }), d = h('dialog', { class: 'quick', 'aria-label': 'Search' }, h('label', {}, icon('search', 22), input), list), run = o => { d.close(); o.go() }
  const DO = [['New page', 'plus', () => app.fresh()], ['New canvas', 'canvas', () => app.fresh({ mode: 'canvas' })], ['Today\'s journal', 'cal', () => app.go('page', openJournal())], ['All pages', 'home', () => app.go('all')], ['Tasks', 'todo', () => app.go('tasks')], ['Settings', 'gear', () => app.settings()], ['Bin', 'trash', () => app.go('bin')]]
  const lit = (t, q) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean), l = t.toLowerCase(), out = []; let p = 0; while (p < t.length) { let b = -1, n = 0; for (const x of w) { const k = l.indexOf(x, p); if (k >= 0 && (b < 0 || k < b)) { b = k; n = x.length } } if (b < 0) break; out.push(t.slice(p, b), h('mark', {}, t.slice(b, b + n))); p = b + n } return [...out, t.slice(p)] }
  function fill() {
    const q = input.value.trim(), c = DO.filter(x => q ? x[0].toLowerCase().includes(q.toLowerCase()) : false).map(([n, ic, go]) => ({ n, el: icon(ic, 19), go })), r = search(q, q ? 30 : 8).filter(({ p }) => p.id !== (q ? null : app.at)).map(({ p, bit }) => ({ n: nameOf(p), bit, el: pageIcon(p, 19), go: () => app.go('page', p.id) })); items = [...c, ...r]; if (!q) items.push(...DO.slice(0, 3).map(([n, ic, go]) => ({ n, el: icon(ic, 19), go }))); else if (!findTitle(q)) items.push({ n: `New page "${q}"`, el: icon('plus', 19), go: () => app.go('page', add({ title: q }).id) }); i = 0
    list.replaceChildren(...items.map((o, k) => h('button', { role: 'option', class: k ? '' : 'on', onclick: () => run(o), onpointermove: () => { if (i !== k) { i = k; mark() } } }, h('span', { class: 'ic' }, o.el), h('span', {}, h('b', {}, q ? lit(o.n, q) : o.n), o.bit && h('small', {}, lit(o.bit, q))))))
  } const mark = () => [...list.children].forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) b.scrollIntoView({ block: 'nearest' }) })
  input.addEventListener('input', fill); d.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark() } else if (e.key === 'Enter' && items[i]) { e.preventDefault(); run(items[i]) } }); d.addEventListener('click', e => { if (e.target === d) d.close() }); d.addEventListener('close', () => { d.remove(); open = null }); document.body.append(d); open = d; d.showModal(); fill(); input.focus()
}
