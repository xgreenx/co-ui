/** The lists of the orbits. */
export function lists() {
  const orbits = [...ORBITS, null].map((orbit) => {
    const count = el('span', 'quiet')
    const list = el('ul', '')
    const heading = el('span', '')
    const section = el('section', '', el('h2', '', heading, ' ', count), list)
    return { orbit, heading, count, list, section }
  })
  const list = el('div', 'orbits', ...orbits.map(({ section }) => section))
  const said = el('div', '')
  said.ariaLive = 'polite'
  const undo = plainButton('button', () => {
    const move = last
    if (move?.again) return go(move, move.again)
    if (!move?.said) return
    const { moving: { id, to }, name, from, said: word } = move
    start(id, name, to, from, { says: 'undo', word })
  }, 'Undo')

  /**
   * Shows the task on its new orbit and sends the word that puts it there.
   * @param {string} id @param {string} name @param {Orbit | null} from @param {Orbit | null} to @param {Word} word
   */
}
