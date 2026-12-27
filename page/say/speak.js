// The microphone beside a field: a press starts a recording, the next ends it, and the text the server heard joins the
// field's own, to be read and changed. Nothing is sent by itself.

import { el, once, plainButton } from '../dom.js'
import { keeps } from '../fresh.js'
import { svg } from '../svg.js'

/** @import { Refused } from '../answers.js' */

/** The most sound one recording takes: ten minutes of 16-bit samples at 16 kHz. */
const MOST = 10 * 60 * 16_000 * 2
/** The sound as it was recorded: the server's program takes it unfiltered, at its own rate. */
const SOUND = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
const MIC = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'
/** The picture while it listens: a press ends it. */
const STOP = 'M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z'
/** The bytes of a second of sound. */
const SECOND = 16_000 * 2

/**
 * The server waits five minutes for a recording's text (`WRITING` in co's `crates/co-web/src/speech.rs`); this waits
 * fifteen seconds more, so the server's answer comes first, and a network that is gone ends the wait.
 */
const SPEECH_MS = 315_000
/** Where the pass stays that goes with each press, as `source.js` keeps it. */
const PRESS = 'press'
/** What a recording whose text never came tells where nothing was recorded, before the server's reason. */
const NONE = 'The text did not come'
/** What it tells where the page keeps its sound: the next press sends it again. */
const AGAIN = 'The text did not come: press Send again, and what you said goes once more.'
/** What it tells where a piece of the sound was lost on the way, so the text ends early. */
const CUT = 'A piece of what you said was lost on the way, so the text may end early: press Send again, and the whole goes once more.'

/** What it tells where the device has no microphone the browser can use. */
const NO_MIC = 'This device has no microphone.'
/** What it tells where another program holds the microphone. */
const HELD = 'Another program holds the microphone.'

/** What it tells once a newer recording took the room of its sound. */
const GONE = 'The sound of an earlier recording made room for a newer one.'

/** A sound kept to send again, and what lets it go. @typedef {{ bytes: number, go: () => void }} Kept */
/** Those of every field and draft of the page, the oldest first: together no more than one recording takes. @type {Set<Kept>} */
const sounds = new Set()

/** What it tells while the browser asks whether the page may use the microphone. */
const ASKS = 'The browser asks whether this page may use the microphone: answer it there, or press again to stop.'

/** Why the server gave no text, in its own words. */
class Declined extends Error {}
/** The second press came while the browser still asked for the microphone. */
class Unasked extends Error {}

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
 * Turns the microphone off and lets its sound thread go; a second call does nothing.
 * @param {MediaStream | undefined} stream
 * @param {AudioContext | undefined} context
 */
function hushed(stream, context) {
  for (const track of stream?.getTracks() ?? []) track.stop()
  if (context && context.state !== 'closed') void context.close()
}

/**
 * A button that speaks into `text`, telling in `told` what went wrong.
 * @param {HTMLTextAreaElement} text
 * @param {HTMLElement} told
 * @param {() => boolean} [counts] whether what stands in the field can still be sent
 */
export function speak(text, told, counts = () => true) {
  const picture = svg('path', { d: MIC })
  // The seconds it listened, then "Writing…"; read out by the button's name, so hidden from a reader.
  const time = el('span', 'speak-time')
  // One text node, changed only when its words do: Safari sends no click where the text under the finger is replaced
  // between press and release.
  const said = time.appendChild(document.createTextNode(''))
  /** @param {string} words */
  const tell = (words) => void (said.data !== words && (said.data = words))
  time.ariaHidden = 'true'
  const button = el('button', 'button speak', svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, picture), time)
  button.type = 'button'
  // Its words change while he speaks, and it answers no question.
  button.dataset.opens = ''
  button.addEventListener('keydown', once)
  /** @type {Recording | undefined} */
  let on

  /** The sound of the last recording whose text did not come whole: the next press sends it again. @type {ArrayBuffer[]} */
  let kept = []
  /** @type {Kept} */
  const own = {
    bytes: 0,
    go() {
      forget()
      told.textContent = GONE
      shows('Speak')
    },
  }
  function forget() {
    kept = []
    sounds.delete(own)
  }
  /** The text that came of a part of the kept sound: the whole one takes its place. */
  let part = ''
  const drop = plainButton('button', () => {
    forget()
    told.textContent = ''
    shows('Speak')
  }, 'Drop it')
  // The kept sound lives as long as its "Drop it" stands in the field: a field cleared takes both. A closed card takes
  // the field out of the page with both in it, as a draft.
  const offered = () => drop.parentNode === told
  new MutationObserver(() => {
    if (kept.length > 0 && !offered()) {
      forget()
      shows('Speak')
    }
  }).observe(told, { childList: true })
  // A new page would end the recording, and the text with it, or drop the sound kept to send again.
  keeps(() => !!on || (kept.length > 0 && offered() && counts()))
  // A button whose card closed or was swiped on has no size left, and ends its recording as if pressed: the text goes
  // into the field. Scrolled out of the window, it keeps its size and records on.
  new ResizeObserver(([seen]) => {
    const { width, height } = seen?.contentRect ?? { width: 1, height: 1 }
    if (width === 0 && height === 0) on?.end()
  }).observe(button)

  /** @param {'Speak' | 'Stop and write' | 'Writing\u2026' | 'Send again'} now */
  function shows(now) {
    button.ariaLabel = button.title = now
    button.ariaPressed = `${now === 'Stop and write'}`
    button.disabled = now === 'Writing\u2026'
    if (now !== 'Stop and write') hears(false)
    tell(now === 'Writing\u2026' ? now : '')
  }

  /**
   * Whether the microphone gives sound: the button then shows the stop, glows and counts the seconds.
   * @param {boolean} yes @param {number} [bytes] the sound recorded so far
   */
  function hears(yes, bytes = 0) {
    button.classList.toggle('hears', yes)
    picture.setAttribute('d', yes ? STOP : MIC)
    if (yes) clock(bytes)
  }

  /** Shows how long it listened, from the bytes of sound that came. @param {number} bytes */
  function clock(bytes) {
    const seconds = Math.floor(bytes / SECOND)
    tell(`${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, '0')}`)
  }

  /** @param {string} words */
  function put(words) {
    if (!words) return void (told.textContent = 'No speech was heard.')
    const at = part ? text.value.indexOf(part) : -1
    // A part that he changed, or that stands there twice, stays: the whole text then joins at the cursor.
    if (at >= 0 && at === text.value.lastIndexOf(part)) text.setSelectionRange(at, at + part.length)
    part = ''
    const { selectionStart: from, selectionEnd: to, value } = text
    const before = from && !/\s$/.test(value.slice(0, from)) ? ' ' : ''
    text.setRangeText(before + words, from, to, 'end')
    text.dispatchEvent(new Event('input', { bubbles: true }))
    // He may be writing somewhere else by the time that the words come.
    if (document.activeElement === document.body || text.form?.contains(document.activeElement)) text.focus()
  }

  /**
   * The text of `recording` once a call about it failed: asked once more, since a server that closed the sound itself
   * still holds it; the recording is dropped only where none comes.
   * @param {string} recording
   */
  async function rescued(recording) {
    const answer = await spoken(recording, new AbortController().signal).catch(() => undefined)
    if (answer && 'text' in answer) return answer.text
    unheard(recording)
    return undefined
  }

  async function record() {
    told.textContent = ''
    const sound = kept
    forget()
    const again = sound.length > 0
    if (!again) part = ''
    /** @type {() => void} */
    let end = () => {}
    const pressed = again ? Promise.resolve() : new Promise((/** @type {(_: void) => void} */ came) => (end = came))
    on = { end: () => end() }
    shows(again ? 'Writing\u2026' : 'Stop and write')
    const stop = new AbortController()
    const { signal } = stop
    const started = listen(signal)
    /** @type {MediaStream | undefined} */
    let stream
    // Made within the press, which lets the sound run; after an await Safari keeps it suspended.
    const context = again ? undefined : new AudioContext({ sampleRate: 16_000 })
    let recording = ''
    // Whether a piece of the sound did not reach the server.
    let lost = false
    /** Holds the sound for the next press, and says `why`. @param {string} why */
    const keep = (why) => {
      kept = sound
      told.replaceChildren(why, ' ', drop)
      own.bytes = sound.reduce((all, piece) => all + piece.byteLength, 0)
      sounds.add(own)
      const all = () => [...sounds].reduce((sum, { bytes }) => sum + bytes, 0)
      for (const old of sounds) if (all() > MOST) old.go()
    }
    try {
      /** @type {AudioWorkletNode | undefined} */
      let pieces
      if (context) {
        const asking = navigator.mediaDevices.getUserMedia({ audio: SOUND })
        // A microphone given after the press that ended the wait goes off at once. The press decides: this runs before
        // the race below hands the microphone over.
        let unasked = false
        void asking.then((late) => unasked && hushed(late, undefined), () => {})
        // The browser's state may come after the wait ended, which it then leaves unsaid.
        let waits = true
        void navigator.permissions?.query({ name: /** @type {PermissionName} */ ('microphone') }).then(
          (mic) => waits && mic.state === 'prompt' && (told.textContent = ASKS),
          () => {},
        )
        stream = await Promise.race([
          asking,
          pressed.then(() => {
            unasked = true
            throw new Unasked()
          }),
        ]).finally(() => (waits = false))
        if (told.textContent === ASKS) told.textContent = ''
        await context.audioWorklet.addModule(new URL('pieces.js', import.meta.url))
        pieces = new AudioWorkletNode(context, 'pieces')
        context.createMediaStreamSource(stream).connect(pieces)
        // The sound thread runs a node only while an output draws on it; this one gives silence.
        pieces.connect(context.destination)
        await context.resume()
      }
      const listening = await started
      if ('refused' in listening) throw new Declined(listening.refused)
      recording = listening.recording
      let sent = Promise.resolve()
      /** @param {ArrayBuffer} piece */
      const send = (piece) => {
        sent = sent.then(() => heard(recording, piece, signal))
        // A piece the server refuses ends the recording as if pressed.
        sent.catch(() => {
          lost = true
          end()
        })
      }
      sound.forEach(send)
      if (pieces) {
        let bytes = 0
        /** @type {() => void} */
        let last = () => {}
        const done = new Promise((/** @type {(_: void) => void} */ came) => (last = came))
        pieces.port.onmessage = ({ data }) => {
          if (data === 'done') return last()
          // A first sound told after the second press finds it writing, and leaves it so.
          if (data === 'sounds') return void (button.disabled || hears(true, bytes))
          bytes += data.byteLength
          if (button.classList.contains('hears')) clock(bytes)
          // Past the most the server takes, the recording ends as if pressed.
          if (bytes > MOST) return end()
          sound.push(data)
          send(data)
        }
        await pressed
        shows('Writing\u2026')
        pieces.port.postMessage('end')
        await done
        // The microphone is off while the server writes.
        hushed(stream, context)
      }
      await sent
      const answer = await spoken(recording, signal)
      if ('refused' in answer) throw new Declined(answer.refused)
      put(answer.text)
    } catch (error) {
      stop.abort()
      const refused = error instanceof DOMException ? error.name : ''
      // A start that the server took after the failure is dropped there.
      if (!recording) void started.then((listening) => 'recording' in listening && unheard(listening.recording), () => {})
      const text = recording ? await rescued(recording) : undefined
      if (text !== undefined) {
        // Of two texts that both lost a piece, the longer one stays.
        const longer = text.length > part.length
        if (!lost || longer) put(text)
        if (lost) {
          if (longer) part = text
          keep(CUT)
        }
      } else if (refused === 'NotAllowedError') told.textContent = 'The microphone is not allowed on this page.'
      else if (refused === 'NotFoundError' || refused === 'OverconstrainedError') told.textContent = NO_MIC
      else if (refused === 'NotReadableError') told.textContent = HELD
      else if (error instanceof Unasked) told.textContent = ''
      else if (sound.length > 0) keep(AGAIN)
      else told.textContent = error instanceof Declined ? `${NONE}: ${error.message}` : `${NONE}.`
    } finally {
      hushed(stream, context)
      on = undefined
      shows(kept.length > 0 ? 'Send again' : 'Speak')
    }
  }

  button.addEventListener('click', () => {
    if (kept.length > 0 && !offered()) forget()
    on ? on.end() : void record()
  })
  shows('Speak')
  return button
}
