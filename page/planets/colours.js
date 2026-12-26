// The colours of the planets: those of a card on each kind, and the light a kind gives.

/** @import { Kind } from '../planets.js' */

/**
 * The colours of a card on the kind's planet: `base` the ground, `lit` where it is lit, `glass` its tint, `edge` the
 * line at its edge, `glow` the light that runs around, `bright` what is done, `quiet` small words.
 * @typedef {Record<'base' | 'lit' | 'glass' | 'edge' | 'glow' | 'bright' | 'quiet', string>} Colours
 */

/** A card without a planet. @type {Colours} */
export const PLAIN = { base: '#03140c', lit: '#0a5c3c', glass: '#c4f7dd', edge: '#b5ffd8', glow: '#4dffa0', bright: '#a9ffd2', quiet: '#cdebdb' }

/** The light of each kind whose other colours are made of it. */
const LIGHT = /** @type {const} */ ({
  geode: '#f0b050',
  craters: '#b8a490',
  desert: '#c9784e',
  stripes: '#3fc0d0',
  halves: '#d8a884',
  rivers: '#8a94ff',
  scales: '#b4b878',
  crown: '#7fa0ff',
  storm: '#c06a88',
  spots: '#e8cc40',
  sash: '#d878b8',
  bubble: '#7fe8ff',
  magma: '#ffd23c',
  veins: '#5ac8ff',
  halo: '#ecd6a0',
  hoop: '#4a80f0',
  cross: '#ff9ec8',
  beads: '#e07a50',
  disc: '#e080d0',
  rubble: '#ffd66a',
  mother: '#f08a88',
  three: '#ffa838',
  swarm: '#50c0d0',
  double: '#6ab4ff',
  snowman: '#d09078',
  bridge: '#ffb060',
  crystal: '#88c8ff',
  shattered: '#ff9030',
  split: '#70e8f0',
  lump: '#d8945a',
  lens: '#7088ff',
  hollow: '#a8d8ff',
  comet: '#90e0ff',
  spikes: '#b070ff',
  cubes: '#ff90a8',
})

/** @param {string} light @param {number} share of `to`, the rest is the light @param {number} to 0 black, 255 white */
export const towards = (light, share, to) =>
  `#${[1, 3, 5].map((at) => Math.round(Number.parseInt(light.slice(at, at + 2), 16) * (1 - share) + to * share).toString(16).padStart(2, '0')).join('')}`

/** @param {string} light @returns {Colours} */
const made = (light) => ({
  base: towards(light, 0.91, 0),
  lit: towards(light, 0.55, 0),
  glass: towards(light, 0.8, 255),
  edge: towards(light, 0.7, 255),
  glow: light,
  bright: towards(light, 0.5, 255),
  quiet: towards(light, 0.78, 235),
})

/** @type {Record<Kind, Colours>} */
export const COLOURS = {
  cracked: { base: '#180903', lit: '#7a3310', glass: '#ffe0c8', edge: '#ffd0a3', glow: '#ff7a24', bright: '#ffbd73', quiet: '#f6dcc6' },
  ocean: { base: '#030e20', lit: '#104a8c', glass: '#cfe6ff', edge: '#b5dcff', glow: '#3a92ff', bright: '#8fcdff', quiet: '#cfe2f6' },
  violet: { base: '#10071e', lit: '#4f2490', glass: '#ead9ff', edge: '#e0c4ff', glow: '#a058ff', bright: '#d8b4ff', quiet: '#e3d6f5' },
  gas: { base: '#171007', lit: '#6e5128', glass: '#fff0d6', edge: '#ffe6bd', glow: '#e2b068', bright: '#ffe0a3', quiet: '#efe2cb' },
  ice: { base: '#06141a', lit: '#1d5a70', glass: '#e0f7ff', edge: '#d0f5ff', glow: '#80dcf5', bright: '#c4f3ff', quiet: '#d8e8ee' },
  .../** @type {Record<keyof typeof LIGHT, Colours>} */ (Object.fromEntries(Object.entries(LIGHT).map(([kind, light]) => [kind, made(light)]))),
}
