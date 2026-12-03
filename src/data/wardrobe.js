// What you can wear: the choices in the dressing room (wardrobe.js), drawn by makePerson
// (models.js). Every option is [id or color, label]. A look is
// { skin, hair, hairStyle, shirt, design, pants, hat, hatColor }.

export const SKIN_TONES = [
  [0xf6dcc4, 'Porcelain'], [0xf1c9a5, 'Fair'], [0xe8b98f, 'Light'], [0xe0ac84, 'Warm beige'], [0xd29a6c, 'Tan'],
  [0xc68863, 'Golden'], [0xa86b45, 'Bronze'], [0x8d5a3b, 'Brown'], [0x6b4229, 'Deep brown'], [0x4e2f1c, 'Ebony'],
];

export const HAIR_COLORS = [
  [0x111111, 'Black'], [0x2b1d12, 'Dark brown'], [0x4a2f1b, 'Brown'], [0x7b5230, 'Light brown'], [0x8a3b1d, 'Auburn'],
  [0xb5562a, 'Ginger'], [0xc9a25a, 'Dirty blond'], [0xe3cf8f, 'Blond'], [0x9a9a9a, 'Gray'], [0xeeeeee, 'White'],
  [0x2f5fd0, 'Mustang blue'], [0xd04a8a, 'Pink'], [0x3fa860, 'Green'],
];

export const HAIR_STYLES = [
  ['short', 'Short'], ['long', 'Long'], ['buzz', 'Buzz cut'], ['curly', 'Curly'], ['afro', 'Afro'], ['ponytail', 'Ponytail'],
  ['bun', 'Bun'], ['spiky', 'Spiky'], ['mohawk', 'Mohawk'], ['bald', 'Bald'],
];

export const SHIRT_COLORS = [
  [0x1f3a6e, 'Navy'], [0xc9a227, 'Gold'], [0xffffff, 'White'], [0x1e1e22, 'Black'], [0x8c8f96, 'Heather gray'],
  [0x7a1f2b, 'Maroon'], [0x3f6e4a, 'Forest'], [0x6fa8dc, 'Sky'], [0xc0392b, 'Red'], [0xe8b4b8, 'Pink'],
  [0xe07b2a, 'Orange'], [0x6a4c9c, 'Purple'],
];

// Prints on the front (and the jersey's back) of the T-shirt, drawn in models.js
export const SHIRT_DESIGNS = [
  ['plain', 'Plain tee'], ['tmu', 'TMU'], ['mustangs', 'Mustangs'], ['est', 'TMU · Est. 1927'], ['jersey', 'Jersey #27'],
  ['stripe', 'Varsity stripe'], ['cross', 'Cross'], ['chapel', 'Made it to chapel'],
];

export const PANTS_COLORS = [
  [0x2b2f3a, 'Charcoal'], [0x3d4f6e, 'Denim'], [0x6f8fb5, 'Light denim'], [0x1c1c1c, 'Black'], [0xb9a27a, 'Khaki'],
  [0x55524a, 'Olive gray'], [0x6e5b44, 'Brown'], [0x1f3a6e, 'Navy'], [0x8c8f96, 'Gray sweats'],
];

export const HATS = [
  ['none', 'No hat'], ['cap', 'TMU cap'], ['backwards', 'Cap, backwards'], ['beanie', 'Beanie'], ['bucket', 'Bucket hat'],
  ['cowboy', 'Cowboy hat'], ['grad', 'Grad cap'],
];

export const HAT_COLORS = [
  [0x1f3a6e, 'Navy'], [0xc9a227, 'Gold'], [0xffffff, 'White'], [0x1e1e22, 'Black'], [0x7a1f2b, 'Maroon'],
  [0x8c8f96, 'Gray'], [0xc8a874, 'Tan'], [0x3f6e4a, 'Forest'], [0xc0392b, 'Red'],
];

export const DEFAULT_LOOK = {
  skin: 0xe8b98f, hair: 0x3b2a1a, hairStyle: 'short', shirt: 0x1f3a6e, design: 'tmu', pants: 0x2b2f3a, hat: 'none', hatColor: 0x1f3a6e,
};

// Only choices from the lists above (a look can come from another player over the network)
export function cleanLook(raw) {
  const d = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return d;
  const pick = (key, list) => { if (list.some(([v]) => v === raw[key])) d[key] = raw[key]; };
  pick('skin', SKIN_TONES); pick('hairStyle', HAIR_STYLES); pick('shirt', SHIRT_COLORS); pick('design', SHIRT_DESIGNS);
  pick('pants', PANTS_COLORS); pick('hat', HATS); pick('hatColor', HAT_COLORS);
  // the old default hair (0x3b2a1a) isn't in the list but stays valid
  if (raw.hair === 0x3b2a1a || HAIR_COLORS.some(([v]) => v === raw.hair)) d.hair = raw.hair;
  return d;
}

export function randomWardrobe(rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)][0];
  return cleanLook({
    skin: pick(SKIN_TONES), hair: pick(HAIR_COLORS.slice(0, 10)), hairStyle: pick(HAIR_STYLES), shirt: pick(SHIRT_COLORS),
    design: pick(SHIRT_DESIGNS), pants: pick(PANTS_COLORS), hat: rng() < 0.5 ? 'none' : pick(HATS), hatColor: pick(HAT_COLORS),
  });
}
