// The steps between the pieces of a lit chain: a thin line from each to the one that comes after it, brighter towards
// that one, with a light that runs along it.

import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial, Vector2, Vector3 } from '../three/three.js'
import { colour, MIXED } from './look/square.js'

/** @import { PerspectiveCamera } from 'three' */
/** @import { Chain } from '../answers.js' */
/** @import { Body } from './bodies.js' */

/** How many radii from the middle of its planet a line ends. */
const OFF = 1.35
/** So many times a second a light runs the whole line. */
const RUNS = 0.4

// An end behind the viewer is moved to just before the eye.
const VERTEX = `
uniform vec2 screen;
uniform float near;
attribute vec3 from, to;
attribute vec2 corner;
varying float along, side;
void main() {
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
varying float along, side;
void main() {
  float off = along - run;
  gl_FragColor = vec4(tone * (.1 + .65 * along + .9 * exp(-off * off * 260.)) * (1. - smoothstep(.15, 1., abs(side))), 0.);
}`

export function chained() {
  const uniforms = { screen: { value: new Vector2(1, 1) }, near: { value: 1 }, run: { value: 0 }, tone: { value: colour('#b9d6ee') } }
  const material = new ShaderMaterial({ ...MIXED, side: DoubleSide, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT })
  let geometry = new BufferGeometry()
  const object = new Mesh(geometry, material)
  object.frustumCulled = false
  object.visible = false
  const [a, b, way] = [new Vector3(), new Vector3(), new Vector3()]

  /** Room for so many lines. @param {number} many */
  function grow(many) {
    geometry.dispose()
    geometry = new BufferGeometry()
    for (const name of ['from', 'to']) geometry.setAttribute(name, new BufferAttribute(new Float32Array(many * 12), 3).setUsage(DynamicDrawUsage))
    geometry.setAttribute('corner', new BufferAttribute(Float32Array.from(Array.from({ length: many }, () => [0, -1, 0, 1, 1, -1, 1, 1]).flat()), 2))
    geometry.setIndex(Array.from({ length: many }, (_, i) => [0, 1, 2, 1, 3, 2].map((corner) => i * 4 + corner)).flat())
    object.geometry = geometry
  }

  return {
    object,
    /**
     * @param {Chain['steps']} steps @param {Map<string, Body>} bodies
     * @param {PerspectiveCamera} eye @param {number} height of the screen, px
     * @param {number} [seconds] none where nothing may move: no light runs
     */
    frame(steps, bodies, eye, height, seconds) {
      const ends = steps.flatMap(([from, to]) => {
        const [first, then] = [bodies.get(from), bodies.get(to)]
        return first && then ? [{ first, then }] : []
      })
      object.visible = ends.length > 0
      if (!ends.length) return
      if (ends.length * 4 !== geometry.getAttribute('corner')?.count) grow(ends.length)
      const [from, to] = [geometry.getAttribute('from'), geometry.getAttribute('to')]
      ends.forEach(({ first, then }, i) => {
        way.subVectors(then.seenAt, first.seenAt)
        const far = way.length() || 1
        // Between two that nearly touch no line is left.
        const off = OFF * Math.min(1, far / ((first.radius + then.radius) * OFF)) / far
        a.copy(first.seenAt).addScaledVector(way, first.radius * off)
        b.copy(then.seenAt).addScaledVector(way, -then.radius * off)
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
