// Worlds that are over, and living ones from afar: each a ball lit on one side and nothing round it, all in one draw. One
// that is over is grey and full of craters, one from afar has its kind's colour.

import { Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from '../../three/three.js'
import { COLOURS } from '../../planets/colours.js'
import { kind } from '../../planets.js'
import { colour, MIXED, square } from './square.js'
import { tint } from './tint.js'
import { CORNER, skin } from './worlds.js'

/** @import { WebGLRenderer } from 'three' */
/** @import { Balls, Planet } from '../look.js' */

/** So many are drawn: more than any task has pieces. */
const MOST = 1024
/** The kind whose ground they all have. */
const GROUND = 'craters'

/** How much of its kind's colour one keeps that is over. */
const KEEPS = 0.35
const GREY = 150

/** A world that is over: `balls` draws it. @param {{ id: string, radius: number }} of @returns {Planet} */
export function dead({ id, radius }) {
  const bright = COLOURS[kind(id)].bright
  const part = (/** @type {number} */ at) => Math.round(Number.parseInt(bright.slice(at, at + 2), 16) * KEEPS + GREY * (1 - KEEPS)).toString(16).padStart(2, '0')
  const nothing = () => {}
  return { group: new Group(), radius, size: radius, reach: 1, over: true, tone: `#${part(1)}${part(3)}${part(5)}`, part: nothing, wake: nothing, move: nothing, close: nothing }
}

/** @returns {Balls} */
export function balls() {
  const geometry = new InstancedBufferGeometry()
  geometry.index = square.index
  geometry.setAttribute('position', square.getAttribute('position'))
  const mids = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4)
  const tones = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4)
  const turns = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2)
  geometry.setAttribute('ball', mids)
  geometry.setAttribute('tone', tones)
  geometry.setAttribute('turn', turns)
  geometry.instanceCount = 0
  const uniforms = { skin: { value: /** @type {ReturnType<typeof skin>['cube']['texture'] | null} */ (null) }, white: tint.white }
  const material = new ShaderMaterial({
    ...MIXED,
    // What stands behind one is hidden, whichever is drawn first.
    depthWrite: true,
    uniforms,
    vertexShader: `
attribute vec4 ball, tone;
attribute vec2 turn;
varying vec4 its, c;
varying vec3 w;
varying vec2 a;
${CORNER}
void main() {
  its = ball;
  c = tone;
  a = turn;
  w = corner(ball.xyz, ball.w, 1.1, position.xy);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  // As deep as its far side: the whole planet comes up before the ball that it takes over from.
  vec4 back = projectionMatrix * viewMatrix * vec4(w + normalize(w - cameraPosition) * ball.w, 1.);
  gl_Position.z = back.z / back.w * gl_Position.w;
}`,
    fragmentShader: `
uniform samplerCube skin;
uniform vec3 white;
varying vec3 w;
varying vec4 its, c;
varying vec2 a;
void main() {
  vec3 o = (cameraPosition - its.xyz) / its.w, d = normalize(w - cameraPosition), l = normalize(-its.xyz);
  float near = -dot(o, d), off = sqrt(max(0., dot(o, o) - near * near)), px = max(fwidth(off), 1e-5);
  float cover = 1. - smoothstep(1. - px, 1. + px * .2, off);
  if (cover < .02) discard;
  vec3 n = normalize(o + d * (near - sqrt(max(0., 1. - off * off)))), ground = c.rgb;
  float sunny = max(dot(n, l), 0.) * 1.55 + .02;
  if (a.x >= 0.) {
    vec2 s = sin(a), k = cos(a);
    vec3 p = vec3(k.x * n.x + s.x * n.z, n.y, k.x * n.z - s.x * n.x);
    vec4 g = textureCube(skin, vec3(p.x, k.y * p.y - s.y * p.z, s.y * p.y + k.y * p.z));
    ground *= (.55 + .9 * g.x) * (1. - .6 * g.y) + .5 * g.z;
  }
  gl_FragColor = vec4((1. - exp(-ground * sunny * white * 1.25)) * mix(.15, 1., c.a) * cover, cover);
  #include <colorspace_fragment>
}`,
  })
  const object = new Mesh(geometry, material)
  object.frustumCulled = false
  object.renderOrder = -1
  let letGo = () => {}
  let closed = false
  let asked = false

  /** The ground, painted for the first of them. @param {WebGLRenderer} renderer @param {() => void} done */
  async function paint(renderer, done) {
    asked = true
    const mine = skin(renderer, GROUND)
    letGo = mine.take()
    await mine.painted
    if (closed) return
    uniforms.skin.value = mine.cube.texture
    done()
  }
  return {
    object,
    frame(all, renderer, done) {
      const drawn = all.slice(0, MOST)
      drawn.forEach(({ at, size, tone, light, over }, i) => {
        const { x, y, z } = colour(tone)
        mids.setXYZW(i, at.x, at.y, at.z, size)
        tones.setXYZW(i, x, y, z, light)
        turns.setXY(i, over === undefined ? -1 : over % 6.28, over === undefined ? 0 : (over * 2.4) % 6.28)
      })
      geometry.instanceCount = drawn.length
      for (const one of [mids, tones, turns]) one.needsUpdate = true
      if (!asked && drawn.some(({ over }) => over !== undefined)) paint(renderer, done).catch(reportError)
    },
    close() {
      closed = true
      letGo()
      geometry.dispose()
      material.dispose()
    },
  }
}
