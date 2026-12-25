// The stars that a small system can have as its sun. Each draws on a plate of the system's own width, `v` from -1 to 1,
// and answers light and cover. None has the red or the mail colour of a sign.

import { numberOf } from '../../planets.js'
import { NOISE } from './grounds.js'

/**
 * @typedef {object} Sun
 * @property {string} tone its colour from far
 * @property {number} clear so far from its middle the rings begin
 * @property {string} drawn
 */

/** `ball` is the body of a star of the radius `s`, `glow` the light round it, `over` lays one before another. */
export const STAR = `
varying vec2 v;
uniform float time, awake, own;
${NOISE}
vec4 over(vec4 a, vec4 b) { return a + b * (1. - a.a); }
vec4 ball(vec2 at, float s, vec3 dark, vec3 lit, float grain) {
  float r = length(at) / s, px = max(length(fwidth(at)) / s * .7, 1e-4), disc = 1. - smoothstep(1. - px, 1. + px * .4, r);
  if (disc <= 0.) return vec4(0.);
  float up = sqrt(max(0., 1. - r * r));
  vec3 q = vec3(at / s, up) * grain + own;
  float fire = layers(q + vec3(0., time * .05, time * .03) + layers(q * 1.7 - time * .04, 2) * .9, 3);
  return vec4(mix(dark, lit, smoothstep(.3, .7, fire)) * (.45 + .75 * up) * disc, disc);
}
vec4 glow(vec2 at, float s, vec3 tone, float near, float wide) {
  float off = max(length(at) / s - 1., 0.);
  return vec4(tone * (near * exp(-off * 4.5) + wide * exp(-off * 1.4)), 0.);
}
float rays(vec2 at) { return .55 + .9 * noise(vec3(normalize(at + 1e-5) * 4. + own, time * .1)); }
float spike(vec2 at, float wide, float far) { return exp(-abs(at.x) / wide) * exp(-abs(at.y) / far) + exp(-abs(at.y) / wide) * exp(-abs(at.x) / far); }
`

/** @type {Record<string, Sun>} */
export const SUNS = {
  redDwarf: {
    tone: '#d8602a',
    clear: 0.42,
    drawn: 'c = over(ball(v, .2, vec3(.20, .035, .01), vec3(.80, .22, .05), 3.4), glow(v, .2, vec3(.75, .25, .07), .5, .12));',
  },
  orangeDwarf: {
    tone: '#ffa14a',
    clear: 0.42,
    drawn: 'c = over(ball(v, .23, vec3(.75, .28, .05), vec3(1.7, .85, .28), 2.8), glow(v, .23, vec3(1., .5, .15), .55, .14));',
  },
  yellowSun: {
    tone: '#ffd860',
    clear: 0.46,
    drawn: 'c = over(ball(v, .26, vec3(1.1, .68, .12), vec3(2.3, 1.8, .8), 2.4), glow(v, .26, vec3(1., .74, .25), .7, .18) * rays(v));',
  },
  whiteDwarf: {
    tone: '#e8f2ff',
    clear: 0.4,
    drawn: 'c = over(ball(v, .1, vec3(2.2, 2.5, 3.), vec3(3.), 2.), glow(v, .1, vec3(.62, .78, 1.), .9, .2)); c.rgb += vec3(.7, .85, 1.) * spike(v, .008, .06) * .5;',
  },
  brightStar: {
    tone: '#a9ccff',
    clear: 0.46,
    drawn: 'c = over(ball(v, .15, vec3(1.5, 2., 3.), vec3(3.), 2.), glow(v, .15, vec3(.4, .62, 1.), 1., .3)); c.rgb += vec3(.6, .78, 1.) * spike(v, .012, .2) * 1.3;',
  },
  neutronStar: {
    tone: '#7fd4ff',
    clear: 0.5,
    drawn: `
  float a = .9 + .35 * sin(time * .35 + own);
  vec2 axis = vec2(sin(a), cos(a));
  float along = abs(dot(v, axis)), across = abs(dot(v, vec2(axis.y, -axis.x)));
  float beam = exp(-pow(across / (.018 + .10 * along), 2.)) * exp(-along * 1.5) * (.8 + .2 * sin(time * 2.));
  c = over(ball(v, .075, vec3(2.5), vec3(3.), 2.), glow(v, .075, vec3(.35, .7, 1.), 1., .3));
  c.rgb += vec3(.30, .72, 1.) * beam * 1.5 * (1. - c.a);`,
  },
  redGiant: {
    tone: '#e8763a',
    clear: 0.6,
    drawn: `
  float torn = 1. + .05 * (noise(vec3(normalize(v + 1e-5) * 3. + own, time * .08)) - .5);
  c = over(ball(v * torn, .43, vec3(.50, .11, .02), vec3(.95, .30, .06), 4.2), glow(v * torn, .43, vec3(.75, .22, .05), .45, .07));`,
  },
  blueGiant: {
    tone: '#5c9dff',
    clear: 0.56,
    drawn: 'c = over(ball(v, .36, vec3(.10, .40, 1.5), vec3(.6, 1.3, 2.6), 3.4), glow(v, .36, vec3(.16, .42, 1.), .9, .1) * rays(v));',
  },
  doubleStar: {
    tone: '#ffc890',
    clear: 0.58,
    drawn: `
  float a = time * .22 + own;
  vec2 to = vec2(cos(a), sin(a) * .45) * .25;
  vec4 blue = over(ball(v - to, .14, vec3(.6, 1.1, 2.4), vec3(2.2, 2.6, 3.), 2.), glow(v - to, .14, vec3(.3, .55, 1.), .8, .2));
  vec4 gold = over(ball(v + to * .8, .2, vec3(.8, .32, .05), vec3(1.8, .95, .3), 2.4), glow(v + to * .8, .2, vec3(1., .5, .15), .6, .16));
  c = sin(a) < 0. ? over(blue, gold) : over(gold, blue);
  if (sin(a) >= 0.) c.rgb = max(c.rgb, gold.rgb);`,
  },
  shellStar: {
    tone: '#d59cff',
    clear: 0.62,
    drawn: `
  float r = length(v), cloud = layers(vec3(v * 5., own + time * .02), 4);
  float at = r + (cloud - .5) * .16;
  vec3 shell = vec3(.25, .65, 1.) * exp(-pow((at - .24) / .07, 2.)) + vec3(.95, .35, .85) * exp(-pow((at - .38) / .08, 2.));
  c = over(ball(v, .055, vec3(2.6), vec3(3.), 2.), glow(v, .055, vec3(.7, .85, 1.), 1., .25)) + vec4(shell * (.06 + 1.5 * cloud * cloud), 0.);`,
  },
  blackHole: {
    tone: '#ffb765',
    clear: 0.64,
    drawn: `
  float lean = .42 + .2 * sin(own * 3.), hole = .17;
  vec2 q = vec2(v.x * cos(lean) + v.y * sin(lean), v.y * cos(lean) - v.x * sin(lean));
  float r = length(q), px = max(length(fwidth(v)), 1e-4), dark = 1. - smoothstep(hole - px, hole + px * .3, r);
  vec2 flat_ = vec2(q.x, q.y / .26);
  float d = length(flat_), turn = atan(flat_.y, flat_.x);
  float gas = smoothstep(.22, .27, d) * (1. - smoothstep(.36, .56, d)) * (.55 + .8 * layers(vec3(d * 16., cos(turn + time * .3 - d * 5.) * 1.5, sin(turn + time * .3 - d * 5.) * 1.5) + own, 3));
  float near = 1. + .65 * -q.x / max(d, .01);
  vec4 disc = vec4(mix(vec3(2.6, 2., 1.3), vec3(1.5, .52, .1), smoothstep(.24, .5, d)) * gas * near, min(gas, 1.) * .8);
  float bent = exp(-pow((r - hole * 1.22) / .028, 2.)) * (1. + .5 * -q.x / hole);
  vec4 back = vec4(vec3(2.2, 1.45, .75) * bent, 0.) + glow(v, hole, vec3(1., .5, .15), .25, .1);
  c = over(q.y < 0. ? disc : vec4(0.), over(vec4(0., 0., 0., dark), over(back, q.y < 0. ? vec4(0.) : disc)));
  c.rgb += vec3(2.4, 1.7, 1.) * exp(-pow((r - hole * 1.06) / .012, 2.)) * .7;`,
  },
}

/** Which stars a system of so many pieces may have: dwarfs in small ones, giants in large ones, the rare ones in the largest. */
const BY_SIZE = [
  { most: 10, stars: ['redDwarf', 'orangeDwarf', 'whiteDwarf', 'yellowSun'] },
  { most: 25, stars: ['yellowSun', 'brightStar', 'neutronStar', 'orangeDwarf'] },
  { most: 70, stars: ['blueGiant', 'redGiant', 'neutronStar', 'shellStar', 'brightStar'] },
  { most: Infinity, stars: ['blackHole', 'doubleStar', 'redGiant', 'blueGiant', 'shellStar'] },
]

const KEPT = 'suns'

/** Every star, in the order a number picks them. */
const STARS = Object.keys(SUNS)

/** What this browser has given out: a task keeps its star while it grows. @type {Record<string, string>} */
let given = {}
try {
  given = JSON.parse(localStorage.getItem(KEPT) ?? '{}') ?? {}
} catch {
  // What can't be read is given out anew.
}

/** @param {{ id: string, seed: number, pieces: number }} of */
export function sunOf({ id, seed, pieces }) {
  const number = numberOf(id)
  // The company's number gives the same star on every device and at every size, which only scales it; nothing is kept.
  if (number !== undefined) return STARS[number % STARS.length]
  if (Object.hasOwn(SUNS, given[id])) return given[id]
  const { stars } = BY_SIZE.find(({ most }) => pieces <= most) ?? BY_SIZE[0]
  const star = stars[seed % stars.length]
  given[id] = star
  try {
    localStorage.setItem(KEPT, JSON.stringify(given))
  } catch {
    // Without a store it holds until the page is closed.
  }
  return star
}
