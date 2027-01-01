// Where the members are in the space, reckoned without a page.

import { expect, test } from '@playwright/test'
import type { Act, Parts, Standing } from '../page/answers.js'
import { crowd as flown, hides } from '../page/space/crowd.js'
import { far as lights } from '../page/space/look/far.js'
import { members, SEEN } from '../page/space/members.js'
import { LASTS, trails } from '../page/space/trails.js'
import { Group, type Mesh, PerspectiveCamera, type Points, Vector3 } from '../page/three/three.js'

const NOW = Date.parse('2026-05-04T10:00:00Z')
const planets = new Map([['T-0001', { x: 300, y: 0, z: 0 }], ['T-0002', { x: -300, y: 0, z: 0 }]])
const spot = (task: string | null) => {
  const at = task === null ? { x: 0, y: 0, z: 0 } : planets.get(task)
  return at && { at, radius: task === null ? 90 : 10 }
}
const stands = (name: string, task: string | null, more: Partial<Standing> = {}): Standing =>
  ({ name, role: 'gardener', state: 'work', task, to: null, meets: null, ...more })
const fly = (who: string, task: string, seconds = 0): Act =>
  ({ id: `${who} ${task} ${seconds}`, at: new Date(NOW - seconds * 1000).toISOString(), act: 'fly', who, task })

function crowd(...standings: Standing[]) {
  const all = members(spot)
  all.stand(standings)
  all.play([], NOW)
  return all
}
/** Who is where after some seconds, at 20 pictures each. */
function after(all: ReturnType<typeof members>, seconds: number) {
  let shown = all.step(0)
  for (let i = 0; i < seconds * 20; i++) shown = all.step(1 / 20)
  return Object.fromEntries(shown.map((one) => [one.name, one]))
}
const far = (one: { at: { x: number, z: number } }, task: string) => {
  const { x, z } = planets.get(task)!
  return Math.hypot(one.at.x - x, one.at.z - z)
}

/** How wide the sun's ring is; it leans, so it is measured from above. */
const SUNS = 90 * 2.2
const wide = ({ x, z }: { x: number, z: number }) => Math.hypot(x, z)

/** The longest wait for the right moment and the longest flight, seconds. */
const LANDED = 40

test('each is by its task from the first picture, and by the sun without one', () => {
  const { Ada, Bo, Cy } = after(crowd(stands('Ada', 'T-0001'), stands('Bo', null), stands('Cy', 'T-0009')), 0)
  expect(far(Ada!, 'T-0001')).toBeLessThan(30)
  for (const one of [Bo!, Cy!]) expect(wide(one.at)).toBeCloseTo(SUNS, 3)
})

// Break: leave `send` out of `step`.
test('a member flies to its new task, and circles it', () => {
  const all = crowd(stands('Ada', 'T-0001'))
  all.stand([stands('Ada', 'T-0002')])
  const states = new Set<string>()
  for (let i = 0; i < LANDED * 20; i++) states.add(all.step(1 / 20)[0]!.state)
  expect([...states].sort()).toEqual(['way', 'work'])
  const { at } = after(all, 0).Ada!
  const later = after(all, 10).Ada!
  expect(far(later, 'T-0002')).toBeLessThan(30)
  expect(Math.hypot(later.at.x - at.x, later.at.z - at.z)).toBeGreaterThan(15)
})

// Break: let `play` set `visit` for a flight.
test('nothing but another task sends a member off, only the past does while it is played', () => {
  const all = crowd(stands('Ada', 'T-0001'))
  all.play([fly('Ada', 'T-0002')], NOW)
  for (let i = 0; i < LANDED * 20; i++) expect(all.step(1 / 20)[0]!.state).toBe('work')
  all.again([fly('Ada', 'T-0002')])
  const seen = new Set<string>()
  for (let i = 0; i < 2 * LANDED * 20; i++) {
    const [one] = all.step(1 / 20)
    if (one!.state === 'work' && far(one!, 'T-0002') < 30) seen.add('there')
  }
  expect([...seen]).toEqual(['there'])
  expect(far(after(all, 0).Ada!, 'T-0001')).toBeLessThan(30)
})

// Break: let `goal` answer the task of one at rest.
test('who stops working stays for a short rest, and then flies to the sun', () => {
  const all = crowd(stands('Ada', 'T-0001'))
  all.stand([stands('Ada', 'T-0001', { state: 'rest' })])
  expect(far(after(all, 110).Ada!, 'T-0001')).toBeLessThan(30)
  const { at } = after(all, 10 + LANDED).Ada!
  expect(wide(at)).toBeCloseTo(SUNS, 3)
})

// Breaks: send who waits to the sun; let its question to the owner draw it there; seat who can't work on the sun's ring; or
// let that row go round.
test('who waits stays at its planet, who is free is by the sun, and who can’t work stands still over it', () => {
  const waits = stands('Ada', 'T-0001', { state: 'wait', to: undefined, stays: true })
  const all = crowd(waits, stands('Bo', null, { state: 'rest' }), stands('Cy', 'T-0002'), stands('Di', null, { state: 'unable' }))
  all.stand([waits, stands('Bo', null, { state: 'rest' }), stands('Cy', null, { state: 'unable' }), stands('Di', null, { state: 'unable' })])
  const { Ada, Bo, Cy, Di } = after(all, 200)
  expect([Ada!.place, Ada!.close]).toEqual(['T-0001', 0])
  expect(far(Ada!, 'T-0001')).toBeLessThan(30)
  expect(wide(Bo!.at)).toBeCloseTo(SUNS, 3)
  for (const one of [Cy!, Di!]) expect(one.at.y).toBeGreaterThan(200)
  expect(Math.hypot(Cy!.at.x - Di!.at.x, Cy!.at.z - Di!.at.z)).toBeGreaterThan(30)
  const later = after(all, 5)
  expect(later.Cy!.at).toEqual(Cy!.at)
  expect(later.Bo!.at).not.toEqual(Bo!.at)
  all.stand([stands('Cy', 'T-0002')])
  expect(far(after(all, LANDED).Cy!, 'T-0002')).toBeLessThan(30)
})

test('six fly at once, and the others follow', () => {
  const names = Array.from({ length: 9 }, (_, i) => `M${i}`)
  const all = crowd(...names.map((name) => stands(name, 'T-0001')))
  all.stand(names.map((name) => stands(name, 'T-0002')))
  let most = 0
  for (let i = 0; i < 2 * LANDED * 20; i++) most = Math.max(most, all.step(1 / 20).filter((one) => one.state === 'way').length)
  expect(most).toBeGreaterThan(1)
  expect(most).toBeLessThanOrEqual(6)
  for (const one of Object.values(after(all, 0))) expect(far(one, 'T-0002')).toBeLessThan(30)
})

// Break: give all at one planet the same seat.
test('those at one planet keep apart', () => {
  const shown = Object.values(after(crowd(...Array.from({ length: 5 }, (_, i) => stands(`M${i}`, 'T-0001'))), 3))
  for (const [i, a] of shown.entries())
    for (const b of shown.slice(i + 1)) expect(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y, a.at.z - b.at.z)).toBeGreaterThan(5)
})

// Break: answer `{ waits: 0, takes }` from `aligned`, or give the flight a pace of its own at its ends.
test('a member leaves and lands without a sharp bend or a jump', () => {
  for (let seat = 0; seat < 8; seat++) {
    const names = Array.from({ length: seat + 1 }, (_, i) => `M${i}`)
    const all = crowd(...names.map((name) => stands(name, 'T-0001')))
    all.stand(names.map((name, i) => stands(name, i === seat ? 'T-0002' : 'T-0001')))
    let was: { x: number, y: number, z: number } | undefined
    let way: Vector3 | undefined
    let bend = 0
    for (let i = 0; i < LANDED * 20; i++) {
      const { at } = all.step(1 / 20)[seat]!
      if (was) {
        const next = new Vector3(at.x - was.x, at.y - was.y, at.z - was.z)
        expect(next.length()).toBeLessThan(15)
        if (way) bend = Math.max(bend, next.angleTo(way))
        way = next
      }
      was = { ...at }
    }
    expect(bend).toBeLessThan(0.1)
  }
})

test('one whose planet goes flies on from where it was', () => {
  const own = new Map(planets)
  const all = members((task) => (task && !own.has(task) ? undefined : spot(task)))
  all.stand([stands('Ada', 'T-0001')])
  all.play([], NOW)
  const { at } = after(all, 8).Ada!
  own.delete('T-0001')
  const [next] = all.step(1 / 20)
  expect(Math.hypot(next!.at.x - at.x, next!.at.z - at.z)).toBeLessThan(10)
  const home = after(all, LANDED).Ada!.at
  expect(wide(home)).toBeCloseTo(SUNS, 3)
})

// Break: cut the lights to 256 in `frame` of `far.js`.
test('of 300 pieces far away the last has a light too, as large as it was asked for', () => {
  const all = lights()
  const pieces = Array.from({ length: 300 }, (_, i) => ({ at: { x: i, y: 0, z: 0 }, px: 1, tone: '#ffffff', light: 1, least: i === 299 ? SEEN : undefined }))
  all.frame(pieces, new PerspectiveCamera(), 750, 0)
  const { geometry } = all.object as Points
  expect(geometry.drawRange.count).toBe(300)
  expect(geometry.getAttribute('position').getX(299)).toBe(299)
  expect(geometry.getAttribute('size').getX(299)).toBe(SEEN)
  expect(geometry.getAttribute('size').getX(0)).toBeLessThan(SEEN)
  all.close()
})

// Breaks: give `least` 32 px for each planet; or leave those at rest out of `visited`.
test('for a whole round from far away, each member, at work or at rest, flies close round a planet that is drawn', () => {
  const HEIGHT = 750
  const eye = new PerspectiveCamera(40, 1.6, 1, 1e6)
  eye.position.set(0, 6000, 12_000)
  eye.lookAt(0, 0, 0)
  eye.updateMatrixWorld()
  const pixel = (at: { x: number, y: number, z: number }) => {
    const { x, y } = new Vector3(at.x, at.y, at.z).project(eye)
    return { x: (x * HEIGHT * eye.aspect) / 2, y: (y * HEIGHT) / 2 }
  }
  const close = () => {}
  const all = flown(
    { object: new Group(), frame: (fliers) => fliers.map(() => 0), close },
    { object: new Group(), lasts: 1, frame: close, close },
    spot,
  )
  all.object.visible = true
  const row = (id: string, owner: string) => ({ id, rows: [{ id: 'Beds', owners: [owner] }] })
  const tasks = { tasks: [row('T-0001', 'Ada'), row('T-0002', 'Bo')] }
  const staff = (bo: string) => ({ members: { members: [{ name: 'Ada', role: null, state: 'working' }, { name: 'Bo', role: null, state: bo }] }, tasks }) as unknown as Parts
  all.update(staff('working'))
  all.frame(1 / 20, false, [], eye, HEIGHT, 0)
  // Who has just ended a turn stays at its planet for a while.
  all.update(staff('idle'))
  for (let i = 0; i < 60 * 20; i++) {
    const { drawn } = all.frame(1 / 20, false, [], eye, HEIGHT, i / 20)
    expect(drawn.map(({ rests }) => rests)).toEqual([false, true])
    expect([...all.visited()].sort()).toEqual(['T-0001', 'T-0002'])
    for (const { at, place } of drawn) {
      const [one, body] = [pixel(at), pixel(planets.get(place!)!)]
      expect(Math.hypot(one.x - body.x, one.y - body.y)).toBeLessThan(4 * SEEN)
    }
  }
  all.close()
})

// Breaks: hold those whose planet is gone to `AT_ONCE`; or let them wait for the right moment.
test('nobody goes on round a planet that is gone, however many were there', () => {
  const own = new Map(planets)
  const all = members((task) => (task && !own.has(task) ? undefined : spot(task)))
  all.stand(Array.from({ length: 9 }, (_, i) => stands(`Ada ${i}`, 'T-0001')))
  all.play([], NOW)
  after(all, 8)
  own.delete('T-0001')
  expect(all.step(1 / 20).filter(({ state }) => state !== 'way')).toHaveLength(9)
  expect(all.step(1 / 20).filter(({ state }) => state !== 'way')).toEqual([])
})

// Break: leave `all.clear()` out of `stand`: all fly from where their planets stood in the other system.
test('in another system each is at its piece from the first picture', () => {
  const pieces = new Map([['T-0001/Beds', { x: 0, y: 0, z: 200 }]])
  let inside = false
  const all = members((task) => {
    const at = task === null ? { x: 0, y: 0, z: 0 } : (inside ? pieces : planets).get(task)
    return at && { at, radius: task === null ? 90 : 10 }
  })
  const staff = Array.from({ length: 9 }, (_, i) => `Ada ${i}`)
  all.stand(staff.map((name) => stands(name, 'T-0001')))
  after(all, 5)
  inside = true
  all.stand(staff.map((name) => stands(name, 'T-0001/Beds')), 'T-0001')
  for (const { at, state } of all.step(1 / 20)) {
    expect(state).toBe('work')
    expect(Math.hypot(at.x, at.z - 200)).toBeLessThan(30)
  }
})

// Break: leave `close` out of `hover`, or out of the flight.
test('who asks the owner comes closer to the sun, and leaves from there', () => {
  const all = crowd(stands('Bo', null, { state: 'wait' }))
  const { at } = after(all, 5).Bo!
  expect(wide(at)).toBeCloseTo(SUNS * 0.7, 3)
  all.stand([stands('Bo', 'T-0001')])
  const [next] = all.step(1 / 20)
  expect(Math.hypot(next!.at.x - at.x, next!.at.y - at.y, next!.at.z - at.z)).toBeLessThan(5)
})

test('who waits looks at the one it waits for, and who speaks to the owner at the sun', () => {
  const all = crowd(stands('Ada', 'T-0001', { state: 'wait', to: 'Bo' }), stands('Bo', 'T-0002'))
  all.play([{ id: 'say', at: new Date(NOW).toISOString(), act: 'say', from: 'Bo', to: [null], what: 'ask', task: null }], NOW)
  const { Ada, Bo } = after(all, 0.1)
  const vector = ({ x, y, z }: { x: number, y: number, z: number }) => new Vector3(x, y, z)
  expect(vector(Bo!.at).sub(vector(Ada!.at)).angleTo(vector(Ada!.to))).toBeLessThan(0.01)
  expect(Bo!.state).toBe('ask')
  expect(Bo!.to.x).toBeGreaterThan(250)
  expect(after(all, 5).Bo!.state).toBe('work')
})

test('without motion each is at its place at once', () => {
  const all = crowd(stands('Ada', 'T-0001'))
  all.step(0, true)
  all.stand([stands('Ada', 'T-0002')])
  const [ada] = all.step(0, true)
  expect(ada.state).toBe('work')
  expect(far(ada, 'T-0002')).toBeLessThan(30)
})

test('a planet hides who is behind it, not who is before or beside it', () => {
  const eye = new Vector3(0, 0, 100)
  const ball = { at: { x: 0, y: 0, z: 0 }, radius: 10 }
  const hidden = [{ x: 0, y: 5, z: -20 }, { x: 0, y: 0, z: 20 }, { x: 15, y: 0, z: -20 }].map((at) => hides(ball, at, eye))
  expect(hidden).toEqual([true, false, false])
})

// Breaks: leave those at rest out of what `trails` gets; draw them from where they are now; leave out `gap`; wait for the
// next step to lay the first place after a rest.
test('a trail fades where it was laid once its member rests, and the way at rest is never drawn', () => {
  const lines = trails()
  const { geometry } = lines.object
  let second = 0
  /** Flies on for some seconds, a unit in each, and answers each piece of the ribbon that has light: from where to where. */
  const seen = (seconds: number, rests: boolean) => {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      second += 0.1
      const flier = { name: 'Ada', role: null, at: { x: second, y: 0, z: 0 }, to: { x: 1, y: 0, z: 0 }, place: null, close: 0, held: 0, state: 'work' as const }
      lines.frame([{ ...flier, colour: '#ffffff', rests }], () => undefined, new PerspectiveCamera(), 900, second)
    }
    const [position, left] = [geometry.getAttribute('position'), geometry.getAttribute('left')]
    const drawn = Array.from({ length: geometry.drawRange.count / 6 }, (_, i) => i * 2)
    return drawn.flatMap((k) => (left.getX(k) + left.getX(k + 2) > 0 ? [[position.getX(k), position.getX(k + 2)]] : []))
  }
  expect(Math.max(...seen(5, false).flat())).toBeCloseTo(5, 3)
  const rested = seen(3.1, true)
  expect(rested.length).toBeGreaterThan(20)
  expect(Math.max(...rested.flat())).toBeLessThanOrEqual(5.001)
  // From the first picture on, half a step before the next place is due.
  const longest = (pieces: number[][]) => Math.max(...pieces.map(([from, to]) => Math.abs(from! - to!)))
  expect(longest(seen(0.1, false))).toBeLessThan(0.5)
  const again = seen(0.9, false)
  expect(longest(again)).toBeLessThan(0.5)
  expect(Math.max(...again.flat())).toBeCloseTo(9.1, 3)
  expect(seen(LASTS + 1, true)).toEqual([])
})

// Break: take 'wait' out of `IDLE` in page/space/crowd.js.
test('who waits at its planet lays no trail', () => {
  const close = () => {}
  const eye = new PerspectiveCamera()
  eye.position.set(0, 1000, 1000)
  /** How much of the ribbons is drawn after a while. */
  const laid = (stands: object | null, state: string) => {
    const all = flown({ object: new Group(), frame: (fliers) => fliers.map(() => 0), close }, { object: new Group(), lasts: 1, frame: close, close }, spot)
    all.object.visible = true
    const tasks = { tasks: [{ id: 'T-0001', rows: [{ id: 'Beds', owners: ['Ada', 'Bo'] }] }] }
    all.update({ members: { members: [{ name: 'Ada', role: null, state: 'working' }, { name: 'Bo', role: null, state, stands }] }, tasks } as unknown as Parts)
    for (let i = 0; i < 100; i++) all.frame(1 / 20, false, [], eye, 900, i / 20)
    expect([...all.visited()]).toEqual(['T-0001'])
    const [lines] = all.object.children as Mesh[]
    all.close()
    return lines!.geometry.drawRange.count
  }
  const two = laid(null, 'working')
  expect(laid({ is: 'waits', for: 'run', task: 'T-0001', row: null, whom: [], since: null }, 'idle')).toBe(two / 2)
})

// Breaks, each in turn: leave the host's place out of `goal`; give a guest any free seat; send it off without `worked`.
test('two who meet stay side by side at the planet of the one who asked, and part after the answer', () => {
  const all = crowd(stands('Ada', null), stands('Bo', 'T-0002'), stands('Cy', 'T-0001'))
  const meeting = [
    stands('Ada', 'T-0001', { state: 'wait', to: 'Bo', meets: { whom: 'Bo', hosts: true } }),
    stands('Bo', 'T-0002', { meets: { whom: 'Ada', hosts: false } }),
    stands('Cy', 'T-0001'),
  ]
  all.stand(meeting)
  const apart = ({ Ada, Bo }: ReturnType<typeof after>) => Math.hypot(Ada!.at.x - Bo!.at.x, Ada!.at.y - Bo!.at.y, Ada!.at.z - Bo!.at.z)
  let shown = after(all, LANDED)
  for (let i = 0; i < 5; i++) {
    expect(far(shown.Ada!, 'T-0001')).toBeLessThan(30)
    expect(apart(shown)).toBeGreaterThan(5)
    expect(apart(shown)).toBeLessThan(10)
    shown = after(all, 10)
  }
  all.stand([stands('Ada', 'T-0001', { state: 'rest' }), stands('Bo', 'T-0002'), stands('Cy', 'T-0001')])
  shown = after(all, LANDED)
  expect(far(shown.Bo!, 'T-0002')).toBeLessThan(30)
  expect(far(shown.Ada!, 'T-0001')).toBeLessThan(30)
})

test('a guest at the same planet comes beside its host, also with the movement off', () => {
  const all = crowd(stands('Ada', 'T-0001'), stands('Bo', 'T-0001'))
  all.stand([
    stands('Bo', 'T-0001', { meets: { whom: 'Ada', hosts: false } }),
    stands('Ada', 'T-0001', { meets: { whom: 'Bo', hosts: true } }),
  ])
  const shown = Object.fromEntries(all.step(0, true).map((one) => [one.name, one.at]))
  expect(Math.hypot(shown.Ada!.x - shown.Bo!.x, shown.Ada!.z - shown.Bo!.z)).toBeLessThan(10)
})
