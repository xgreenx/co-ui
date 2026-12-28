// What is loaded once for all who ask for it.

/**
 * Gives what `load` brings, asked for once: whoever asks while it comes waits with the first, and one that failed is asked
 * for again the next time.
 * @template T @param {() => Promise<T>} load @returns {() => Promise<T>}
 */
export function loadOnce(load) {
  /** @type {Promise<T> | undefined} */
  let coming
  return () =>
    (coming ??= load().catch((failed) => {
      coming = undefined
      throw failed
    }))
}
