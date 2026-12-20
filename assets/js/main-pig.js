/* Main Pig: the player's own guinea pig. Catalog, validation and the mapping from a saved character to the
   skin the city already draws. No DOM and no network here, so the rules can be tested in Node. */
(function (root) {
  'use strict';
  const WHITE = '#fbf6ee';
  const LEXI_PRESET_CODE = 'lexi_founder_v1';
  // Shared reference data from 20261220054531_lexi_founder_preset.sql. User profile edits are saved separately.
  const LEXI_PRESET = Object.freeze({
    code: LEXI_PRESET_CODE, definition_version: 1, display_name: 'Lexi Loughlin',
    role_title: 'Founder & Mayor of Pig City', favorite_color_name: 'Ballet slipper pink',
    favorite_flower: 'Pink hydrangeas', dream: 'Build the happiest guinea pig city',
    signature_dialogue: 'wait omg i have another idea',
    personality_notes: ['Ambitious', 'Creative', 'Affectionate', 'Occasionally dramatic', 'Perfectionist', 'Loves alone time', 'Loves decorating and new projects'],
    business_skill_name: 'Business Genius', business_productivity_bps: 1000
  });
  const BREEDS = [
    { code: 'american', name: 'American', coat: 'smooth', blurb: 'Short, smooth coat and a round, friendly shape.' },
    { code: 'abyssinian', name: 'Abyssinian', coat: 'rosettes', blurb: 'Swirly rosettes that make the coat stand up in tufts.' },
    { code: 'teddy', name: 'Teddy', coat: 'plush', blurb: 'Dense, plush fur that stands straight out.' },
    { code: 'peruvian', name: 'Peruvian', coat: 'long', fringe: true, blurb: 'Very long, straight hair with a fringe over the face.' },
    { code: 'silkie', name: 'Silkie', coat: 'long', swept: true, blurb: 'Long, silky hair that sweeps back from the face.' },
    { code: 'crested', name: 'Crested', coat: 'smooth', crest: true, blurb: 'Smooth coat with one rosette on top of the head.' },
    { code: 'rex', name: 'Rex', coat: 'wavy', blurb: 'Short, wavy fur and curly whiskers.' },
    { code: 'texel', name: 'Texel', coat: 'curls', blurb: 'Long ringlet curls all over.' },
    { code: 'coronet', name: 'Coronet', coat: 'long', swept: true, crest: true, blurb: 'Long swept-back hair with a crest on the head.' },
    { code: 'skinny', name: 'Skinny Pig', coat: 'hairless', blurb: 'Mostly hairless, with a little fuzz on the nose.' }
  ];
  const PATTERNS = [
    { code: 'solid', name: 'Solid' }, { code: 'two_tone', name: 'Two-tone' }, { code: 'tricolor', name: 'Tricolor' },
    { code: 'spotted', name: 'Spotted' }, { code: 'dalmatian', name: 'Dalmatian' }, { code: 'agouti', name: 'Agouti' },
    { code: 'brindle', name: 'Brindle' }, { code: 'custom', name: 'Just markings' }
  ];
  const MARKINGS = [
    { code: 'blaze', name: 'Face blaze' }, { code: 'cheek', name: 'Cheek patch' }, { code: 'eye_patch', name: 'Eye patch' },
    { code: 'chin', name: 'Chin' }, { code: 'saddle', name: 'Saddle band' }, { code: 'rear', name: 'Rear patch' }
  ];
  const FUR_COLORS = ['#fbf6ee', '#f3e3c8', '#e6b866', '#d9a05b', '#c96d2c', '#a8552a', '#8a6a52', '#6b4a35', '#3d271b', '#1e1b20',
    '#b9a39a', '#8d8f98', '#5c6068', '#e9c9a0', '#f2c9b8', '#d9d4cf', '#e9d4a8', '#fff5e6', '#f8e8c8'];
  const EYE_COLORS = ['#0b0809', '#4a2c1a', '#7a1f2b', '#2f5d8a', '#3f6b3a'];
  const EAR_COLORS = ['#e0a08a', '#d48f72', '#7b5236', '#3c3438', '#f2c9b8', '#b98a7a'];
  const NOSE_COLORS = ['#e07a7a', '#d97b7b', '#b9666e', '#5a4048', '#f0a8a0'];
  const WEAR_COLORS = ['#f4a7c0', '#a9c9a4', '#f6d27a', '#9bb8e0', '#c9a7e0', '#e9836f', '#7fc6c0', '#fbf6ee', '#2b3552', '#f7c6d9'];
  const EAR_SHAPES = [{ code: 'petal', name: 'Petal' }, { code: 'round', name: 'Round' }, { code: 'droopy', name: 'Droopy' }];
  const BODY_SHAPES = [{ code: 'classic', name: 'Classic' }, { code: 'round', name: 'Round' }, { code: 'slim', name: 'Slim' }, { code: 'chunky', name: 'Chunky' }];
  const TUFTS = [{ code: 'none', name: 'None' }, { code: 'tuft', name: 'Tuft' }, { code: 'swoop', name: 'Swoop' }, { code: 'spiky', name: 'Spiky' }];
  const PERSONALITIES = ['creative', 'adventurous', 'social', 'ambitious', 'cozy', 'playful', 'curious', 'athletic', 'independent',
    'friendly', 'shy', 'energetic', 'intellectual', 'entrepreneurial', 'nature_loving'];
  const INTERESTS = ['painting', 'music', 'gardening', 'cooking', 'shopping', 'business', 'investing', 'exploring', 'decorating',
    'sports', 'reading', 'fashion', 'mini_games', 'farming', 'socializing'];
  const SLOTS = [{ code: 'head', name: 'Head' }, { code: 'face', name: 'Face' }, { code: 'neck', name: 'Neck' }, { code: 'body', name: 'Outfit' }, { code: 'back', name: 'Back' }];
  const ITEMS = [
    { code: 'bow', name: 'Bow', slot: 'head' }, { code: 'sun_hat', name: 'Sun Hat', slot: 'head' }, { code: 'beret', name: 'Beret', slot: 'head' },
    { code: 'flower_crown', name: 'Flower Crown', slot: 'head' }, { code: 'crown', name: 'Crown', slot: 'head' }, { code: 'party_hat', name: 'Party Hat', slot: 'head' },
    { code: 'glasses', name: 'Round Glasses', slot: 'face' }, { code: 'sunglasses', name: 'Sunglasses', slot: 'face' },
    { code: 'scarf', name: 'Scarf', slot: 'neck' }, { code: 'necklace', name: 'Necklace', slot: 'neck' }, { code: 'bow_tie', name: 'Bow Tie', slot: 'neck' },
    { code: 'sweater', name: 'Sweater', slot: 'body' }, { code: 'dress', name: 'Dress', slot: 'body' }, { code: 'jacket', name: 'Jacket', slot: 'body' },
    { code: 'business_suit', name: 'Business Outfit', slot: 'body' }, { code: 'pajamas', name: 'Pajamas', slot: 'body' },
    { code: 'backpack', name: 'Backpack', slot: 'back' },
    { code: 'lexi_satin_bow', name: 'Pale Pink Satin Bow', slot: 'head', preset_code: LEXI_PRESET_CODE },
    { code: 'lexi_gold_cross', name: 'Tiny Gold Cross Necklace', slot: 'neck', preset_code: LEXI_PRESET_CODE },
    { code: 'lexi_gingham_dress', name: 'Pink Gingham Dress', slot: 'body', preset_code: LEXI_PRESET_CODE },
    { code: 'lexi_pearl_handbag', name: 'Pearl Handbag', slot: 'back', preset_code: LEXI_PRESET_CODE }
  ];
  const itemsFor = config => ITEMS.filter(item => !item.preset_code || item.preset_code === config?.preset_code);
  const isLexi = pig => typeof pig?.mainPig === 'string' && pig.mainPig.length > 0 && pig.preset_code === LEXI_PRESET_CODE;
  const presetOf = config => config?.preset_code === LEXI_PRESET_CODE ? LEXI_PRESET : null;
  // Where a personality matches one of the town's existing traits, the pig gets that trait. Others keep a random one.
  const TRAIT_FOR = { social: 'social', friendly: 'social', cozy: 'sleepy', energetic: 'zoomies', athletic: 'zoomies', playful: 'zoomies',
    intellectual: 'brainy', ambitious: 'brainy', entrepreneurial: 'brainy', shy: 'shy' };

  const label = code => code.replace(/_/g, ' ').replace(/^./, ch => ch.toUpperCase()).replace('Mini games', 'Mini-games').replace('Nature loving', 'Nature-loving');
  const hex = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value.toLowerCase() : fallback;
  const oneOf = (value, list, fallback) => list.some(x => (x.code || x) === value) ? value : fallback;
  const text = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '';
  const int = (value, lo, hi) => { const n = Math.round(Number(value)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  const uniq = (list, allowed, max) => [...new Set(Array.isArray(list) ? list : [])].filter(x => allowed.includes(x)).slice(0, max);

  function defaults() {
    return {
      preset_code: null, name: '', nickname: '', biography: '', pronouns: '', birthday_month: null, birthday_day: null,
      breed: 'american', personality: 'friendly', secondary_traits: [], favorite_food: '', favorite_color: '#f4a7c0', favorite_place: '',
      appearance: { primary_color: '#c96d2c', secondary_color: WHITE, tertiary_color: '#3d271b', coat_pattern: 'two_tone', eye_color: '#0b0809',
        ear_shape: 'petal', ear_color: '#e0a08a', nose_color: '#e07a7a', body_shape: 'classic', hair_tuft: 'none', markings: ['blaze'] },
      interests: [], equipment: {}
    };
  }
  function lexiPreset() {
    return normalize({
      preset_code: LEXI_PRESET_CODE, name: LEXI_PRESET.display_name, nickname: 'Lexi',
      biography: 'An ambitious, creative and affectionate founder who loves decorating, peaceful alone time and dreaming up new projects.',
      pronouns: '', birthday_month: 9, birthday_day: 28, breed: 'silkie', personality: 'ambitious', secondary_traits: ['creative', 'friendly'],
      favorite_food: 'Strawberries', favorite_color: '#f7c6d9', favorite_place: 'Home office',
      appearance: { primary_color: '#e9d4a8', secondary_color: '#fff5e6', tertiary_color: '#f8e8c8', coat_pattern: 'two_tone',
        eye_color: '#4a2c1a', ear_shape: 'petal', ear_color: '#f2c9b8', nose_color: '#f0a8a0', body_shape: 'round', hair_tuft: 'swoop', markings: ['blaze', 'chin'] },
      interests: ['business', 'decorating', 'painting', 'music', 'reading', 'fashion'],
      equipment: { head: 'lexi_satin_bow', neck: 'lexi_gold_cross', body: 'lexi_gingham_dress', back: 'lexi_pearl_handbag' }
    });
  }
  // Returns a clean copy: unknown keys dropped, every value one the database accepts.
  function normalize(raw) {
    const d = defaults(), r = raw && typeof raw === 'object' ? raw : {}, a = r.appearance && typeof r.appearance === 'object' ? r.appearance : {};
    const month = int(r.birthday_month, 1, 12), day = int(r.birthday_day, 1, 31);
    const equipment = {};
    for (const slot of SLOTS) {
      const item = itemsFor(r).find(i => i.slot === slot.code && r.equipment && i.code === r.equipment[slot.code]);
      if (item) equipment[slot.code] = item.code;
    }
    const personality = oneOf(r.personality, PERSONALITIES, d.personality);
    return {
      preset_code: presetOf(r)?.code || null,
      name: text(r.name, 24), nickname: text(r.nickname, 24), biography: text(r.biography, 280), pronouns: text(r.pronouns, 24),
      birthday_month: month && day ? month : null, birthday_day: month && day ? day : null,
      breed: oneOf(r.breed, BREEDS, d.breed), personality,
      secondary_traits: uniq(r.secondary_traits, PERSONALITIES, 2).filter(t => t !== personality),
      favorite_food: text(r.favorite_food, 24), favorite_color: hex(r.favorite_color, d.favorite_color), favorite_place: text(r.favorite_place, 40),
      appearance: {
        primary_color: hex(a.primary_color, d.appearance.primary_color), secondary_color: hex(a.secondary_color, d.appearance.secondary_color),
        tertiary_color: hex(a.tertiary_color, d.appearance.tertiary_color), coat_pattern: oneOf(a.coat_pattern, PATTERNS, d.appearance.coat_pattern),
        eye_color: hex(a.eye_color, d.appearance.eye_color), ear_shape: oneOf(a.ear_shape, EAR_SHAPES, 'petal'),
        ear_color: hex(a.ear_color, d.appearance.ear_color), nose_color: hex(a.nose_color, d.appearance.nose_color),
        body_shape: oneOf(a.body_shape, BODY_SHAPES, 'classic'), hair_tuft: oneOf(a.hair_tuft, TUFTS, 'none'),
        markings: uniq(a.markings, MARKINGS.map(m => m.code), MARKINGS.length)
      },
      interests: uniq(r.interests, INTERESTS, 6), equipment
    };
  }
  // The resident carries a read-side copy of account profile preferences for offline cards and gameplay.
  // Existing account tables remain the authority when the owner edits the profile.
  function profileFor(pig) {
    if (!isLexi(pig)) return null;
    const initial = lexiPreset(), saved = pig.presetProfile;
    const prefs = saved?.version === 1 ? normalize({ ...initial, ...saved, preset_code: LEXI_PRESET_CODE,
      birthday_month: pig.mainBirthday?.[0] ?? null, birthday_day: pig.mainBirthday?.[1] ?? null }) : initial;
    return {
      ...LEXI_PRESET,
      birthday_month: prefs.birthday_month, birthday_day: prefs.birthday_day,
      favorite_color: prefs.favorite_color,
      favorite_color_label: prefs.favorite_color === initial.favorite_color ? LEXI_PRESET.favorite_color_name : prefs.favorite_color,
      favorite_food: prefs.favorite_food, favorite_place: prefs.favorite_place,
      personality: prefs.personality, secondary_traits: prefs.secondary_traits, interests: prefs.interests
    };
  }
  const problems = cfg => normalize(cfg).name ? [] : ['Give your guinea pig a name.'];

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const isDark = h => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 1000 < 90; };
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

  // The city draws every pig from a `skin`. A Main Pig's skin uses the same fields as the founders' coats plus
  // `look`, which assets/js/pig-looks.js reads for breed, pattern and clothing. Editor preview and town use this one function.
  function toSkin(raw) {
    const cfg = normalize(raw), a = cfg.appearance, breed = BREEDS.find(b => b.code === cfg.breed), marks = new Set(a.markings);
    const bare = breed.coat === 'hairless', tone = c => bare ? mix(c, '#efb9ab', .62) : c;
    const c1 = tone(a.primary_color), c2 = tone(a.secondary_color), c3 = tone(a.tertiary_color);
    const skin = { base: c1, ear: a.ear_color, nose: a.nose_color, eye: a.eye_color };
    if (isDark(c1)) skin.dark = true;
    if (a.coat_pattern === 'two_tone') skin.rear = c2;
    if (a.coat_pattern === 'tricolor') { skin.rear = c2; skin.band = c3; }
    if (marks.has('rear') && !skin.rear) skin.rear = c3;
    if (marks.has('saddle') && !skin.band) skin.band = c2;
    if (marks.has('cheek')) skin.cheek = c3;
    if (marks.has('eye_patch')) skin.eyePatch = c3;
    if (marks.has('blaze')) skin.blaze = c2;
    if (marks.has('chin')) skin.chin = c2;
    const wear = cfg.equipment;
    if (wear.face === 'glasses') skin.glasses = true;
    if (wear.head === 'beret') skin.beret = true;
    if (wear.head === 'bow') skin.festivalBow = true;
    skin.look = { v: 1, breed: breed.code, coat: breed.coat, fringe: !!breed.fringe, swept: !!breed.swept, crest: !!breed.crest,
      pattern: a.coat_pattern, c2, c3, ear: a.ear_shape, body: a.body_shape, tuft: a.hair_tuft, tint: cfg.favorite_color, wear: Object.assign({}, wear) };
    if (cfg.preset_code) skin.look.preset_code = cfg.preset_code;
    return skin;
  }

  function random(rnd = Math.random) {
    const pick = list => list[Math.floor(rnd() * list.length)], some = (list, p) => list.filter(() => rnd() < p);
    const cfg = defaults();
    cfg.breed = pick(BREEDS).code; cfg.personality = pick(PERSONALITIES); cfg.favorite_color = pick(WEAR_COLORS);
    Object.assign(cfg.appearance, {
      primary_color: pick(FUR_COLORS), secondary_color: pick(FUR_COLORS), tertiary_color: pick(FUR_COLORS), coat_pattern: pick(PATTERNS).code,
      eye_color: pick(EYE_COLORS), ear_shape: pick(EAR_SHAPES).code, ear_color: pick(EAR_COLORS), nose_color: pick(NOSE_COLORS),
      body_shape: pick(BODY_SHAPES).code, hair_tuft: pick(TUFTS).code, markings: some(MARKINGS, .3).map(m => m.code)
    });
    for (const slot of SLOTS) if (rnd() < .4) cfg.equipment[slot.code] = pick(itemsFor(cfg).filter(i => i.slot === slot.code)).code;
    return cfg;
  }

  function sameLook(saved, expected) {
    if (!saved || !expected || Object.keys(saved).length !== Object.keys(expected).length) return false;
    return Object.entries(expected).every(([key, value]) =>
      value && typeof value === 'object' ? sameLook(saved[key], value) : saved[key] === value);
  }

  // Character IDs take precedence over offline markers. A legacy offline pig may be adopted when this device
  // has a cached appearance and name for the same account. Never reuse a different character's citizen.
  function find(town, { id, localId, legacy } = {}) {
    const pigs = town.pigs;
    return (id && pigs.find(pig => pig.mainPig === id))
      || (localId && pigs.find(pig => pig.mainPig === localId))
      || (legacy && pigs.find(pig => pig.mainPig === 'local' && pig.name === legacy.name && sameLook(pig.skin, legacy.skin)))
      || null;
  }

  function place(town, raw, identity, makePig) {
    const cfg = normalize(raw), skin = toSkin(cfg);
    if (!cfg.name) throw Error('Give your guinea pig a name.');
    if (!identity.id && !identity.localId) throw Error('Missing Main Pig identity.');
    let pig = find(town, identity);
    if (cfg.preset_code === LEXI_PRESET_CODE && town.pigs.some(other => other !== pig && isLexi(other)))
      throw Error('This town already has a Lexi founder. Choose that resident to play as her, or sign in to her profile to edit her.');
    const created = !pig;
    if (created) { pig = makePig(cfg.name, skin); town.pigs.push(pig); }
    // A rename made in the town's pig panel survives sign-in; the account name only wins when it has changed.
    const renamedHere = !created && pig.mainPigName && pig.name !== pig.mainPigName && cfg.name === pig.mainPigName;
    if (!renamedHere) pig.name = cfg.name;
    pig.mainPigName = cfg.name; pig.skin = skin;
    pig.mainPig = identity.id || identity.localId;
    if (cfg.preset_code) {
      pig.preset_code = cfg.preset_code;
      pig.presetProfile = { version: 1, favorite_food: cfg.favorite_food, favorite_color: cfg.favorite_color,
        favorite_place: cfg.favorite_place, personality: cfg.personality, secondary_traits: cfg.secondary_traits, interests: cfg.interests };
    } else { delete pig.preset_code; delete pig.presetProfile; }
    if (TRAIT_FOR[cfg.personality]) pig.trait = TRAIT_FOR[cfg.personality];
    if (cfg.birthday_month) {
      pig.mainBirthday = [cfg.birthday_month, cfg.birthday_day];
      if (cfg.preset_code === LEXI_PRESET_CODE) pig.bday = cfg.birthday_month; // the game year has one simulation day per calendar month
    }
    else delete pig.mainBirthday;
    return { pig, created };
  }

  // Database rows (player_characters, character_appearance, interests, equipment) -> config.
  function fromRows(character, appearance, interests, equipment) {
    return normalize(Object.assign({}, character, {
      breed: character.breed_code, appearance: appearance || {},
      interests: (interests || []).map(r => r.interest_code),
      equipment: Object.fromEntries((equipment || []).map(r => [r.slot, r.item_code]))
    }));
  }
  // Config -> the jsonb argument of public.save_main_pig.
  const toPayload = (raw, status, displayName) => Object.assign(normalize(raw), { status: status === 'draft' ? 'draft' : 'active', display_name: text(displayName, 40) });
  const firstName = (displayName, email) => text(displayName, 40).split(/\s+/)[0] || text((email || '').split('@')[0], 20) || 'friend';

  const api = { BREEDS, PATTERNS, MARKINGS, FUR_COLORS, EYE_COLORS, EAR_COLORS, NOSE_COLORS, WEAR_COLORS, EAR_SHAPES, BODY_SHAPES, TUFTS,
    PERSONALITIES, INTERESTS, SLOTS, ITEMS, TRAIT_FOR, LEXI_PRESET_CODE, LEXI_PRESET, lexiPreset, presetOf, isLexi, profileFor, itemsFor,
    label, defaults, normalize, problems, toSkin, random, find, place, fromRows, toPayload, firstName, isDark, mix };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PigMainPig = api;
})(typeof window !== 'undefined' ? window : globalThis);
