// What a look of the space is made of. The space knows no more of it than this.

/** @import { Group, Object3D, PerspectiveCamera, WebGLRenderer } from 'three' */
/** @import { Flier } from './members.js' */
/** @import { Touch } from './touch.js' */

/**
 * @typedef {object} Planet
 * @property {Group} group its middle is at 0, 0, 0
 * @property {number} radius
 * @property {number} reach how many radii it takes up with what circles it
 * @property {string} tone its colour from far
 * @property {(share: number) => void} part how much of the task is done, 0 to 1
 * @property {(light: number) => void} wake how much it shines: 1 is whole, 0 a shade
 * @property {(touch: Touch) => void} move called for each picture it is in
 * @property {(renderer: WebGLRenderer) => Promise<void>} [paint] what is painted once, before the first picture
 * @property {() => void} close
 */

/**
 * @typedef {object} Far the planets as small lights
 * @property {Object3D} object
 * @property {(lights: Light[], eye: PerspectiveCamera, height: number, seconds: number) => void} frame height: of the screen in px
 * @property {() => void} close
 *
 * @typedef {{ at: { x: number, y: number, z: number }, px: number, tone: string, light: number, least?: number }} Light px: its radius on the screen; least: the smallest it is drawn with
 */

/** @typedef {{ object: Object3D, time: (seconds: number) => void, close: () => void }} Star its middle is at 0, 0, 0 */

/**
 * @typedef {object} Sky
 * @property {Object3D} sun its middle is at 0, 0, 0
 * @property {Object3D} behind what lies behind everything
 * @property {(seconds: number) => void} time
 * @property {(far: number) => void} [belt] how far from the sun the stones lie
 * @property {(renderer: WebGLRenderer) => Promise<void>} [paint]
 * @property {() => void} close
 */

/** @typedef {Flier & { kind?: string }} Drawn kind: the creature the company gives its role, if any */

/**
 * @typedef {object} Flock the members as they fly
 * @property {Object3D} object
 * @property {() => Promise<void>} [paint] what is made once, before the first picture
 * @property {(fliers: Drawn[], eye: PerspectiveCamera, height: number, seconds: number) => number[]} frame height: of the
 *   screen in px. It answers how far below its place each flier reaches on the screen, in the space's own length
 * @property {() => void} close
 */

/** @typedef {{ at: { x: number, y: number, z: number }, radius: number, since: number, seed: number }} Pod at: the middle
 *   of its planet; since: when it left, in the seconds of `frame`; seed: 0 to 1, picks its way */

/**
 * @typedef {object} Pods each leaves a planet, flies round it and falls into it as light
 * @property {Object3D} object
 * @property {number} lasts seconds from the start until nothing of it is left
 * @property {(all: Pod[], size: number, height: number, seconds: number) => void} frame size: half of a pod's length;
 *   height: of the screen in px
 * @property {() => void} close
 */

/**
 * @typedef {object} Chooser what stands in the window of the view for the space
 * @property {(seconds: number, still: boolean) => boolean} step seconds: since the last picture; whether the next one is
 *   wanted at once
 * @property {() => boolean} decisions whether the decisions are shown as stars
 * @property {() => boolean} [crystals] whether the notes are shown as crystals
 * @property {() => void} close
 */

/**
 * @typedef {object} Look
 * @property {(of: { id: string, seed: number, radius?: number }) => Planet} planet
 * @property {(of: { id: string, seed: number, pieces: number }) => Planet} [system] a task that has pieces of its own
 * @property {() => Far} far whole up to `FULL` px of radius, gone at `GONE`
 * @property {(of: { id: string, seed: number, pieces: number, radius: number }) => Star} [star] what a system has in its middle, in
 *   place of the company's sun
 * @property {(of: { radius: number }) => Sky} sky
 * @property {() => Flock} flock
 * @property {() => Pods} pods
 * @property {(place: HTMLElement, whole: () => void, changed: () => void) => Chooser} [chooser]
 */

/** From this radius on the screen a planet is drawn itself; at `GONE` its light from far has given way to it. */
export const FULL = 3
export const GONE = 6
/** About half of a member's length; the smallest planet's radius is 32. */
export const MEMBER = 3.6
/** Half of a pod's length. */
export const POD = 1.8
