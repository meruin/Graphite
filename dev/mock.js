// A pretend window for working on the interface in a browser. Pages are kept in this tab only.
export const files = new Map(), log = [], history = new Map(); let hear, n = 0
const store = globalThis.mockPages ?? []; for (const p of store) files.set(p.id, JSON.stringify(p))
const PIC = 'aaaaaaaaaaaaaaaa.png'
export async function call(name, a, heard) {
  hear = heard; log.push([name, a]); if (log.length > 4000) log.splice(0, 2000)
  switch (name) {
    case 'load': return { list: [...files.values()], bad: [] }; case 'save': { const old = files.get(a.id); if (old) history.set(a.id, [{ name: 'v' + ++n, time: Date.now() - 6e5, text: old }, ...(history.get(a.id) ?? [])].slice(0, 30)); JSON.parse(a.text); files.set(a.id, a.text); return true } case 'remove': files.delete(a.id); return true
    case 'history': return (history.get(a.id) ?? []).map(({ name, time }) => ({ name, time })); case 'version': return history.get(a.id).find(v => v.name === a.name).text; case 'asset': case 'pickImage': return PIC
    case 'settings': return { version: '0.1.0.0', folder: 'C:\\Users\\you\\AppData\\Roaming\\Graphite' }; case 'import': return [{ name: 'Notes', kind: 'md', text: '# From a file\n\n- one\n  - two\n\n![x](a.png)\n', pics: { 'a.png': PIC } }]
    case 'export': case 'pdf': case 'shoot': case 'backup': case 'browse': case 'openData': case 'theme': case 'ready': case 'full': case 'bye': return true; case 'restore': return { pages: [] }
  } throw new Error('Unknown request ' + name)
}
export const tell = (type, data) => hear({ type, data })
