// Two more made-up companies beside the sample: one that has hardly begun, and one with many tasks in other scripts.

import type { Task } from '../page/answers.js'
import type { Answers } from './answers.js'

const AT = '2026-05-04T10:00:00+00:00'

const task = (id: string, more: Partial<Task>): Task => ({
  id,
  title: id,
  goal: null,
  step: 'execution',
  paused: null,
  merges_without_owner: false,
  orbit: null,
  placed: null,
  rows: [],
  filled: null,
  prs: [],
  decisions: [],
  blockers: [],
  last: AT,
  ...more,
})

/** A bakery of two with one task: it calls its orbits and roles its own way, draws no role, and has nothing on GitHub. */
export const bakery = (): Answers => ({
  'page.tasks': { tasks: [task('T-0001', { title: 'Bread for Sunday', orbit: 'now', placed: AT, rows: [{ id: 'Dough', label: 'Dough', says: null, owners: ['ana'], taken: AT, written: null, free_for: null, on_hold: null }] })], unread: 0 },
  'page.members': { members: [{ name: 'ana', role: 'baker', state: 'working', since: AT }, { name: 'ben', role: 'manager', state: 'idle', since: AT }] },
  'page.look': { creatures: {}, sigils: {}, orbits: { now: 'Today', next: 'This week', later: 'Some day' }, names: { baker: 'Baker', manager: 'Head of the shop' } },
  'page.waits': { items: [], blockers: [], lists: [], hidden: 0, later: [], later_hidden: 0, unread: 0 },
  'page.mail': { tasks: [] },
  'page.notes': { notes: [], waiting: 0, unread: 0 },
  'page.gripes': { gripes: [] },
  'page.roles': { roles: [], unread: 0 },
  'page.rows': { rows: [] },
  'page.talk': { entries: [], next: null, hidden: 0 },
  'page.table': { epics: [], sum: { rows: 0, points: 0, without_points: 0, stages: {} }, bases: { board: 0, global: 0 }, stages_at: null, stages_missing: null, unread_in: [], hidden: 0 },
  'page.history': { entries: [], next: null, hidden: 0 },
  'page.decisions': { decisions: [], next: null, unread: 0 },
  'page.switches': { stopped: null, quiet: null },
  'page.wishes': { wishes: [], unread: 0 },
  'versions.read': { report: null, failed: null },
  'msg.traffic': { asks: [], messages: [], more: false } as unknown as Answers['msg.traffic'],
  'page.day': { events: [], titles: {}, next: null, unread: 0 },
  'disk.look': { looked_at: AT, looking: false, failed: null, free: 90_000_000_000, kinds: [], docker_off: true },
  'page.merges': { switched: null, repos: null, holds: [], hidden: 0, merged: [], merged_days: 7, merged_more: 0, merged_hidden: 0 },
  'page.runs': { since: AT, requests: [], here: null },
  'page.merge_titles': { titles: [] },
  'page.deploys': { deploys: [] },
})

/** Titles of a long word, of one without a space, and in scripts that break lines their own way. */
const TITLES = [
  'Высокопроизводительное водоснабжение многоквартирных домов северного района',
  '为城市北部所有居民楼重新设计供水系统并在冬季之前完成全部管道的更换工作',
  'Электроэнцефалографическийрентгеноконтрастныйпереосвидетельствование',
  '修路',
  'Мосты',
]
const CREW = ['Александра-Константиновна', '欧阳小明', 'Святослав', '李']

/** A city's works: many tasks, with titles, members and roles in Cyrillic and Chinese. */
export function city(): Answers {
  const answers = bakery()
  const orbits = ['now', 'next', 'later', null] as const
  answers['page.tasks'].tasks = Array.from({ length: 200 }, (_, i) => {
    const owner = CREW[i % CREW.length]!
    const id = `T-${String(i + 1).padStart(4, '0')}`
    return task(id, {
      title: `${TITLES[i % TITLES.length]} ${i + 1}`,
      goal: TITLES[(i + 1) % TITLES.length]!,
      orbit: orbits[i % 4]!,
      placed: AT,
      rows: [{ id: 'Трубы', label: 'Трубы: 更换全部管道', says: TITLES[1]!, owners: [owner], taken: AT, written: null, free_for: null, on_hold: null }],
      filled: { done: i % 5, all: 5 },
      prs: i % 3 ? [] : [{ owner: 'gorod', repo: 'mosty', number: i + 1, registered_by: owner, move: 'reviewers', since: AT }],
    })
  })
  answers['page.members'].members = CREW.map((name, i) => ({ name, role: i % 2 ? 'manager' : 'инженер', state: 'working', since: AT }))
  answers['page.look'] = {
    creatures: { инженер: 'dart' },
    sigils: { инженер: 'code' },
    orbits: { now: 'Сейчас, до конца этой недели', next: '下一步', later: 'Когда-нибудь' },
    names: { manager: 'Главный распорядитель', инженер: '总工程师' },
  }
  answers['page.roles'].roles = [
    { id: 'инженер', title: 'инженер', description: TITLES[0]!, model: 'opus', effort: 'high', tools: ['Read'], skills: [], opens: [], prompt: [{ depth: 0, title: null, text: TITLES[2]! }], members: [{ name: CREW[0]!, current: true }], reviews: [], changed: null },
  ]
  answers['page.waits'].items = [{ n: 1, by: CREW[0]!, what: TITLES[0]!, recommend: 'да', since: AT, mark: 'a'.repeat(64), stand: null, details: { task: 'T-0001', step: TITLES[1]!, why: TITLES[2]!, act: [TITLES[0]!], because: TITLES[1]!, choices: [{ say: 'да', then: TITLES[2]! }, { say: 'нет', then: '修路' }], takes: '修路', undo: 'Мосты' } }]
  answers['page.wishes'].wishes = [{ number: 1, kind: 'wish', section: 'Мосты', wish: TITLES[2]!, what: null, said: null, state: '修路', written: null, rows: [], lost: [], prs: [] }]
  answers['page.day'].events = [{ at: AT, task: 'T-0001', by: CREW[0]!, kind: 'moved', to: 'now' }, { at: AT, task: 'T-0002', by: CREW[1]!, kind: 'stepped', step: 'execution' }]
  return answers
}
