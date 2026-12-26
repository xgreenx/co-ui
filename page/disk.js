// The disk: what can be deleted because it can be made again, one press that deletes it, and what became of it.

import { docker } from './docker.js'
import { button, el, moment, style } from './dom.js'

/** @import { DiskKind, DiskLook, DiskRun, DockerAsked, DockerWish, Freeing, Measuring, Parts, Refused } from './answers.js' */

// The style comes with the script.
await style('disk.css')

/** Bytes as a disk's maker counts them. @param {number} bytes */
export function size(bytes) {
  const [unit, words] = bytes >= 1e9 ? [1e9, 'GB'] : [1e6, 'MB']
  const many = bytes / unit
  return `${many >= 10 ? Math.round(many) : Math.round(many * 10) / 10} ${words}`
}

/** What `kinds` hold together, as a most where less may come back. @param {DiskKind[]} kinds */
const held = (kinds) => `${kinds.some((one) => one.up_to) ? 'up to ' : ''}${size(kinds.reduce((all, { bytes }) => all + bytes, 0))}`

/**
 * A list behind one line.
 * @param {string} id
 * @param {string} words
 * @param {(string | Node)[][]} lines
 */
function behind(id, words, lines) {
  const head = el('summary', '', words)
  head.id = `${id}-head`
  const all = el('details', '', head, el('ul', '', ...lines.map((line) => el('li', '', ...line))))
  all.id = id
  return all
}

/** @param {DiskRun} run @param {DiskKind[]} kinds @param {boolean} runs */
function ran({ began, ended, free_before, free_after, went, stays, docker }, kinds, runs) {
  const gone = went.map(({ kind, bytes }) => {
    const known = kinds.find((one) => one.kind === kind)
    return `${known?.name ?? kind}, ${known?.up_to ? 'up to ' : ''}${size(bytes)}`
  })
  const free = free_after === null ? '' : ` Free space went from ${size(free_before)} to ${size(free_after)}.`
  const back = !docker ? '' : 'bytes' in docker ? ` Docker gave ${size(docker.bytes)} back to the computer.` : ` Docker gave nothing back to the computer: ${docker.nothing}.`
  return [
    el('h3', '', ended ? `Done, ${moment(ended)}` : runs ? `Deleting since ${moment(began)}` : `Stopped halfway, started ${moment(began)}`),
    el('p', '', `${gone.length ? `Deleted: ${gone.join('; ')}.` : ended || !runs ? 'Nothing was deleted.' : 'Nothing is deleted yet.'}${back}${free}`),
    ...(stays.length
      ? [behind('disk-stayed', `${stays.length} kept`, stays.map((one) => [el('strong', '', one.name), ` ${one.why}`]))]
      : []),
  ]
}

/**
 * @param {HTMLElement} place
 * @param {Pick<ReturnType<typeof import('./reading.js').reader>, 'answered' | 'look'>} reading
 * @param {(marks: string[]) => Promise<Freeing | Refused>} press
 * @param {() => Promise<Measuring | Refused>} anew has the disk measured
 * @param {(wish: DockerWish['wish']) => Promise<DockerAsked | Refused>} wish
 */
export function disk(place, reading, press, anew, wish) {
  /** The answer that is drawn. @type {DiskLook | null | undefined} */
  let now
  /** What the owner ticked or unticked; every other kind stands as the answer has it. @type {Map<string, boolean>} */
  const ticks = new Map()
  let busy = false
  /** Whether an ask to measure is on its way. */
  let asks = false
  let note = ''

  const ticked = (/** @type {DiskKind} */ kind) => kind.things > 0 && (ticks.get(kind.kind) ?? kind.ticked)
  const chosen = () => now?.kinds.filter(ticked) ?? []
  const runs = () => !!now?.freeing

  /** @param {DiskKind} kind */
  function line(kind) {
    const box = el('input', '')
    box.type = 'checkbox'
    box.id = `disk-${kind.kind}`
    box.checked = ticked(kind)
    box.disabled = !kind.things || busy || runs()
    box.addEventListener('change', () => {
      ticks.set(kind.kind, box.checked)
      draw()
    })
    const label = el('label', '', box, el('strong', '', kind.name), el('span', '', kind.things ? held([kind]) : 'nothing to delete'))
    return el(
      'li',
      '',
      label,
      ...(kind.things ? [behind(`disk-goes-${kind.kind}`, `What is deleted: ${kind.things}`, kind.goes.map((one) => [one.name, ` ${size(one.bytes)}`]))] : []),
      ...(kind.stays.length
        ? [behind(`disk-stays-${kind.kind}`, `What is kept: ${kind.stays.length}`, kind.stays.map((one) => [one.name, `: ${one.why}`]))]
        : []),
    )
  }

  async function free() {
    const kinds = chosen()
    busy = true
    note = ''
    draw()
    try {
      const answer = await press(kinds.map(({ mark }) => mark))
      if ('refused' in answer) note = `Nothing was deleted: ${answer.refused}`
    } catch {
      note = 'No answer came. It may be running already. Press “Look again” first.'
    }
    // The run may be further than its answer, or have begun without one.
    await reading.look()
    busy = false
    draw()
  }

  /** Has the disk measured anew, until the daemon has said so; the stream tells when that is done. */
  async function measure() {
    asks = true
    note = ''
    draw()
    try {
      const answer = await anew()
      if ('refused' in answer) note = `The disk is not measured: ${answer.refused}`
    } catch {
      note = 'No answer came. It may be measured already.'
    }
    await reading.look()
    asks = false
    draw()
  }

  /** @param {string} id @param {string} words @param {() => void} does @param {boolean} off */
  function act(id, words, does, off) {
    const made = button(words, does, id === 'free-disk')
    made.id = id
    made.disabled = off
    return made
  }

  const machine = docker(wish, act, () => draw())

  function drawn() {
    if (now === undefined) return [el('p', 'none quiet', 'Reading the disk…')]
    const measures = asks || !!now?.looking
    const again = act('look-again', measures ? 'Measuring…' : 'Look again', () => void measure(), busy || runs() || measures)
    const told = note ? [el('p', 'late', note)] : []
    if (now === null) return [el('p', 'none quiet', 'The disk can’t be read right now.'), el('p', 'buttons', again), ...told]
    const { looked_at, looking, failed, kinds, freeing, run, run_failed, docker_off, by_settings } = now
    const missed = failed && !looking ? [el('p', 'late', `The last measurement failed: ${failed}.`)] : []
    if (!looked_at) return looking ? [el('p', 'none quiet', 'Measuring the disk for the first time. That takes minutes.')] : [...(missed.length ? missed : [el('p', 'none quiet', 'Nobody has measured the disk yet.')]), el('p', 'buttons', again), ...told]
    const all = chosen()
    return [
      el('h2', '', `${size(now.free)} free`),
      el('p', 'quiet', `Measured ${moment(looked_at)}${looking ? '; a new measurement is running and takes minutes' : ''}. Only things we can build or download again are deleted, and nothing in use. The next build after that takes longer.`),
      ...missed,
      ...(freeing && run?.ended !== null ? [el('h3', '', `Deleting since ${moment(freeing)}`)] : []),
      ...(run && !(freeing && run.ended) ? ran(run, kinds, !!freeing) : []),
      ...(run_failed && !freeing ? [el('p', 'late', `The last clean-up failed: ${run_failed}.`)] : []),
      el('ul', '', ...kinds.map(line)),
      el('p', 'quiet', docker_off ? 'Docker gave no answer. We can’t tell what its containers use, so every folder is kept.' : by_settings ? 'Docker is off, so its images and the folders it may need are kept.' : 'Docker then gives its unused space back to the computer. Containers and volumes hold data and are always kept.'),
      ...(all.length ? [el('p', '', `One press deletes ${all.map((one) => `${one.name.toLowerCase()} (${one.things})`).join(', ')}.`)] : []),
      el('p', 'buttons', act('free-disk', runs() || busy ? 'It is running' : all.length ? `Delete these, frees ${held(all)}` : 'Choose something first', () => void free(), busy || runs() || !all.length), again),
      ...told,
    ]
  }

  /** Keeps the open lists and the focus over a new drawing. */
  function draw() {
    const open = new Set([...place.querySelectorAll('details[open]')].map(({ id }) => id))
    const focus = place.contains(document.activeElement) ? document.activeElement?.id : undefined
    place.replaceChildren(...drawn(), ...(now?.docker ? machine(now.docker) : []))
    for (const one of place.querySelectorAll('details')) one.open = open.has(one.id)
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true })
  }

  draw()
  return {
    /** @param {Parts} parts */
    update({ disk }) {
      if (disk === now) return
      now = disk
      if (!disk) note = ''
      draw()
    },
  }
}
