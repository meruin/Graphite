// Text with formatting. Only a short list of tags is ever kept, everything else becomes plain text.
import { COLORS } from './util.js'
const SAME = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', INS: 'u', S: 's', STRIKE: 's', DEL: 's', CODE: 'code', KBD: 'code', TT: 'code' }
export const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export const webUrl = u => { try { const x = new URL(u); return /^(https?|mailto):$/.test(x.protocol) ? x.href : null } catch { return null } }
export const pageId = s => /^[a-z0-9]{6,40}$/.test(s ?? '') ? s : null
/** The formatting inside an element as a clean string */
export function tidy(node) {
  let out = ''
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { out += esc(n.data.replace(/[\u200b\ufeff]/g, '').replace(/\r/g, '')); continue }
    if (n.nodeType !== 1 || /^(SCRIPT|STYLE|TITLE|META|HEAD|TEMPLATE|SVG)$/i.test(n.tagName)) continue
    const T = n.tagName; if (T === 'BR') { out += '<br>'; continue }
    const id = pageId(n.dataset?.page); if (id) { out += `<a data-page="${id}">${esc(n.textContent)}</a>`; continue }
    let k = tidy(n); if (!k) continue; const st = n.style
    if (T === 'A') { const u = webUrl(n.getAttribute('href')); if (u) k = `<a href="${esc(u)}">${k}</a>` }
    else if (T === 'MARK') k = `<mark data-c="${COLORS.includes(n.dataset.c) ? n.dataset.c : 'yellow'}">${k}</mark>`
    else if (T === 'SPAN' && COLORS.includes(n.dataset.c)) k = `<span data-c="${n.dataset.c}">${k}</span>`
    else if (SAME[T] && !(T === 'B' && /^(normal|400)$/.test(st?.fontWeight))) k = `<${SAME[T]}>${k}</${SAME[T]}>`
    else if (st && T === 'SPAN') { if (/^(bold|[6-9]00)$/.test(st.fontWeight)) k = `<b>${k}</b>`; if (st.fontStyle === 'italic') k = `<i>${k}</i>`; const d = st.textDecorationLine || st.textDecoration; if (/line-through/.test(d)) k = `<s>${k}</s>`; if (/underline/.test(d)) k = `<u>${k}</u>` }
    out += k
  }
  return out
}
const parser = new DOMParser()
export const parse = html => parser.parseFromString(`<body>${html}</body>`, 'text/html').body // nothing in here can run or load
export const cleanHtml = html => tidy(parse(html))
export const plain = html => { if (!html) return ''; if (!/[<&]/.test(html)) return html; return parse(html.replace(/<br>/g, '\n')).textContent }

// Markdown
const wrap = (k, m) => { const a = k.match(/^\s*/)[0], b = k.trim() ? k.match(/\s*$/)[0] : ''; const t = k.trim(); return t ? a + m + t + m + b : k }
export function toMd(html, link = (id, t) => `[[${t}]]`) {
  const go = n => [...n.childNodes].map(c => {
    if (c.nodeType === 3) return c.data.replace(/([\\*`\[\]])/g, '\\$1'); const k = go(c)
    switch (c.tagName) { case 'BR': return '  \n'; case 'B': return wrap(k, '**'); case 'I': return wrap(k, '*'); case 'S': return wrap(k, '~~'); case 'CODE': return '`' + c.textContent + '`'; case 'MARK': return wrap(k, '=='); case 'U': return `<u>${k}</u>`; case 'A': return c.dataset.page ? link(c.dataset.page, c.textContent) : `[${k}](${c.getAttribute('href')})`; default: return k }
  }).join('')
  return go(parse(html))
}
export function fromMd(s, find = () => null) {
  const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0002`
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!~=>|])/g, (_, c) => hold(esc(c))).replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, t, n) => { const id = find(t.trim()); return id ? hold(`<a data-page="${id}">${esc(n ?? t)}</a>`) : n ?? t })
    .replace(/!?\[([^\]]*)\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g, (m, t, u) => { const x = webUrl(u); return x ? hold(`<a href="${esc(x)}">`) + (t || u) + hold('</a>') : t })
    .replace(/<?(https?:\/\/[^\s<>()\u0001]+[^\s<>().,;:!?\u0001])>?/g, (m, u) => { const x = webUrl(u); return x ? hold(`<a href="${esc(x)}">${esc(u)}</a>`) : m })
  s = esc(s).replace(/&lt;(\/?)(u|b|i|s|mark|kbd)&gt;/g, '<$1$2>').replace(/&lt;br\s*\/?&gt;/g, '<br>')
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<b>$1</b>').replace(/(?<![\w])__(?=\S)(.+?)(?<=\S)__(?![\w])/g, '<b>$1</b>').replace(/\*(?=\S)(.+?)(?<=\S)\*/g, '<i>$1</i>').replace(/(?<![\w])_(?=\S)(.+?)(?<=\S)_(?![\w])/g, '<i>$1</i>')
    .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '<s>$1</s>').replace(/==(?=\S)(.+?)(?<=\S)==/g, '<mark data-c="yellow">$1</mark>')
  return cleanHtml(s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]).replace(/ {2,}\n/g, '<br>').replace(/\n/g, ' '))
}
