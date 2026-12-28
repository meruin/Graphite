// The page being worked on: its content, undo and redo. Content is never changed in place, so an old state can simply be kept.
import { pages, put } from './store.js'
export function openDoc(id) {
  const seen = new Set(), undo = [], redo = []; let last = '', at = 0, sel = null
  const take = p => ({ blocks: p.blocks, items: p.items, title: p.title })
  const D = {
    id, get page() { return pages.get(id) }, get blocks() { return pages.get(id).blocks }, get items() { return pages.get(id).items }, get canUndo() { return undo.length > 0 }, get canRedo() { return redo.length > 0 },
    note(s) { sel = s }, watch(f) { seen.add(f); return () => seen.delete(f) }, seal() { last = '' },
    /** patch: blocks, items or title. Steps with the same group shortly after each other are undone together. */
    change(patch, group = '', from = null) { const now = Date.now(); if (!group || group !== last || now - at > 1200) { undo.push({ s: take(D.page), sel }); if (undo.length > 300) undo.shift() } last = group; at = now; redo.length = 0; put({ ...D.page, ...patch }, { quiet: !('title' in patch) }); for (const f of seen) f(patch, from) },
    back() { step(undo, redo) }, forth() { step(redo, undo) }
  }
  function step(a, b) { const x = a.pop(); if (!x) return; b.push({ s: take(D.page), sel }); last = ''; put({ ...D.page, ...x.s }); for (const f of seen) f(x.s, 'undo', x.sel) }
  return D
}
