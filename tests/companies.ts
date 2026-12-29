// Two more made-up companies beside the sample: one that has hardly begun, and one with many tasks in other scripts.

import type { LiveNote, Task } from '../page/answers.js'
import type { Answers } from './answers.js'

export const AT = '2026-05-04T10:00:00+00:00'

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

/** A note that nobody was shown yet. */
export const note = (id: number, more: Partial<LiveNote> = {}): LiveNote => ({
  id: `N-${String(id).padStart(4, '0')}`,
  text: `Note ${id}.`,
  by: 'dev-1',
  since: '2026-05-01T15:00:00+00:00',
  repositories: [],
  roles: [],
  event: null,
  question: null,
  program: null,
  learned_in: null,
  source: null,
  shown: { times: 0, members: 0, last: null },
  ...more,
})

/** A bakery of two with one task: it calls its orbits and roles its own way, draws no role, and has nothing on GitHub. */
export const bakery = (): Answers => ({
  tasks: { tasks: [task('T-0001', { title: 'Bread for Sunday', orbit: 'now', placed: AT, rows: [{ id: 'Dough', label: 'Dough', says: null, owners: ['ana'], taken: AT, written: null, free_for: null, on_hold: null }] })], unread: 0 },
  members: { members: [{ name: 'ana', role: 'baker', state: 'working', since: AT }, { name: 'ben', role: 'manager', state: 'idle', since: AT }] },
  'page.look': { creatures: {}, sigils: {}, orbits: { now: 'Today', next: 'This week', later: 'Some day' }, names: { baker: 'Baker', manager: 'Head of the shop' } },
  waits: { items: [], blockers: [], lists: [], hidden: 0, later: [], later_hidden: 0, unread: 0 },
  mail: { tasks: [] },
  notes: { notes: [], waiting: 0, unread: 0 },
  gripes: { gripes: [] },
  roles: { roles: [], unread: 0 },
  'page.rows': { rows: [] },
  'page.talk': { entries: [], next: null, hidden: 0 },
  'page.history': { entries: [], next: null, hidden: 0 },
  'page.decisions': { decisions: [], next: null, unread: 0 },
  switches: { stopped: null, quiet: null },
  wishes: { wishes: [], unread: 0 },
  traffic: { messages: [], more: false },
  asks: [],
  'page.day': { events: [], titles: {}, next: null, unread: 0 },
  'page.review': 'over',
  'disk.look': { looked_at: AT, looking: false, failed: null, free: 90_000_000_000, kinds: [], docker_off: true },
  merges: { switched: null, repos: null, holds: [], hidden: 0, merged: [], merged_days: 7, merged_more: 0, merged_hidden: 0 },
  runs: { since: AT, requests: [], here: null },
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
  answers.tasks.tasks = Array.from({ length: 200 }, (_, i) => {
    const owner = CREW[i % CREW.length]!
    const id = `T-${String(i + 1).padStart(4, '0')}`
    return task(id, {
      title: `${TITLES[i % TITLES.length]} ${i + 1}`,
      goal: TITLES[(i + 1) % TITLES.length]!,
      orbit: orbits[i % 4]!,
      placed: AT,
      rows: [{ id: 'Трубы', label: 'Трубы: 更换全部管道', says: TITLES[1]!, owners: [owner], taken: AT, written: null, free_for: null, on_hold: null }],
      filled: { done: i % 5, all: 5 },
      prs: i % 3 ? [] : [{ owner: 'gorod', repo: 'mosty', number: i + 1, registered_by: owner, move: 'reviewers', since: null }],
    })
  })
  answers.members.members = CREW.map((name, i) => ({ name, role: i % 2 ? 'manager' : 'инженер', state: 'working', since: AT }))
  answers['page.look'] = {
    creatures: { инженер: 'dart' },
    sigils: { инженер: 'code' },
    orbits: { now: 'Сейчас, до конца этой недели', next: '下一步', later: 'Когда-нибудь' },
    names: { manager: 'Главный распорядитель', инженер: '总工程师' },
  }
  answers.roles.roles = [
    { id: 'инженер', title: 'инженер', description: TITLES[0]!, model: 'opus', effort: 'high', tools: ['Read'], skills: [], opens: [], prompt: [{ depth: 0, title: null, text: TITLES[2]! }], members: [{ name: CREW[0]!, current: true }], reviews: [], changed: null },
  ]
  answers.waits.items = [{ n: 1, by: CREW[0]!, what: TITLES[0]!, recommend: 'да', since: AT, mark: 'a'.repeat(64), stand: null, details: { task: 'T-0001', step: TITLES[1]!, why: TITLES[2]!, act: [TITLES[0]!], because: TITLES[1]!, choices: [{ say: 'да', then: TITLES[2]! }, { say: 'нет', then: '修路' }], takes: '修路', undo: 'Мосты' } }]
  answers.wishes.wishes = [{ number: 1, kind: 'wish', section: 'Мосты', wish: TITLES[2]!, what: null, said: null, state: '修路', written: null, rows: [], lost: [], prs: [] }]
  answers['page.day'].events = [{ at: AT, task: 'T-0001', by: CREW[0]!, kind: 'moved', to: 'now' }, { at: AT, task: 'T-0002', by: CREW[1]!, kind: 'stepped', step: 'execution' }]
  return answers
}
