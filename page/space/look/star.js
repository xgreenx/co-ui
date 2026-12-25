// The star of a system: small with its rings round it from outside, large in the middle inside.

import { Mesh, ShaderMaterial } from '../../three/three.js'
import { facing, MIXED, square } from './square.js'
import { STAR, sunOf, SUNS } from './suns.js'

/** @import { Star } from '../look.js' */

/** How far a star in the middle reaches with its disc or its shell, in radii of the company's sun. */
const FILLS = 1.6

/** A star on a plate as wide as its system. @param {string} name @param {ShaderMaterial['uniforms']} uniforms with `time`, `awake` and `own` */
export function drawn(name, uniforms) {
  const material = new ShaderMaterial({
    ...MIXED,
    uniforms,
    vertexShader: facing(1),
    fragmentShader: `${STAR}
void main() {
  vec4 c = vec4(0.);
  ${SUNS[name].drawn}
  c *= 1. - smoothstep(.8, 1., length(v));
  gl_FragColor = vec4((1. - exp(-c.rgb * 1.35)) * mix(.15, 1., awake), c.a);
  #include <colorspace_fragment>
}`,
  })
  const object = new Mesh(square, material)
  object.frustumCulled = false
  return object
}

/** @param {{ id: string, seed: number, pieces: number, radius: number }} of @returns {Star} */
export function star({ radius, ...of }) {
  const name = sunOf(of)
  const uniforms = { time: { value: 0 }, awake: { value: 1 }, own: { value: of.seed % 61 } }
  const object = drawn(name, uniforms)
  object.scale.setScalar((radius * FILLS) / SUNS[name].clear)
  return {
    object,
    time(seconds) {
      uniforms.time.value = seconds
    },
    close: () => object.material.dispose(),
  }
}
