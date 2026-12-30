// Progress and settings for the browser version. Inside the Flutter app, Flutter owns this data instead.
const KEY = 'lantern-ludo-v1';
export const SETTINGS = { quality: 'auto', fps: 60, speed: 'normal', fx: 0.8, music: 0.5, amb: 0.6, haptics: true, calm: false, lefty: false, die: 'ivory', intro: true };
export const blank = () => ({ v: 1, settings: { ...SETTINGS }, stats: { matches: 0, wins: 0, caps: 0, homes: 0, lost: 0, bestRolls: 0, you: [0, 0, 0, 0, 0, 0], cpu: [0, 0, 0, 0, 0, 0], maxWait: 0 }, setup: null, save: null, seenIntro: '', autoTier: '' });
export function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v === 1) { const b = blank(); return { ...b, ...d, settings: { ...b.settings, ...d.settings }, stats: { ...b.stats, ...d.stats } }; } } catch { /* storage may be blocked */ } return blank(); }
export function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* play on without saving */ } }
/** Everything is earned by playing. need: [stat, amount] */
export const UNLOCKS = { token: { lantern: null, turtle: null, frog: null, toucan: ['matches', 2, 'Play 2 matches'], crab: ['caps', 10, 'Capture 10 tokens'], otter: ['homes', 20, 'Bring 20 tokens home'] }, die: { ivory: null, teak: null, coral: ['matches', 3, 'Play 3 matches'], jade: ['wins', 2, 'Win 2 matches'], brass: ['caps', 25, 'Capture 25 tokens'], ember: ['wins', 7, 'Win 7 matches'] } };
export const unlocked = (stats, kind, id) => { const u = UNLOCKS[kind][id]; return !u || stats[u[0]] >= u[1]; };
export function record(stats, res) {
  const you = res.order.filter(p => p.kind === 'human'), before = Object.entries(UNLOCKS).flatMap(([k, o]) => Object.keys(o).filter(i => unlocked(stats, k, i)).map(i => k + i)); stats.matches++; if (you.length && res.order[0].kind === 'human') { stats.wins++; const r = res.order[0].rolls; if (!stats.bestRolls || r < stats.bestRolls) stats.bestRolls = r; }
  for (const p of res.order) { const h = p.kind === 'human', f = h ? stats.you : stats.cpu; p.faces.forEach((n, i) => (f[i] += n)); if (h) { stats.caps += p.caps; stats.homes += p.home; stats.lost += p.lost; stats.maxWait = Math.max(stats.maxWait, p.maxWait); } }
  return Object.entries(UNLOCKS).flatMap(([k, o]) => Object.keys(o).filter(i => unlocked(stats, k, i) && !before.includes(k + i)).map(i => ({ kind: k, id: i })));
}
