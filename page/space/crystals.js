// The notes that members learned, as a loose belt of small crystals behind the orbits. One lights up when a member uses
// its note; one long unused grows dull. A press opens "What we know".

import { gentle } from '../gentle.js'
import { within } from '../map/camera.js'
import { read, reading } from '../source.js'
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector3,
} from '../three/three.js'
import { tint } from './look/tint.js'
import { numbers, seed } from './numbers.js'
import { onSky } from './view.js'

/** @import { LiveNote } from '../answers.js' */
/** @import { view } from './view.js' */

/** @typedef {{ id: string, angle: number, radial: number, y: number, size: number, times: number, last: string | null, glow: number, lit: number }} Crystal */

const MOST = 400
/** Fallback radius before the orbits have placed the belt, and the nearest any crystal comes to the sun. */
const DEFAULT_RING = 1600
const MIN_RING = 500
const MIN_FAR = 260
/** Loose radial breadth and vertical band below the orbits, behind planets and members. */
const BROAD = 210
const Y_BELOW = -180
const HIGH = 80
/** Calm drift round the belt, slower than the stones. */
const DRIFT = 0.008
/** Days over which an unused note's glow halves. */
const HALF_LIFE_DAYS = 14
const DAY_MS = 86_400_000
/** Seconds a newly used crystal flares before settling back. */
const FLASH = 3.5
/** From this many px a pointer means a crystal, the drag threshold of a press, and how long a press waits for a second one. */
const MOUSE = 10
const FINGER = 14
const PRESS = 6
const DOUBLE_MS = 500

/** Cool crystalline hues, strictly free of red. @type {readonly (readonly [number, number, number])[]} */
const TONES = [
  [0.3, 0.78, 0.96],
  [0.34, 0.88, 0.8],
  [0.42, 0.7, 0.98],
  [0.5, 0.86, 0.92],
  [0.48, 0.64, 0.94],
]

/** How much is left at `now` of something that began at `since`, from 1 to 0. @param {string} since @param {number} now */
function left(since, now) {
  const at = Date.parse(since)
  const days = Number.isFinite(at) ? Math.max(0, (now - at) / DAY_MS) : 60
  return Math.exp((-days * Math.LN2) / HALF_LIFE_DAYS)
}

/**
 * How brightly a note's crystal shines at rest, from 0.08 (long unused, dull) to 0.9 (recently used).
 * @param {Pick<LiveNote, 'since' | 'shown'>} note
 * @param {number} [now]
 */
export function freshness({ since, shown }, now = Date.now()) {
  if (shown.times > 0) {
    const used = Math.min(1, Math.log2(shown.times + 1) / 4)
    return within(0.12 + 0.78 * left(shown.last || since, now) * (0.75 + 0.25 * used), 0.12, 0.9)
  }
  return within(0.08 + 0.18 * left(since, now), 0.08, 0.26)
}

/** One compact double-pointed six-sided crystal: 14 corners, 24 facets. */
function shape() {
  const vertices = [0, 1, 0]
  for (const y of [0.32, -0.32]) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      vertices.push(Math.cos(a) * 0.48, y, Math.sin(a) * 0.48)
    }
  }
  vertices.push(0, -1, 0)
  /** @type {number[]} */
  const index = []
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6
    const u0 = 1 + i
    const u1 = 1 + next
    const l0 = 7 + i
    const l1 = 7 + next
    // Outward winding when viewed from outside the crystal.
    index.push(0, u1, u0, u1, l1, l0, u1, l0, u0, 13, l0, l1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3))
  geometry.setIndex(index)
  return geometry
}

const spot = new Vector3()

/**
 * @param {HTMLElement} sky what hears the pointer
 * @param {Pick<ReturnType<typeof view>, 'eye' | 'size' | 'seen' | 'middle'>} V
 * @param {(at: { x: number, y: number }, finger: boolean) => boolean} taken whether a planet, member or star is meant there
 * @param {() => void} open opens "What we know"
 * @param {() => void} moved something has to be drawn
 */
export function crystals(sky, V, taken, open, moved) {
  const off = new AbortController()
  const { signal } = off

  const one = shape()
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', one.getAttribute('position'))
  geometry.setIndex(one.getIndex())
  geometry.instanceCount = 0

  const places = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage)
  const spins = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage)
  const tones = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage)
  const states = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('place', places)
  geometry.setAttribute('spin', spins)
  geometry.setAttribute('tone', tones)
  geometry.setAttribute('state', states)

  const uniforms = {
    time: { value: 0 },
    ring: { value: DEFAULT_RING },
    sun: tint.light,
    hoverId: { value: -1 },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
attribute vec4 place, spin, tone;
attribute vec3 state;
uniform float time, ring, hoverId;
varying vec3 w, shade, own;
varying float glow, flare, near, hover;
vec3 about(vec3 v, vec3 a, float r) { return v * cos(r) + cross(a, v) * sin(r) + a * dot(a, v) * (1. - cos(r)); }
void main() {
  float far = max(ring + place.y, ${MIN_FAR}.);
  float turn = place.x + time * ${DRIFT} * pow(ring / far, 1.5);
  vec3 mid = vec3(cos(turn) * far, place.z, sin(turn) * far);
  float r = tone.w + spin.w * time;
  mat3 turned = mat3(about(vec3(1., 0., 0.), spin.xyz, r), about(vec3(0., 1., 0.), spin.xyz, r), about(vec3(0., 0., 1.), spin.xyz, r));
  glow = state.x;
  flare = state.y >= 0. ? exp(-max(0., time - state.y) * 3. / ${FLASH.toFixed(1)}) * step(state.y, time + .001) : 0.;
  hover = 1. - step(.5, abs(state.z - hoverId));
  float dist = distance(cameraPosition, mid);
  near = clamp(1600. / max(dist, 1.), 0., 1.);
  float scale = clamp(place.w * (1. + .35 * flare + .15 * hover), dist * .0011, dist * .014);
  own = position;
  shade = tone.rgb;
  w = mid + turned * position * scale;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
    fragmentShader: `
uniform vec3 sun;
varying vec3 w, shade, own;
varying float glow, flare, near, hover;
void main() {
  vec3 view = normalize(cameraPosition - w);
  vec3 side = normalize(cross(dFdx(w), dFdy(w)));
  if (dot(side, view) < 0.) side = -side;
  float ndv = clamp(dot(side, view), 0., 1.);
  float rim = pow(1. - ndv, 2.4);
  vec3 lightDir = normalize(-w);
  float diff = max(dot(side, lightDir), 0.);
  float spec = pow(max(dot(reflect(-lightDir, side), view), 0.), 18.);
  vec3 dull = vec3(.12, .16, .22);
  vec3 body = mix(dull, shade, clamp(glow * 1.15, 0., 1.));
  vec3 keyLight = mix(vec3(.38, .55, .74), mix(sun, vec3(1.), .72), .3);
  float facet = .26 + .62 * diff + .42 * rim;
  float inner = glow * (.22 + .35 * (1. - abs(own.y)) * .6 + .35 * rim) + flare * (.85 + .45 * rim) + hover * .28;
  vec3 lit = body * keyLight * facet + mix(shade, vec3(.72, .95, 1.), .45) * (inner + spec * (.18 + .5 * glow + .5 * flare));
  lit *= mix(.55, 1., near);
  // Keep every crystal cool and calm, never red.
  lit.r = min(lit.r, min(lit.g, lit.b) * .88);
  gl_FragColor = vec4(lit, 1.);
  #include <colorspace_fragment>
}`,
  })

  const object = new Mesh(geometry, material)
  object.frustumCulled = false
  object.renderOrder = -6
  object.visible = false

  /** @type {Crystal[]} */
  let list = []
  let clock = 0
  let first = true
  let shown = true
  let over = -1
  /** The one that the keys came to. @type {string | undefined} */
  let chosen

  /** The one under the pointer glows, or the one that the keys came to. */
  const glows = () => { uniforms.hoverId.value = over >= 0 ? over : list.findIndex(({ id }) => id === chosen) }

  /** @param {LiveNote[]} notes */
  function lay(notes) {
    const known = new Map(list.map((item) => [item.id, item]))
    const now = Date.now()
    const sliced = notes.slice(0, MOST)
    list = sliced.map((note, i) => {
      const before = known.get(note.id)
      const number = numbers(seed(note.id, 13, 2147483629) + 1)
      // Advance past correlated first draws for adjacent ids.
      number()
      number()
      const bell = () => (number() + number() + number()) / 1.5 - 1
      const angle = number() * 2 * Math.PI
      const radial = BROAD * bell()
      const y = Y_BELOW + HIGH * bell()
      const size = 1.8 + 1.6 * number()
      // Oblique tumble axis and non-vertical initial tilt so no crystal stands upright.
      const ax = number() - 0.5
      const ay = (number() - 0.5) * 0.45
      const az = number() - 0.5
      const len = Math.hypot(ax, ay, az) || 1
      const spinSpeed = (number() - 0.5) * 0.22
      const phase = 0.75 + number() * 1.65
      const hue = TONES[Math.floor(number() * TONES.length)]

      const glow = freshness(note, now)
      const used = !first && !!before && (note.shown.times > before.times || (!!note.shown.last && note.shown.last !== before.last))
      let lit = before ? before.lit : -1
      if (used) lit = gentle.matches ? -1 : clock

      places.setXYZW(i, angle, radial, y, size)
      spins.setXYZW(i, ax / len, ay / len, az / len, spinSpeed)
      tones.setXYZW(i, hue[0], hue[1], hue[2], phase)
      states.setXYZ(i, glow, lit, i)
      return { id: note.id, angle, radial, y, size, times: note.shown.times, last: note.shown.last, glow, lit }
    })
    first = false
    geometry.instanceCount = list.length
    places.needsUpdate = spins.needsUpdate = tones.needsUpdate = states.needsUpdate = true
    object.visible = shown && list.length > 0
    if (over >= list.length) {
      over = -1
      sky.classList.remove('space-crystal')
    }
    if (!list.some(({ id }) => id === chosen)) chosen = undefined
    glows()
    moved()
  }

  const asked = reading((signal) => read('page.notes', signal), ({ notes }) => lay(notes))

  /** Whether a modal dialog or open popover owns the next press. */
  const covered = () => !!document.querySelector('dialog:modal, :popover-open')

  /** The crystal index that a pointer on the canvas means, or -1. @param {PointerEvent} event */
  function under(event) {
    const { pointerType, target } = event
    if (!shown || !list.length || !(target instanceof HTMLCanvasElement) || covered()) return -1
    const finger = pointerType === 'touch'
    const q = onSky(sky, event)
    if (taken(q, finger)) return -1
    return nearest(q, finger ? FINGER : MOUSE)
  }

  /** The crystal in sight that is nearest to a place, or -1. @param {{ x: number, y: number }} q @param {number} reach px @param {boolean} [bare] only one that nothing stands before */
  function nearest(q, reach, bare = false) {
    const ring = uniforms.ring.value
    const t = gentle.matches ? 0 : clock
    let best = -1
    for (let i = 0; i < list.length; i++) {
      const { angle, radial, y } = list[i]
      const far = Math.max(ring + radial, MIN_FAR)
      const turn = angle + t * DRIFT * (ring / far) ** 1.5
      spot.set(Math.cos(turn) * far, y, Math.sin(turn) * far)
      const { x, y: sy, deep } = V.seen(spot)
      if (deep <= V.eye.near || x < 0 || x > V.size.w || sy < 0 || sy > V.size.h) continue
      const away = Math.hypot(x - q.x, sy - q.y)
      if (away < reach && !(bare && taken({ x, y: sy }, false))) {
        best = i
        reach = away
      }
    }
    return best
  }

  /** @type {{ id: number, x: number, y: number, hit: boolean } | undefined} */
  let down
  /** Pending open timer, held until no second press of a double click arrives. */
  let waiting = 0
  /** Active pointers that began on the canvas, so a two-finger gesture never counts as a press. @type {Set<number>} */
  const pointers = new Set()
  function cancel() {
    clearTimeout(waiting)
    waiting = 0
  }
  sky.addEventListener('pointerdown', (event) => {
    const second = !!waiting
    cancel()
    chosen = undefined
    glows()
    const { pointerId: id, target, clientX: x, clientY: y, button } = event
    if (target instanceof HTMLCanvasElement && !button) pointers.add(id)
    down = !second && !covered() && pointers.size === 1 && target instanceof HTMLCanvasElement && !button ? { id, x, y, hit: under(event) >= 0 } : undefined
  }, { signal, capture: true })
  sky.addEventListener('pointermove', (event) => {
    const next = event.pointerType !== 'touch' && !event.buttons ? under(event) : -1
    if (next === over) return
    over = next
    if (next >= 0) chosen = undefined
    glows()
    sky.classList.toggle('space-crystal', next >= 0)
    moved()
  }, { signal })
  for (const end of /** @type {const} */ (['pointerup', 'pointercancel'])) {
    sky.addEventListener(end, ({ pointerId, clientX, clientY }) => {
      pointers.delete(pointerId)
      const tap = end === 'pointerup' && shown && down?.id === pointerId && down.hit && Math.hypot(clientX - down.x, clientY - down.y) < PRESS
      if (down?.id === pointerId) down = undefined
      if (!tap) return
      cancel()
      waiting = window.setTimeout(() => {
        waiting = 0
        if (shown && !covered()) open()
      }, DOUBLE_MS)
    }, { signal })
  }
  sky.addEventListener('dblclick', cancel, { signal })
  for (const name of ['beforetoggle', 'toggle']) {
    document.addEventListener(name, () => {
      down = undefined
      cancel()
    }, { signal, capture: true })
  }

  return {
    object,
    /** Whether the keys came to one. */
    get chosen() {
      return chosen !== undefined
    },
    /** Comes to the one nearest the middle, or lets go. @param {boolean} on @returns {boolean} whether there is one */
    choose(on) {
      const at = on && shown ? nearest(V.middle(), Infinity, true) : -1
      chosen = list[at]?.id
      glows()
      moved()
      return at >= 0
    },
    open,
    /** Sets the middle radius of the belt. @param {number} far */
    belt(far) {
      uniforms.ring.value = far > 0 ? Math.max(far, MIN_RING) : DEFAULT_RING
    },
    /** Notes may have been written or used since. */
    ask: () => asked.again(),
    /** Clears all crystals immediately, e.g. when what may be shown changes. */
    clear() {
      asked.stop()
      list = []
      first = true
      over = -1
      chosen = undefined
      down = undefined
      cancel()
      pointers.clear()
      uniforms.hoverId.value = -1
      geometry.instanceCount = 0
      object.visible = false
      sky.classList.remove('space-crystal')
      moved()
    },
    /** @param {boolean} on */
    show(on) {
      shown = on
      object.visible = on && list.length > 0
      if (!on) {
        over = -1
        chosen = undefined
        down = undefined
        cancel()
        pointers.clear()
        uniforms.hoverId.value = -1
        sky.classList.remove('space-crystal')
      }
      moved()
    },
    /**
     * Advances the belt's shader clock; returns true only while a crystal's flare is active.
     * @param {number} seconds
     */
    frame(seconds) {
      const dt = Math.max(0, seconds - clock)
      clock = seconds
      uniforms.time.value = gentle.matches ? 0 : seconds
      if (!shown || !list.length || gentle.matches) return false
      return dt > 0 && list.some(({ lit }) => lit >= 0 && seconds - lit < FLASH)
    },
    close() {
      off.abort()
      asked.stop()
      down = undefined
      cancel()
      pointers.clear()
      sky.classList.remove('space-crystal')
      one.dispose()
      geometry.dispose()
      material.dispose()
    },
  }
}
