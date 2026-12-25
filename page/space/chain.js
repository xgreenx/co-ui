// The steps between open pieces: a thin, faint line from each to the one that waits for it, brighter towards that one. In
// a lit chain they are bright, with a light that runs along them, and the others step back.

import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector2, Vector3 } from '../three/three.js'
import { colour, MIXED } from './look/square.js'

/** @import { PerspectiveCamera } from 'three' */
/** @import { Chain } from '../answers.js' */
/** @import { Body } from './bodies.js' */

/** How many radii from the middle of its planet a line ends. */
const OFF = 1.35
/** So many times a second a light runs the whole line. */
const RUNS = 0.4
/** How bright a line is: one of a lit chain, one while no chain is lit, one beside a lit chain. */
const [LIT, CALM, BACK] = [1, 0.55, 0.2]

// An end behind the viewer is moved to just before the eye.
const VERTEX = `
uniform vec2 screen;
uniform float near;
attribute vec3 from, to;
attribute vec2 corner;
attribute float light;
varying float along, side, lit;
void main() {
  lit = light;
  vec4 a = viewMatrix * vec4(from, 1.), b = viewMatrix * vec4(to, 1.);
  float front = -near * 1.01, low = 0., high = 1.;
  if (a.z > front && b.z < front) low = (front - a.z) / (b.z - a.z);
  if (b.z > front && a.z < front) high = (front - a.z) / (b.z - a.z);
  vec4 one = projectionMatrix * mix(a, b, low), two = projectionMatrix * mix(a, b, high);
  vec2 way = (two.xy / two.w - one.xy / one.w) * screen;
  way = length(way) > 1e-5 ? normalize(way) : vec2(1., 0.);
  gl_Position = mix(one, two, corner.x);
  gl_Position.xy += vec2(-way.y, way.x) * corner.y * 4. / screen * gl_Position.w;
  along = mix(low, high, corner.x);
  side = corner.y;
}`

const FRAGMENT = `
uniform vec3 tone;
uniform float run;
varying float along, side, lit;
void main() {
  float off = along - run;
  gl_FragColor = vec4(tone * (lit * (.1 + .65 * along) + step(.99, lit) * .9 * exp(-off * off * 260.)) * (1. - smoothstep(.15, 1., abs(side))), 0.);
}`

export function chained() {
  const uniforms = { screen: { value: new Vector2(1, 1) }, near: { value: 1 }, run: { value: 0 }, tone: { value: colour('#b9d6ee') } }
  const material = new ShaderMaterial({ ...MIXED, side: DoubleSide, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT })
  let geometry = new BufferGeometry()
  const object = new Mesh(geometry, material)
  object.frustumCulled = false
  object.visible = false
  const [a, b, way] = [new Vector3(), new Vector3(), new Vector3()]

  /** @type {Chain['steps']} */
  let lines = []

  /** Room for so many lines. @param {number} many */
  function grow(many) {
    geometry.dispose()
    geometry = new BufferGeometry()
    for (const name of ['from', 'to']) geometry.setAttribute(name, new BufferAttribute(new Float32Array(many * 12), 3).setUsage(DynamicDrawUsage))
    geometry.setAttribute('light', new BufferAttribute(new Float32Array(many * 4), 1))
    geometry.setAttribute('corner', new BufferAttribute(Float32Array.from(Array.from({ length: many }, () => [0, -1, 0, 1, 1, -1, 1, 1]).flat()), 2))
    geometry.setIndex(Array.from({ length: many }, (_, i) => [0, 1, 2, 1, 3, 2].map((corner) => i * 4 + corner)).flat())
    object.geometry = geometry
  }

  return {
    object,
    /** Which lines there are. @param {Chain['steps']} steps @param {Chain['steps']} [lit] those of a lit chain, which are among them */
    set(steps, lit) {
      if (steps.length !== lines.length) grow(steps.length)
      lines = steps
      const light = geometry.getAttribute('light')
      const shines = lit && new Set(lit)
      if (!steps.length) return
      steps.forEach((step, i) => {
        for (let corner = i * 4; corner < i * 4 + 4; corner++) light.setX(corner, !shines ? CALM : shines.has(step) ? LIT : BACK)
      })
      light.needsUpdate = true
    },
    /**
     * @param {Map<string, Body> | undefined} bodies none hides the lines
     * @param {PerspectiveCamera} eye @param {number} height of the screen, px
     * @param {number} [seconds] none where nothing may move: no light runs
     */
    frame(bodies, eye, height, seconds) {
      object.visible = !!bodies && lines.length > 0
      if (!bodies || !lines.length) return
      const [from, to] = [geometry.getAttribute('from'), geometry.getAttribute('to')]
      lines.forEach(([one, other], i) => {
        const [first, then] = [bodies.get(one), bodies.get(other)]
        // Without both its ends a line has no length, so nothing of it is drawn.
        if (!first || !then) {
          a.set(0, 0, 0)
          b.copy(a)
        } else {
          way.subVectors(then.seenAt, first.seenAt)
          const far = way.length() || 1
          // Between two that nearly touch no line is left.
          const off = OFF * Math.min(1, far / ((first.radius + then.radius) * OFF)) / far
          a.copy(first.seenAt).addScaledVector(way, first.radius * off)
          b.copy(then.seenAt).addScaledVector(way, -then.radius * off)
        }
        for (let corner = i * 4; corner < i * 4 + 4; corner++) {
          from.setXYZ(corner, a.x, a.y, a.z)
          to.setXYZ(corner, b.x, b.y, b.z)
        }
      })
      from.needsUpdate = to.needsUpdate = true
      uniforms.screen.value.set(height * eye.aspect, height)
      uniforms.near.value = eye.near
      uniforms.run.value = seconds === undefined ? -1 : (seconds * RUNS) % 1
    },
    close() {
      geometry.dispose()
      material.dispose()
    },
  }
}
