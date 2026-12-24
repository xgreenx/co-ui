// The forms the owner speaks with, and what opens one.

import { el, once } from '../dom.js'
import { sending } from './sending.js'

/** @import { Word } from '../answers.js' */
/** @import { fields } from './fields.js' */

/**
 * @param {Parameters<typeof sending>[0]} ask
 * @param {Parameters<typeof sending>[1]} say
 */
export function forms(ask, say) {
  const send = sending(ask, say)
  /** The files of the forms, fetched with the first one that opens. @type {Promise<ReturnType<typeof fields>> | undefined} */
  let made
  let opening = false

  /** Hands over the forms once they are there; false where they did not load. @param {(form: ReturnType<typeof fields>) => void} press */
  async function reach(press) {
    // The click acts, so the second of two quick ones must not act once more.
    if (opening) return true
    opening = true
    made ??= import('./fields.js').then(({ fields }) => fields(send))
    const all = await made.catch(() => null)
    opening = false
    if (all) press(all)
    return !!all
  }

  /** @param {string} words @param {(form: ReturnType<typeof fields>) => void} press */
  function button(words, press) {
    const it = el('button', 'button', words)
    it.type = 'button'
    it.addEventListener('keydown', once)
    it.addEventListener('click', async ({ detail }) => {
      if (detail > 1 || (await reach(press))) return
      // A browser keeps a file that failed as failed until the page is loaded again.
      const again = el('button', 'button', 'The form did not load. Load the page again')
      again.type = 'button'
      again.addEventListener('click', () => location.reload())
      it.replaceWith(again)
      again.focus()
    })
    return it
  }

  /** A form that turns something on or off. @param {string} words @param {string} note @param {Word} word */
  const turn = (words, note, word) => button(words, ({ open }) => open({ title: words, note, make: () => word }))

  return {
    /** Sends a word that has no form. */
    send,
    button,
    reach,
    turn,
  }
}
