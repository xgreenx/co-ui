// What is loaded once for all who ask for it.

/**
 * Gives what `load` brings, asked for once: whoever asks while it comes waits with the first, and one that failed is asked
 * for again the next time. Safari gives a second `import()` of a script that waits while it loads the script before it has
 * run.
 * @template T @param {() => Promise<T>} load @returns {() => Promise<T>}
 */
export function once(load) {
  /** @type {Promise<T> | undefined} */
  let coming
  return () =>
    (coming ??= load().catch((failed) => {
      coming = undefined
      throw failed
    }))
}
