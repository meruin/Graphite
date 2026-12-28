// What can be in a table: kinds of columns, values as text, sorting and filtering
import { uid, COLORS, asDate, niceDay } from './util.js'
export const KINDS = { text: ['Text', 'text'], num: ['Number', 'num'], select: ['Choice', 'tag'], multi: ['Tags', 'ul'], check: ['Checkbox', 'todo'], date: ['Date', 'cal'], bar: ['Progress', 'bar'], url: ['Link', 'link'] }
export const column = (name, type = 'text', more = {}) => ({ id: uid(), name, type, ...(type === 'select' || type === 'multi' ? { opts: [] } : {}), ...more }), option = (name, i = 0, c) => ({ id: uid(), name, c: c ?? COLORS[i % COLORS.length] })
export const row = (cells = {}) => ({ id: uid(), cells })
export function newTable(head = ['Name', 'Status', 'Date'], rows) {
  if (rows) { const w = Math.max(head.length, ...rows.map(r => r.length)), cols = Array.from({ length: w }, (_, i) => column(head[i] || 'Column ' + (i + 1))); return { cols, rows: rows.map(r => row(Object.fromEntries(r.map((v, i) => [cols[i].id, v]).filter(x => x[1] !== '')))), views: [{ id: uid(), type: 'table', name: 'Table' }], view: 0 } }
  const opts = [option('To do', 0, 'grey'), option('Doing', 0, 'blue'), option('Done', 0, 'green')], cols = [column('Name'), column('Status', 'select', { opts }), column('Date', 'date')]
  return { cols, rows: [row(), row(), row()], views: [{ id: uid(), type: 'table', name: 'Table' }, { id: uid(), type: 'board', name: 'Board', by: cols[1].id }], view: 0 }
}
export const newBoard = () => { const d = newTable(); d.rows = [row({ [d.cols[0].id]: 'First task', [d.cols[1].id]: d.cols[1].opts[0].id })]; return { ...d, view: 1 } }
const opt = (c, id) => c.opts?.find(o => o.id === id)
export function cellText(c, v) {
  if (v == null || v === '') return ''
  switch (c.type) { case 'select': return opt(c, v)?.name ?? ''; case 'multi': return Array.isArray(v) ? v.map(x => opt(c, x)?.name).filter(Boolean).join(', ') : ''; case 'check': return v ? 'Yes' : ''; case 'date': return /^\d{4}-\d\d-\d\d$/.test(v) ? niceDay(v, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; case 'bar': return v + ' %'; default: return String(v) }
}
export const tableText = d => d.cols.map(c => c.name).join(' ') + '\n' + d.rows.map(r => d.cols.map(c => cellText(c, r.cells[c.id])).join(' ')).join('\n')
const number = s => { const n = parseFloat(String(s).replace(/\s/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(n) ? n : null }
/** Changes the kind of a column and keeps as much of what is in it as possible */
export function convert(d, id, type) {
  const old = d.cols.find(c => c.id === id); if (old.type === type) return d; const c = { id, name: old.name, type, w: old.w }, pick = type === 'select' || type === 'multi'; if (pick) c.opts = old.opts?.slice() ?? []
  const make = t => { let o = c.opts.find(o => o.name === t); if (!o) c.opts.push(o = option(t, c.opts.length)); return o.id }
  const rows = d.rows.map(r => {
    const v = r.cells[id]; if (v == null || v === '') return r; const t = cellText(old, v); let n
    if (type === 'select') n = old.type === 'multi' ? v[0] : t ? make(t) : ''; else if (type === 'multi') n = old.type === 'select' ? [v] : t.split(',').map(x => x.trim()).filter(Boolean).map(make); else if (type === 'num') n = number(t); else if (type === 'bar') { n = number(t); if (n != null) n = Math.max(0, Math.min(100, Math.round(n))) }
    else if (type === 'check') n = /^(yes|true|x|1|done|ja|igen)$/i.test(t); else if (type === 'date') { const m = String(v).match(/^\d{4}-\d\d-\d\d$/); const x = m ? null : new Date(t); n = m ? v : isNaN(x) ? '' : `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` } else n = t
    return { ...r, cells: { ...r.cells, [id]: n ?? '' } }
  }); return { ...d, cols: d.cols.map(x => x.id === id ? c : x), rows }
}
const key = (c, v) => v == null || v === '' || v === false ? null : c.type === 'num' || c.type === 'bar' ? Number(v) : c.type === 'select' ? c.opts.findIndex(o => o.id === v) : c.type === 'check' ? 1 : c.type === 'date' ? asDate(v).getTime() : cellText(c, v).toLowerCase()
export function visible(d, view, find = '') {
  let l = d.rows; const q = find.trim().toLowerCase(); if (q) l = l.filter(r => d.cols.some(c => cellText(c, r.cells[c.id]).toLowerCase().includes(q)))
  for (const f of view.filter ?? []) { const c = d.cols.find(c => c.id === f.col); if (!c) continue; l = l.filter(r => { const v = r.cells[c.id], e = v == null || v === '' || v === false || Array.isArray(v) && !v.length; return f.is === 'empty' ? e : f.is === 'full' ? !e : c.type === 'multi' ? v?.includes(f.v) : v === f.v }) }
  const c = view.sort && d.cols.find(c => c.id === view.sort.col); if (c) { const s = view.sort.down ? -1 : 1; l = [...l].sort((a, b) => { const x = key(c, a.cells[c.id]), y = key(c, b.cells[c.id]); return x === null ? y === null ? 0 : 1 : y === null ? -1 : (typeof x === 'string' ? x.localeCompare(y) : x - y) * s }) } return l
}
