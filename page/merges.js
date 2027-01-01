// Whether finished pull requests merge by themselves, with the button that turns it on or off, the requests on hold and what
// merged by itself lately.

import { button, commitLink, el, linked, moment, prLink, swap } from './dom.js'
import { nameOf } from './named.js'
import { request } from './request.js'
import { SENDING } from './say/words.js'
import { still } from './still.js'

/** @import { HeldRequest, MergedRequest, Merges, MergeTitles, Parts, Refused, Switching, Switched } from './answers.js' */

const lists = new Intl.ListFormat('en-GB')

/** @param {Merges} merges */
const isOn = ({ switched }) => switched?.to === 'on'

/** Who switched it last, and when. @param {NonNullable<Merges['switched']>} switched */
function last({ to, by, at }) {
  const when = moment(at)
  if (by === 'owner') return [`You turned it ${to}, ${when}.`]
  if ('member' in by) return [`${by.member ? nameOf(by.member) : 'A member'} turned it ${to}, ${when}.`]
  const which = by.co ? prLink(by.co) : 'one that is hidden on this page'
  return [`It turned itself ${to}, ${when}, because a merge ended differently than planned: `, which, '.']
}

/** @param {Merges['repos']} repos */
function reach(repos) {
  if (!repos) return 'Which repositories it works for can’t be read now.'
  return repos.length ? `It works for ${lists.format(repos)}.` : 'No repository is set up for it.'
}

/** @param {Merges} merges */
function head(merges) {
  const { switched, repos } = merges
  return [
    el('h2', '', isOn(merges) ? 'Finished pull requests merge by themselves' : 'Nothing merges by itself'),
    ...(isOn(merges) ? [el('p', 'quiet', 'Checks passed, every review in, nothing on hold.')] : []),
    el('p', 'quiet', reach(repos)),
    el('p', 'quiet', ...(switched ? last(switched) : ['A person or a member merges each one.'])),
  ]
}

/** Its title, once that is known, over its line. @param {HeldRequest['pr']} pr @param {string} [title] */
const named = (pr, title) => [...(title ? [el('strong', '', title)] : []), request(pr)]

/**
 * A hold as it stands in the view, with the last title that came. One that has ended has the height that its line had.
 * @typedef {{ held: HeldRequest, title?: string, height?: string }} Stood
 */

/** One request may have several holds. @param {HeldRequest} held */
const keyOf = ({ pr: { owner, repo, number }, by, since }) => JSON.stringify([owner, repo, number, by, since])

/** @param {Stood} stood */
function line({ held: { pr, by, since, reason }, title, height }) {
  const made = el(
    'li',
    '',
    ...named(pr, title),
    el('p', '', ...linked(reason ?? `The reason is hidden on this page; ask the ${nameOf('manager')}.`)),
    el('p', 'quiet', height ? 'This hold has ended.' : `Put on hold by ${by ? nameOf(by) : 'a member'}, ${moment(since)}`),
  )
  if (height) made.style.minHeight = height
  return made
}

/** How it ended. @param {MergedRequest} merged */
function ended({ pr, at, end, commit }) {
  const when = moment(at)
  if (end === 'started') return [`Started ${when}; its end isn’t known yet.`]
  if ('merged' in end) {
    const by = end.merged ? ` by ${end.merged}` : ''
    return [`Merged ${when}${by}`, ...(commit ? [': ', commitLink(pr, commit)] : []), '.']
  }
  const [said, why] = 'not_merged' in end ? ['Didn’t merge', end.not_merged] : ['Nobody can tell whether it merged', end.untold]
  return [`${said}, ${when}: `, ...linked(`${why?.replace(/\.$/, '') ?? 'the reason is hidden on this page'}.`)]
}

/** @param {MergedRequest} merged @param {string} [title] */
function outcome(merged, title) {
  const by = lists.format(merged.approved.map(nameOf))
  return el(
    'li',
    '',
    ...named(merged.pr, title),
    el('p', '', ...ended(merged)),
    ...(by ? [el('p', 'quiet', `Approved by ${by}`)] : []),
  )
}

/**
 * @param {HTMLElement} place
 * @param {(to: Switching['switch']) => Promise<Switched | Refused>} press
 * @param {() => void} expect gets ready for a press that turns it on
 */
export function merges(place, press, expect) {
  const body = el('div', '')
  place.append(body)
  let busy = false
  let note = ''
  /** @type {Merges | null | undefined} */
  let now
  /** The last titles that came: a read that fails takes none away, and the page forgets them with all it read. @type {MergeTitles['titles']} */
  let titles = []
  /** The holds in the order of their lines, which each keeps until he leaves the view. @type {Stood[]} */
  let stood = []
  const settle = still([body])
  // Whatever moves the button changes its height.
  new ResizeObserver(settle).observe(body)

  /** @param {HeldRequest['pr']} pr */
  const titleOf = ({ owner, repo, number }) =>
    titles.find(({ pr }) => pr.number === number && pr.repo === repo && pr.owner === owner)?.title

  /** Brings the lines to the holds as they were read last: one that has ended stays, and a new one comes last. */
  function stand() {
    const fresh = new Map(now?.holds.map((held) => [keyOf(held), held]))
    // Where he sees none of them, or nobody knows what may be shown, none stays.
    const lines = now && place.offsetHeight ? body.querySelectorAll('li') : []
    /** @type {Stood[]} */
    const kept = stood.slice(0, lines.length).map((one, i) => {
      const held = fresh.get(keyOf(one.held))
      if (!held) return { ...one, height: one.height ?? getComputedStyle(lines[i]).height }
      fresh.delete(keyOf(held))
      return { held, title: one.title }
    })
    for (const held of fresh.values()) kept.push({ held })
    stood = kept.map((one) => ({ ...one, title: titleOf(one.held.pr) ?? one.title }))
  }

  /** @param {Switching['switch']} to */
  async function send(to) {
    busy = true
    note = ''
    draw()
    try {
      const answer = await press(to)
      if ('refused' in answer) note = `Nothing changed: ${answer.refused}`
    } catch {
      note = 'No answer came. Whether it was heard shows here soon.'
    }
    busy = false
    draw()
  }

  /** @param {Merges} merges */
  function turning(merges) {
    const on = isOn(merges)
    if (!on && !merges.repos?.length) return []
    if (!on) expect()
    const made = button(on ? 'Stop merging by itself' : 'Let finished pull requests merge by themselves', () => void send(on ? 'off' : 'on'), !on)
    made.id = 'self-merge'
    // The opposite one that his press brings under his hand is another question.
    made.dataset.mark = on ? 'off' : 'on'
    made.disabled = busy
    return [el('p', 'buttons', made)]
  }

  function drawn() {
    if (now === undefined) return [el('p', 'none quiet', 'Reading the merges…')]
    if (now === null) return [el('p', 'none quiet', 'The merges can’t be read right now.')]
    const { holds, hidden, merged, merged_days, merged_more: more, merged_hidden: unseen } = now
    const all = holds.length + hidden
    return [
      ...head(now),
      ...turning(now),
      ...(busy ? [el('p', 'quiet', SENDING)] : note ? [el('p', 'late', note)] : []),
      el('h2', '', all ? `On hold: ${all}` : 'Nothing is on hold'),
      ...(stood.length ? [el('ul', '', ...stood.map(line))] : []),
      ...(hidden ? [el('p', 'quiet', `${hidden} of them hidden on this page; ask the ${nameOf('manager')}.`)] : []),
      ...(merged.length || unseen ? [el('h2', '', `Merges by itself, last ${merged_days} days`)] : []),
      ...(merged.length ? [el('ul', '', ...merged.map((one) => outcome(one, titleOf(one.pr))))] : []),
      ...(more ? [el('p', 'quiet', `${more} more merged; ask the ${nameOf('manager')}.`)] : []),
      ...(unseen ? [el('p', 'quiet', `${unseen} more hidden on this page; ask the ${nameOf('manager')}.`)] : []),
    ]
  }

  const draw = () => {
    swap(body, el('div', '', ...drawn()))
    settle()
  }

  return {
    /** As he leaves the view, what has ended goes. @param {boolean} on */
    seen(on) {
      if (on) return
      stood = []
      stand()
      draw()
    },
    /** @param {Parts} parts */
    update({ merges, titles: read }) {
      // The switch itself answers a press whose answer was lost.
      if (merges?.switched?.at !== now?.switched?.at) note = ''
      now = merges
      if (read !== null) titles = read?.titles ?? []
      stand()
      draw()
    },
  }
}
