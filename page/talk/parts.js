// What is read of a talk: its newest entries, the older ones before them, and the part that a link leads to, which
// stands apart until all between is read too.

import { reading } from '../source.js'
import { ahead, deeper, joined, meets } from './joined.js'
import { known } from './line.js'

/** @import { Said, Talk } from '../answers.js' */
/** @import { Part } from '../source.js' */

/** Reads a part of a talk. @typedef {(part: Part, signal: AbortSignal) => Promise<Talk>} Read */

/** @param {() => void} draw hears of each change */
export function parts(draw) {
  /** @type {Read | undefined} */
  let read
  /** The newest entries and those before them; none while the first answer is on its way, null when that did not come. @type {Talk | null | undefined} */
  let held
  /** An older part with the message that a link leads to, until the entries between it and those held are read too. @type {Talk | undefined} */
  let apart
  /** The id of the message that a link leads to. @type {string | undefined} */
  let link
  /** The read of the part that holds it. @type {AbortController | undefined} */
  let seeks
  /** How the last read for the message ended without it: with a part that lacks it, or with no answer. @type {'none' | 'lost' | undefined} */
  let missed
  /** The link of a talk that was cleared, whether its part stood apart, and whether he was still on his way to it. @type {{ name: string, link: string, apart: boolean, comes: boolean } | undefined} */
  let was
  /** The read of older entries that is on its way, before all that are held or into the gap. @type {{ into: 'start' | 'gap', control: AbortController } | undefined} */
  let digs
  /** Which of them got no answer last. @type {'start' | 'gap' | undefined} */
  let failed

  /** Reads the newest entries. What was read stays when a later answer does not come. */
  const newest = reading((signal) => /** @type {Read} */ (read)({}, signal), (answer) => put(held ? joined(answer, held) : answer), () => put(held ?? null))

  /** Whether the link leads to it. @param {Said} entry */
  const meant = (entry) => link !== undefined && ((entry.kind === 'word' && entry.id === link) || (entry.kind === 'said' && entry.message === link))
  /** All that is held, the newest first. */
  const entries = () => [...(held?.entries ?? []), ...(apart?.entries ?? [])].filter(known)

  /** @param {Talk | null} now */
  function put(now) {
    if (held !== undefined && JSON.stringify(now) === JSON.stringify(held)) return
    holds(now)
    draw()
  }

  /** Holds the newest entries, in one with the part that stood apart once nothing is missing between them. @param {Talk | null | undefined} now */
  function holds(now) {
    held = now
    if (!held || !apart) return
    if (ahead(held, apart)) held = joined(apart, held)
    else if (meets(held, apart)) held = joined(held, apart)
    else return
    apart = undefined
  }

  /** Begins a read of older entries. @param {'start' | 'gap'} into */
  function begins(into) {
    const control = new AbortController()
    digs = { into, control }
    draw()
    return control.signal
  }

  /** It has ended. @param {'start' | 'gap'} [lost] where it got no answer */
  function ends(lost) {
    digs = undefined
    failed = lost
    draw()
  }

  /** Reads the part before all that are held. */
  async function older() {
    const before = (apart ?? held)?.next
    if (!read || !before || digs) return
    const signal = begins('start')
    const answer = await read({ before }, signal).catch(() => null)
    if (signal.aborted) return
    // Many new ones may have moved the end meanwhile: then the older ones are asked for again.
    if (answer && apart) apart = deeper(apart, before, answer)
    else if (answer && held) held = deeper(held, before, answer)
    ends(answer ? undefined : 'start')
  }

  /** Reads all between the newest entries and the part that stands apart. */
  async function fills() {
    if (!read || digs) return
    const signal = begins('gap')
    while (apart && held?.next) {
      const before = held.next
      const answer = await read({ before }, signal).catch(() => null)
      if (signal.aborted) return
      if (!answer) return ends('gap')
      holds(deeper(held, before, answer))
      draw()
    }
    ends()
  }

  /** Nothing is on its way to a message any more. */
  function rests() {
    seeks?.abort()
    seeks = undefined
  }

  /** Reads the part that holds the message with the id `said`, unless it is held. @param {string} said */
  async function seek(said) {
    if (!read || entries().some(meant)) return
    const { signal } = (seeks = new AbortController())
    const answer = await read({ said }, signal).catch(() => null)
    if (signal.aborted) return
    seeks = undefined
    // A part without it is no way to it.
    if (!answer?.entries.some((entry) => known(entry) && meant(entry))) missed = answer ? 'none' : 'lost'
    else {
      apart = answer
      // What is held is behind: how much is missing between the two only the newest entries tell.
      if (held && ahead(held, answer)) {
        held = undefined
        // A read into the gap would go on from what is no longer held.
        digs?.control.abort()
        digs = undefined
        newest.again()
      } else holds(held)
    }
    draw()
  }

  return {
    newest,
    older,
    fills,
    entries,
    meant,
    /** What of it can be drawn. */
    now: () => ({
      /** Whether it was read: not while its first answer or the message of a link is on its way, null when none came. */
      read: seeks || held === undefined ? false : held && true,
      /** The newest entry of the part that stands apart, which the gap follows. */
      gap: apart?.entries.find(known),
      /** Whether there are older ones, and whether some are hidden. */
      next: !!(apart ?? held)?.next,
      hidden: !!held?.hidden || !!apart?.hidden,
      /** How the read for the message of the link ended, where it is none of them. */
      lacks: entries().some(meant) ? undefined : missed,
      digs: digs?.into,
      failed,
    }),
    /** Whom a comment asks, as the newest answer tells it. */
    goes: () => held?.goes_to,
    /** The place of the newest entry. */
    last: () => held?.entries[0]?.place,
    /** The id of the message that the link leads to. */
    link: () => link,
    /** It is the one that `reader` reads from here on. @param {Read} reader */
    begin(reader) { read = reader },
    /**
     * He opened it, at the message with the id `said` where a link leads there, or the page drew it anew.
     * @param {string | undefined} name of the talk @param {string | undefined} said @param {boolean | undefined} anew
     * @returns {boolean} whether he is on his way to a message
     */
    opened(name, said, anew) {
      const back = anew && was?.name === name ? was : undefined
      const comes = said !== undefined || !!back?.comes
      const had = link
      link = said ?? back?.link
      missed = undefined
      rests()
      if (link !== undefined && (comes || back?.apart)) void seek(link)
      if (had !== undefined || link !== undefined) draw()
      return comes
    },
    /** Lets go of all it holds. @param {string | undefined} name of the talk that stood here */
    clear(name) {
      if (name !== undefined) was = link === undefined ? undefined : { name, link, apart: !!apart, comes: !!seeks || held === undefined }
      newest.stop()
      digs?.control.abort()
      rests()
      digs = read = held = apart = link = missed = failed = undefined
    },
  }
}
