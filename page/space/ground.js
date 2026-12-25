// The orbits as thin lines, and fine dust round the viewer at every depth, by which he sees that he moves.

import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector3 } from '../three/three.js'
import { numbers } from './numbers.js'
import { colour, MIXED } from './look/square.js'

const MANY = 260

/** The same cloud in two sizes, one fading in as the other goes, so that no zoom empties the space. @param {0 | 1} size */
const cloud = (size) => `
uniform vec3 middle;
uniform float far, dots;
varying float a;
void main() {
  float two = log2(far), step = floor(two), part = two - step, wide = exp2(step + ${size}.) * 2.4;
  vec3 box = vec3(wide, wide * .5, wide), from = (fract(position - middle / box + .5) - .5) * box;
  vec4 at = viewMatrix * vec4(middle + from, 1.);
  gl_Position = projectionMatrix * at;
  a = ${size ? 'part' : '1. - part'};
  a *= (1. - smoothstep(.6, 1., max(abs(from.x), abs(from.z)) / wide * 2.)) * smoothstep(.1, .35, -at.z / far) * (.25 + .75 * position.x);
  gl_PointSize = dots * (1.3 + 1.1 * position.y);
}`

const SPECK = `
varying float a;
void main() {
  gl_FragColor = vec4(vec3(.62, .74, .86) * a * .42 * (1. - smoothstep(.2, 1., length(gl_PointCoord - .5) * 2.)), 0.);
}`

const LINES = `
varying vec2 at;
uniform vec3 rings, lit;
uniform vec3 tone, aim, hole;
void main() {
  float r = length(at), px = max(fwidth(r), 1e-4);
  vec3 near = (1. - smoothstep(vec3(px * .2), px * (1.3 + 2. * lit), abs(r - rings))) * step(1., rings);
  vec3 seen = near * mix(vec3(1., .62, .36) * .3, vec3(1.), lit);
  gl_FragColor = vec4((tone * dot(seen, 1. - lit) + aim * dot(seen, lit)) * smoothstep(hole.z * .97, hole.z + .001, distance(at, hole.xy)), 0.);
}`

export function ground() {
  const uniforms = { middle: { value: new Vector3() }, far: { value: 1 }, dots: { value: 1 } }
  const specks = new BufferGeometry()
  specks.setAttribute('position', new BufferAttribute(Float32Array.from({ length: MANY * 3 }, numbers(11)), 3))
  const dust = /** @type {const} */ ([0, 1]).map((size) => {
    const points = new Points(specks, new ShaderMaterial({ ...MIXED, uniforms, vertexShader: cloud(size), fragmentShader: SPECK }))
    points.renderOrder = -3
    return points
  })
  const rings = { value: new Vector3() }
  const lit = { value: new Vector3() }
  const hole = { value: new Vector3() }
  /** The orbits' lines while nothing is pulled. @type {number[]} */
  let own = []
  /** @param {number[]} lines */
  function draw(lines) {
    rings.value.fromArray(lines)
    orbits.scale.setScalar(Math.max(1, ...lines) * 1.02)
  }
  const orbits = new Mesh(
    new PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      ...MIXED,
      side: DoubleSide,
      depthTest: false,
      uniforms: { rings, lit, hole, tone: { value: colour('#7fb4cc') }, aim: { value: colour('#8fe3c8') } },
      vertexShader: `varying vec2 at; void main() { vec4 world = modelMatrix * vec4(position, 1.); at = world.xz; gl_Position = projectionMatrix * viewMatrix * world; }`,
      fragmentShader: LINES,
    }),
  )
  orbits.renderOrder = -2
  const group = new Group()
  group.add(...dust, orbits)
  for (const one of group.children) one.frustumCulled = false
  return {
    group,
    /** @param {number[]} lines how far each orbit's line is from the sun, 0 without one */
    orbits(lines) {
      own = lines
      draw(lines)
    },
    /** While a planet is pulled, every orbit has its line, and the one under the hand shines. @param {number[]} [lines] @param {number} [at] its number */
    aim(lines, at = -1) {
      draw(lines ?? own)
      lit.value.set(+(at === 0), +(at === 1), +(at === 2))
    },
    /**
     * @param {{ x: number, y: number, z: number, far: number }} at
     * @param {number} dots of the screen in a px
     * @param {{ x: number, z: number, wide: number } | undefined} ring of the planet he is near: the orbit's line ends there
     */
    frame({ x, y, z, far }, dots, ring) {
      hole.value.set(ring?.x ?? 0, ring?.z ?? 0, ring?.wide ?? 0)
      uniforms.middle.value.set(x, y, z)
      uniforms.far.value = far
      uniforms.dots.value = dots
    },
    close() {
      specks.dispose()
      orbits.geometry.dispose()
      for (const one of [...dust, orbits]) one.material.dispose()
    },
  }
}
