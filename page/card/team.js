// Who works on a task and for how long, on the tile and on its page.

import { COUNTS } from '../deploys.js'
import { el, swap } from '../dom.js'
import { crew, everyone, mates } from '../team.js'

/** @import { Parts, PlanRow, Task } from '../answers.js' */
/** @import { tile } from './tile.js' */

/** @param {ReturnType<typeof tile>} team */
export function working(team) {
  const people = el('ul', 'mates')
  /** @type {() => ReturnType<typeof mates>} */
  let drawTeam = () => []
  /** Counts the team's minutes on while the card is open. @type {ReturnType<typeof setInterval> | undefined} */
  let minutes
  /** Since when each row is taken. @type {Map<string | null, string | null>} */
  let since = new Map()
  return {
    page: [people],
    /** Another plan may have pieces of the same names. */
    another: () => void (since = new Map()),
    /** The plan was read. @param {PlanRow[]} rows */
    read(rows) {
      since = new Map(rows.map((row) => [row.id, row.taken]))
      drawTeam()
    },
    /**
     * @param {Task} task @param {Parts} parts @param {number} on how many have a piece of it
     * @param {Task['rows']} rows its open pieces, or the one whose card it is
     * @returns {boolean} whether it is known that somebody works on one of them
     */
    show(task, parts, on, rows) {
      team.more.textContent = on ? `${on}` : ''
      minutes ??= setInterval(() => drawTeam(), COUNTS)
      drawTeam = () => {
        const all = mates(task, parts, since, rows)
        team.fill(crew(all, parts))
        swap(people, everyone(all, parts))
        return all
      }
      return drawTeam().some(({ sure }) => sure)
    },
    clear() {
      clearInterval(minutes)
      minutes = undefined
    },
  }
}
