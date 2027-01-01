// The cards of the planets: where each stands at the right of its planet, how wide it may be, and when the whole is
// measured anew for them.

import { standing } from '../map/planet.js'
import { letters, spots } from './marks.js'
import { CARD, EDGE, LARGE, measure, past } from './seats.js'
import { titles } from './titles.js'

/** @import { Chain } from '../answers.js' */
/** @import { Thing } from './hands.js' */
/** @import { names, Named } from './names.js' */
/** @import { Body } from './bodies.js' */
/** @import { said } from './said.js' */
/** @import { seated } from './seats.js' */
/** @import { thumb } from './thumb.js' */
/** @import { Title } from './titles.js' */
/** @import { view } from './view.js' */

/** So long the room must hold still before the whole is measured anew. */
const SETTLES_MS = 150
/** For so many seconds a card keeps its width. */
const STRETCH = 12
/** So far up or down the card of the one he points at goes, where a sign stands in its way, px. */
const ASIDE = [0, ...Array.from({ length: 10 }, (_, i) => [-4 * (i + 1), 4 * (i + 1)]).flat()]

/** What stands beside the words in a card, and the mark that the rest is cut, px. */
const [SIDES, CUT] = [10, 12]
/** How wide the card of each name is with its first two words, by the name. @type {Map<string, number>} */
const needed = new Map()

/** How wide a card must be to say anything: its first two words stand whole. @param {HTMLElement} title */
function least({ children: [name] }) {
  const said = name.textContent ?? ''
  const known = needed.get(said)
  if (known) return known
  const text = name.firstChild
  const words = /^\s*\S+(\s+\S+)?/.exec(said)?.[0].length ?? 0
  if (!text || !words) return 0
  const range = document.createRange()
  range.setStart(text, 0)
  range.setEnd(text, words)
  const { width } = range.getBoundingClientRect()
  if (width) needed.set(said, Math.ceil(width) + SIDES + (words < said.trimEnd().length ? CUT : 0))
  return needed.get(said) ?? 0
}

/**
 * @param {ReturnType<typeof view>} V
 * @param {{
 *   sky: HTMLElement, over: HTMLElement[], sun: Thing, sunTitle: HTMLElement, bodies: Map<string, Body>,
 *   beside: HTMLElement[], crewNames: ReturnType<typeof names>, ask: () => void, lap: number, near: number,
 * }} space lap: seconds for a whole round; near: from this radius on the screen a planet is large, px
 * @param {() => {
 *   inside: boolean, named: boolean, turned: number, pointed: Body | undefined, told: string | undefined, came: string | undefined, chain: Chain | undefined, order: Body[],
 *   spread: ReturnType<typeof seated> | undefined, begun: boolean, drawn: boolean, thumbs: ReturnType<typeof thumb>, decided: ReturnType<typeof said>, coming: { task: string | undefined, sign: HTMLElement },
 * }} now what of the space changes, or comes after the cards; inside: whether a big task's pieces are shown; drawn: whether its first picture stands, or never will
 */
export function cards(V, { sky, over, sun, sunTitle, bodies, beside, crewNames, ask, lap, near }, now) {
  const covers = (all = over) => all.filter((one) => one.offsetWidth).map(box)
  /** How far what stays over the space reaches down from its top, and up from its foot; an open menu soon goes. */
  function edges(boxes = covers(over.filter((one) => !one.closest(':popover-open')))) {
    const high = boxes.filter(({ y, bottom }) => y + bottom < V.size.h)
    const low = boxes.filter((one) => !high.includes(one))
    return { top: Math.max(0, ...high.map(({ bottom }) => bottom)), foot: Math.max(0, ...low.map(({ y }) => V.size.h - y)) }
  }

  let setTitles = titles()
  /** From where the whole is seen, and how wide a card may be there. */
  let measured = ''
  /** What the number at the right edge covers there, px. */
  let aside = 0
  /** @type {Omit<ReturnType<typeof measure>, 'cards'> & Partial<ReturnType<typeof measure>>} */
  let seenWhole = { far: 0, slant: 0, x: 0, z: 0 }
  /** The timer of a room that changes, and whether it has settled since the last measure. */
  let settling = 0
  let settled = false
  /** How far all had turned when the cards got their widths. */
  let widened = 0
  /** Whether new widths wait for the next picture with cards: until they are shown none is reckoned. */
  let due = false
  /** The width that each card was given, px. @type {WeakMap<HTMLElement, number>} */
  const given = new WeakMap()
  /** Whether the cards stood in the last picture. */
  let stood = false
  /** What was written over the last picture. @type {ReturnType<typeof setTitles>} */
  let written = []

  /** The room that one over the space takes. @param {HTMLElement} one */
  function box(one) {
    const { x, y, right, bottom } = one.getBoundingClientRect()
    const { x: left, y: top } = sky.getBoundingClientRect()
    return { x: x - left - 6, y: y - top - 6, right: right - left + 6, bottom: bottom - top + 6 }
  }

  /** The signs, and the cards where they are asked for: always at the right, and those that find no room are left out. With a
   * card come the names of those at its planet. @param {(Named & { place: string | null })[]} fliers the members in the picture */
  function write(fliers) {
    const { named: asked, turned, pointed, told, came, chain, order, begun, drawn, thumbs, decided, coming } = now()
    // A name that is not in the page yet has no width to ask for.
    const waits = asked && order.some(({ title }) => !title.isConnected)
    const gives = asked && !waits && (due || Math.abs(turned - widened) > (STRETCH / lap) * 2 * Math.PI)
    if (gives) give()
    // The many cards of a large system get their widths in one picture and come with the next: both take long.
    const named = asked && !waits && (stood || !gives || order.length <= LARGE)
    if (asked && !named) ask()
    stood = named
    const { w, h } = V.size
    /** @param {Thing} thing */
    // Before `begin` the eye stands nowhere yet, and what it sees lies in a corner. Before the first picture no name or sign
    // stands on the black: each comes with its planet, which stands from then on, as its light from far until it is painted.
    const inside = ({ seen, x, y }) => begun && drawn && seen && x > 0 && x < w && y > 0 && y < h
    const focused = document.activeElement
    const byDepth = order.toSorted((a, b) => a.deep - b.deep)
    /** @param {Body} one */
    const first = (one) => one === pointed || one.id === told || one.id === came || one.id === chain?.of || one.title === focused
    // A name that stands keeps its place before another comes, so few go and come while the planets move.
    /** @param {Body} one */
    const unseen = (one) => Number(one.title.classList.contains('space-unseen'))
    /** @param {Body} one @returns {Title} */
    const card = (one) => {
      const whole = first(one)
      const shown = inside(one) && (named || whole)
      one.title.classList.toggle('space-all', whole)
      const [, line] = one.title.children
      const says = whole || one.tall ? standing(one.task, one.asks) : ''
      if (line.textContent !== says) line.textContent = says
      // Beside a large one there is no room left: its card stands over its edge.
      const x = one.px > near ? Math.min(one.x + past(one.px), w - V.room.right - aside - CARD.most - EDGE) : one.x + past(one.px)
      const y = one.y + (named ? one.down : 0)
      const spots = (whole ? ASIDE : [0]).map((by) => ({ x, y: y + by, up: 0.5, side: 1 }))
      // Its whole words may be wider than what the window has at its right: then left of it, else under it.
      if (whole) spots.push(...ASIDE.map((by) => ({ x: one.x - past(one.px), y: y + by, up: 0.5, side: -1 })), { x: w - V.room.right - aside - EDGE, y: one.y + past(one.px), up: 0, side: -1 })
      // Where no place is free with its second line, it stands without it: its name counts more than how it stands.
      return { element: one.title, spots: shown ? spots : [], always: shown && whole, whole, gives: shown && !!says }
    }
    const head = covers()
    const { top } = edges(head)
    // On the sun's edge at its upper left, where a planet has its sign: in its middle it would hide a small star.
    const brim = sun.px * Math.SQRT1_2
    const shown = [
      ...spots(byDepth, inside, { right: w - V.room.right, top }),
      ...letters(byDepth, inside, coming),
      { element: sunTitle, spots: inside(sun) ? [{ x: sun.x - brim, y: sun.y - brim, up: 0.5, side: 0 }] : [], always: true },
      ...byDepth.filter(first).map(card),
      ...byDepth.filter((one) => !first(one)).toSorted((a, b) => b.asks - a.asks || unseen(a) - unseen(b) || Number(a.task.step === 'done') - Number(b.task.step === 'done')).map(card),
      ...crewNames(fliers.filter(({ place }) => named || (place !== null && place === pointed?.id)), V),
    ]
    const covered = [...head, ...covers([...beside, thumbs.element])]
    // No card is cut by the window's edge; the eye tells how many found no room.
    written = setTitles(shown, [...covered, { x: w, y: 0, right: Infinity, bottom: h }, { x: -Infinity, y: 0, right: 0, bottom: h }])
    if (named) thumbs.left(order.filter((one) => inside(one) && one.title.classList.contains('space-unseen')).length)
    decided.write(covered, edges(head))
  }

  /** Measures once the room has held still and no flight is on: it takes longer than a picture. */
  function settle() {
    if (!seenWhole.cards) return limits()
    clearTimeout(settling)
    settled = false
    settling = window.setTimeout(() => {
      settling = 0
      settled = true
      ask()
    }, SETTLES_MS)
  }
  /** Measures now what waits to be measured. */
  function fresh() {
    if (settling || settled) limits()
  }
  function limits() {
    const { spread } = now()
    clearTimeout(settling)
    settling = 0
    settled = false
    if (!spread || V.size.w < 2) return
    const { top, foot } = edges()
    const right = V.size.w - V.room.right
    const room = { w: V.wide(), h: V.size.h, top, foot, right: Math.max(0, ...covers(beside).filter((one) => one.right >= right && one.y < V.size.h * 0.7).map((one) => right - one.x)), touch: matchMedia('(hover: none)').matches }
    // All that the measure reads: a planet's size and signs change while it stays where it is.
    const from = JSON.stringify([room, ...[...spread.at].map(([id, at]) => {
      const { radius, mark, mail } = /** @type {Body} */ (bodies.get(id))
      return [id, at, radius, !mark.hidden, !!mail]
    })])
    if (from === measured) return
    measured = from
    aside = room.right
    seenWhole = measure(spread, (id) => /** @type {Body} */ (bodies.get(id)), room)
    widen()
    V.limit.far = seenWhole.far * 1.3
  }

  /** Gives each card new room at the next picture: a width changed between two pictures would show the cards where they
   * stood with the old one, over each other. */
  function widen() {
    if (!seenWhole.cards) return
    due = true
    ask()
  }
  /** Gives each card the room that it has for the next moments. */
  function give() {
    due = false
    if (!seenWhole.cards) return
    const { turned, order, inside } = now()
    const cards = seenWhole.cards(turned, ((STRETCH + 3) / lap) * 2 * Math.PI)
    // All are read before the first is written, so the page is laid out once.
    // Every card of the company's own view has a place, so there a narrow one stands. Of a big task's many pieces some find none.
    const words = order.map(({ title }) => (inside ? least(title) : 0))
    for (const [i, one] of order.entries()) {
      const { wide, down, tall } = cards.get(one.id) ?? { wide: CARD.most, down: 0, tall: false }
      // Where its room is too small for that, it stands while nothing is beside it, or not at all.
      const px = Math.max(wide, words[i])
      if (given.get(one.title) !== px) {
        given.set(one.title, px)
        one.title.style.setProperty('--card', `${px}px`)
      }
      one.down = down
      one.tall = tall
    }
    widened = turned
    setTitles = titles()
  }

  return {
    edges,
    write,
    settle,
    fresh,
    limits,
    widen,
    /** Whether the room has held still since the last measure. */
    settled: () => settled,
    /** From where the whole is seen, as last measured. */
    whole: () => seenWhole,
    /** What was written over the last picture. */
    written: () => written,
    /** Measures anew at the next chance: another system is shown. */
    anew() {
      measured = ''
      stood = false
    },
    /** Stops the measure that waits for the room. */
    stop: () => clearTimeout(settling),
  }
}
