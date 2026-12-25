// At `#pace`: a button that flies into the task with the most pieces and writes how the pictures came, for this screen
// alone: pictures over 50 ms and the longest, the press to the first picture inside, the press to every planet drawn.

const LATE_MS = 50
const WAIT_MS = 30_000

/** @param {() => { id: string, filled?: { all: number } | null }[]} tasks the tasks as the page read them */
export function measure(tasks) {
  const box = document.createElement('div')
  Object.assign(box.style, { position: 'fixed', left: '12px', bottom: '12px', zIndex: '50', font: '13px ui-monospace, monospace', color: '#e8edf2', background: '#0b1018e6', padding: '8px 10px', borderRadius: '6px' })
  const button = document.createElement('button')
  button.textContent = 'Measure'
  button.id = 'pace'
  const lines = document.createElement('pre')
  lines.style.margin = '6px 0 0'
  box.append(button, lines)
  document.body.append(box)
  let visit = 0

  button.addEventListener('click', async () => {
    button.disabled = true
    try {
      const biggest = tasks().reduce((most, one) => ((one.filled?.all ?? 0) > (most?.filled?.all ?? 0) ? one : most), tasks()[0])
      const find = () => biggest && document.querySelector(`.space-title[data-task="${biggest.id}"]`)
      // From inside a task, back out to the whole first.
      if (!find() && visit) {
        history.back()
        await new Promise((done) => setTimeout(done, 3000))
      }
      const title = find()
      if (!(title instanceof HTMLElement)) {
        lines.textContent += 'no task to fly into\n'
        return
      }
      lines.textContent += `${++visit}. ${await into(title)}\n`
    } finally {
      button.disabled = false
    }
  })
}

/** Presses `title` and watches every picture until all planets are drawn. @param {HTMLElement} title */
function into(title) {
  const canvas = document.querySelector('#shape canvas')
  return new Promise((done) => {
    /** @type {number[]} */
    const late = []
    let busy = false
    let first = 0
    const press = performance.now()
    let last = press
    const frame = (/** @type {number} */ now) => {
      const at = performance.now()
      if (at - last > LATE_MS) late.push(at - last)
      last = at
      first ||= at
      if (canvas?.ariaBusy === 'true') busy = true
      // A second visit finds its planets painted already: then nothing is busy at all.
      const drawn = canvas?.ariaBusy !== 'true' && (busy || at - first > 500)
      if (!drawn && at - press < WAIT_MS) return void requestAnimationFrame(frame)
      const all = drawn ? `${Math.round(at - press)} ms` : `over ${WAIT_MS / 1000} s`
      done(`${late.length} pictures over ${LATE_MS} ms, the longest ${Math.round(Math.max(0, ...late))} ms; first picture ${Math.round(first - press)} ms; every planet ${all}`)
    }
    title.click()
    requestAnimationFrame(frame)
  })
}
