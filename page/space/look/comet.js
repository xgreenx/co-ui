// A comet far behind the orbits, now and then: a small head, and a tail that points away from the sun.

import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from '../../three/three.js'
import { numbers } from '../numbers.js'

/** One comes in each so many seconds, and is in sight for so many. */
const EVERY = 75
const SEEN = 24
/** How far it stands from the sun, and how long its tail is. */
const FAR = 3600
const TAIL = 900

/** @param {{ time: { value: number } }} of */
export function comet({ time }) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 2, 1, 3])
  const uniforms = { head: { value: new Vector3() }, tail: { value: new Vector3() }, light: { value: 0 } }
  const material = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: `
uniform vec3 head, tail;
varying vec2 q;
void main() {
  vec4 a = viewMatrix * vec4(head, 1.), b = viewMatrix * vec4(head + tail, 1.);
  vec2 along = normalize(b.xy / -b.z - a.xy / -a.z);
  // Its head stands a little inside the picture's near edge.
  q = vec2(position.x * 1.05 - .05, position.y);
  vec4 p = mix(a, b, q.x);
  p.xy += vec2(-along.y, along.x) * position.y * 90.;
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: `
uniform float light;
varying vec2 q;
void main() {
  float x = max(q.x, 0.), broad = .05 + .8 * x;
  float tail = exp(-q.y * q.y / (broad * broad)) * exp(-x * 3.4) * (1. - smoothstep(.6, 1., x)) * smoothstep(-.004, .02, q.x);
  float core = exp(-(q.x * q.x * 110. + q.y * q.y) * 90.);
  vec3 c = vec3(.45, .72, 1.) * tail * .5 + vec3(.85, .95, 1.) * core * 1.5;
  gl_FragColor = vec4(c * light * (1. - smoothstep(.8, 1., abs(q.y))), 1.);
  #include <colorspace_fragment>
}`,
  })
  const object = new Mesh(geometry, material)
  object.frustumCulled = false
  object.renderOrder = -12
  object.onBeforeRender = () => {
    const turn = Math.floor(time.value / EVERY)
    // It comes at the end of each turn, so the space opens without one.
    const way = (time.value - turn * EVERY - (EVERY - SEEN)) / SEEN
    uniforms.light.value = way > 0 ? Math.sin(Math.PI * way) : 0
    const number = numbers(8101 + turn)
    const round = number() * 2 * Math.PI + (number() < 0.5 ? -1 : 1) * 0.5 * (way - 0.5)
    const rise = -0.25 - 0.45 * number() + 0.25 * (way - 0.5)
    const { head, tail } = uniforms
    head.value.set(Math.cos(round) * Math.cos(rise), Math.sin(rise), Math.sin(round) * Math.cos(rise)).multiplyScalar(FAR)
    // Bent from the straight line away from the sun, or he would look along it.
    tail.value.set(-Math.sin(round), 0.5, Math.cos(round)).normalize().multiplyScalar(TAIL * 0.8).addScaledVector(head.value, (TAIL * 0.6) / FAR)
  }
  return {
    object,
    close() {
      geometry.dispose()
      material.dispose()
    },
  }
}
