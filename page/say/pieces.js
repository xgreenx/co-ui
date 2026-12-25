// The microphone's sound as pieces of 16-bit samples, each a second long at most, for the server: one runs in the
// browser's sound thread, where `speak.js` loads it.

/** The samples of a whole piece: a second at 16 kHz, 32,000 bytes. */
const PIECE = 16_000

class Pieces extends AudioWorkletProcessor {
  constructor() {
    super()
    this.piece = new Int16Array(PIECE)
    this.at = 0
    this.ended = false
    // `sounds` says once that the microphone gives sound: at its first sample that is not silence.
    this.heard = false
    // `end` asks for the last piece, then `done` says no more come.
    this.port.onmessage = () => {
      this.send()
      this.ended = true
      this.port.postMessage('done')
    }
  }

  send() {
    if (!this.at) return
    const piece = this.piece.slice(0, this.at).buffer
    this.port.postMessage(piece, [piece])
    this.at = 0
  }

  /** @param {Float32Array[][]} inputs */
  process([input]) {
    if (this.ended) return false
    for (const sample of input?.[0] ?? []) {
      if (!this.heard && sample !== 0) {
        this.heard = true
        this.port.postMessage('sounds')
      }
      this.piece[this.at++] = Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff)
      if (this.at === PIECE) this.send()
    }
    return true
  }
}

registerProcessor('pieces', Pieces)
