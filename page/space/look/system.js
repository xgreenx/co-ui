// A task with pieces of its own, from outside: a small sun and bodies on the rings round it, one for each piece while
// they read well. As many of them shine as the share of its pieces that is open; the outer ones step back first.

import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector4 } from '../../three/three.js'
import { colour, facing, MIXED, square } from './square.js'
import { STAR, sunOf, SUNS } from './suns.js'

/** @import { Planet } from '../look.js' */

/** How far out the outmost ring is, and how far apart two are at least, in radii of the system. */
const OUTMOST = 0.92
const APART = 0.1
/** By the number of pieces: up to so many, so large, with so many bodies and rings at most: more of them run
 * together where the whole is in sight. */
const SIZES = [
  { most: 3, radius: 45, bodies: 3, rings: 1 },
  { most: 10, radius: 58, bodies: 5, rings: 1 },
  { most: 25, radius: 70, bodies: 9, rings: 2 },
  { most: 70, radius: 90, bodies: 14, rings: 3 },
  { most: Infinity, radius: 115, bodies: 22, rings: 4 },
]
/** How far its plane leans at most: towards who looks from above, so that no ring shuts to a line, and to a side. */
const LEAN = { to: 0.55, aside: 0.6 }
/** So many bodies shine at least: by them a small system is told from a planet. */
const SHINING = 2
/** What its bodies are coloured in. */
const TONES = Object.values(SUNS).map(({ tone }) => tone)

const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)

/** The rings of so many bodies, each with how many it holds. @param {number} bodies @param {number} most how many rings, if there is room for them and the bodies fill them @param {number} inmost */
export function ringed(bodies, most, inmost) {
  const count = Math.min(most, bodies, 1 + Math.floor((OUTMOST - inmost) / APART))
  const fars = Array.from({ length: count }, (_, i) => (count === 1 ? OUTMOST : inmost + ((OUTMOST - inmost) * i) / (count - 1)))
  const all = fars.reduce((sum, far) => sum + far, 0)
  let left = bodies
  return fars.map((far, i) => {
    const after = count - 1 - i
    const holds = after ? Math.min(left - after, Math.max(1, Math.round((bodies * far) / all))) : left
    left -= holds
    return { far, holds }
  })
}

/** @param {{ id: string, seed: number, pieces: number, sun?: string }} of @returns {Planet} */
export function system({ id, seed, pieces, sun: wanted = sunOf({ id, seed, pieces }) }) {
  const { tone, clear, drawn } = SUNS[wanted]
  /** Its own numbers, 0 to 1. @param {number} nth */
  const own = (nth) => ((Math.sin(seed * 12.71 + nth * 4.13) * 9341.7) % 1) * 0.5 + 0.5
  const { radius, bodies, rings: most } = SIZES.find(({ most }) => pieces <= most) ?? SIZES[SIZES.length - 1]
  const rings = ringed(Math.min(bodies, pieces), Math.max(1, most - Math.floor(own(0) * 2)), clear)
  const [one = 9, two = 9, three = 9, four = 9] = rings.map(({ far }) => far)
  const uniforms = {
    time: { value: 0 }, awake: { value: 1 }, own: { value: seed % 61 }, tone: { value: colour(tone) }, far: { value: new Vector4(one, two, three, four) },
    belt: { value: most > 2 && own(4) < 0.4 ? clear + (OUTMOST - clear) * own(5) : 9 }, open: { value: 1 }, high: { value: 1 }, least: { value: 1 },
  }
  const sun = new ShaderMaterial({
    ...MIXED,
    uniforms,
    vertexShader: facing(1),
    fragmentShader: `${STAR}
void main() {
  vec4 c = vec4(0.);
  ${drawn}
  c *= 1. - smoothstep(.8, 1., length(v));
  gl_FragColor = vec4((1. - exp(-c.rgb * 1.35)) * mix(.15, 1., awake), c.a);
  #include <colorspace_fragment>
}`,
  })
  const star = new Mesh(square, sun)
  star.renderOrder = 1

  const lines = new ShaderMaterial({
    ...MIXED,
    side: DoubleSide,
    uniforms,
    vertexShader: 'varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
varying vec2 v;
uniform float awake, belt;
uniform vec4 far;
uniform vec3 tone;
void main() {
  float r = length(v), px = max(fwidth(r), 1e-4), line = 0.;
for (int i = 0; i < 4; i++) line = max(line, 1. - smoothstep(px * .5, px * 1.4, abs(r - far[i])));
  gl_FragColor = vec4(tone * (line * mix(.3, .75, smoothstep(.01, .06, px)) + .3 * smoothstep(.13, .0, abs(r - belt))) * mix(.15, 1., awake), 0.);
}`,
  })
  const plane = new Mesh(flat, lines)

  const spots = new BufferGeometry()
  const all = rings.flatMap(({ far, holds }, ring) => Array.from({ length: holds }, (_, i) => ({ far, angle: (i / holds) * 2 * Math.PI + ring * 2.4 + (seed % 7) })))
  spots.setAttribute('position', new BufferAttribute(new Float32Array(all.flatMap(({ far, angle }) => [far, angle, 0])), 3))
  spots.setAttribute('rank', new BufferAttribute(new Float32Array(all.map((_, i) => (i + 0.5) / all.length)), 1))
  spots.setAttribute('own', new BufferAttribute(new Float32Array(all.flatMap((_, i) => colour(TONES[(seed + 1 + i * 4) % TONES.length]).toArray())), 3))
  spots.setAttribute('large', new BufferAttribute(new Float32Array(all.map((_, i) => 0.75 + ((seed + i * 7) % 10) / 14)), 1))
  const dots = new ShaderMaterial({
    ...MIXED,
    uniforms,
    vertexShader: `
attribute float rank, large;
attribute vec3 own;
uniform float time, high, least, open;
varying float on, r;
varying vec3 c;
void main() {
  float turn = position.y - time * .16 / (.5 + position.x);
  on = step(rank, open);
  c = own;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(turn) * position.x, 0., sin(turn) * position.x, 1.);
  float wide = length(modelMatrix[0].xyz) * projectionMatrix[1][1] * high * .5 / gl_Position.w;
  r = max(least * mix(.9, 1.6, on), wide * mix(.04, .055, on) * large);
  gl_PointSize = 5. * r;
}`,
    fragmentShader: `
varying float on, r;
varying vec3 c;
uniform float awake;
uniform vec3 tone;
void main() {
  vec2 at = (gl_PointCoord - .5) * 5.;
  float off = length(at) * r, disc = 1. - smoothstep(r - .6, r + .6, off);
  vec3 lit = mix(mix(c, tone, .3) * .6, mix(mix(c, tone, .15), vec3(1.), .25) * (1.05 - .35 * length(at)), on);
  gl_FragColor = vec4(lit * (disc + on * .3 * exp(-off / r * 1.4) * (1. - smoothstep(1.5 * r, 2.5 * r, off))) * mix(.15, 1., awake), disc * mix(.3, 1., on));
}`,
  })
  const points = new Points(spots, dots)
  points.renderOrder = 2
  points.onBeforeRender = (renderer) => {
    uniforms.high.value = renderer.domElement.height
    uniforms.least.value = renderer.getPixelRatio()
  }
  for (const one of [star, plane, points]) one.frustumCulled = false
  const disc = new Group().add(plane, points)
  disc.rotation.set(own(1) * LEAN.to, 0, (own(2) * 2 - 1) * LEAN.aside)
  const group = new Group().add(disc, star)
  group.scale.setScalar(radius)
  return {
    group,
    radius,
    reach: 1,
    tone,
    part(share) {
      uniforms.open.value = Math.max(1 - share, SHINING / all.length)
    },
    wake(now) {
      uniforms.awake.value = Number(now)
    },
    move({ time }) {
      uniforms.time.value = time
    },
    close() {
      for (const one of [sun, lines, dots, spots]) one.dispose()
    },
  }
}
