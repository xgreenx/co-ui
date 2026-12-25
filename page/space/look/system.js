// A task with pieces of its own, from outside: a small sun and bodies on the rings round it, one for each piece while
// they read well. As many of them shine as the share of its pieces that is open; the outer ones step back first.

import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from '../../three/three.js'
import { kind as kindOf } from '../../planets.js'
import { COLOURS } from '../../planets/colours.js'
import { NOISE } from './grounds.js'
import { colour, facing, MIXED, square } from './square.js'

/** @import { Planet } from '../look.js' */

/** The sun's radius and how far its glow reaches, both against the whole: the first in radii of the system, the second in its own. */
const STAR = 0.26
const GLOW = 3
/** The rings, from the inmost to the edge, in radii of the system. */
const INMOST = 0.4
/** How many bodies a ring holds for each radius that it is wide. */
const DENSE = 11
/** By the number of pieces: up to so many, so large, with so many bodies at most. */
const SIZES = [
  { most: 3, radius: 45, bodies: 3 },
  { most: 10, radius: 58, bodies: 7 },
  { most: 25, radius: 70, bodies: 12 },
  { most: 70, radius: 90, bodies: 18 },
  { most: Infinity, radius: 115, bodies: 28 },
]
/** How far its plane leans at most, so that two beside each other are not alike. */
const LEAN = 0.35

const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)

/** The rings that so many bodies need, each with how many it holds. @param {number} lights */
export function ringed(lights) {
  for (let count = 1; ; count++) {
    const rings = Array.from({ length: count }, (_, i) => (count === 1 ? 0.72 : INMOST + ((0.96 - INMOST) * i) / (count - 1)))
    const room = rings.map((far) => Math.floor(far * DENSE))
    const all = room.reduce((sum, one) => sum + one, 0)
    if (all < lights && count < 4) continue
    let left = lights
    return rings.map((far, i) => {
      const holds = i === count - 1 ? left : Math.min(left, Math.round((lights * room[i]) / all))
      left -= holds
      return { far, holds }
    })
  }
}

/** @param {{ id: string, seed: number, pieces: number }} of @returns {Planet} */
export function system({ id, seed, pieces }) {
  const { bright } = COLOURS[kindOf(id)]
  const { radius, bodies } = SIZES.find(({ most }) => pieces <= most) ?? SIZES[SIZES.length - 1]
  const uniforms = {
    time: { value: 0 }, awake: { value: 1 }, own: { value: seed % 61 }, tone: { value: colour(bright) }, open: { value: 1 }, high: { value: 1 }, least: { value: 1 },
  }
  const sun = new ShaderMaterial({
    ...MIXED,
    uniforms,
    vertexShader: facing(GLOW),
    fragmentShader: `
varying vec2 v;
uniform float time, awake, own;
uniform vec3 tone;
${NOISE}
void main() {
  float r = length(v), px = max(fwidth(r), 1e-4), disc = 1. - smoothstep(1. - px, 1. + px * .4, r);
  vec3 c = vec3(0.);
  if (disc > 0.) {
    float up = sqrt(max(0., 1. - r * r));
    float fire = layers(vec3(v, up) * 2.6 + own + vec3(0., time * .05, time * .03), 3);
    c = mix(tone * tone * .5, tone, smoothstep(.3, .7, fire)) * (.55 + .75 * up) * (.8 + fire) + vec3(.55) * up * disc;
  }
  float off = max(r - 1., 0.);
  c += tone * (.62 * exp(-off * 4.) + .2 * exp(-off * 1.7)) * (1. - disc) * (1. - smoothstep(1.9, ${GLOW.toFixed(1)}, r));
  gl_FragColor = vec4((1. - exp(-c * 1.35)) * mix(.4, 1., awake), disc);
  #include <colorspace_fragment>
}`,
  })
  const star = new Mesh(square, sun)
  star.scale.setScalar(STAR)
  star.renderOrder = 1

  const rings = ringed(Math.min(bodies, pieces))
  const lines = new ShaderMaterial({
    ...MIXED,
    side: DoubleSide,
    uniforms,
    vertexShader: 'varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
varying vec2 v;
uniform float awake;
uniform vec3 tone;
void main() {
  float r = length(v), px = max(fwidth(r), 1e-4), line = 0.;
  ${rings.map(({ far }) => `line = max(line, 1. - smoothstep(px * .5, px * 1.4, abs(r - ${far.toFixed(4)})));`).join('\n  ')}
  gl_FragColor = vec4(tone * line * .2 * mix(.4, 1., awake), 0.);
}`,
  })
  const plane = new Mesh(flat, lines)

  const spots = new BufferGeometry()
  const all = rings.flatMap(({ far, holds }, ring) => Array.from({ length: holds }, (_, i) => ({ far, angle: (i / holds) * 2 * Math.PI + ring * 2.4 + (seed % 7) })))
  spots.setAttribute('position', new BufferAttribute(new Float32Array(all.flatMap(({ far, angle }) => [far, angle, 0])), 3))
  spots.setAttribute('rank', new BufferAttribute(new Float32Array(all.map((_, i) => (i + 0.5) / all.length)), 1))
  const tones = Object.values(COLOURS)
  spots.setAttribute('own', new BufferAttribute(new Float32Array(all.flatMap((_, i) => colour(tones[(seed + i * 5) % tones.length].bright).toArray())), 3))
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
  r = max(least * mix(.8, 1.2, on), wide * mix(.04, .055, on) * large);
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
  gl_FragColor = vec4(lit * (disc + on * .3 * exp(-off / r * 1.4) * (1. - smoothstep(1.5 * r, 2.5 * r, off))) * mix(.4, 1., awake), disc * mix(.3, 1., on));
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
  disc.rotation.set((((seed * 7) % 21) / 10 - 1) * LEAN, 0, (((seed * 13) % 21) / 10 - 1) * LEAN)
  const group = new Group().add(disc, star)
  group.scale.setScalar(radius)
  return {
    group,
    radius,
    reach: 1,
    tone: bright,
    part(share) {
      uniforms.open.value = 1 - share
    },
    wake(now) {
      uniforms.awake.value = now ? 1 : 0
    },
    move({ time }) {
      uniforms.time.value = time
    },
    close() {
      for (const one of [sun, lines, dots, spots]) one.dispose()
    },
  }
}
