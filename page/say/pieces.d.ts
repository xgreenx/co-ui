// What the browser's sound thread gives `pieces.js`, which TypeScript's own types leave out.

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}

declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void
