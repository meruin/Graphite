// The blocks a page is made of, and reading and writing them as Markdown and HTML.
// A page is a flat list. "in" says how far a block is moved to the right, so a block's children are the ones after it with a bigger "in".
import { uid, COLORS } from './util.js'
import { esc, tidy, parse, plain, toMd, fromMd, webUrl, pageId } from './inline.js'
import { newTable, cellText, tableText } from './cells.js'
export const TEXT = new Set(['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'todo', 'quote', 'call', 'toggle', 'code']), LISTS = new Set(['ul', 'ol', 'todo', 'toggle'])
export const block = (t = 'p', html = '', more = {}) => ({ id: uid(), t, html, in: 0, ...more })
export const isText = b => TEXT.has(b.t)
export const childrenEnd = (l, i) => { let j = i + 1; while (j < l.length && l[j].in > l[i].in) j++; return j }
export const textOf = b => b.t === 'code' ? b.html : isText(b) ? plain(b.html) : b.t === 'db' ? tableText(b.db) : b.t === 'link' ? `${b.name ?? ''} ${b.url}` : b.t === 'img' ? b.html ?? '' : ''
export const fresh = list => list.map(b => ({ ...b, id: uid() }))

/** Anything that comes from a file or the clipboard goes through here */
export function safeBlock(b) {
  if (!b || typeof b !== 'object') return null; const o = { id: pageId(b.id) ?? uid(), t: String(b.t), in: Math.max(0, Math.min(8, b.in | 0)), html: '' }
  if (o.t === 'code') { o.html = String(b.html ?? ''); o.lang = String(b.lang ?? '').slice(0, 20) } else if (TEXT.has(o.t)) o.html = tidy(parse(String(b.html ?? '')))
  else if (o.t === 'img') { if (!/^[a-f0-9]{16,64}\.(png|jpg|gif|webp)$/.test(b.src)) return null; o.src = b.src; o.html = String(b.html ?? ''); if (b.w > 0) o.w = Math.min(100, +b.w); }
  else if (o.t === 'db') { if (!Array.isArray(b.db?.cols) || !Array.isArray(b.db?.rows)) return null; o.db = structuredClone(b.db) } else if (o.t === 'page') { o.page = pageId(b.page); if (!o.page) return null }
  else if (o.t === 'link') { o.url = webUrl(b.url); o.name = String(b.name ?? ''); if (!o.url) return null } else if (o.t !== 'hr') return null
  if (o.t === 'todo') o.done = !!b.done; if (o.t === 'toggle') o.shut = !!b.shut; if (COLORS.includes(b.c)) o.c = b.c; return o
}

export function toMarkdown(list, title = '', name = id => id) {
  const out = [], num = []; let prev; if (title) out.push(`# ${title}`, '')
  for (const b of list) {
    const pad = '  '.repeat(b.in), t = isText(b) && b.t !== 'code' ? toMd(b.html, id => `[[${name(id)}]]`) : ''; if (b.t !== 'ol') num.length = Math.min(num.length, b.in); else { num.length = b.in + 1; num[b.in] = (num[b.in] ?? 0) + 1 }
    if (out.length && !(prev && LISTS.has(prev.t) && LISTS.has(b.t)) && out.at(-1) !== '') out.push('')
    switch (b.t) {
      case 'h1': case 'h2': case 'h3': out.push('#'.repeat(+b.t[1] + (title ? 1 : 0)) + ' ' + t); break; case 'ul': case 'toggle': out.push(pad + '- ' + t); break; case 'ol': out.push(pad + num[b.in] + '. ' + t); break
      case 'todo': out.push(pad + `- [${b.done ? 'x' : ' '}] ` + t); break; case 'quote': out.push(t.split('\n').map(l => '> ' + l).join('\n')); break; case 'call': out.push('> [!NOTE]\n' + t.split('\n').map(l => '> ' + l).join('\n')); break
      case 'code': { const f = '`'.repeat(Math.max(3, ...[...b.html.matchAll(/`+/g)].map(m => m[0].length + 1))); out.push(f + (b.lang || '') + '\n' + b.html + '\n' + f); break } case 'hr': out.push('---'); break; case 'img': out.push(`![${(b.html ?? '').replace(/[\[\]]/g, '')}](files/${b.src})`); break; case 'link': out.push(`[${b.name || b.url}](${b.url})`); break; case 'page': out.push(`[[${name(b.page)}]]`); break
      case 'db': { const c = b.db.cols, l = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' '); out.push(`| ${c.map(x => l(x.name)).join(' | ')} |`, `|${c.map(() => ' --- ').join('|')}|`, ...b.db.rows.map(r => `| ${c.map(x => l(cellText(x, r.cells[x.id]))).join(' | ')} |`)); break }
      default: out.push(pad + t.replace(/^(#{1,6} |[-+*>] |\d+[.)] )/, '\\$1'))
    } prev = b
  } return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

/** pics: which stored picture belongs to an address in the text */
export function fromMarkdown(src, find, pics = {}) {
  const L = src.replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n'), out = []; let i = 0, m, para = [], paraIn = 0
  const end = () => { if (para.length) out.push(block('p', fromMd(para.join('\n'), find), { in: paraIn })); para = [] }, cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'))
  const steps = []; const depth = w => { while (steps.length && w < steps.at(-1)) steps.pop(); if (!steps.length || w > steps.at(-1)) steps.push(w); return Math.min(8, steps.length - 1) }
  for (; i < L.length; i++) {
    const l = L[i].replace(/\t/g, '    ')
    if ((m = l.match(/^(\s*)(`{3,}|~{3,})\s*([\w+#-]*)/))) { end(); const body = []; for (i++; i < L.length && !L[i].trim().startsWith(m[2]); i++) body.push(L[i].slice(Math.min(m[1].length, L[i].match(/^\s*/)[0].length))); out.push(block('code', body.join('\n'), { lang: m[3].toLowerCase() })) }
    else if (!l.trim()) { end(); if (!/^\s*([-*+]|\d+[.)])\s/.test(L[i + 1] ?? '')) steps.length = 0 }
    else if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { end(); steps.length = 0; out.push(block('h' + Math.min(3, m[1].length), fromMd(m[2], find))) }
    else if ((m = l.match(/^\s*!\[([^\]]*)\]\(<?([^)>]+?)>?(?:\s+"[^"]*")?\)\s*$/)) && pics[m[2]]) { end(); out.push(block('img', m[1], { src: pics[m[2]] })) }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { end(); out.push(block('hr')) }
    else if ((m = l.match(/^(\s*)[-*+]\s+\[([ xX])\]\s*(.*)$/))) { end(); out.push(block('todo', fromMd(m[3], find), { done: m[2] !== ' ', in: depth(m[1].length) })) }
    else if ((m = l.match(/^(\s*)[-*+]\s+(.*)$/))) { end(); out.push(block('ul', fromMd(m[2], find), { in: depth(m[1].length) })) }
    else if ((m = l.match(/^(\s*)\d+[.)]\s+(.*)$/))) { end(); out.push(block('ol', fromMd(m[2], find), { in: depth(m[1].length) })) }
    else if (/^\s*>/.test(l)) { end(); const q = []; for (; i < L.length && /^\s*>/.test(L[i]); i++) q.push(L[i].replace(/^\s*>\s?/, '')); i--; const n = q[0].match(/^\[!\w+\]\s*(.*)$/); if (n) { q.shift(); if (n[1]) q.unshift(n[1]) } out.push(block(n ? 'call' : 'quote', fromMd(q.join('  \n').trim(), find))) }
    else if (/\|/.test(l) && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i + 1] ?? '') && /-/.test(L[i + 1])) { end(); const head = cells(l), rows = []; for (i += 2; i < L.length && /\|/.test(L[i]); i++) rows.push(cells(L[i]).map(c => plain(fromMd(c, find)))); i--; out.push(block('db', '', { db: newTable(head.map(c => plain(fromMd(c, find))), rows) })) }
    else { if (!para.length) paraIn = 0; para.push(l.trim() + (/ {2,}$/.test(L[i]) ? '  ' : '')) }
  } end(); return out
}

/** Pasted web pages and Word documents */
export function fromHtml(html) {
  const out = [], BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|HR|TABLE|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|FIGURE|DL|DT|DD|DETAILS|SUMMARY|BODY|FORM|CENTER)$/; let run = null
  const flush = (t, x) => { if (!run) return; const h = tidy(run).replace(/[ \n\t]+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, ''); run = null; if (h) out.push(block(t, h, x)) }
  const go = (n, t, x) => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType !== 1 || !(BLOCK.test(c.tagName) || c.querySelector?.('p,div,h1,h2,h3,li,table,pre'))) { (run ??= document.implementation.createHTMLDocument('').createElement('div')).append(c.cloneNode(true)); continue } flush(t, x); const T = c.tagName
      if (/^H[1-6]$/.test(T)) { go(c, 'h' + Math.min(3, +T[1]), x); flush('h' + Math.min(3, +T[1]), x) } else if (T === 'HR') out.push(block('hr')); else if (T === 'PRE') out.push(block('code', c.textContent.replace(/\n$/, ''), { lang: '' })); else if (T === 'BLOCKQUOTE') { go(c, 'quote', x); flush('quote', x) }
      else if (T === 'UL' || T === 'OL') { const d = Math.min(8, (x?.li ?? -1) + 1); for (const li of c.children) { const ck = li.querySelector(':scope > input[type=checkbox], :scope > label > input[type=checkbox], :scope > p > input[type=checkbox]'); const y = { in: d, li: d, ...(ck && { done: ck.checked || ck.hasAttribute('checked') }) }, k = ck ? 'todo' : T === 'UL' ? 'ul' : 'ol'; if (/^[UO]L$/.test(li.tagName)) { const w = document.createElement('div'); w.append(li.cloneNode(true)); go(w, 'p', { li: d }) } else { go(li, k, y); flush(k, y) } } }
      else if (T === 'TABLE') { const r = [...c.querySelectorAll('tr')].map(r => [...r.children].map(d => d.textContent.trim().replace(/\s+/g, ' '))).filter(r => r.length); if (r.length > 1) out.push(block('db', '', { db: newTable(r[0], r.slice(1)) })); else if (r.length) out.push(block('p', esc(r[0].join('  ')))) } else { go(c, t, x); flush(t, x) }
    } flush(t, x)
  }; go(parse(html), 'p'); return out.map(({ li, ...b }) => b)
}

export function toHtml(list, name, src = s => 'https://files.graphite.example/' + s) {
  let out = '', stack = []; const close = d => { while (stack.length > d) out += '</li></' + stack.pop() + '>' }
  for (const b of list) {
    if (b.t === 'ul' || b.t === 'ol' || b.t === 'todo') { const k = b.t === 'ol' ? 'ol' : 'ul', d = Math.min(b.in, stack.length) + 1; if (stack.length >= d) { close(d); if (stack[d - 1] !== k) close(d - 1); else out += '</li>' } if (stack.length < d) { out += `<${k}>`; stack.push(k) } out += b.t === 'todo' ? `<li class="todo${b.done ? ' done' : ''}"><i>${b.done ? '✓' : ''}</i>${b.html}` : `<li>${b.html}`; continue } close(0); const pad = b.in ? ` style="margin-left:${b.in * 26}px"` : ''
    out += b.t === 'code' ? `<pre>${esc(b.html)}</pre>` : b.t === 'hr' ? '<hr>' : b.t === 'img' ? `<figure><img src="${src(b.src)}" style="width:${b.w || 100}%" alt="${esc(b.html ?? '')}">${b.html ? `<figcaption>${esc(b.html)}</figcaption>` : ''}</figure>` : b.t === 'quote' ? `<blockquote>${b.html}</blockquote>` : b.t === 'call' ? `<div class="call">${b.html}</div>` : b.t === 'link' ? `<p><a href="${esc(b.url)}">${esc(b.name || b.url)}</a></p>` : b.t === 'page' ? `<p>→ ${esc(name(b.page))}</p>`
      : b.t === 'db' ? `<table><tr>${b.db.cols.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr>${b.db.rows.map(r => `<tr>${b.db.cols.map(c => `<td>${esc(cellText(c, r.cells[c.id]))}</td>`).join('')}</tr>`).join('')}</table>` : b.t === 'toggle' ? `<p${pad}><b>${b.html}</b></p>` : `<${/^h/.test(b.t) ? b.t : 'p'}${pad}>${b.html || '&nbsp;'}</${/^h/.test(b.t) ? b.t : 'p'}>`
  } close(0); return out
}
