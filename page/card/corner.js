// The round buttons in the corner of the card: the slider of its glass, and the way to its chat.

import { slider } from '../glass.js'
import { el } from '../dom.js'
import { button, icon } from './tile.js'

/** The button that opens the slider. */
export function glass() {
  const firm = slider()
  firm.hidden = true
  /** Whether the slider was open. */
  const fold = () => {
    const was = !firm.hidden
    firm.hidden = true
    drop.ariaExpanded = 'false'
    return was
  }
  const drop = button('drop glass', 'Glass', () => {
    if (fold()) return
    firm.hidden = false
    drop.ariaExpanded = 'true'
    firm.querySelector('input')?.focus()
  }, icon('drop'))
  drop.ariaExpanded = 'false'
  return {
    firm,
    drop,
    fold,
    /** Closes it at a touch beside it. @param {Event} event */
    beside({ target }) {
      if (target instanceof Node && !firm.contains(target) && !drop.contains(target)) fold()
    },
  }
}

/** The button of the chat, with how many questions wait there. @param {() => void} open */
export function bubble(open) {
  const mark = el('span', 'mark')
  const place = button('bubble glass', 'Chat', open, icon('chat'), mark)
  place.dataset.opens = ''
  return {
    place,
    /** @param {number} left how many wait @param {string} [of] whose chat it is, on the card of a piece */
    show(left, of) {
      mark.textContent = left ? `${left}` : ''
      mark.hidden = !left
      const talk = of ? `Chat of ${of}` : 'Chat'
      place.ariaLabel = left ? `${talk}, ${left} ${left === 1 ? 'question waits' : 'questions wait'} for you` : talk
    },
  }
}
