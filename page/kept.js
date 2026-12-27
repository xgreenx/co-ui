// What this browser keeps between visits, as JSON. A store that is full or closed keeps nothing: what was put there holds
// until the page is closed, and what can't be read counts as nothing kept.

/** The value kept under `key`; `null` where none, or none that reads, is kept. @param {string} key @returns {unknown} */
export function stored(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Keeps `value` under `key`. @param {string} key @param {unknown} value */
export function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // It holds until the page is closed.
  }
}

/** Keeps nothing under `key` any more. @param {string} key */
export function forget(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // A closed store keeps nothing anyway.
  }
}
