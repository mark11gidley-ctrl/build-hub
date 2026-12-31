// STREETFALL material table. Every chunk has one material, and the same material always breaks the same way.
// hp: impact impulse (kg*m/s) a chunk can take before it breaks. min: hits below this do nothing.
// density is game density (buildings are hollow inside), not real density.
export const MATS = {
  concrete: { density: 1350, hp: 24000, min: 3600, color: 0xa8a59d, rough: .9, metal: 0, dust: 0xb0ada6, snd: 'concrete', brittle: true, splitOver: 1.3 },
  brick:    { density: 1150, hp: 11000, min: 1800, color: 0x8c4a36, rough: .95, metal: 0, dust: 0xa87866, snd: 'brick', brittle: true, splitOver: 1.2 },
  plaster:  { density: 1000, hp: 9000,  min: 1500, color: 0xd9cdb4, rough: .92, metal: 0, dust: 0xd8d0c0, snd: 'brick', brittle: true, splitOver: 1.25 },
  steel:    { density: 2400, hp: 52000, min: 9000, color: 0x5d636b, rough: .5, metal: .7, dust: 0x7a7e86, snd: 'steel', sparks: true },
  wood:     { density: 520,  hp: 4200,  min: 700,  color: 0x7a5a3a, rough: .85, metal: 0, dust: 0x9a7a5a, snd: 'wood', brittle: true, splitOver: 1.4 },
  glass:    { density: 900,  hp: 380,   min: 60,   color: 0x5f7f8c, rough: .05, metal: .1, dust: 0xdff4ff, snd: 'glass', swap: true },
  sign:     { density: 600,  hp: 900,   min: 120,  color: 0xc23b2e, rough: .55, metal: .1, dust: 0xdddddd, snd: 'wood', swap: true },
};
export const MAT_LIST = Object.keys(MATS);
MAT_LIST.forEach((k, i) => { MATS[k].id = i; MATS[k].key = k; });
// glass and signs hang on things but never hold anything up
export const conducts = m => !MATS[m].swap;
