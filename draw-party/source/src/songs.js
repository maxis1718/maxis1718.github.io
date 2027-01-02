// Three songs for the three newer lands, written for poke-park's little toy-box synth (same shape as its own songs).
const line = (b, f) => Array.from({ length: b }, (_, i) => f(i * 16, i)).flat();
/** stomping and sneaky: low marimba tune, drums like big feet */
export const songDino = ({ harmony, leadWithEnds, only, tn, bn }) => {
  const H = { BL: 16, body: ['Dm', 'C', 'Dm', 'F', 'Bb', 'F', 'Gm', 'A'], endA: ['Dm', 'C'], endB: ['Dm A', 'Dm'] }, all = harmony(H);
  return { bpm: 92, steps: 160, swing: 0.14, drumVol: 0.85, tracks: [
    { ev: leadWithEnds(H, 'D5:3 D5:1 F5:2 r:2 A5:4 G5:2 F5:2 | E5:3 E5:1 G5:2 r:2 C5:4 r:4 | D5:3 D5:1 F5:2 r:2 A5:2 C6:2 A5:4 | C6:2 A5:2 G5:2 F5:2 G5:4 r:4 | D6:3 C6:1 Bb5:2 r:2 F5:4 Bb5:4 | C6:3 A5:1 F5:2 r:2 C5:4 F5:4 | G5:2 A5:2 Bb5:2 D6:2 Bb5:2 A5:2 G5:4 | A5:2 r:2 A5:2 r:2 C#6:4 E5:4', 'D5:3 D5:1 F5:2 r:2 A5:4 D6:4 | C6:2 G5:2 E5:2 G5:2 C5:4 r:4', 'D6:2 A5:2 F5:2 D5:2 E5:2 C#5:2 A4:4 | D5:2 r:2 D5:2 r:2 D5:4 r:4'), inst: 'mar', vol: 0.44, gate: 0.85, send: 0.3, pan: -0.1 },
    { ev: only(all((c, s, L) => (L === 16 ? [[s + 6, tn(c, 2, 4), 2], [s + 14, tn(c, 1, 4), 2]] : [[s + 6, tn(c, 2, 4), 2]])), 2), inst: 'flu', vol: 0.13, gate: 0.9, send: 0.4, pan: 0.35 },
    { ev: all((c, s, L) => Array.from({ length: L / 4 }, (_, i) => [s + i * 4 + 2, tn(c, 1 + (i % 2), 4), 1])), inst: 'tpno', vol: 0.11, gate: 0.6, send: 0.2, pan: 0.25 },
    { ev: all((c, s, L) => (L === 16 ? [[s, bn(c, 0, 38), 4], [s + 6, bn(c, 0, 38), 2], [s + 8, bn(c, 2, 38), 4], [s + 14, bn(c, 1, 38), 2]] : [[s, bn(c, 0, 38), 4]])), inst: 'bass', vol: 0.4, gate: 0.8, pan: 0 }],
  drums: line(10, (o, b) => [[o, 'k', 1], [o + 3, 'k', 0.5], [o + 8, 'k', 0.9], [o + 4, 'wl', 0.6], [o + 6, 'wb', 0.45], [o + 12, 'wl', 0.6], ...(b % 2 ? [[o + 13, 'wb', 0.4], [o + 14, 'wb', 0.5], [o + 15, 'wl', 0.5]] : [[o + 14, 'sh', 0.7]]), ...[2, 10].map((k) => [o + k, 'sh', 0.6])]) };
};
/** quiet snow: a music box over warm pads */
export const songPolar = ({ harmony, leadWithEnds, only, tn, bn }) => {
  const H = { BL: 16, body: ['Cmaj7', 'Am7', 'Fmaj7', 'G', 'Em7', 'Am7', 'Dm7', 'G'], endA: ['Fmaj7', 'G'], endB: ['Dm7 G', 'C'] }, all = harmony(H);
  return { bpm: 76, steps: 160, drumVol: 0.6, tracks: [
    { ev: leadWithEnds(H, 'G5:4 E6:4 D6:2 B5:2 G5:4 | A5:4 C6:4 E6:6 D6:2 | C6:4 A5:2 F5:2 E6:4 C6:4 | B5:6 D6:2 G5:8 | E6:4 D6:2 B5:2 G5:4 B5:4 | C6:4 E6:2 G6:2 E6:8 | F6:4 D6:2 A5:2 C6:4 D6:4 | B5:4 G5:4 D6:8', 'A5:4 C6:2 E6:2 C6:4 A5:4 | G5:4 B5:2 D6:2 B5:8', 'F6:4 D6:4 B5:4 D6:4 | C6:8 r:8'), inst: 'mbox', vol: 0.34, gate: 0.95, send: 0.55, pan: -0.1 },
    { ev: only(all((c, s, L) => (L === 16 ? [[s, tn(c, 2, 4), 16], [s, tn(c, 1, 4), 16]] : [[s, tn(c, 2, 4), 8], [s, tn(c, 1, 4), 8]])), 0), inst: 'pad', vol: 0.11, gate: 1, send: 0.4, pan: 0.1 },
    { ev: all((c, s, L) => Array.from({ length: L / 2 }, (_, i) => [s + i * 2, tn(c, [0, 1, 2, 3, 2, 1, 2, 3][i % 8], 4), 2])), inst: 'mar', vol: 0.1, gate: 0.9, send: 0.45, pan: 0.3 },
    { ev: all((c, s, L) => [[s, bn(c, 0, 41), L - 2]]), inst: 'bass', vol: 0.26, gate: 0.9, pan: 0 }],
  drums: line(10, (o, b) => [[o, 'tg', b % 2 ? 0.35 : 0.7], ...[4, 12].map((k) => [o + k, 'sh', 0.5]), ...[6, 14].map((k) => [o + k, 'sh', 0.3, 2]), ...(b % 4 === 3 ? [[o + 10, 'tg', 0.4, 2]] : [])]) };
};
/** a barn dance: oom-pah bass, skipping tune */
export const songFarm = ({ harmony, leadWithEnds, only, tn, bn }) => {
  const H = { BL: 16, body: ['D', 'G', 'D', 'A', 'D', 'G', 'A', 'D'], endA: ['G', 'A'], endB: ['G A', 'D'] }, all = harmony(H);
  return { bpm: 112, steps: 160, swing: 0.2, drumVol: 0.75, tracks: [
    { ev: leadWithEnds(H, 'A5:2 F#5:2 D5:2 F#5:2 A5:2 A5:2 A5:4 | B5:2 G5:2 D5:2 G5:2 B5:4 D6:4 | A5:2 F#5:2 D5:2 F#5:2 A5:2 B5:2 A5:2 F#5:2 | E5:2 F#5:2 G5:2 E5:2 A5:4 r:4 | F#5:2 A5:2 D6:2 A5:2 F#5:2 A5:2 D6:4 | G5:2 B5:2 D6:2 B5:2 E6:4 D6:4 | C#6:2 A5:2 E5:2 A5:2 C#6:2 D6:2 E6:4 | D6:2 r:2 A5:2 r:2 F#5:4 r:4', 'B5:2 D6:2 B5:2 G5:2 D5:4 G5:4 | A5:2 G5:2 F#5:2 E5:2 C#5:4 E5:4', 'B5:2 D6:2 G5:4 C#6:2 E6:2 A5:4 | D6:2 r:2 A5:2 r:2 D5:4 r:4'), inst: 'tpno', vol: 0.37, gate: 0.85, send: 0.3, pan: -0.1 },
    { ev: only(all((c, s, L) => Array.from({ length: L / 8 }, (_, i) => [s + i * 8 + 4, tn(c, 2 - (i % 2), 5), 3])), 2), inst: 'flu', vol: 0.11, gate: 0.9, send: 0.4, pan: 0.35 },
    { ev: all((c, s, L) => Array.from({ length: L / 4 }, (_, i) => [[s + i * 4 + 2, tn(c, 1, 4), 1], [s + i * 4 + 2, tn(c, 2, 4), 1]]).flat()), inst: 'mar', vol: 0.15, gate: 0.6, send: 0.2, pan: 0.25 },
    { ev: all((c, s, L) => Array.from({ length: L / 4 }, (_, i) => [s + i * 4, bn(c, i % 2 ? 2 : 0, 40), 2])), inst: 'pizz', vol: 0.42, gate: 0.7, pan: 0 }],
  drums: line(10, (o, b) => [[o, 'k', 0.6], [o + 8, 'k', 0.5], ...[4, 12].map((k) => [o + k, 's', 0.4]), ...[2, 6, 10, 14].map((k) => [o + k, 'sh', 0.6]), ...(b % 2 ? [[o + 14, 'wb', 0.5], [o + 15, 'wl', 0.5]] : [])]) };
};
