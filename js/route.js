// Die Strecke: 1260 m pro Runde, danach von vorn mit anderem Wetter. Alle Angaben in Metern ab Rundenbeginn.
import { smooth } from './util.js';
export const LAP = 1260;
export const TUNNEL = [234, 392];
export const JAM = [440, 535];
export const REST = [632, 808];
export const GALLERY = [1010, 1100];
export const STAGES = [[100, 'Gackerswil'], [234, 'Güggelitunnel'], [392, 'Eierbrugg'], [548, 'Stauende'], [722, 'Raststätte Chörbli'], [1010, 'Gotthard']];

// n-tes Zwischenziel ab Start, über alle Runden gezählt
export function stage(n) {
  const lap = Math.floor(n / STAGES.length), [at, name] = STAGES[n % STAGES.length];
  return { at: at + lap * LAP, name, lap };
}
export const RIGHT = 5.35;
// Linker Rand der begehbaren Fahrbahn, bei der Raststätte weiter aussen
export function leftEdge(run) {
  const p = run % LAP;
  return -7.94 - 4.96 * smooth(REST[0] + 3, REST[0] + 24, p) * smooth(REST[1] - 6, REST[1] - 30, p);
}
