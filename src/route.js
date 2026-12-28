// Die Route: 1260 m pro Runde, drei Abschnitte zu 420 m, danach von vorn mit anderem Wetter
export const LAP = 1260;
export const STAGES = [
  { at: 100, name: 'Gackerswil' },
  { at: 234, name: 'Güggelitunnel' },
  { at: 392, name: 'Eierbrugg' },
  { at: 548, name: 'Stauende' },
  { at: 722, name: 'Raststätte Chörbli' },
  { at: 1010, name: 'Gotthard' },
];
// n-tes Zwischenziel ab Start, über alle Runden gezählt
export const stage = n => { const s = STAGES[n % STAGES.length], lap = Math.floor(n / STAGES.length); return { ...s, at: s.at + lap * LAP, lap }; };
