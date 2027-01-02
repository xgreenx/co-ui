// What the daemon's routes answer, field for field.

/** The open tasks, as the page puts them together from the stream. What it may not show is none. */
export interface Tasks {
  /** The open tasks by orbit, the longest placed first, those on none last. */
  tasks: Task[]
  /** How many tasks are missing or lack a part, since a file can't be read. */
  unread: number
  /** Those tasks, by id, where the daemon names them. */
  unread_in?: string[]
  /** How many times each order over all tasks was written: the board's of the tasks, and the rows set to a place of their own. None from an older co. */
  bases?: { board: number; global: number }
}

/** The open pieces that wait for each other and take the longest together, up to the last one of an epic. */
export interface LongestChain {
  pieces: number
  /** How many of them belong to other epics. */
  elsewhere: number
  /** Their time by their points. */
  minutes: number
  /** Whether the epic may take longer, as nobody can tell the time of all that it waits for. */
  at_least: boolean
  /** How many open pieces of the epic can never begin, and so stand in no chain. */
  stuck: number
}

export interface Task {
  id: string
  /** Its own among the open tasks while it is open, the same on every device: its planet and star. None from an older co. */
  number?: number
  title: string | null
  /** What it is for: its first sentence. */
  goal: string | null
  step: Step
  /** Since when the owner has it paused; none while it goes on. */
  paused: string | null
  /** Whether its pull requests merge without the owner. */
  merges_without_owner: boolean
  /** Its place on the board, counted from 1 over every open task, those the page leaves out too. */
  place?: number | null
  /** Whether it came after the board's order was written, and so stands behind all it names. */
  new?: boolean
  /** Which order of its rows their places are of. */
  base?: number
  /** Its priority; none until somebody has placed it. */
  orbit: Orbit | null
  /** Since when it is on that orbit. */
  placed: string | null
  rows: Row[]
  /** How many rows of its plan are done; none for a plan without rows. */
  filled: { done: number; all: number } | null
  /** How much work its plan is: the open and the done rows' points, and how many of each say none. */
  points?: { open: number; done: number; open_without: number; done_without: number }
  /** What it waits for the longest; null where no row is open, and none from an older co. */
  chain?: LongestChain | null
  prs: TaskPr[]
  /** The task's own that hold, the newest first. */
  decisions: Decision[]
  /** How many of its features are in each state; null without a specification. None from an older co. */
  spec?: Record<Feature['state'], number> | 'unread' | null
  blockers: Blocker[]
  /** When its log last grew. */
  last: string
}

/** A priority. */
export type Orbit = 'now' | 'next' | 'later'

/** Where a task stands in the company's flow. */
export type Step =
  | 'intake'
  | 'triage'
  | 'discovery'
  | 'clarification'
  | 'planning'
  | 'execution'
  | 'knowledge'
  | 'learning'
  | 'done'

/** An open row of a plan. */
export interface Row {
  /** The first word of its label. */
  id: string | null
  /** Its name. */
  label: string | null
  /** The first sentence on it, where that is short. */
  says: string | null
  owners: string[]
  /** Since when the member that took it holds it; none where the plan names its owner itself. */
  taken: string | null
  /** When its line in the plan was last written, a take of it included; none where the store cannot tell. */
  written: string | null
  /** The role it is free for. */
  free_for: string | null
  /** What it waits for. */
  on_hold: string | null
  /** How the orders name it, `T-0001/Menu`; none for a second open row of the same first word. */
  key?: string | null
  /** Its place in its task, counted from 1. */
  place?: number | null
  /** Whether it came after the order of its task was written. */
  new?: boolean
  /** Its place among the open rows of all tasks, counted from 1: work is offered in this order. */
  global?: number | null
  /** Whether it was set to that place, whatever the place of its task. */
  set?: boolean
  /** How much work it is; none where its plan says not. */
  points?: number | null
  state?: 'open' | 'taken' | 'waits' | 'held' | 'in_review' | 'other'
}

/** `page.rows`: the rows of a task's plan, in its order. */
export interface Rows {
  rows: PlanRow[]
  /** The features the task is to have in the end, in their order; null without a specification. None from an older co. */
  spec?: Feature[] | 'unread' | null
}

export interface PlanRow {
  /** The first word of its label, with `~2` behind it for the second row of that word. */
  id: string | null
  label: string | null
  /** All that its label says. */
  text: string | null
  owners: string[]
  /** Since when the member that took it holds it; none where the plan names its owner itself. */
  taken: string | null
  state: 'waiting' | 'held' | 'done' | 'dropped'
  /** How much work it is; none where its plan says not. */
  points?: number | null
  /** The features it serves, by their names, `T-0002/Talk` for one of another task; none from an older co. */
  features?: string[]
  /** The orbit it was placed on; none where it stands as the plan has it, and none once it is closed. */
  orbit?: Orbit | null
  /** The ids of the rows of this plan that come first. */
  after: string[]
  /** The rows of other tasks that come first. */
  elsewhere: { task: string; row: string; state: PlanRow['state'] }[]
  /** What it comes after in the plan's own words. */
  words: string[]
}

/** How much a pull request changes at the head that would merge, as GitHub counts it. */
export interface RequestSize {
  files: number
  added: number
  removed: number
}

/** A pull request, with its size once GitHub has told it. */
export interface SizedRequest {
  owner: string
  repo: string
  number: number
  size?: RequestSize | null
}

/** An open pull request of a task. */
export interface TaskPr extends SizedRequest {
  /** The member who linked it. */
  registered_by: string | null
  /** Who moves next. */
  move: 'author' | 'reviewers' | 'merge'
  /** co tells none. */
  since: null
  /** The plan rows it is for, by their ids, in the order named; none from an older co. */
  rows?: string[]
}

/** A feature of a task, in its final form; a text that the page does not show is null. */
export interface Feature {
  area: string | null
  /** The short word that names it. */
  name: string | null
  /** What it does, in one sentence. */
  feature: string | null
  state: 'done' | 'building' | 'missing'
}

export interface Decision {
  id: string
  /** The day it was said. */
  day: string
  text: string | null
  /** The rows of the plan that it is for, by their ids; empty for one that is for the whole task. */
  rows: string[]
}

/** `page.decisions`: what the owner decided, the last recorded first. */
export interface Decisions {
  decisions: OwnerSaid[]
  /** Where the rest goes on; none where this is all. */
  next: string | null
  /** How many are missing, since a log cannot be read. */
  unread: number
}

/** One decision of the owner. */
export interface OwnerSaid {
  id: string
  day: string
  task: string | null
  words: string | null
  settles: string | null
  replaced_by: string | null
}

/** An open blocker of a task. */
export interface Blocker {
  id: string | null
  by: string | null
  what: string | null
  /** Whom it waits for. */
  to: string | null
  since: string
}

/** What waits on the owner. */
export interface Waits {
  items: Item[]
  blockers: OwnersBlocker[]
  /** What was pressed together last, until one of its items is pressed alone. */
  lists: PressedList[]
  /** How many more wait whose words stay out. */
  hidden: number
  /** What the owner put off, the next to come back first: none of it waits. */
  later: (Item & { until: string })[]
  /** How many more are put off whose words stay out. */
  later_hidden: number
  /** How many tasks have a log that cannot be read: more may wait there. */
  unread: number
}

/** What waits on the owner, as the page knows it. */
export interface Asked extends Waits {
  /** The keys of what he answered or pressed here, which the list may not know yet. */
  settled?: ReadonlySet<string>
}

/** An item of the owner's list. */
export interface Item {
  n: number
  /** Who asks. */
  by: string | null
  what: string
  recommend: string
  since: string
  /** The page of what ends it: a pull request or a workflow run. */
  link?: string
  /** The pull requests that it merges or asks about; an older server names none. */
  requests?: SizedRequest[]
  details?: Details
  /** The digest of the item as it is now: an answer in words to one that was written anew carries another. */
  mark: string
  /** Where its button stands; none for an item that no press ends. */
  stand: Stand | null
  /** Set while GitHub has yet to tell of the button: it stands as the item has it, without what GitHub adds. */
  unread?: boolean
  /** Which of its answers the owner gave, null for words the page may not show; none while it is open, as it is again once it is written anew. */
  answered?: { at: string; words: string | null }
  /** The last thing the owner wrote to it that is none of its answers, such as a question back: it leaves the item open. */
  wrote?: { at: string; words: string | null }
  /** Set where it asks a question of a task, which the first answer ends: nothing is left to change then. */
  question?: boolean
  /** The row of its task's plan that the question is about; none for the whole task. */
  row?: string | null
}

/** Where a button stands. */
export type Stand =
  | ({ is: 'ready' } & Ready)
  /** Pressed in a list, where it waits for its turn. */
  | { is: 'listed'; list: number }
  | { is: 'stopped'; why: string[] }
  /** Members hold what it merges, and `why` is what else stops it. A press can be taken once the last hold is lifted. */
  | {
      is: 'held'
      /** `part` is the pull request held, where the button's own joins it. */
      by: { part?: string; by: string; since: string; reason: string[] }[]
      why: string[]
      /** How its last press failed. */
      failed?: { at: string; why: string; link: string | null }
    }
  /** What it merges conflicts with its base, `by` mends that, and `why` is what else is known to stop it. */
  | { is: 'conflict'; by: string; why: string[]; failed?: { at: string; why: string; link: string | null } }
  /** `waits` is what a merge waits for before it goes on; none for a press that runs. */
  | { is: 'pressed'; at: string; link: string | null; waits?: string }
  | { is: 'done'; at: string; link: string }
  | { is: 'failed'; at: string; why: string; link: string | null; next: Ready | null }
  /** Pressed, and nothing says what became of it. */
  | { is: 'unanswered'; at: string; link: string }

/** What can be pressed now. */
export interface Ready {
  shown: Shown
  /** The digest of `shown`: a press on anything that has changed since carries another one. */
  mark: string
}

/** All that is read before a press. */
export interface Shown {
  /** The button's words. */
  words: string
  /** Every part of what the press does. A long one goes on in the next of the same name. */
  facts: { name: string; text: string }[]
  /** What is good to know before a press, as a red check. */
  notes: string[]
  /** Whether a press takes the owner's passkey where it comes over the internet. */
  passkey: boolean
  /** When its last press failed. */
  failed?: string | null
}

/** What `POST /stumble` takes: the page's faults by kind and place, never a text. */
export interface Stumbles {
  /** The sum of the server's files, once the page has one. */
  page?: string
  stumbles: Stumble[]
}

/** A place in one of the page's own scripts: its path from the page's folder. */
export interface Place { file: string; line: number; column: number }

/** One kind of fault at one place, and how often it came. */
export type Stumble =
  | { kind: 'error'; name?: string; at?: Place; times: number }
  /** A promise nobody caught. */
  | { kind: 'promise'; name?: string; at?: Place; times: number }
  /** The space's picture was lost. */
  | { kind: 'picture'; times: number }
  /** A press answered after more than a second; `ms` is the longest wait. */
  | { kind: 'slow'; press: Sent['send']; ms: number; times: number }
  /** A press without an answer: `says` is the form of its word, `why` what came instead. */
  | { kind: 'unanswered'; press: Sent['send']; says?: Word['says']; why: NoAnswer; times: number }

/** The server could not read what came, said that it has no answer, gave none in time, or was not reached. */
export type NoAnswer = 'unfit' | 'unserved' | 'late' | 'lost'

/** What the page sends; each names the item it is about. */
export type Sent =
  | ({ send: 'press' } & Press)
  /** Ends the press on an item that waits; one whose act began stays. */
  | { send: 'take_back'; item: number }
  | ListSent
  | ({ send: 'free_disk' } & FreeDisk)
  /** Measure the disk anew. */
  | { send: 'measure_disk' }
  | ({ send: 'docker' } & DockerWish)
  | ({ send: 'self_merge' } & Switching)

export type ListSent =
  /** Several at once, in this order, each at the mark of what was read. */
  | { send: 'press_list'; items: { item: number; mark: string }[] }
  /** Run the item a list stopped at, as it was read now, then the rest. */
  | { send: 'go_on'; list: number; press: Press }
  /** The sentence of a word; nothing is written down. */
  | { send: 'ask'; word: Word; files?: Picked[] }
  | ({ send: 'word' } & WordSent)
  /** Leave the item a list stopped at, and run the rest. */
  | { send: 'skip'; list: number; item: number }
  /** Start no more of a list. */
  | { send: 'end'; list: number }
  /** The owner was shown the talk of a task down to the entry at `place`. */
  | { send: 'seen'; task: string; row?: string; place: string }

/** What the owner says with a form. */
export type Word =
  | { says: 'answer'; item: number; mark: string; text: string }
  /** Asks who asked the item, which stays on the list. */
  | { says: 'ask_back'; item: number; mark: string; text: string }
  | { says: 'task'; text: string }
  | { says: 'line'; to: string; text: string }
  /** Something about a task or a row of it. It asks whom `goes_to` of that talk names. */
  | { says: 'about'; task: string; row?: string; text: string }
  /** Hands a comment that nobody has read to the team lead. */
  | { says: 'to_lead'; word: string }
  | { says: 'staff'; role: string; more: boolean }
  /** `row` names one of the task's pieces. */
  | { says: 'assign'; member: string; task: string; row?: string }
  | { says: 'orbit'; task: string; to: Orbit }
  /** Puts one piece of a task on another orbit inside it. */
  | { says: 'row_orbit'; task: string; row: string; to: Orbit }
  | { says: 'stop' }
  /** Ends a stop of all work. */
  | { says: 'go_on' }
  | { says: 'later'; item: number; until: string }
  /** Whether only critical requests of the task need the owner. */
  | { says: 'free'; task: string; on: boolean }
  | { says: 'pause'; task: string; on: boolean }
  /** Whether this machine builds one thing at a time. */
  | { says: 'quiet'; on: boolean }
  /** Sets back what stood there before the named word. */
  | { says: 'undo'; word: string }
  /** Drops a row of a task's plan; one with an open request is refused. */
  | { says: 'cancel'; task: string; row: string }
  /** Puts a task at a place among the open ones, the first being 1, as the order `base` stood when it was read. */
  | { says: 'place_task'; task: string; at: number; base: number }
  /** Puts a row at a place among its task's open ones, as the task's order `base` stood. */
  | { says: 'place_row'; task: string; row: string; at: number; base: number }
  /** Gives a row a place of its own among all tasks' rows, as the global list `base` stood. */
  | { says: 'set_row'; task: string; row: string; at: number; base: number }
  /** Takes a row's place of its own back, so that its task's place counts again. */
  | { says: 'unset_row'; task: string; row: string; base: number }

/** A file that went with a word or with the answer to one. */
export interface Attached extends Stored {
  name: string
}

/** A file for a word, stored before: at most 10 go with one text, and a text may be empty beside them. */
export interface Picked {
  sum: string
  /** What the owner's computer calls it. */
  name: string
}

/**
 * The answer to `POST /files`, whose body is the file, 50 MB at most, sent with the pass of a press. `GET /files/<sum>`
 * gives it back. 503: two arrive already. 507: there is no room.
 */
export interface Stored {
  sum: string
  /** By its bytes: a browser saves `other` and shows the rest. */
  kind: 'png' | 'jpeg' | 'webp' | 'gif' | 'pdf' | 'text' | 'other'
  size: number
}

/** A word as it goes out, with the mark of the sentence the server gave for it. */
export interface WordSent {
  /** The number this page drew for the form. */
  form: string
  word: Word
  files?: Picked[]
  /** The digest of that sentence. */
  mark: string
}

/** A refusal is one line for the owner. */
export type AskedWord = { ask: { sentence: string; mark: string } } | Refused
/** `undoable`: whether it can be taken back; the others have reached somebody by then. */
export type SaidWord = { said: { id: string; sentence: string; undoable: boolean } } | Refused

/** A press that began nothing, and why. */
export interface Refused {
  refused: string
}

/** Several that were pressed at once: one runs after the other, and the first that is not done stops them. */
export interface PressedList {
  list: number
  at: string
  stand: { is: 'runs' } | { is: 'stopped'; at: string; item: number } | { is: 'ended'; at: string }
  items: { item: number; words: string; stand: Stand }[]
}

export interface Press {
  item: number
  /** The mark of what was read. */
  mark: string
}

/** An open blocker to the owner. */
export interface OwnersBlocker {
  blocker: { task: string; id: string }
  /** Who asks. */
  by: string | null
  what: string
  /** None where its asker recommends none. */
  recommend: string | null
  since: string
  details?: Details
}

/** A decision that an answer ends, with what it kept for the owner; `earlier` where the page may not name it. */
export type Ended = 'earlier' | { decision: { id: string; settles: string; keeps?: string } }

/** All the owner needs to decide. */
export interface Details {
  task?: string
  /** Where the task stands. */
  step: string
  /** The situation. */
  why: string
  /** What the owner does, one entry a click. */
  act: string[]
  /** Why it is advised. */
  because: string
  /** `ends`: the decision the answer ends. */
  choices: { say: string; then: string; ends?: Ended }[]
  /** What it takes of the owner. */
  takes: string
  /** Until when an answer helps. */
  by?: string
  undo: string
  /** What stands still until then. */
  holds?: Hold[]
  /** What makes it the owner's to decide. */
  his?: Owned
}

/** What makes a question the owner's to decide; `earlier` is a decision that the page may not name. */
export type Owned = 'earlier' | { act: string } | { topic: string } | { decision: { id: string; keeps: string } }

export type Hold = { member: string } | { row: { task: string; row: string } } | { wait: number }

/** The standing members, by role then name. */
export interface Members {
  members: Member[]
}

export interface Member {
  name: string
  role: string | null
  /** At work; waiting for input; held up by a question in their window until a person answers it; run by wakes alone; without a session; held by its limits. */
  state: 'working' | 'idle' | 'stuck' | 'headless' | 'down' | 'off'
  /** Since when it works, idles or is held up. */
  since: string | null
  /** What holds it; `null` where nothing does: it works or is free. An older daemon leaves it out. */
  stands?: Still | null
  /** What their chat holds; `null` where that is nothing or hidden here. An older daemon leaves it out. */
  holds?: InChat | null
}

/** What the chat of a member holds: the work on a row, a review or another act. */
export interface InChat {
  /** In a few words, such as `review of site#12`; for the work on a row its id. */
  action: string
  task: string
  /** The row it works on; `null` for anything else. */
  row: string | null
  /** What it waits for, such as `its review`; `null` where the move is the member's. */
  waits: string | null
}

/** What holds a member: it waits, or can't work. */
export type Still =
  | {
      is: 'waits'
      /** `null`, and nothing else told, where nothing says what for or this page may not show it. */
      for: 'run' | 'review' | 'answer' | 'merge' | null
      task: string | null
      row: string | null
      /** The members it waits for; none for a run or a merge, and where nobody known is named. */
      whom: string[]
      since: string | null
    }
  | { is: 'unable'; why: 'off' | 'limit' | 'question' | 'down' }

/** The topic `switches` of `page.stream`, laid together: what the owner turned off for the whole company. */
export interface Switches {
  /** Since when all work stands still; none while it goes on. */
  stopped: string | null
  /** Since when this machine builds one thing at a time; none at all where it can't. */
  quiet: { since: string | null } | null
}

/** The topic `runs` of `page.stream`, laid together: GitHub's checks of the open requests, and the queue of the machine that the company runs on. */
export interface TestRuns {
  /** How far back it goes. */
  since: string
  requests: TestedRequest[]
  /** By number; `null` where the queue does not read. */
  here: QueuedRun[] | null
}

export interface TestedRequest {
  pr: PrLink
  /** `null` where the page may not show it. */
  title: string | null
  owner: string | null
  task: string | null
  /** When GitHub was last asked: what came after that is not known here. */
  read: string
  /** Whether each check that a merge needs passed, so that what still goes holds nothing up. */
  through: boolean
  checks: TestCheck[]
}

export interface TestCheck {
  name: string | null
  stands: 'waits' | 'runs' | 'passed' | 'failed'
  /** Since when it waits or runs, or when one that ended started. */
  since: string | null
  ended: string | null
}

export interface QueuedRun {
  id: number
  owner: string | null
  /** `null` for a run of a task that the page never shows. One that `holds` the queue has no command to run. */
  what: { task: string | null; repo: string | null; holds: boolean; command: string | null; front: string | null } | null
  added: string
  /** When its turn came. */
  started: string | null
  ended: { at: string; how: 'passed' | 'failed' | 'answered' | 'not_run' } | null
}

/** The topic `merges` of `page.stream`, laid together: whether complete requests merge by themselves, and the requests on hold. */
export interface Merges {
  /**
   * The last switch, by whom and when; none before the first, and then it is off. A member without a name is `null`. `co`
   * is the request whose merge didn't end as it was started; `null` for one the page never shows.
   */
  switched: { to: Switching['switch']; by: 'owner' | { co: PrLink | null } | { member: string | null }; at: string } | null
  /** The repositories it works for; `null` where the settings do not read. */
  repos: string[] | null
  /** Each hold of an open request, the oldest first. */
  holds: HeldRequest[]
  /** How many more there are, whose requests stay off the page. */
  hidden: number
  /** What `co` merged by itself in the last `merged_days`, the newest first: the last ones, and each that did not merge. */
  merged: MergedRequest[]
  merged_days: number
  /** How many older ones merged that `merged` leaves out. */
  merged_more: number
  /** How many more there are, whose requests stay off the page. */
  merged_hidden: number
}

/** `page.merge_titles`: the titles of the requests in `Merges`, each that is known and may be shown. */
export interface MergeTitles {
  titles: { pr: HeldRequest['pr']; title: string }[]
}

/** A request whose merge `co` started by itself. */
export interface MergedRequest {
  pr: SizedRequest
  /** When the merge ended, or started where its end is not known. */
  at: string
  /**
   * How it ended: merged on the account of a login, not merged or nobody can tell, each for a reason. `null` for what
   * isn't known or may not be shown.
   */
  end: { merged: string | null } | { not_merged: string | null } | { untold: string | null } | 'started'
  /** The commit it made. */
  commit: string | null
  /** Whose approves counted, by name. */
  approved: string[]
}

/** A member keeps a request from merging. */
export interface HeldRequest {
  pr: SizedRequest
  /** None for a member without a name. */
  by: string | null
  since: string
  /** None where it may not be shown. */
  reason: string | null
}

/** Which way the owner turns merging by itself. */
export interface Switching {
  switch: 'on' | 'off'
}

/** It stands so now. */
export interface Switched {
  self_merge: Switching['switch']
}

/** The topic `notes` of `page.stream`, laid together: what the members learned. */
export interface Notes {
  /** The notes in use, in the order they were written. */
  notes: LiveNote[]
  /** How many wait for a second member to read them. */
  waiting: number
  /** How many lines of the record can't be read. */
  unread: number
}

export interface LiveNote {
  id: string
  text: string
  /** Who wrote it. */
  by: string | null
  since: string
  /** Where it holds; everywhere when empty. */
  repositories: string[]
  /** Whom it is for; every role when empty. */
  roles: string[]
  /** What brings it up by itself; none for one that only a question finds. */
  event: Trigger | null
  question: { topic: string; question: string } | null
  /** What a program would do in its place. */
  program: string | null
  /** Where its writer worked when it learned it: a repository or a folder. */
  learned_in: string | null
  /** What says that it is true: a link, or the id of a decision; none where only the members can read it. */
  source: string | null
  /** How often it was shown by itself. */
  shown: { times: number; members: number; last: string | null }
}

export interface Trigger {
  on: 'answer' | 'written' | 'created' | 'message' | 'call'
  /** Each word in the forms it may take; it holds one of each. */
  words: string[][]
  /** The words it holds none of. */
  lacks: string[]
  /** The words of the answered command, as `words`. */
  command: string[][]
}

/** The topic `gripes` of `page.stream`, laid together: what cost the members time, the dearest first. */
export interface Gripes {
  gripes: Gripe[]
}

export interface Gripe {
  id: string
  /** In the words of whoever named it first. */
  text: string
  /** How often it was named. */
  times: number
  /** Who named it, each once. */
  by: string[]
  /** The minutes it cost all who said so; 0 where nobody did. */
  lost: number
  /** Since when it is open. */
  since: string
  stands:
    | { is: 'open' }
    | { is: 'mending' | 'mended'; task: string; row: string }
    | { is: 'decided'; decision: string }
    | { is: 'no'; reason: string }
}

/** `page.day`: what happened in the tasks, oldest first. */
export interface Day {
  events: Happened[]
  /** The title of each task they name, an ended one too; one that may not be shown is missing. */
  titles: Record<string, string>
  /** The `since` that goes on where this answer ends; none when it holds the last event. */
  next: string | null
  /** How many tasks have a log that cannot be read. */
  unread: number
}

/** The topic `day` of `page.stream`, laid together: the last minute. */
export type RecentDay = Omit<Day, 'next'>

/** The days of one absence as one, read up to `until`. */
export type Missed = Day & { until: string }

/** One event of a task; `by` is none for a session without a name. */
export type Happened = { at: string; task: string; by: string | null } & (
  | { kind: 'created' | 'resolved' }
  | { kind: 'assigned'; to: string | null }
  | { kind: 'linked'; pr: string }
  | { kind: 'settled'; pr: string; state: 'open' | 'merged' | 'closed' }
  | { kind: 'judged'; pr: string | null; decision: 'approve' | 'changes' }
  | { kind: 'taken'; row: string | null }
  | { kind: 'stepped'; step: string | null }
  | { kind: 'moved'; to: Orbit }
  /** A piece went to an orbit, or back to where its plan has it. */
  | { kind: 'row_moved'; row: string; to: Orbit | null }
  | { kind: 'blocked'; to: string | null }
)

/** The topic `messages` of `page.stream`, laid together: who wrote to whom in the last half hour, the oldest first. */
export interface Moves {
  messages: Moved[]
  /** Whether there were more than co tells of, so that the newest are missing. */
  more: boolean
  /** Since when they are counted. */
  since: string
}

export interface OpenAsk {
  id: string
  since: string
  from: string
  to: string
  read: string | null
  review: boolean
  state: 'waiting' | 'parked' | 'old'
  task: string | null
}

export interface Moved {
  id: string
  at: string
  from: string
  to: string[]
  kind: 'ask' | 'answer' | 'offer'
  re: string | null
  task: string | null
}

/** How a member stands: at work, waiting for `to`, or at rest; `task` is where. */
export interface Standing {
  name: string
  role: string | null
  state: 'work' | 'wait' | 'rest' | 'unable'
  task: string | null
  /** Whom it waits for: a member, `null` for the owner; `undefined` where it waits for nobody that is known. */
  to: string | null | undefined
  /** It waits at its task's planet: the daemon says that it waits. */
  stays?: boolean
  /** The other of the two while one waits for the other's answer; `hosts` for the one who asked. */
  meets: { whom: string, hosts: boolean } | null
}

/**
 * What happened once: a member flies to a task, one speaks to others or to the owner (null), a pull request of a task
 * merges. The same event has the same `id` in every answer.
 */
export type Act = { id: string; at: string } & (
  | { act: 'fly'; who: string; task: string }
  | { act: 'say'; from: string; to: (string | null)[]; what: Moved['kind']; task: string | null }
  | { act: 'moon'; task: string; pr: string; what: 'merged' }
)

/** `page.deploys`: a task's deployments that go on, the one that started last first, then the last one that ended. */
export interface Deploys {
  deploys: Deploy[]
}

/** One deployment. */
export interface Deploy {
  /** The link of its run. */
  run: string
  name: string
  started: string
  stands:
    | { kind: 'goes' }
    /** For a person's approval. */
    | { kind: 'waits'; step: string | null }
    | { kind: 'ended'; how: Conclusion; at: string }
  /** When it is expected to end; past once it takes longer. Null while it waits, or while too few like it passed. */
  ends: string | null
  /** How many steps it is expected to have: `steps` holds a step only once its turn came. */
  of: number | null
  /** Empty once it ended. */
  steps: DeployStep[]
}

/** One step of a deployment. How long it took: from `started` to `ended`, without a wait for a person. */
export interface DeployStep {
  /** Null where the page may not show it. */
  name: string | null
  stands: { kind: 'queued' } | { kind: 'goes' } | { kind: 'waits' } | { kind: 'ended'; how: Conclusion }
  started: string | null
  ended: string | null
  /** When it is expected to end, while it goes on; past once it takes longer. */
  ends: string | null
}

/** How a run or a step ended, in GitHub's words. */
export type Conclusion =
  | 'success'
  | 'failure'
  | 'neutral'
  | 'cancelled'
  | 'skipped'
  | 'timed_out'
  | 'action_required'
  | (string & {})

/** `page.follow`: a mark for each part, which moves when the part does. */
export interface Marks {
  started: string
  mail: number
  store: number
  staff: number
  waits: number
  prs: number
  unnamed: number
  quiet: number
  /** A look at the disk is ready, or a run that deletes began, got on or ended. */
  disk: number
  deploys: number
  /** A run of this machine came, began or ended, or GitHub told of new checks. */
  runs: number
}

/**
 * Every route the page asks, with its answer. The page's server answers one only where `Question` in
 * `crates/co-web/src/question.rs` names it too.
 */
export interface Routes {
  'page.rows': Rows
  'page.talk': Talk
  'page.history': Past
  'page.decisions': Decisions
  'page.look': PageLook
  'page.day': Day
  'page.follow': Marks
  'disk.look': DiskLook
  'page.merge_titles': MergeTitles
  'page.deploys': Deploys
  /** Asked with `by_topic`, whose sample has a name of its own. */
  'page.stream': Changes
  'page.stream.by_topic': Changes
  'page.review': ReviewAnswer
}

/** Which state of co's a page holds. */
export interface Held {
  /** When co started: another start counts anew. */
  started: string
  /** The number of the last change in it. */
  change: number
  /** What it is about. */
  topics: StreamTopic[]
}

/** What a page may ask co to tell it of. */
export type StreamTopic = 'table' | 'staff' | 'runs' | 'merges' | 'mail' | 'waits' | 'disk' | 'switches' | 'notes' | 'gripes' | 'wishes' | 'roles' | 'messages' | 'day'

/** `page.stream` asked with `by_topic`: what to put into the state a page holds, by topic; one without a change is left out. */
export interface Changes {
  held: Held
  topics: Partial<Record<StreamTopic, TopicChange>>
}

export interface TopicChange {
  /** Whether it is the whole topic: whatever else the page holds of it goes. */
  whole: boolean
  set: { [K in keyof StreamEntries]: Pick<StreamEntries, K> }[keyof StreamEntries][]
  gone: (
    | 'table' | 'order' | 'staff' | 'runs' | 'tests_read' | 'merges' | 'waits' | 'disk'
    | { epic: string } | { row: string } | { last: string } | { decided: string } | { requests: string } | { member: string } | { tested: PrLink } | { run: number }
    | { hold: [PrLink, string, string | null] } | { merged: [PrLink, string] } | { mail: string } | { ask: [string, string] }
    | 'switches' | 'notes' | { note: string } | 'gripes' | { gripe: string } | 'wishes' | { wish: WishKey } | 'roles' | { role: string }
    | 'messages' | { message: string } | 'day' | { happened: [string, string, number] }
    | { item: number } | { blocker: OwnersBlocker['blocker'] } | { pressed: number } | { disk_kind: string } | { unread: StreamTopic }
  )[]
}

/** What names a wish: where it stands in the list, and its words. */
export type WishKey = Pick<Wish, 'section' | 'number' | 'wish'>

/** Each kind of thing in the state. In an order, one the page never shows is null, so each stands at its place. */
export interface StreamEntries {
  table: Pick<Table, 'bases' | 'unread_in' | 'hidden'> & {
    epics: (string | null)[]
    /** The tasks that lack a part, since a file can't be read. */
    partly_in?: string[]
  }
  /** All open rows as work is offered. */
  order: (string | null)[]
  /** `more` is what only the task's own page shows; none where the task came or went between co's two reads. */
  epic: Omit<TableEpic, 'place' | 'sum' | 'rows'> & {
    rows: (string | null)[]
    more: Pick<Task, 'goal' | 'orbit' | 'placed' | 'merges_without_owner' | 'filled' | 'points' | 'chain' | 'spec' | 'blockers'> | null
  }
  /** The same of its row. */
  row: Omit<TableRow, 'place' | 'global'> & { more: Pick<Row, 'says' | 'taken' | 'written' | 'on_hold' | 'state'> | null }
  /** When a task's log last grew: it does with each event. */
  last: { task: string; last: string }
  /** What the owner decided on a task. */
  decided: { task: string; decisions: Task['decisions'] }
  /** Its open requests. */
  requests: { task: string; prs: Task['prs'] }
  /** The names of the standing members, by role then name. */
  staff: string[]
  member: Member
  /** How many hours back the runs go, and whether the machine's queue reads. */
  runs: { hours: number; queue: boolean }
  /** When GitHub was last asked for each tested request, in their order. */
  tests_read: { pr: PrLink; read: string }[]
  tested: Omit<TestedRequest, 'read'>
  /** One that ended longer ago than the hours of `runs` may stay until another moves. */
  run: QueuedRun
  merges: Omit<Merges, 'holds' | 'merged'>
  hold: HeldRequest
  merged: MergedRequest
  /** A task in which he has not read all. */
  mail: Mail['tasks'][number]
  /** One entry for each member that owes the answer. */
  ask: OpenAsk
  /** What waits for him, by number and name in its order. */
  waits: Omit<Waits, 'items' | 'blockers' | 'lists' | 'later'> & {
    items: number[]
    blockers: OwnersBlocker['blocker'][]
    lists: number[]
    later: { item: number; until: string }[]
  }
  /** Also one that is put off. */
  item: Item
  blocker: OwnersBlocker
  pressed: PressedList
  disk: Omit<DiskLook, 'kinds'>
  disk_kind: DiskKind
  switches: Switches
  /** What holds for all notes, with their ids in their order. */
  notes: Omit<Notes, 'notes'> & { notes: string[] }
  note: LiveNote
  /** Their ids in their order. */
  gripes: string[]
  gripe: Gripe
  wishes: Omit<Wishes, 'wishes'> & { wishes: WishKey[] }
  wish: Wish
  roles: Omit<Roles, 'roles'> & { roles: string[] }
  role: RoleSetup
  messages: Pick<Moves, 'more'>
  message: Moved
  /** `more` says that more happened than co tells of, so that the newest are missing. */
  day: Omit<RecentDay, 'events'> & { more: boolean }
  /** `n` is its place among those of its task at its moment. */
  happened: Happened & { n: number }
  /** What co could not read: what a page holds of it is old, or missing. */
  unread: StreamTopic
}

/** Where a row stands: none while a request of it is not read yet. */
export type TableStage =
  | 'stopped' | 'waiting' | 'not_started' | 'working' | 'in_review' | 'ready_to_merge' | 'unreleased' | 'merged' | 'live'

/** What the rows of one place count; cancelled ones count only in `cancelled`. */
export interface TableSum {
  rows: number
  points: number
  without_points: number
  stages: Partial<Record<TableStage, number>>
}

/** Every open epic in the owner's order, each with its pieces in theirs. */
export interface Table {
  epics: TableEpic[]
  sum: TableSum
  /** The orders' versions, for a move. */
  bases: { board: number; global: number }
  /** The tasks whose files can't be read, by id: they are missing from `epics`. */
  unread_in: string[]
  /** How many rows the page never shows. */
  hidden: number
}

export interface TableEpic extends Partial<Pick<Task, 'filled' | 'points' | 'chain'>> {
  id: string
  /** None where the page may not show it. */
  title: string | null
  /** On the board, counted from 1. */
  place: number
  new: boolean
  base: number
  step: string
  paused: string | null
  sum: TableSum
  rows: TableRow[]
  /** The rows the owner cancelled and can take back, the last one first; they count in no sum. */
  cancelled: TableCancelled[]
}

/** A row the owner cancelled. */
export interface TableCancelled {
  key: string
  id: string
  label: string | null
  points: number | null
  plain: TableRow['plain']
  at: string
  /** The word that cancelled it, which an undo names. */
  word: string
}

/** What a piece waits for: another piece, by its key and its plain words; a request; the answer to a question; a release, a draft one without a tag; or a run. */
export type Awaited = { /** Whether it never comes as things stand. */ never: boolean } & (
  | { kind: 'piece'; key: string; /** None where no open plan has it. */ name: string | null }
  | ({ kind: 'request' } & Pick<TaskPr, 'owner' | 'repo' | 'number'>)
  | { kind: 'question'; id: string; /** None where the page may not show it. */ what: string | null; to: string | null }
  | { kind: 'release'; repo: string; tag: string | null }
  | { kind: 'run'; id: number }
)

export interface TableRow {
  key: string
  id: string
  /** None where the page may not show it. */
  label: string | null
  /** In its epic, counted from 1. */
  place: number
  new: boolean
  /** Among all pieces; none for a cancelled one. */
  global: number | null
  /** Whether the global place was set by hand. */
  set: boolean
  points: number | null
  owners: string[]
  free_for: string | null
  after: string[]
  stage: TableStage | null
  /** Whether that and what follows from it is what was last known, as GitHub has not told of its requests anew yet. */
  last_known: boolean
  /** Where `waits` is a list, a sentence that the list ends. */
  next: string | null
  /** What it waits for, less what the page never shows; none where its plan names nothing, or in the answer of an older co. */
  waits?: Awaited[] | null
  steps: { done: number; all: number } | null
  moved: string | null
  /** Its time in minutes, what that went to, and the wait since its last merge; none for one that nobody took or whose points give no time. */
  time?: TimeUsed
  /** The newest answer in its talk to why its time ran out. */
  late?: LateAnswer
  requests: RowRequest[]
  plain: { what: string | null; why: string | null; gives: string | null } | null
  /** The owner's words at the row. What is unread there stands in the mail's rows. */
  comments: number
}

/** A row's pull request. */
export interface RowRequest extends Pick<TaskPr, 'owner' | 'repo' | 'number'> {
  state: 'draft' | 'open' | 'merged'
  /** The reviews that it needs, those that wait first; none where co calls nobody for it, has not looked yet, or is older. */
  reviews?: Review[]
}

/** A review that a request needs. */
export type Review = {
  /** The roles, any of which gives it. */
  group: string[]
  /** What each reviewer answered last in it before that, oldest first. */
  before: Answered[]
} & (
  | ({ stands: 'given' } & Answered)
  | { stands: 'read'; by: Named; since: string }
  | { stands: 'free'; since: string }
  /** `waits_for_design`: it begins once the question about the design is answered; `stopped`: the work on the request is. */
  | { stands: 'waits_for_design' | 'nobody_can' | 'stopped' }
)

/** A member; `held` where the page does not name them. */
export type Named = { known: string } | 'held'

/** A reviewer's answer on a request. */
export interface Answered {
  by: Named
  decision: 'approve' | 'changes'
  at: string
}

/**
 * The chat of a reviewer for one request. `over`: nobody of that name has the review now. `not_shown`: they have other work
 * that the page never names, or a session that can't be read.
 */
export type ReviewAnswer = { chat: ReviewChat } | 'over' | 'not_shown'

export interface ReviewChat {
  /** Since when they have the review. */
  since: string
  /** Its newest lines, at most 500, the oldest first. */
  lines: ChatLine[]
  /** Whether there are earlier ones. */
  more: boolean
  /** How many lines of the session could not be read. */
  broken: number
}

/** A line of the chat: what the reader was asked, wrote or did. */
export type ChatLine = { at: string } & (
  /** Without a text it is about other work. */
  | { kind: 'asked'; by: ShownText; text: ShownText | null }
  | { kind: 'said'; text: ShownText }
  /** What the command is for; none where they did not say. */
  | { kind: 'ran'; text: ShownText | null }
  | { kind: 'read' | 'changed'; file: ShownText }
  | { kind: 'searched' | 'browsed' | 'delegated' | 'used' }
)

/** A text; `held` where it is held back. */
export type ShownText = { text: string } | 'held'

/** A part of a row's time. */
export type TimePart = 'work' | 'reviews' | 'queues'

/** The minutes a row has and what it used of them, from its take to its last merge, as moments: the page counts on from `at`. */
export interface TimeUsed {
  given: number
  /** What it went to until `at`. */
  parts: { work: number; reviews: number; queue: number }
  /** When it last turned to another part, or its last merge. */
  at: string
  /** The part that grows since `at`; none while nothing does. */
  runs: TimePart | null
  /** When its requests all merged; none before. */
  merged: string | null
}

/** A member's answer in a row's talk to why its time ran out. */
export interface LateAnswer {
  part: TimePart
  /** What it says, on one line. */
  text: string
  at: string
}

/** The open tasks with something in their talk that the owner has not read, and how much. */
export interface Mail {
  tasks: { task: string; unread: number; /** The rows of its plan with something unread in their own talk, ended ones too. */ rows: { row: string; unread: number }[] }[]
}

/** A part of the page: its answer, or none when its route gave none. */
export interface Parts {
  /** The system that these are the planets of; none for the company's own. */
  system?: string
  /** What stands in its middle; none for what waits on the owner. */
  sun?: { asks: number; says: string; pieces: number; press: () => void }
  tasks?: Tasks | null
  /** The planets that shine while the others step back; without one, all shine. */
  chain?: Chain
  /** Each step from an open piece to one that waits for it. */
  steps?: Chain['steps']
  switches?: Switches | null
  waits?: Asked | null
  members?: Members | null
  mail?: Mail | null
  traffic?: Moves | null
  /** What happened to the tasks in the last minute, for a shape that shows the members. */
  day?: RecentDay | null
  /** The open asks between members. */
  asks?: OpenAsk[] | null
  /** What happened since the visit before this one. */
  missed?: Missed | null
  notes?: Notes | null
  gripes?: Gripes | null
  roles?: Roles | null
  wishes?: Wishes | null
  disk?: DiskLook | null
  merges?: Merges | null
  runs?: TestRuns | null
  titles?: MergeTitles | null
  look?: PageLook | null
  /** The mark of the tasks and the decisions: what is read beside the parts is read again once it moved. */
  stored?: string
}

/** A piece of a plan, those it waits for or holds up, the whole way, and each step from one to the one after it. */
export interface Chain {
  of: string
  pieces: Set<string>
  steps: [from: string, to: string][]
}

/** The kinds to delete, each with the mark of the names that were read. */
export interface FreeDisk {
  marks: string[]
}

/** A run that began, or that went on already. */
export interface Freeing {
  freeing: string
}

/** It is measured anew, which takes minutes: `disk.look` says when that is done. */
export interface Measuring {
  measuring: 'disk'
}

/** The owner holds the machine that Docker runs in, or needs it no more. */
export interface DockerWish {
  wish: 'hold' | 'done'
}

/** The machine was asked for it; `disk.look` says what became of it. */
export interface DockerAsked {
  docker: DockerWish['wish']
}

/** The machine that Docker runs in: it is on only while somebody holds it. */
export interface DockerMachine {
  power: 'unknown' | 'off' | 'starting' | 'on' | 'stopping'
  on_since: string | null
  holds: DockerHold[]
  /** When it goes off unless somebody holds it before. */
  off_at: string | null
  /** Why the owner's last wish came to nothing. */
  refused: string | null
  cores: number
  memory_gib: number
  /** How long one hold lasts. */
  minutes: number
}

export interface DockerHold {
  /** The member and its task, each null where the page does not show it; none for the owner. */
  by: { name: string | null; task: string | null } | null
  because: string | null
  until: string
}

/** `disk.look`: what a press would delete, and what the last one did. */
export interface DiskLook {
  /** When the disk was last measured; before the first time nothing else is known. */
  looked_at: string | null
  /** A new look is on its way: it counts many files, which takes minutes. */
  looking: boolean
  /** Why the newest look came to nothing; the last good one stands beside it. */
  failed: string | null
  /** The free bytes of the machine's disk. */
  free: number
  kinds: DiskKind[]
  /** Docker gave no answer: nobody knows what its containers use, so every folder stays. */
  docker_off: boolean
  /** Why nobody knows who uses what, so everything stays; missing from a daemon that does not say it. */
  users_unknown?: string | null
  /** Since when a run goes on. Missing, like the two below, from a daemon that deletes nothing yet. */
  freeing?: string | null
  /** The last run; one without an end while none goes on was cut off. */
  run?: DiskRun | null
  /** Why the last run came to nothing. */
  run_failed?: string | null
  /** Whether Docker is off, and its machine's settings said what its containers can see. */
  by_settings?: boolean
  /** Missing from a daemon that knows no such machine. */
  docker?: DockerMachine | null
}

export interface DiskKind {
  kind: string
  name: string
  /** Whether it stands chosen before the owner has said anything. */
  ticked: boolean
  /** The mark of the names in `goes`. */
  mark: string
  bytes: number
  /** Whether less than `bytes` may come back, as files that several share go only with the last of them. */
  up_to?: boolean
  things: number
  goes: { name: string; bytes: number }[]
  stays: { name: string; why: string }[]
}

export interface DiskRun {
  began: string
  ended: string | null
  free_before: number
  free_after: number | null
  went: { kind: string; things: number; bytes: number }[]
  stays: { kind: string; name: string; why: string }[]
  /** What Docker gave back to the machine, or why nothing; none where the run ended before that. */
  docker?: { bytes: number } | { nothing: string } | null
}

/** The topic `wishes` of `page.stream`, laid together: what the owner wished for, in the list's order. */
export interface Wishes {
  wishes: Wish[]
  /** How many plans that a wish names can't be read; such a wish keeps its written state. */
  unread: number
}

export interface Wish {
  number: number | null
  /** An action is something the owner does on the page. */
  kind: 'action' | 'wish'
  /** The heading it stands under. */
  section: string | null
  wish: string
  what: string | null
  /** When the owner said it, in the list's words. */
  said: string | null
  /** How far it is, in the list's words; a dropped one says why. */
  state: string
  /** The list's own state, where the rows say otherwise; the same as `state` where every row is done. */
  written: string | null
  rows: { task: string; row: string; state: 'waiting' | 'held' | 'done' | 'dropped' }[]
  /** The rows the list names and no plan has. */
  lost: { task: string; row: string }[]
  prs: Pick<TaskPr, 'owner' | 'repo' | 'number'>[]
}

/** `page.look`: how the page draws the company. The page looks each word up in a list of its own. */
export interface PageLook {
  /** The kind of creature the members of a role are, by role. */
  creatures: Record<string, string>
  /** The emblem that stands for a role where its members are small, by role: a name in `sigils.js`. */
  sigils: Record<string, string>
  /** What an orbit is called; none where the page's own word stands. */
  orbits: Partial<Record<Orbit, string>>
  /** What a role is called, by role; none where that is the role's own word. */
  names: Record<string, string>
}

/** `page.history`: what was done in a task, the newest first. */
export interface Past {
  entries: Done[]
  /** The place to ask on from; none at the first entry. */
  next: string | null
  /** How many of these the page may not show. */
  hidden: number
}

/** One thing done; `at` is none where only the day was written down. A null text is not shown to this reader. */
export type Done = { place: string; day: string; at: string | null } & (
  /** `pr` is its address. */
  | { kind: 'merged'; pr: string }
  | { kind: 'decided'; id: string; text: string | null; replaced_by: string | null }
  | { kind: 'asked'; n: number; text: string | null; ended: Outcome }
)

/** How what was asked of the owner ended. */
export type Outcome =
  | { how: 'merged' | 'closed' | 'approved' | 'rejected' | 'removed' | 'started' | 'published' }
  /** In GitHub's word. */
  | { how: 'ran'; conclusion: string | null }

/** `page.talk`: what was said about a task, the newest first. */
export interface Talk {
  entries: Said[]
  /** The place to ask on from; none at the first entry. */
  next: string | null
  /** How many of these the page may not show. */
  hidden: number
  /** Whom a comment written there now asks; none in the general talk. */
  goes_to?: Reads | null
}

/** Whom a comment asks. */
export type Reads =
  /** Whoever works on a piece, now or once somebody takes it. `by` is none while nobody has it, and for a member without a name; `works`: whether their chat is on it now. */
  | { is: 'piece'; key: string | null; by: string | null; works: boolean }
  /** The team lead of the task, or the managers where `lead` is none; `why` says why no piece is asked. */
  | { is: 'member'; lead: string | null; why: 'epic' | 'no_piece' | 'over' | 'closed' | 'other_program' }

/** One thing said. `place` is its key in the order; `at` is none where only the day was written down. */
export type Said = { place: string; day: string; at: string | null } & (
  /** A sentence or a press of the owner's on the page. */
  | { kind: 'word'; id: string; text: string; files?: Attached[]; task: string | null; row?: string | null; /** The browser it was written in, as he named it. */ browser?: string | null; readers: WordReader[]; /** Whether he can hand it to the team lead now. */ to_lead?: boolean; stands?: Stands; settled: Settled[] }
  /** What the owner said elsewhere; `message` is the id of the whole message that it is, none where that is not known. */
  | { kind: 'said'; message?: string; text: string; settled: Settled[] }
  /** An answer to a word. */
  | { kind: 'answer'; to: string; row?: string | null; by: string | null; text: string | null; files?: Attached[] }
  /** What a member tells him unasked. */
  | { kind: 'note'; row?: string | null; by: string | null; text: string | null; files?: Attached[]; /** What it answers: why that row's time ran out, and which part took it. */ late?: { row: string; part: TimePart } }
  /** One that waits on him: `n` is its number on his list, which it leaves once it ends. */
  | { kind: 'question'; n: number; row?: string | null; by: string | null; text: string | null }
  /** What was merged that day. */
  | { kind: 'merged'; prs: string[] }
  /** How a row of the plan ended; `into` names the rows it was split into, `prs` its requests that merged. */
  | { kind: 'ended'; row: string; end: 'done' | 'dropped' | 'split'; into?: string[]; prs: string[] }
)

/**
 * How far a word is until its answer: it has gone to nobody yet, nobody it waits for has read it, a member has it, or that member is still in the
 * turn in which it read it. The page follows it by the marks `mail` and `staff`.
 */
export type Stands =
  | { is: 'unsent'; since: string }
  /** `to` is none for a member without a name. */
  | { is: 'sent'; to: string | null; since: string }
  /** `since` is none for one that the member put aside without an answer. */
  | { is: 'taken'; by: string | null; role: string | null; since: string | null }
  | { is: 'writing'; by: string | null; role: string | null; since: string }

/** Who got a word: those `asked` answer it, the others got a copy. */
export interface WordReader {
  member: string | null
  asked: boolean
  read: boolean
  /** What it waits for before it answers: a moment, a pull request's link or "an answer". */
  until: string | null
}

/** A decision that stands on what was said. */
export interface Settled {
  id: string
  text: string | null
  replaced_by: string | null
  /** His sentences that get no work of their own. Those that the page may not show are left out, here and below. */
  without_work?: WithoutWork[]
  /** What is done otherwise than he says, or not at all, by older words of his. */
  by_older?: ByOlder[]
}

/** A sentence of his that gets no work of its own: the decision's line holds it, or it asks for nothing. */
export interface WithoutWork {
  text: string
  why: 'settled' | 'no_wish'
}

/** An older decision that is said to settle a sentence, in the place of a question to him. */
export interface ByOlder {
  id: string
  /** The sentence. */
  newer: string
  instead: string
  /** The older decision, and his words there. */
  decision: string
  words: string
  /** What he was asked before those. */
  question?: string
  /** Why they fit. */
  fits: string
  /** Who said as the second person whether they do; none while nobody did. */
  by?: string
  /** Why that one doubts it, so that he is asked. */
  doubt?: string
}

/** The topic `roles` of `page.stream`, laid together: how each role is set up, in the company's order. */
export interface Roles {
  roles: RoleSetup[]
  /** How many could not be read. */
  unread: number
}

export interface RoleSetup {
  id: string
  title: string
  description: string | null
  model: string
  effort: 'medium' | 'high'
  tools: string[]
  /** The skills its prompt names. */
  skills: string[]
  /** What it opens, and when. */
  opens: { when: string; what: string }[]
  /** The whole prompt, one part for each heading, in order. */
  prompt: PromptPart[]
  /** Who holds it now. */
  members: RoleHolder[]
  /** The reviews it gives. */
  reviews: RoleReview[]
  /** The last change of its prompt. */
  changed: { at: string; subject: string | null; pr: Pick<TaskPr, 'owner' | 'repo' | 'number'> | null } | null
}

export interface PromptPart {
  /** The heading's depth, 1 to 6; 0 for text before the first. */
  depth: number
  title: string | null
  /** Markdown without its heading; none, as the title, for a part that is not shown. */
  text: string | null
}

export interface RoleHolder {
  name: string
  /** Whether its session runs this very prompt; none when nobody recorded which it runs. */
  current: boolean | null
}

export interface RoleReview {
  /** What asks for it: `always`, or an importance. */
  asked: string
  /** Any one of these roles gives it. */
  any_of: string[]
  /** The paths that ask for it by themselves. */
  paths: { repo: string; globs: string[] }[]
}

/** What the members do now: the day goes back a minute, the messages half an hour. */
export interface Life {
  day?: RecentDay | null
  moves?: Moves | null
}

/** One way to draw the tasks. */
export interface Shape {
  update(parts: Parts): void
  /** Where it shows the members, each new answer on what they do. */
  live?(life: Life): void
  /**
   * Where a card may stand beside it: what the card covers at each side, px. Held, what is seen stays where it is;
   * else it goes with the middle of the rest.
   */
  cover?(covers: { left: number; right: number }, held: boolean): void
  /** The card of a task came, or without one, went; whether he is flown to its planet. */
  card?(task?: string): boolean
  /** The pieces of a task are on their way, or without one, of none. */
  comes?(task?: string): void
  /** Whether he stands anywhere but where all of the company is in sight. */
  away?(): boolean
  /** Shows all of the company again. */
  whole?(): void
  /** Goes into the task that a step of the page names. */
  into?(task: string): void
  /** Shows what one task did in a playback; without a beat, that none is told. */
  tell?(beat?: { task: string; acts: Act[] }): void
  close(): void
}

/** A kind of proof by which the owner signs in. */
export type ProofKind = 'passkey' | { account: string }

/** What the page at the door needs to ask for proofs: the answer to `/door/start`. */
export interface SignInStart {
  /** What a passkey signs, in base64 for addresses. */
  challenge: string
  providers: { provider: string; name: string }[]
}

/** A new proof, and what its provider calls the account. */
export interface Brought {
  kind: ProofKind
  called: string | null
}

/** Where a browser that is not signed in stands: the answer to every other step at `/door/`. */
export type AtDoor =
  | { is: 'leaves'; to: string }
  /** The kinds it showed, and until when another counts beside them. */
  | { is: 'one_more'; shown: ProofKind[]; until: string }
  /** The code for exactly the new proofs beside it. */
  | { is: 'code'; code: string; brought: Brought[]; until: string }
  | { is: 'waits'; until: string }
  /** What goes with each press; cookies that no script reads go with the rest. */
  | { is: 'in'; press: string }
  | { is: 'gone' }
  /** Whether a restart keeps what it ended. */
  | { is: 'out'; written: boolean }
