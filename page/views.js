// The views: which one the address names, their scripts, the tabs and the menu.

import { byId, el, style, styled } from './dom.js'
import { stored, store } from './kept.js'
import { readTo } from './visit.js'

/** @import { DockerWish, Parts, Shape, Switching } from './answers.js' */

/**
 * A view draws the answers, and the roles' view the one that the address names. One that holds a list can show an entry,
 * and hears whether it is in sight: a card over it leaves it there.
 * @typedef {{ update(parts: Parts, role?: string): void, show?(key: string, comes: boolean): void, seen?(on: boolean): void }} View
 */

/** Each view's place and its link; the address names it, and the first where it names none. */
export const VIEWS = /** @type {const} */ ([
  ['shape', 'to-tasks'],
  ['waits', 'to-waits'],
  ['missed', 'to-missed'],
  ['priorities', 'to-priorities'],
  ['merges', 'to-merges'],
  ['runs', 'to-runs'],
  ['ring', 'to-ring'],
  ['wishes', 'to-wishes'],
  ['notes', 'to-notes'],
  ['gripes', 'to-gripes'],
  ['roles', 'to-roles'],
  ['disk', 'to-disk'],
])
/** The tabs of the menu: the table, which is a page of its own, then the views. */
const TABS = /** @type {const} */ ([['table', 'to-table'], ...VIEWS])
/** Kept once the table stands in the owner's choice of the menu. */
const TABLE_ADDED = 'menu-table'
/** Those that stand in for the space. */
const LISTS = /** @type {const} */ (['waits', 'priorities'])

/** What stands in the place of a script that did not load. */
export function again() {
  const button = el('button', 'button', 'Load the page again')
  button.addEventListener('click', () => location.reload())
  return button
}

/**
 * @param {object} page
 * @param {ReturnType<typeof import('./reading.js').reader>} page.reading what the page has read
 * @param {() => Parts} page.now the same, with what he answered or pressed here since
 * @param {() => Promise<import('./stage.js').Hand>} page.tools loads the buttons and the forms at what waits
 * @param {() => Promise<typeof import('./send.js')>} page.sends loads what sends his presses and words
 * @param {ReturnType<typeof import('./say/say.js').forms>} page.says
 * @param {ReturnType<typeof import('./orbits.js').underWay>} page.moves the tasks on their way to another orbit
 * @param {Set<number>} page.sending the items with a press on its way
 * @param {() => void} page.draw draws the whole page
 * @param {ReturnType<typeof import('./stage.js').staged>} page.card
 * @param {(() => void) | undefined} page.replay plays back in the space what he missed, where the space can open
 * @param {() => boolean} page.enlisted whether the lists stand in for the space
 * @param {() => Shape} page.shape the space, or what stands in its place
 * @param {() => void} page.left he left the space
 */
export function viewed({ reading, now, tools, sends, says, moves, sending, draw, card, replay, enlisted, shape, left }) {
  /** Asks for the machine that Docker runs in, or lets it go. @param {DockerWish['wish']} wish */
  async function wishMachine(wish) {
    return reading.answered((await sends()).wishDocker(wish))
  }

  /** Turns merging by itself on or off. @param {Switching['switch']} to */
  async function switchSelf(to) {
    try {
      return await (await sends()).switchMerges(to)
    } finally {
      reading.opened()
    }
  }

  /** Deletes from the disk. @param {string[]} marks */
  const free = async (marks) => reading.answered((await sends()).freeDisk(marks))
  /** Has the disk measured anew. */
  const measure = async () => reading.answered((await sends()).measureDisk())

  /**
   * The views whose scripts load when they are opened.
   * @type {Partial<Record<typeof VIEWS[number][0], (place: HTMLElement) => Promise<View>>>}
   */
  const LATER = {
    waits: async (place) => {
      const [{ waits }, { together }, { acts, says }, { pressList, expectPress }] =
        await Promise.all([styled(import('./waits.js'), 'ask.css'), styled(import('./together.js'), 'together.css'), tools(), sends()])
      const several = el('div', 'several')
      const lists = together(
        several,
        { press: (sent, passkey) => reading.answered(pressList(sent, passkey)), expect: expectPress },
        reading.look,
        draw,
        sending,
        acts.stand,
      )
      const list = waits(place, acts, { place: several, ...lists }, says)
      return {
        update: (parts) => list.update(parts, named()),
        show: list.show,
        seen: list.seen,
      }
    },
    priorities: async (place) => (await styled(import('./priorities.js'), 'priorities.css')).priorities(place, card.open, says.send, moves),
    ring: async (place) => (await styled(import('./ring/ring.js'), 'ring/ring.css')).ring(place, card.open),
    missed: async (place) =>
      (await styled(import('./missed.js'), 'missed.css')).missed(place, card.open, reading.since, reading.missed, replay),
    notes: async (place) => (await styled(import('./notes.js'), 'notes.css')).notes(place),
    gripes: async (place) => (await styled(import('./gripes.js'), 'gripes.css')).gripes(place),
    roles: async (place) => {
      const [{ roles }, { machine }, hand] = await Promise.all([styled(import('./roles.js'), 'roles.css'), import('./machine.js'), tools()])
      const list = roles(place, hand.says)
      const speed = machine(byId('machine'), says)
      return {
        ...list,
        update(parts, role) {
          speed(parts)
          list.update(parts, role)
        },
      }
    },
    wishes: async (place) => (await styled(import('./wishes.js'), 'wishes.css')).wishes(place),
    merges: async (place) => {
      const [{ merges }, { expectMerges }] = await Promise.all([styled(import('./merges.js'), 'merges.css'), sends()])
      return merges(place, switchSelf, expectMerges)
    },
    runs: async (place) => (await styled(import('./runs.js'), 'runs.css')).runs(place, card.open),
    disk: async (place) => (await Promise.all([styled(import('./disk.js'), 'disk.css'), sends()]))[0].disk(place, reading, free, measure, wishMachine),
  }
  /** Those of them that were opened, `null` until their files are there. @type {Map<string, View | null>} */
  const opened = new Map()

  /** @param {typeof VIEWS[number][0]} name */
  async function load(name) {
    const later = LATER[name]
    if (!later || opened.has(name)) return
    opened.set(name, null)
    const place = byId(name)
    const one = await later(place).catch(() => null)
    opened.set(name, one)
    one?.update(now(), role)
    if (name === 'waits') showNamed()
    if (!one) {
      place.replaceChildren(el('p', 'none', 'This view did not load.'), again())
    }
  }

  /** @type {typeof VIEWS[number][0]} */
  let view = 'shape'

  /** @type {string | undefined} */
  let role

  /** Draws the role that the address names; a card over it leaves it. */
  function drawRole() {
    const name = location.hash.match(/^#roles\/(.+)$/)?.[1]
    if (!location.hash.startsWith('#task/')) role = name
    opened.get('roles')?.update(reading.parts(), role)
  }

  /** The window of all that changes the space. */
  const sight = byId('sight')

  /** The question that the address names. */
  const named = () => location.hash.match(/^#waits\/(.+)$/)?.[1]
  /** @param {boolean} [comes] whether he came to the view just now */
  function showNamed(comes = true) {
    const key = named()
    if (key) opened.get('waits')?.show?.(key, comes)
  }

  /** The views in the menu until the owner chooses, as many as the row holds: the table first, the disk with the room left last. @type {string[]} */
  const FIRST = [...TABS.slice(0, 8), ...TABS.slice(-1)].map(([name]) => name)
  /** Those he chose, in his order. A view that a later version brings is none of them, so it stands under "More". */
  let chosen = FIRST
  // Only this browser keeps them.
  const choice = stored('menu')
  const kept = Array.isArray(choice) ? choice.filter((name) => TABS.some(([one]) => one === name)) : []
  // A choice made before the table came gets it in front, once: taken out later, it stays out.
  if (kept.length && !kept.includes('table') && !stored(TABLE_ADDED)) {
    kept.unshift('table')
    store('menu', kept)
  }
  store(TABLE_ADDED, 1)
  if (kept.length) chosen = kept
  /** Puts the tabs in his order. */
  function arrange() {
    const tabs = byId('to-tasks').parentElement
    for (const name of chosen) for (const [one, link] of TABS) if (one === name) tabs?.append(byId(link))
    for (const [name, link] of TABS) if (!chosen.includes(name)) tabs?.append(byId(link))
    tuck()
  }
  /** The open view has its tab, chosen or not. */
  function tuck() {
    for (const [name, link] of TABS) byId(link).hidden = name !== view && !chosen.includes(name)
  }
  const panel = byId('under')
  /** Whether the style of both windows is there: the first that opens waits for it. */
  let ready = false
  for (const [it, source] of [[panel, byId('more')], [sight, byId('eye')]])
    it.addEventListener('beforetoggle', async (event) => {
      if (ready || /** @type {ToggleEvent} */ (event).newState !== 'open') return
      event.preventDefault()
      // Without its style a window still does all it can.
      await style('sight.css').catch(() => {})
      ready = true
      if (!it.matches(':popover-open')) it.showPopover({ source })
    })
  /** @type {Promise<ReturnType<typeof import('./menu.js').menu>> | undefined} */
  let menu
  panel.addEventListener('beforetoggle', (event) => {
    if (event.defaultPrevented || /** @type {ToggleEvent} */ (event).newState !== 'open') return
    panel.style.setProperty('--at', `${byId('more').offsetLeft}px`)
    menu ??= styled(import('./menu.js'), 'menu.css').then(({ menu }) =>
      menu(byId('views'), TABS.map(([name, link]) => ({ name, tab: byId(link) })), FIRST, chosen, (names) => {
        chosen = names
        arrange()
      }))
    menu.then((it) => it.opens(), () => (menu = undefined))
  })
  /** In a narrow window the buttons in the head's row stand under "More" too. */
  const narrow = matchMedia('(max-width: 37.5rem)')
  const fold = () => (narrow.matches ? panel.append(byId('rest')) : panel.after(byId('rest')))
  narrow.addEventListener('change', fold)
  fold()
  arrange()

  /** Whether he scrolled the row of tabs himself since a tab opened: then it stays where he left it. */
  let scrolled = false
  /** In a narrow window the row of tabs is wider than the window: the open one stands a third into it, and whole. @param {HTMLElement} tab */
  function inSight(tab) {
    const row = tab.parentElement
    if (!row) return
    // By the boxes, not the whole pixels of offsets: the tab's last part of a pixel counts.
    const [box, its] = [row.getBoundingClientRect(), tab.getBoundingClientRect()]
    const at = its.left - box.left + row.scrollLeft
    row.scrollTo({ left: Math.max(at - row.clientWidth / 3, Math.ceil(at + its.width - row.clientWidth)) })
  }
  // A tab that grows after the drawing, as the disk's once the room left is read, moves those after it, and the row
  // narrows as what stands beside it in the head grows: the open one stays in sight. A row he scrolled himself stays
  // where he left it, so that no tab moves under his finger.
  const grows = new ResizeObserver(() => {
    const tab = document.querySelector('.switch [aria-current]')
    if (tab instanceof HTMLElement && !scrolled) inSight(tab)
  })
  for (const [, link] of TABS) grows.observe(byId(link))
  const row = byId(TABS[0][1]).parentElement
  if (row) grows.observe(row)
  for (const kind of ['pointerdown', 'wheel']) row?.addEventListener(kind, () => (scrolled = true), { passive: true })

  /** Shows the view that the address names; a card opens over the view that stands. */
  function drawView() {
    const name = location.hash.slice(1).split('/')[0]
    if (name !== 'task') view = VIEWS.find(([place]) => place === name)?.[0] ?? 'shape'
    tuck()
    /** @type {readonly string[]} */
    const lists = enlisted() && view === 'shape' ? LISTS : []
    for (const [place, link] of VIEWS) {
      const [it, hides] = [byId(place), place !== view && !lists.includes(place)]
      const turns = it.hidden !== hides
      it.hidden = hides
      if (turns) opened.get(place)?.seen?.(!hides)
      const tab = byId(link)
      const opens = place === view && !tab.ariaCurrent
      tab.ariaCurrent = place === view ? 'page' : null
      if (opens) {
        scrolled = false
        inSight(tab)
      }
    }
    void load(view)
    if (lists.length) for (const name of LISTS) void load(name)
    byId('eye').hidden = view !== 'shape' || !shape().cover
    if (byId('eye').hidden) sight.hidePopover()
    if (view !== 'shape') left()
    const { missed } = reading.parts()
    if (view === 'missed' && missed) readTo(missed.next ?? missed.until)
  }

  return {
    /** The view that is open. */
    view: () => view,
    draw: drawView,
    role: drawRole,
    /** Shows the entry that the address names. */
    entry: showNamed,
    /** @param {Parts} parts */
    update(parts) {
      for (const one of opened.values()) one?.update(parts, role)
      drawRole()
      drawView()
    },
  }
}
