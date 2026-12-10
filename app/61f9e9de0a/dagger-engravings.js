// Official Dagger Engraving Collection. Artwork does not assign an opponent or tier.
const portraits = Object.freeze({
  professional:'ghost-art/professional.webp',
  gunslinger:'ghost-art/gunslinger.webp',
  grinder:'ghost-art/grinder.webp',
  veteran:'ghost-art/veteran.webp'
});
export const GHOST_TIER_NAMES = Object.freeze({
  scratch:'The Undertaker', fiveTen:'The Sandbagger', tenFifteen:'The Weekend Menace', fifteenTwenty:'The Liability'
});
const tierPortraits = Object.freeze({
  scratch:portraits.professional,
  fiveTen:portraits.gunslinger,
  tenFifteen:portraits.grinder,
  fifteenTwenty:'record-art/rival.webp'
});

export function ghostEngraving({personality, tier} = {}) {
  const path = Object.hasOwn(portraits, personality) ? portraits[personality] : tierPortraits[tier];
  return typeof path === 'string' ? new URL('./' + path, import.meta.url).href : null;
}
