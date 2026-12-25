// The forms the owner speaks with, and what opens one.

import { el, once } from '../dom.js'

/** @import { Word } from '../answers.js' */
/** @import { sending } from './sending.js' */
/** @import { fields } from './fields.js' */

/**
 * @param {() => Promise<ReturnType<typeof sending>>} load what sends a word
 * @param {Parameters<typeof fields>[1]} find
 */
export function forms(load, find) {
  /** Sends a word that has no form. @type {ReturnType<typeof sending>} */
  const send = (word, files) =>
    load().then((go) => go(word, files), () => ({ refused: 'What sends it did not load. Load the page again.' }))
  /** The files of the forms, with what sends. @type {Promise<ReturnType<typeof fields>> | undefined} */
  let made
  let opening = false
  /** Fetches them; one that failed is fetched again the next time. */
  const fetched = () =>
    (made ??= Promise.all([import('./fields.js'), load()])
      .then(([{ fields }, go]) => fields(go, find))
      .catch((failed) => {
        made = undefined
        throw failed
      }))

  /** Hands over the forms once they are there; false where they did not load. @param {(form: ReturnType<typeof fields>) => void} press */
  async function reach(press) {
    // The click acts, so the second of two quick ones must not act once more.
    if (opening) return true
    opening = true
    const all = await fetched().catch(() => null)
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
    send,
    button,
    reach,
    turn,
    /** Fetches the forms and what sends before the first press needs them. */
    ready: () => void fetched().catch(() => {}),
  }
}
