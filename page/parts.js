// What views say of a part of the page, and where they look into it.

/** @import { Parts, PlanRow } from './answers.js' */

/** The task `id`; none where the page doesn't know it. @param {Parts} parts @param {string | null | undefined} id */
export const taskOf = ({ tasks }, id) => tasks?.tasks.find((task) => task.id === id)

/** Whether a piece is not finished. @param {Pick<PlanRow, 'state'>} row */
export const unfinished = ({ state }) => state === 'waiting' || state === 'held'

/** A count and what it counts. @param {number} count @param {string} one @param {string} [many] */
export const some = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** Says why a part of the page is not there: its read failed, or is on its way. @param {null | undefined} part @param {string} name as it stands inside a sentence */
export const absent = (part, name) => (part === null ? `${name[0].toUpperCase()}${name.slice(1)} can’t be read right now.` : `Reading ${name}…`)
