// The microphone beside a field: a press starts a recording, the next ends it, and the text the server heard joins the
// field's own, to be read and changed. Nothing is sent by itself.

import { el, once } from '../dom.js'
import { keeps } from '../fresh.js'
import { svg } from '../svg.js'

/** @import { Refused } from '../answers.js' */

/** The most sound one recording takes: ten minutes of 16-bit samples at 16 kHz. */
const MOST = 10 * 60 * 16_000 * 2
/** The sound as it was recorded: the server's program takes it unfiltered, at its own rate. */
const SOUND = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
const MIC = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'

/** The server gives the text 60 s after a recording's last piece; a longer wait hangs on a network that is gone. */
const SPEECH_MS = 75_000
/** Where the pass stays that goes with each press, as `source.js` keeps it. */
const PRESS = 'press'
/** What a recording whose text never came tells: what was said is gone, and the button listens again. */
const LOST = 'The text did not come, so what you said is lost: press Speak to say it again.'

/** A recording the server listens to, or why it does not. @typedef {{ recording: string } | Refused} Listening */
/** The text the server heard, empty where it heard no speech. @typedef {{ text: string } | Refused} Heard */

/**
 * A call about a recording, with the pass of a press; a sign-in that ended opens the door.
 * @param {string} path
 * @param {AbortSignal} signal
 * @param {ArrayBuffer} [body]
 */
async function speech(path, signal, body) {
  const answer = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream', 'press-pass': localStorage.getItem(PRESS) ?? '' },
    body,
    signal: AbortSignal.any([signal, AbortSignal.timeout(SPEECH_MS)]),
  })
  if (answer.status === 403) location.replace('/door.html')
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`)
  return answer
}

/** Starts a recording: the server starts what turns its sound into text. @param {AbortSignal} signal @returns {Promise<Listening>} */
const listen = async (signal) => (await speech('/speech', signal)).json()

/** One piece of a recording's sound. @param {string} recording @param {ArrayBuffer} piece @param {AbortSignal} signal */
const heard = async (recording, piece, signal) => void (await speech(`/speech/${recording}`, signal, piece))

/** Ends a recording and gives its text. @param {string} recording @param {AbortSignal} signal @returns {Promise<Heard>} */
const spoken = async (recording, signal) => (await speech(`/speech/${recording}/end`, signal)).json()

/** Drops a recording, its text unread. @param {string} recording */
function unheard(recording) {
  void fetch(`/speech/${recording}/stop`, { method: 'POST', headers: { 'press-pass': localStorage.getItem(PRESS) ?? '' }, keepalive: true }).catch(() => {})
}

/** One recording on its way: `end` is its second press. @typedef {{ end: () => void }} Recording */

/**
 * A button that speaks into `text`, telling in `told` what went wrong.
 * @param {HTMLTextAreaElement} text
 * @param {HTMLElement} told
 */
export function speak(text, told) {
  const button = el('button', 'button speak', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: MIC })))
  button.type = 'button'
  button.addEventListener('keydown', once)
  /** @type {Recording | undefined} */
  let on
  // A new page would end the recording, and the text with it.
  keeps(() => !!on)

  /** @param {'Speak' | 'Stop and write' | 'Writing\u2026'} now */
  function shows(now) {
    button.ariaLabel = button.title = now
    button.ariaPressed = `${now === 'Stop and write'}`
    button.disabled = now === 'Writing\u2026'
  }

  /** @param {string} words */
  function put(words) {
    if (!words) return void (told.textContent = 'No speech was heard.')
    const { selectionStart: from, selectionEnd: to, value } = text
    const before = from && !/\s$/.test(value.slice(0, from)) ? ' ' : ''
    text.setRangeText(before + words, from, to, 'end')
    text.dispatchEvent(new Event('input', { bubbles: true }))
    text.focus()
  }

  async function record() {
    told.textContent = ''
    /** @type {() => void} */
    let end = () => {}
    const pressed = new Promise((/** @type {(_: void) => void} */ came) => (end = came))
    on = { end: () => end() }
    shows('Stop and write')
    const stop = new AbortController()
    const { signal } = stop
    const started = listen(signal)
    /** @type {MediaStream | undefined} */
    let stream
    // Made within the press, which lets the sound run; after an await Safari keeps it suspended.
    const context = new AudioContext({ sampleRate: 16_000 })
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: SOUND })
      await context.audioWorklet.addModule(new URL('pieces.js', import.meta.url))
      const pieces = new AudioWorkletNode(context, 'pieces')
      context.createMediaStreamSource(stream).connect(pieces)
      // The sound thread runs a node only while an output draws on it; this one gives silence.
      pieces.connect(context.destination)
      await context.resume()
      const listening = await started
      if ('refused' in listening) throw new Error(listening.refused)
      const { recording } = listening
      let sent = Promise.resolve()
      let bytes = 0
      /** @type {() => void} */
      let last = () => {}
      const done = new Promise((/** @type {(_: void) => void} */ came) => (last = came))
      pieces.port.onmessage = ({ data }) => {
        if (data === 'done') return last()
        bytes += data.byteLength
        // Past the most the server takes, the recording ends as if pressed.
        if (bytes > MOST) return end()
        sent = sent.then(() => heard(recording, data, signal))
      }
      await pressed
      shows('Writing\u2026')
      pieces.port.postMessage('end')
      await done
      await sent
      const answer = await spoken(recording, signal)
      if ('refused' in answer) throw new Error(answer.refused)
      put(answer.text)
    } catch (error) {
      stop.abort()
      void started.then((listening) => 'recording' in listening && unheard(listening.recording), () => {})
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      told.textContent = denied ? 'The microphone is not allowed on this page.' : LOST
    } finally {
      for (const track of stream?.getTracks() ?? []) track.stop()
      void context.close()
      on = undefined
      shows('Speak')
    }
  }

  button.addEventListener('click', () => (on ? on.end() : void record()))
  shows('Speak')
  return button
}
