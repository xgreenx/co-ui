// The field below a talk: what he writes to it, and what became of that.

import { el } from '../dom.js'
import { field } from '../say/field.js'
import { LOST, SENDING, tooLong } from '../say/words.js'
import { svg } from '../svg.js'

/** @import { Word } from '../answers.js' */
/** @import { sending, Went } from '../say/sending.js' */

/**
 * @param {ReturnType<typeof sending>} send
 * @param {(name: string) => boolean} goes whether the talk of this name can still be opened
 * @param {(name: string, id: string) => void} wrote hears which sentence of which talk was written down
 */
export function writing(send, goes, wrote) {
  /** What was typed or picked in each talk and not sent, until the page is loaded again. @type {Map<string, HTMLElement[]>} */
  const drafts = new Map()

  /** The field below the talk named `name`. @param {string} name @param {(text: string) => Word} word */
  function writes(name, word) {
    // His way to the text ends with its task: it holds no new page back then.
    const own = field('Write here', () => goes(name))
    own.rows(1)
    const go = el('button', 'button advise', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M12 19V5m-6 6 6-6 6 6' })))
    go.type = 'button'
    go.ariaLabel = go.title = 'Send'
    const inputs = el('fieldset', '', own.tools, own.place, go)
    inputs.ariaLabel = 'Write in this talk'
    const told = el('p', 'going')
    told.role = 'status'
    const check = () => {
      const long = tooLong(own.text())
      go.disabled = !own.ready() || !!long
      told.replaceChildren(long)
    }

    /** @param {string} why */
    function edit(why) {
      inputs.disabled = false
      check()
      if (why) told.replaceChildren(why)
      // The browser drops the focus of what was disabled to what holds it, and Safari only some time later.
      const at = document.activeElement
      if (at?.contains(inputs) || inputs.contains(at)) own.focus()
    }

    /** @param {Went} answer */
    function went(answer) {
      if ('refused' in answer) return edit(answer.refused)
      if ('said' in answer) {
        own.clear()
        edit('')
        return wrote(name, answer.said.id)
      }
      /** @param {string} words @param {() => void} press */
      const button = (words, press) => {
        const made = el('button', 'button', words)
        made.type = 'button'
        made.addEventListener('click', press)
        return made
      }
      const again = button('Send it again', () => {
        told.replaceChildren(SENDING)
        void answer.again().then(went)
      })
      told.replaceChildren(LOST, again, button('Leave it', () => edit('')))
    }

    async function press() {
      if (inputs.disabled || go.disabled) return
      inputs.disabled = true
      told.replaceChildren(SENDING)
      went(await send(word(own.text()), own.files()))
    }
    go.addEventListener('click', () => void press())
    inputs.addEventListener('input', check)
    inputs.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.shiftKey || !(event.target instanceof HTMLTextAreaElement)) return
      // On a phone the key makes a new line, and in a word that is still being composed it ends the word.
      if (event.isComposing || !matchMedia('(pointer: fine)').matches) return
      event.preventDefault()
      if (!event.repeat) void press()
    })
    check()
    return [told, inputs]
  }

  /** The field of the talk named `name`, with what was typed there before. @param {string} name @param {(text: string) => Word} word */
  return (name, word) => {
    const draft = drafts.get(name) ?? writes(name, word)
    drafts.set(name, draft)
    return draft
  }
}
