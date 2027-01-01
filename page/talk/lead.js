// The button that hands a comment of his that nobody has read to the team lead, and what became of the press.

import { button, el } from '../dom.js'
import { LOST, SENDING } from '../say/words.js'

/** @import { sending, Went } from '../say/sending.js' */

/**
 * What stands at a comment, by its id: its line is drawn anew with each change of the talk, and this stays.
 * @param {ReturnType<typeof sending>} send
 * @param {() => void} went hears that an answer came, or that none did: the talk may have changed
 */
export function handing(send, went) {
  /** @type {Map<string, ReturnType<typeof make>>} */
  const all = new Map()

  /** @param {string} word */
  function make(word) {
    const first = () => send({ says: 'to_lead', word }, [])
    let sends = first
    let [going, offered, sent] = [false, true, false]
    const told = el('span', '')
    told.role = 'status'
    const ask = button('Ask the lead now', () => void press())
    const place = el('div', 'lead', ask, told)

    async function press() {
      if (going) return
      going = true
      // A disabled button would lose the keyboard.
      ask.ariaDisabled = 'true'
      told.textContent = SENDING
      const answer = await sends()
      going = false
      // No text of a talk that was put away comes back.
      if (all.get(word) !== one) return
      ends(answer)
      went()
    }

    /** @param {Went} answer */
    function ends(answer) {
      const lost = 'again' in answer
      sends = lost ? answer.again : first
      ask.ariaDisabled = null
      ask.textContent = lost ? 'Send it again' : 'Ask the lead now'
      told.textContent = 'refused' in answer ? answer.refused : lost && offered ? LOST : ''
      sent = 'said' in answer
      if (!sent) return
      // The keyboard stays where he pressed.
      place.tabIndex = -1
      if (document.activeElement === ask) place.focus({ preventScroll: true })
      ask.remove()
      // Who has it now stands in the line above once the talk is read anew: it need not be a lead.
      told.textContent = 'It was handed on.'
    }

    const one = {
      /** @param {boolean} on whether he can hand it over now @returns {HTMLElement[]} */
      stands(on) {
        // An older part of the talk is held as it was before the press.
        if (sent) return on ? [place] : []
        if (!on) {
          ask.remove()
          if (sends !== first && !going) told.textContent = ''
        } else if (!offered) place.prepend(ask)
        offered = on
        return on || told.textContent ? [place] : []
      },
    }
    return one
  }

  return {
    /** What stands at the comment `word`: the button while it can be handed over, and why a press was refused after that too. @param {string} word @param {boolean} on @returns {HTMLElement[]} */
    at(word, on) {
      const one = all.get(word) ?? (on ? make(word) : undefined)
      if (one) all.set(word, one)
      return one?.stands(on) ?? []
    },
    clear: () => all.clear(),
  }
}
