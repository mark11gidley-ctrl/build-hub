// RAZEWIRE material table. Every chunk has one material, and the same material always breaks the same way.
// hp: impact impulse (kg*m/s) a chunk can take before it breaks. min: hits below this do nothing.
// density is game density (buildings are hollow inside), not real density.
export const MATS = {
  concrete: { density: 1350, hp: 22000, min: 3200, color: 0x8a8d95, rough: .92, metal: 0, dust: 0x9c9ca4, snd: 'concrete', brittle: true, splitOver: 1.3 },
  brick:    { density: 1150, hp: 10500, min: 1600, color: 0x86402f, rough: .95, metal: 0, dust: 0xa26a58, snd: 'brick', brittle: true, splitOver: 1.2 },
  steel:    { density: 2400, hp: 52000, min: 9000, color: 0x4a5059, rough: .45, metal: .75, dust: 0x6a6e76, snd: 'steel', sparks: true },
  wood:     { density: 520,  hp: 4200,  min: 700,  color: 0x6e4a2c, rough: .85, metal: 0, dust: 0x8a6a4a, snd: 'wood', brittle: true, splitOver: 1.4 },
  glass:    { density: 900,  hp: 380,   min: 60,   color: 0x1d3a48, rough: .08, metal: .3, dust: 0xbfefff, snd: 'glass', swap: true },
  neon:     { density: 600,  hp: 700,   min: 90,   color: 0xff2bd6, rough: .3, metal: 0, dust: 0xff9cf0, snd: 'glass', swap: true, sparks: true },
};
export const MAT_LIST = Object.keys(MATS);
MAT_LIST.forEach((k, i) => { MATS[k].id = i; MATS[k].key = k; });
// glass and neon hang on things but never hold anything up
export const conducts = m => !MATS[m].swap;
