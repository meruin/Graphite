// Small DOM and formatting helpers. Text only ever becomes text nodes.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x)
    else if (k in el && typeof v !== 'string') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false))
  return el
}
export const setText = (el, s) => { if (el.textContent !== s) el.textContent = s }

const P = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', stop: 'M7 7h10v10H7z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20.500c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', heart: 'M12 20C5 15 3 12 3 8.500 3 6 5 4 7.500 4 9.500 4 11 5 12 7c1-2 2.500-3 4.500-3C19 4 21 6 21 8.500 21 12 19 15 12 20z', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  all: 'M4 6h16M4 12h16M4 18h16', down: 'M12 4v12M7 11l5 5 5-5M5 20h14', up: 'M12 20V8M7 13l5-5 5 5M5 4h14', done: 'M5 12.500l4.500 4.500L19 7.500',
  pause: 'M9 5v14M15 5v14', play: 'M8 5l11 7-11 7z', alert: 'M12 4 2.800 19.500h18.400zM12 10v4M12 17v.1', plus: 'M12 5v14M5 12h14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.500 4.500',
  gear: 'M5 7h8M17 7h2M5 17h2M11 17h8M15 5v4M9 15v4', folder: 'M3 7a2 2 0 0 1 2-2h4l2.500 2.500H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', more: 'M5 12h.1M12 12h.1M19 12h.1', x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500v.1', leaf: 'M5 19c0-9 5-14 15-14 0 10-5 14-11 14-2 0-4-1-4-3M5 19c2-5 5-7 9-9', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 12h16',
  music: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', disc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9v.1',
  star: 'M12 4l2.500 5.200 5.700.7-4.200 3.900 1.100 5.700-5.100-2.800-5.100 2.800 1.100-5.700L3.800 9.900l5.700-.7z', cal: 'M4 6h16v14H4zM4 10.500h16M8 3.500V8M16 3.500V8', page: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4', board: 'M4 5h4.500v14H4zM10 5h4.500v9H10zM16 5h4v6h-4z', table: 'M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14', canvas: 'M4 4h7v6H4zM15 13h5v7h-5zM7.500 10v5a2 2 0 0 0 2 2H15', text: 'M5 7V5h14v2M12 5v14M9.500 19h5', h1: 'M4 6v12M12 6v12M4 12h8M16 10l3-2v10', h2: 'M4 6v12M11 6v12M4 12h7M15 10a2.500 2.500 0 1 1 4.500 1.500L15 18h5', h3: 'M4 6v12M11 6v12M4 12h7M15 8h5l-3 3.500a3.200 3.200 0 1 1-2.500 5.300', ul: 'M9 6h11M9 12h11M9 18h11M4.500 6v.1M4.500 12v.1M4.500 18v.1', ol: 'M10 6h10M10 12h10M10 18h10M4 5l1.500-1v5M4 14.500c0-2 3-2 3-.3 0 1.300-3 2.300-3 3.800h3', todo: 'M4 5h6v6H4zM5.500 8l1.200 1.200L9 6.500M13 8h7M4 14h6v6H4zM13 17h7', quote: 'M5 6v12M9 8h11M9 12h11M9 16h7', call: 'M4 5h16v11H11l-4 4v-4H4zM12 8v3M12 13.200v.1', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14', hr: 'M4 12h16M7 7h10M7 17h10', toggle: 'M5 8l3 4-3 4zM12 8h8M12 16h8', bold: 'M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z', italic: 'M10 5h7M7 19h7M14 5l-4 14', under: 'M7 4v7a5 5 0 0 0 10 0V4M6 20h12', strike: 'M4 12h16M16.500 8c0-2-2-3-4.500-3S7.500 6 7.500 8c0 4 9 4 9 8 0 2-2 3-4.500 3s-4.500-1-4.500-3', mark: 'M5 20h14M8 15l-1-3 8-8 4 4-8 8z', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3', redo: 'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h3', hand: 'M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 11V4.800a1.500 1.500 0 0 1 3 0V11M14 11V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2 6.500-5.500 6.500-3 0-4.300-1.500-6-4.500L4 13.200c-.6-1.200 1-2.200 2-1.100L8 14', cursor: 'M6 4l12 7-5.500 1.500L10 18z', note: 'M4 4h16v10l-6 6H4zM14 20v-6h6', shape: 'M4 4h9v9H4zM15.500 10a5.500 5.500 0 1 1-6 6', line: 'M5 19L19 5M12 5h7v7', eraser: 'M9 19l-5-5L14 4l6 6-9 9zM8.500 9.500l6 6M8 19.500h12', frame: 'M7 3v18M17 3v18M3 7h18M3 17h18', mind: 'M4 10h5v4H4zM16 4h4v4h-4zM16 16h4v4h-4zM9 12h3M16 6h-1a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h1', show: 'M3 5h18v11H3zM12 16v4M8 20h8M10.500 8.500l4 2-4 2z', side: 'M4 5h16v14H4zM15 5v14', hist: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v4.500h4.500M12 8v4.500l3 2', grip: 'M9 6v.1M15 6v.1M9 12v.1M15 12v.1M9 18v.1M15 18v.1', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', minus: 'M5 12h14', hash: 'M5 9h15M4 15h15M10 4L8 20M16 4l-2 16', filter: 'M4 5h16l-6 7.500V19l-4-2v-4.500z', front: 'M9 9h11v11H9zM5 15H4V4h11v1', lay: 'M12 4l9 5-9 5-9-5zM4 14l8 4.500L20 14', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', num: 'M5 9h15M4 15h15M10 4L8 20M16 4l-2 16', bar: 'M3 10h18v5H3zM3 10h10v5H3z', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', zip: 'M4 5h16v14H4zM12 5v2M12 9v2M12 13v2', brain: 'M12 4v16M5 8h14M5 16h14', link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', chev: 'M9 6l6 6-6 6', people: 'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.8 3.500 2.700 3.500 5.500', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2', refresh: 'M20 11a8 8 0 1 0-1 5M20 5v6h-6', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', look: 'M12 3a9 9 0 1 0 0 18c2 0 1.500-2 1-3s0-2 1.500-2H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM8 9v.1M12 7v.1M16 9v.1M7 13v.1', sort: 'M7 5v14M4 16l3 3 3-3M13 7h7M13 12h5M13 17h3'
}
export function icon(name, size = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('class', 'i i-' + name); s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[name] ?? P.doc); s.append(p)
  return s
}
export function iconButton(name, label, onclick, cls = '') {
  return h('button', { class: 'ib ' + cls, title: label, 'aria-label': label, type: 'button', onclick }, icon(name))
}

export const uid = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('') }
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const asDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const niceDay = (s, o = { weekday: 'long', day: 'numeric', month: 'long' }) => asDate(s).toLocaleDateString('en-GB', o)
export function ago(ms) {
  const s = (Date.now() - ms) / 1000, days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5)
  if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; const t = new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return days <= 0 ? 'today ' + t : days === 1 ? 'yesterday ' + t : days < 7 ? days + ' days ago' : new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink', 'grey'], cssColor = c => COLORS.includes(c) ? `var(--${c})` : 'var(--text)'
