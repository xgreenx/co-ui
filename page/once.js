// What is loaded once for all who ask for it.

/**
 * Gives what `load` brings, asked for once: whoever asks while it comes waits with the first, and one that failed is asked
 * for again the next time. A script that failed as it ran, as one whose own style did not come, fails again until the page is
 * loaded anew. Safari gives a second `import()` of a script that waits while it loads the script before it has run.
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
