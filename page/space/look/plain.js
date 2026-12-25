// The look that the page brings along.

import { chooser } from './chooser.js'
import { creatures } from './creatures.js'
import { balls, dead } from './dead.js'
import { far } from './far.js'
import { pods } from './pods.js'
import { sky } from './sky.js'
import { star } from './star.js'
import { system } from './system.js'
import { worlds } from './worlds.js'

/** @import { Look } from '../look.js' */

/** @type {Look} */
export const plain = { planet: worlds, system, star, dead, balls, far, sky, flock: creatures, pods, chooser }
