// All pages, in memory and saved as one file per page
import { uid, day, niceDay } from './util.js'
import { call, toast } from './ui.js'
import { block, textOf, safeBlock } from './blocks.js'
import { cleanHtml, plain, pageId } from './inline.js'
export const pages = new Map(), app = { go() {}, draw() {} }; const texts = new WeakMap(), waiting = new Map(), hooks = new Set()
export const changed = f => (hooks.add(f), () => hooks.delete(f)), tell = (id, what) => { for (const f of hooks) f(id, what) }
export const nameOf = p => p?.title?.trim() || (p?.journal ? niceDay(p.journal) : 'Untitled'), name = id => pages.has(id) ? nameOf(pages.get(id)) : 'Missing page'
export const live = () => [...pages.values()].filter(p => !p.trash), kids = id => live().filter(p => (p.parent && pages.has(p.parent) && !pages.get(p.parent).trash ? p.parent : null) === (id ?? null) && !p.journal).sort((a, b) => (a.order ?? a.created) - (b.order ?? b.created))
export const newPage = (more = {}) => ({ id: uid(), title: '', created: Date.now(), updated: Date.now(), tags: [], blocks: [block()], items: [], mode: 'page', ...more })
export function readPage(text) {
  const p = JSON.parse(text); if (!pageId(p?.id) || !Array.isArray(p.blocks)) throw new Error('Not a page'); const T = new Set(), blocks = p.blocks.map(safeBlock).filter(Boolean); for (const b of blocks) { if (T.has(b.id)) b.id = uid(); T.add(b.id) }
  return { ...newPage(), ...p, title: String(p.title ?? ''), tags: Array.isArray(p.tags) ? p.tags.filter(t => typeof t === 'string') : [], blocks: blocks.length ? blocks : [block()], items: (Array.isArray(p.items) ? p.items : []).filter(i => i && typeof i === 'object' && pageId(i.id)).map(i => i.html ? { ...i, html: cleanHtml(String(i.html)) } : i) }
}
export async function load() { const { list, bad } = await call('load'); for (const t of list) try { const p = readPage(t); pages.set(p.id, p) } catch { bad.push('?') } if (bad.length) toast(`${bad.length} page${bad.length > 1 ? 's' : ''} could not be read and ${bad.length > 1 ? 'were' : 'was'} left as it is.`, true); return pages.size }
/** Keeps a changed page and writes it to disk shortly after */
export function put(p, { quiet, touch = true } = {}) { p = touch ? { ...p, updated: Date.now() } : p; pages.set(p.id, p); clearTimeout(waiting.get(p.id)); waiting.set(p.id, setTimeout(() => write(p.id), 350)); if (!quiet) tell(p.id, 'page'); return p }
let failed = false; const writing = new Set()
function write(id) { clearTimeout(waiting.get(id)); waiting.delete(id); const p = pages.get(id); if (!p) return; const w = call('save', { id, text: JSON.stringify(p) }).then(() => { failed = false }, e => { waiting.set(id, setTimeout(() => write(id), 4000)); if (!failed) toast('Your changes could not be saved yet. ' + e.message, true); failed = true }).finally(() => writing.delete(w)); writing.add(w); return w }
export async function flush() { await Promise.all([...waiting.keys()].map(write)); await Promise.all(writing) }
export const edit = (id, patch, o) => pages.has(id) ? put({ ...pages.get(id), ...patch }, o) : null
export function add(more) { const p = put(newPage(more)); tell(p.id, 'list'); return p }
const under = id => [id, ...live().filter(p => p.parent === id).flatMap(p => under(p.id))]
export function trash(id) { const t = Date.now(); for (const x of under(id)) edit(x, { trash: t }, { touch: false }); tell(id, 'list') }
export function restore(id) { const p = pages.get(id), t = p.trash; const { trash: _, ...q } = p; put(q, { touch: false }); for (const x of [...pages.values()]) if (x.trash === t && x.parent === id) restore(x.id); tell(id, 'list') }
export async function destroy(id) { clearTimeout(waiting.get(id)); waiting.delete(id); await Promise.all(writing); const p = pages.get(id); if (!p) return; await call('remove', { id, empty: isEmpty(p) }); pages.delete(id); tell(id, 'list') }
export const isUnder = (id, top) => { for (let p = pages.get(id), n = 0; p && n < 99; p = pages.get(p.parent), n++) if (p.id === top) return true; return false }
export const journal = d => live().find(p => p.journal === d) ?? null
export const openJournal = (d = day()) => (journal(d) ?? add({ journal: d })).id
export const allTags = () => { const n = new Map(); for (const p of live()) for (const t of p.tags) n.set(t, (n.get(t) ?? 0) + 1); return [...n].sort((a, b) => a[0].localeCompare(b[0])) }
const mind = n => n ? [n.text, ...(n.kids ?? []).flatMap(mind)] : []
export function body(p) { let t = texts.get(p); if (t === undefined) texts.set(p, t = [...p.blocks.map(textOf), ...p.items.flatMap(i => i.html ? [plain(i.html)] : i.t === 'mind' ? mind(i.root) : [i.text ?? '', i.name ?? ''])].filter(Boolean).join('\n')); return t }
export const isEmpty = p => !p.title.trim() && !p.items.some(i => i.t !== 'doc') && p.blocks.every(b => ['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'todo'].includes(b.t) && !plain(b.html).trim())
export function linksTo(id) { const m = `data-page="${id}"`, r = []; for (const p of live()) if (p.id !== id) { const b = p.blocks.find(b => b.page === id || b.t !== 'code' && b.html?.includes(m)); if (b) r.push([p, b.page ? '' : plain(b.html)]); else if (p.items.some(i => i.page === id || i.html?.includes(m))) r.push([p, 'On the canvas']) } return r }
export const findTitle = t => { t = t.toLowerCase(); return live().find(p => nameOf(p).toLowerCase() === t)?.id ?? null }
export function search(q, max = 40) {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean), r = []; if (!w.length) return live().sort((a, b) => b.updated - a.updated).slice(0, max).map(p => ({ p, bit: '' }))
  for (const p of live()) { const t = nameOf(p).toLowerCase(), b = body(p), l = b.toLowerCase(), g = p.tags.join(' ').toLowerCase(); if (!w.every(x => t.includes(x) || l.includes(x) || g.includes(x))) continue; let s = 0; for (const x of w) s += t.startsWith(x) ? 6 : t.includes(x) ? 4 : g.includes(x) ? 2 : 1; const i = Math.min(...w.map(x => l.indexOf(x)).filter(i => i >= 0)); r.push({ p, s, bit: isFinite(i) ? (i > 30 ? '…' : '') + b.slice(Math.max(0, i - 30), i + 90).replace(/\s+/g, ' ') : '' }) }
  return r.sort((a, b) => b.s - a.s || b.p.updated - a.p.updated).slice(0, max)
}
