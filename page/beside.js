// The card beside the space: at its right or its left, as wide as its edge was dragged. Both are kept in this browser.
// In a narrow window the card takes the whole window. A swipe leads to the next card that needs him or to the one before;
// where there is none before, a swipe to the right closes the card.

import { el } from './dom.js'

/** @import { Stop } from './needs.js' */

const KEPT = 'beside'
/** The parts of the window's width that the card may take. */
const LEAST = 0.3
const MOST = 0.7
/** What a press of an arrow key gives or takes. */
const STEP = 0.02
/** A finger closes or turns the card once it went so far, px. */
const FAR = 90
/** From here on a finger that moves means a swipe, px. */
const MEANT = 12

/** @typedef {{ side: 'left' | 'right', share: number }} Stand */

/** @returns {Stand} */
function kept() {
  try {
    const { side, share } = JSON.parse(localStorage.getItem(KEPT) ?? '')
    if (side === 'left' || side === 'right') return { side, share: within(share) }
  } catch {
    // Nothing was kept, or nothing that reads.
  }
  return { side: 'right', share: 0.5 }
}

/** @param {number} share */
const within = (share) => Math.min(MOST, Math.max(LEAST, Number(share) || 0.5))

/**
 * @param {HTMLDialogElement} dialog
 * @param {HTMLElement} head what the card stands under
 * @param {(covers: { left: number, right: number }, held: boolean) => void} cover hears what the card covers of the view
 * @param {() => void} close
 * @param {object} walk the cards that need him, one beside the other
 * @param {HTMLElement} walk.stage what moves when he goes to another one
 * @param {(way: 1 | -1) => Stop | undefined} walk.step what the next one asks, or the one before
 * @param {(to: Stop) => Stop | undefined} walk.still the same card, while it needs him
 * @param {(to: Stop, way: 1 | -1, from: number) => void} walk.go the card leaves from so many px beside its place
 * @param {() => void} walk.held a finger moves the card
 * @param {() => void} walk.free it was let go, and stays
 */
export function beside(dialog, head, cover, close, { stage, step, still: waits, go, held, free }) {
  const wide = matchMedia('(min-width: 60rem)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.documentElement
  const edge = el('div', 'edge-grip')
  edge.role = 'separator'
  edge.tabIndex = 0
  edge.ariaLabel = 'Width of the card'
  edge.ariaOrientation = 'vertical'
  const over = el('button', 'edge-over', '⇄')
  over.type = 'button'
  over.ariaLabel = over.title = 'To the other side'
  const place = el('div', 'edge-of-card', edge, over)
  place.hidden = true
  dialog.after(place)
  let { side, share } = kept()
  let on = false

  /** @param {boolean} [held] whether the view keeps what is seen in its place */
  function draw(held = false) {
    const px = Math.round(share * innerWidth)
    root.style.setProperty('--card-share', `${px}px`)
    root.style.setProperty('--card-top', `${Math.round(head.getBoundingClientRect().bottom)}px`)
    root.dataset.card = side
    edge.ariaValueNow = `${Math.round(share * 100)}`
    cover({ left: 0, right: 0, [side]: px }, held)
  }
  function keep() {
    localStorage.setItem(KEPT, JSON.stringify({ side, share }))
  }
  const sized = new ResizeObserver(() => draw())

  edge.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    edge.setPointerCapture(event.pointerId)
  })
  edge.addEventListener('pointermove', (event) => {
    if (!edge.hasPointerCapture(event.pointerId)) return
    const at = event.clientX / innerWidth
    share = within(side === 'right' ? 1 - at : at)
    draw()
  })
  edge.addEventListener('lostpointercapture', keep)
  edge.addEventListener('keydown', (event) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!way) return
    event.preventDefault()
    share = within(share + way * STEP * (side === 'right' ? -1 : 1))
    draw()
    keep()
  })
  over.addEventListener('click', () => {
    side = side === 'right' ? 'left' : 'right'
    draw()
    keep()
  })

  /** Where a finger came down on the card. @type {{ id: number, x: number, y: number, swipes: boolean, led: Map<1 | -1, Stop> } | undefined} */
  let down
  /** What glides back to its place after a swipe that led nowhere. @type {Animation[]} */
  let glides = []
  dialog.addEventListener('pointerdown', ({ target, pointerType, pointerId: id, clientX: x, clientY: y }) => {
    // A field takes the finger's way itself: a slider its value, a text its marks.
    const field = target instanceof Element && target.closest('input, textarea')
    down = !on && pointerType === 'touch' && !field ? { id, x, y, swipes: false, led: new Map() } : undefined
  })
  /**
   * The card that a finger leads to. One that it began to lead to counts while it needs him, though this card may not any more.
   * @param {Map<1 | -1, Stop>} led @param {1 | -1} way
   */
  function leads(led, way) {
    const was = led.get(way)
    const to = step(way) ?? (was && waits(was))
    if (to) led.set(way, to)
    return to
  }
  dialog.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
    if (down?.id !== pointerId) return
    const right = clientX - down.x
    const way = right < 0 ? 1 : -1
    const to = leads(down.led, way)
    if (!down.swipes) {
      if (Math.abs(right) <= MEANT || Math.abs(right) <= 1.5 * Math.abs(clientY - down.y) || (right < 0 && !to)) return
      down.swipes = true
      // The next finger takes the card from the glide.
      for (const glide of glides) glide.cancel()
      held()
    }
    // To another card this one alone moves, and the bar under it stays; the whole window leaves as it closes.
    const led = down.led.has(way)
    stage.style.translate = led ? `${right}px` : ''
    dialog.style.translate = !led && right > 0 ? `${right}px` : ''
  })
  for (const end of /** @type {const} */ (['pointerup', 'pointercancel']))
    dialog.addEventListener(end, ({ pointerId, clientX }) => {
      if (down?.id !== pointerId) return
      const { swipes, x, led } = down
      down = undefined
      if (!swipes) return
      const right = clientX - x
      const way = right < 0 ? 1 : -1
      const to = leads(led, way)
      // Where the card it led to is gone, and no other comes, this one stays.
      const goes = end === 'pointerup' && Math.abs(right) > FAR && (!!to || !led.has(way))
      glides = [dialog, stage].flatMap((one) => {
        const { translate } = one.style
        one.style.translate = ''
        return translate && !goes && !still.matches ? [one.animate([{ translate }, {}], { duration: 200, easing: 'ease-out' })] : []
      })
      if (goes && to) go(to, way, right)
      else if (goes && right > 0) close()
      else free()
    })
  dialog.addEventListener('keydown', (event) => {
    const way = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const { target, repeat, altKey, ctrlKey, metaKey, shiftKey } = event
    // One press is one step, however long it is held. A field moves its mark with them.
    if (!way || repeat || altKey || ctrlKey || metaKey || shiftKey || (target instanceof Element && target.closest('input, textarea, select'))) return
    const to = step(way)
    if (!to) return
    event.preventDefault()
    go(to, way, 0)
  })

  return {
    /** Whether the card stands beside. */
    on: () => on,
    /** Opens the card, beside the area where it may and there is room. @param {boolean} may */
    show(may) {
      const now = may && wide.matches
      if (dialog.open && now === on) return
      if (on) this.hide()
      else dialog.close()
      on = now
      place.hidden = !on
      if (!on) {
        delete root.dataset.card
        return dialog.showModal()
      }
      draw(true)
      sized.observe(head)
      sized.observe(root)
      dialog.show()
    },
    hide() {
      sized.disconnect()
      if (on) cover({ left: 0, right: 0 }, true)
      on = false
      place.hidden = true
      delete root.dataset.card
      dialog.close()
    },
    /** Tells a new view what the card covers. */
    again() {
      if (on) draw()
    },
    /** @param {() => void} hear */
    turns: (hear) => wide.addEventListener('change', hear),
  }
}
