// What the company calls its roles and its orbits.

/** @import { Orbit, PageLook } from './answers.js' */

/** @type {Record<string, string>} */
let names = {}
/** What an orbit is called where the company has no name of its own for it. @type {Record<Orbit, string>} */
const ORBITS = { now: 'Now', next: 'Next', later: 'Later' }
/** @type {Record<Orbit, string>} */
let orbits = ORBITS

/** Takes in what each role and each orbit is called that has a name of its own, by its key. @param {PageLook | null | undefined} look */
export const learn = (look) => {
  names = look?.names ?? {}
  orbits = { ...ORBITS, ...look?.orbits }
}

/** What people read for a role's key or a member's name: every answer and every word sent back keeps the key. @param {string} key */
export const nameOf = (key) => (Object.hasOwn(names, key) ? names[key] : key)

/** The heading of a role: its own name where it has one, else its title. @param {{ id: string, title: string }} role */
export const titleOf = ({ id, title }) => (Object.hasOwn(names, id) ? names[id] : title)

/** What people read for an orbit, and for a task on none. @param {Orbit | null} orbit */
export const orbitOf = (orbit) => (orbit ? orbits[orbit] : 'Not placed yet')
