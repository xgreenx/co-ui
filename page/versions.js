// The version of each image on two places, such as testnet and mainnet, side by side.

import { clock, day, el, linked, moment, style, swap } from './dom.js'
import { absent, some } from './parts.js'

/** @import { Image, Parts, Report } from './answers.js' */

// The style comes with the script.
await style('versions.css')

/** @typedef {NonNullable<Report['places']>} Places */

/**
 * What the two pins say together; nothing when they are the same.
 * @param {Image} image
 * @param {Places} places
 */
function gap({ state, releases }, [first, second]) {
  switch (state) {
    case 'same':
      return ''
    case 'testnet_ahead':
      return `${first} is ahead${releases.length ? ` by ${some(releases.length, 'release')}` : ''}`
    case 'mainnet_ahead':
      return `${second} is ahead`
    case 'testnet_only':
      return `not on ${second}`
    case 'digest':
      return 'same version, built twice'
    case 'older':
      return 'an older version is still set somewhere'
    case 'unparsed':
      return 'version can’t be read'
  }
}

/** Whether the two pins are known to differ. @param {Image} image */
const apart = ({ state }) => state !== 'same' && state !== 'unparsed'

/** @param {Image[]} images */
function sum(images) {
  if (!images.length) return 'No image is shown'
  const differ = images.filter(apart).length
  const unknown = images.filter(({ state }) => state === 'unparsed').length
  return [
    differ ? `${differ} of ${images.length} ${differ === 1 ? 'needs' : 'need'} a look` : `${some(images.length - unknown, 'shown is', 'shown are')} the same`,
    ...(unknown ? [`${unknown} not known`] : []),
  ].join(', ')
}

/**
 * @param {Image} image
 * @param {Places} places
 */
function row(image, places) {
  const { name, testnet, mainnet, state, hold } = image
  const said = gap(image, places)
  const first = el('th', '', name, ...(said ? [el('small', 'quiet', said)] : []))
  first.scope = 'row'
  if (hold) {
    const why = [hold.reason, hold.owner].filter(Boolean).join(', ')
    first.append(
      el('small', 'quiet', `may stay so until ${day(hold.expires)}${why ? `: ${why}` : ''} `, ...linked(hold.pr ?? '')),
    )
  }
  const line = el('tr', apart(image) ? 'apart' : '', first)
  line.append(el('td', '', testnet ?? 'not known'), el('td', '', mainnet ?? (state === 'testnet_only' ? 'none' : 'not known')))
  return line
}

/** @param {HTMLElement} place */
export function versions(place) {
  return {
    /** @param {Parts} parts */
    update({ versions }) {
      if (!versions) return swap(place, el('div', '', el('p', 'none quiet', absent(versions, 'the versions'))))
      const { report, failed } = versions
      const since = report ? ` These are from ${moment(report.at)}.` : ''
      const late = failed ? [el('p', 'late', `The versions can’t be read right now.${since}`)] : []
      if (!report) return swap(place, el('div', '', ...late, el('p', 'none quiet', 'No report yet.')))
      const { places = ['testnet', 'mainnet'] } = report
      const head = ['image', ...places].map((name) => {
        const cell = el('th', 'quiet', name.charAt(0).toUpperCase() + name.slice(1))
        cell.scope = 'col'
        return cell
      })
      swap(place, el('div', '',
        el('h2', '', sum(report.images)),
        ...late,
        el('table', '', el('thead', '', el('tr', '', ...head)), el('tbody', '', ...report.images.map((image) => row(image, places)))),
        el('p', 'quiet', `As of ${day(report.at)}, ${clock(new Date(report.at))}. `, ...linked(report.run)),
      ))
    },
  }
}
