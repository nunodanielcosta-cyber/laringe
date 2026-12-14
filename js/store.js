// Persistência local (os dados nunca saem do dispositivo)
const KEY = 'glote.v1';
export const localDay = (d) => { d = new Date(d); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const empty = () => ({ profile: { name: '', sex: '', onboarded: false }, analyses: [], scores: [], sessions: [] });

export const store = {
  data: (() => {
    try { return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (_) { return empty(); }
  })(),
  save() { localStorage.setItem(KEY, JSON.stringify(this.data)); },
  add(list, item) {
    item.id = item.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    item.date = item.date || new Date().toISOString();
    this.data[list].unshift(item);
    this.save();
    return item;
  },
  remove(list, id) { this.data[list] = this.data[list].filter((x) => x.id !== id); this.save(); },
  reset() { this.data = empty(); this.save(); },
  streak() {
    const days = new Set(this.data.sessions.map((s) => localDay(s.date)));
    let n = 0;
    const d = new Date();
    if (!days.has(localDay(d))) d.setDate(d.getDate() - 1);
    while (days.has(localDay(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  today() {
    const t = localDay(new Date());
    return this.data.sessions.filter((s) => localDay(s.date) === t);
  },
};
