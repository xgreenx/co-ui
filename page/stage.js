// The card: its place beside the space or over the view, which card stands there, and the walk from one question that
// waits to the next. The address names the card.

import { byId, el, styled, SETTLES } from './dom.js'
import { gentle } from './gentle.js'
import { nextCard, REST, stops } from './needs.js'
import { loadOnce } from './once.js'
import './sight.js'
import { pieceOf } from './space/ids.js'
import { gone } from './window.js'

/** @import { Parts, Shape } from './answers.js' */

/**
 * A part of the address; none where it does not decode. The parts are split before they are decoded, so that a piece's
 * id never names a page.
 * @param {RegExp} part
 */
function segment(part) {
  const id = location.hash.match(part)?.[1]
  try {
    return id === undefined ? undefined : decodeURIComponent(id)
  } catch {
    return undefined
  }
}
/** The task or piece whose card the address names. */
const addressed = () => segment(/^#task\/([^/]*)/)
/** The id of the message that the address names in the chat of its card. */
const linked = () => segment(/^#task\/[^/]*\/said\/([^/]+)$/)

/** The address of the card of a task or piece, at a page of it. @param {string} id @param {string} [page] */
export const address = (id, page) => `#task/${encodeURIComponent(id)}${page ? `/${page}` : ''}`
/** @typedef {{ acts: ReturnType<typeof import('./press.js').buttons>, says: ReturnType<typeof import('./say/ways.js').ways> }} Hand */

/** How long a card folds away, ms. */
const FOLDS = 220

/**
 * @param {object} page
 * @param {ReturnType<typeof import('./reading.js').reader>} page.reading what the page has read
 * @param {() => Parts} page.now the same, with what he answered or pressed here since
 * @param {() => Promise<unknown>} page.tools loads the buttons and the forms on a card
 * @param {() => Hand | undefined} page.held them, once they are loaded
 * @param {() => Shape} page.shape the space, or what stands in its place
 * @param {() => string} page.view the view that is open
 * @param {() => void} page.went a card that opened led him closer to its planet
 */
export function staged({ reading, now, tools, held, shape, view, went }) {
  const dialog = /** @type {HTMLDialogElement} */ (byId('card'))
  /** The button at the edge, with how many things wait. */
  const needs = byId('needs')

  /** The card's script, loaded when a card is first opened. @type {typeof import('./card.js') | undefined} */
  let made
  /** Loads it with the buttons and the forms on a card. */
  const cards = loadOnce(async () => (await Promise.all([styled(import('./card.js'), 'ask.css', 'talk/line.css', 'card.css', 'say/field.css'), tools()]))[0])
  /** Where the card stands in its window. */
  const stage = el('div', 'stage')
  /** Leads from one question to the next, while the address was reached by their button. @type {ReturnType<typeof import('./walk.js').walk> | undefined} */
  let round
  dialog.append(stage)
  /** Where the card stands: beside the space, or over the view. @type {ReturnType<typeof import('./card.js').beside> | undefined} */
  let side
  /** Shows the card's place, beside the space where the card's script is there. */
  function showCard() {
    if (side) side.show(view() === 'shape' && !!shape().cover)
    else if (!dialog.open) dialog.showModal()
  }
  /** The address of the card that stands, once the page it names was opened. */
  let stood = ''
  /** The address whose message he was led to. A card that is drawn anew leads him there no second time. */
  let led = ''
  /** The task or piece of the card that the address names. */
  const here = () => addressed() ?? REST
  const inRound = () => !!history.state?.round
  const waits = () => stops(now())
  /** How many cards came up so far. */
  let turns = 0

  needs.addEventListener('click', asks)
  /** Opens the card of the first that waits, from which the walk leads on. */
  function asks() {
    const [first] = waits()
    if (first === undefined) return nothing()
    stage.inert = true
    void (gone() ?? Promise.resolve()).then(() => {
      history.pushState({ ...over(), round: true }, '', address(first.at))
      return drawCard()
    }).then(() => {
      // The window gives it to its first open button, the arrow back.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      settle(++turns)
    })
  }

  /** A press meant for what stood there before is not taken by the card that came up as the mineth. @param {number} mine */
  function settle(mine) {
    setTimeout(() => {
      if (mine !== turns) return
      stage.inert = false
      // The button that had the focus went with its card.
      if (dialog.open && !dialog.contains(document.activeElement?.closest('button, a, summary, input, textarea') ?? null)) stage.querySelector('h2')?.focus({ preventScroll: true })
    }, SETTLES)
  }

  /** Says over the view that nothing waits, for a moment or until a touch. */
  function nothing() {
    const place = byId('nothing')
    place.textContent = 'Nothing waits for you.'
    const over = new AbortController()
    const end = () => {
      place.textContent = ''
      over.abort()
    }
    const timer = setTimeout(end, 2_000)
    over.signal.addEventListener('abort', () => clearTimeout(timer))
    addEventListener('pointerdown', end, { signal: over.signal })
  }

  /**
   * The card folds away and that of `stop` comes up; by his own hand to one side and from the other.
   * @param {ReturnType<typeof waits>[number]} stop @param {1 | -1} [way] @param {number} [from] how far beside its place it stands, px
   */
  async function turn(stop, way, from = 0) {
    const mine = ++turns
    const calm = gentle.matches
    stage.inert = true
    const leaves = way ? [{ translate: `${from}px` }, { translate: `${-100 * way}%` }] : [{}, { opacity: 0, transform: 'translateY(-12%) scale(0.86)' }]
    const comes = way ? { translate: `${100 * way}%` } : { opacity: 0, transform: 'translateY(14%) scale(0.94)' }
    const folds = calm ? undefined : stage.animate(leaves, { duration: FOLDS, easing: 'ease-in', fill: 'forwards' })
    // A closing window cancels it; a browser that draws no picture never ends it.
    if (folds) await Promise.race([folds.finished.catch(() => {}), new Promise((done) => setTimeout(done, FOLDS))])
    if (mine === turns) await leave()
    // Another press came meanwhile, and turns to where it leads.
    if (mine !== turns) return folds?.cancel()
    if (inRound()) {
      history.replaceState(history.state, '', address(stop.at))
      await drawCard()
      if (stop.key) shown?.ask(stop.key)
      if (!calm) stage.animate([comes, {}], { duration: 260, easing: 'ease-out' })
    }
    folds?.cancel()
    settle(mine)
  }

  /** The way to a question on another card, on the walk where one waits there. */
  function on() {
    const to = inRound() ? round?.after() ?? waits().find(({ at }) => at !== here()) : undefined
    return to && (() => void turn(to))
  }

  /** Shows how far he is. The next card comes by his own press alone. */
  function far() {
    if (!inRound() || !round) return round?.hide()
    // Without an answer nobody knows what still waits, nor where before the tasks are read.
    const { tasks, waits: list } = reading.parts()
    if (list && tasks !== undefined) round.show(waits(), here(), shown?.asks())
  }
  /** The one that stands open. @type {ReturnType<typeof import('./card.js').card> | undefined} */
  let shown
  /** Its task as it was read last: the card stays when the task leaves the list. @type {import('./answers.js').Task | undefined} */
  let had
  /** The page that was open in it when what may be shown changed: read anew, it stands there again. @type {ReturnType<ReturnType<typeof import('./card.js').card>['stands']>} */
  let stands
  /** The card of what waits without a task, while it stands. @type {ReturnType<typeof import('./card.js').rest> | undefined} */
  let rests

  /** Shows the card of the task that the address names. */
  async function drawCard() {
    // Only a task the server sent has a card, so a made-up address asks for nothing. Its card knows its pieces.
    const named = () => {
      const id = addressed()
      if (!id) return undefined
      const { task: of, piece } = pieceOf(id) ?? { task: id }
      const task = reading.parts().tasks?.tasks.find((one) => one.id === of) ?? (shown && had?.id === of ? had : undefined)
      return task && { task, piece }
    }
    const { tasks, waits: list } = reading.parts()
    // While the tasks are read the card's files load, and no card stands with what may no longer be shown. One that stood
    // open at a question needs what waits too.
    if ((tasks === undefined || (stands && list === undefined)) && /^#task\/T-/.test(location.hash)) {
      void cards().catch(() => null)
      if (shown || rests || !dialog.open) {
        stands = shown?.stands()
        shown?.clear()
        rests?.clear()
        shown = rests = undefined
        stood = ''
        const waits = el('p', 'none quiet', 'Reading the task…')
        const page = el('section', 'page glass', waits)
        page.style.animation = 'none'
        // Where a page of it stood open the card keeps its ground, so that nothing flashes.
        stage.replaceChildren(stands ? el('article', 'deck', page) : waits)
        showCard()
      }
      return
    }
    // A question whose task turns out not to be shown stands at the last stop.
    if (inRound() && !named() && /^#task\/T-/.test(location.hash) && waits().some(({ at }) => at === REST)) history.replaceState(history.state, '', `#task/${REST}`)
    /** Whether the address is that of the last stop. */
    const last = () => inRound() && location.hash === `#task/${REST}`
    if ((named() || last()) && !made) {
      const loaded = await cards().catch(() => null)
      if (!loaded && (named() || last())) {
        const again = el('button', 'button', 'Load the page again')
        again.addEventListener('click', () => location.reload())
        stage.replaceChildren(el('div', 'failed', el('p', '', 'The card did not load.'), again))
        showCard()
      }
      if (!loaded || made) return
      round = loaded.walk((to) => {
        if (to.at === here() && to.key) shown?.ask(to.key)
        else void turn(to)
      })
      dialog.append(round.place)
      if (dialog.open) dialog.close()
      const under = /** @type {HTMLElement} */ (byId('to-tasks').parentElement)
      side = loaded.beside(dialog, under, (covers, held) => shape().cover?.(covers, held), close, {
        stage,
        step(way) {
          if (inRound()) return round?.step(way)
          const all = waits()
          const at = all.findIndex((one) => one.at === here())
          return at < 0 ? undefined : nextCard(all, at, way)
        },
        still: (to) => waits().find((one) => one.at === to.at),
        go(to, way, from) {
          // From a card that waits, however it was opened, he is on the walk from here on.
          void leave().then(() => {
            history.replaceState({ ...history.state, round: true }, '')
            void turn(to, way, from)
          })
        },
      })
      made = loaded
      side.turns(() => void drawCard())
    }
    const { task, piece } = named() ?? {}
    const hand = held()
    if (!task) {
      shown?.clear()
      shown = stands = undefined
    }
    if (task || !last()) {
      rests?.clear()
      rests = undefined
    }
    if (made && hand && task) {
      shown ??= made.card(stage, hand.acts, hand.says, close, far, { open: toPage, shut: () => void leave(), on })
      had = task
      shown.show(task, reading.parts(), piece)
      if (stands) shown.stay(stands)
      stands = undefined
      const message = led === location.hash || ![undefined, 'chat'].includes(history.state?.page) ? undefined : linked()
      if (message !== undefined && !history.state?.page) {
        const wait = gone()
        if (wait) return void wait.then(drawCard)
        history.pushState({ ...history.state, page: 'chat' }, '')
      }
      led = location.hash
      // A step forward may lead to a page where nothing waits any more. While they are read nobody knows.
      if (!shown.turn(history.state?.page, message) && reading.parts().waits !== undefined) void leave()
      far()
    } else if (made && hand && last()) {
      rests ??= made.rest(stage, hand.acts, hand.says, close)
      rests.show(reading.parts())
      far()
    } else {
      round?.hide()
      stood = led = ''
      if (side) side.hide()
      else dialog.close()
      shape().card?.()
      return
    }
    showCard()
    if (stood === location.hash) return
    stood = location.hash
    if (task) {
      // A link that opened the page has nothing under its card to go back to.
      if (shape().card?.(here()) && history.state?.card) went()
    }
    if (stood.endsWith('/needs') && shown?.asked() && !history.state?.page) toPage('needs')
  }

  /** Opens a page of the card by a step, so that "back" closes it first; from another page it takes that one's step. @param {import('./card.js').Name} page */
  function toPage(page) {
    const wait = gone()
    if (wait) return void wait.then(() => toPage(page))
    const state = { ...history.state, page }
    if (history.state?.page) history.replaceState(state, '')
    else history.pushState(state, '')
    void drawCard()
  }

  /** Whether that step is on its way out: what closes next is the card. */
  let leaving = false
  /** Takes the step of the open page away, as "back" does; done once the page has heard of it. @returns {Promise<void>} */
  const leave = async () => {
    const wait = gone()
    // Else it goes at once: a second quick "back" has to find it on its way.
    if (wait) await wait
    await new Promise((/** @type {(value?: unknown) => void} */ done) => {
      if (!history.state?.page) return done()
      addEventListener('popstate', () => {
        leaving = false
        done()
      }, { once: true })
      if (!leaving) history.back()
      leaving = true
    })
  }

  /** Opens a card, at its question where that is asked for. @param {string} task @param {'needs'} [page] */
  function open(task, page) {
    const wait = gone()
    if (wait) return void wait.then(() => open(task, page))
    if (history.state?.page) return void leave().then(() => open(task, page))
    const to = address(task, page)
    // One card takes the place of another, so that one step back leaves both.
    if (history.state?.card) history.replaceState(over(), '', to)
    else history.pushState(over(), '', to)
    stood = ''
    void drawCard()
  }

  /** A card's step; it says whether that of a way closer lies under it. */
  const over = () => (history.state?.inside ? { card: true, inside: history.state.inside } : { card: true })

  /** Closes the card as "back" does, or in place when the page was opened at it. */
  function close() {
    const wait = gone()
    if (wait) return void wait.then(close)
    if (history.state?.page) return void leave().then(close)
    if (history.state?.card) return history.back()
    history.replaceState(null, '', location.pathname)
    void drawCard()
  }

  /** Closes what is open over the card's tiles; whether anything was. */
  function inner() {
    if (shown?.fold()) return true
    if (!history.state?.page || leaving) return false
    void leave()
    return true
  }

  // Beside the space the key is the card's too while the space has the focus.
  addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !side?.on() || document.querySelector('dialog:modal')) return
      event.preventDefault()
      event.stopPropagation()
      if (!inner()) close()
    },
    { capture: true },
  )
  // A page of the card closes first. The key is taken before it cancels the dialog: a browser lets a page stop only the
  // first `cancel` after a press.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && inner()) event.preventDefault()
  })
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    // The gesture "back" of a phone comes without a key. A cancel that cannot be stopped closes the window; the card
    // comes up again once the step of its page is gone.
    if (history.state?.page && !leaving) void leave()
    else if (!event.cancelable || !inner()) close()
  })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && !side?.on()) close()
    // He may have closed the page that kept the next card waiting.
    else if (inRound() && shown) void drawCard()
  })

  /** Ends once no card is open, however it was opened. */
  async function cardClosed() {
    // One that was just named opens once its script is there.
    await drawCard()
    if (dialog.open) await new Promise((done) => dialog.addEventListener('close', done, { once: true }))
  }

  return {
    open,
    asks,
    draw: drawCard,
    over,
    closed: cardClosed,
    /** The card that stands. */
    shown: () => shown,
    /** The space is there anew and has not heard of the card that stands. */
    again() {
      stood = ''
      side?.again()
      void drawCard()
    },
  }
}
