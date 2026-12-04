import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectSlideLink, parseSavedSlideLink, parseSlideLink, sameSlideLink } from '../src/lib/slideLinks.ts'

const link = { version: 1, slideId: '256', activityId: 'activity-a' }
const saved = { ...link, title: 'Quiz du jour' }

test('un tag est interprété uniquement avec un format reconnu et deux identifiants valides', () => {
  assert.deepEqual(parseSlideLink(JSON.stringify(link)), link)
  assert.equal(parseSlideLink('{'), null)
  assert.equal(parseSlideLink({ ...link, version: 2 }), null)
  assert.equal(parseSlideLink({ ...link, slideId: '' }), null)
  assert.equal(parseSlideLink({ ...link, activityId: ' ' }), null)
  assert.equal(parseSavedSlideLink({ id: 'ancienne-activité', title: 'Ancien quiz' }), null)
})

test('une confirmation sur une diapositive ne confirme pas sa copie', () => {
  assert.deepEqual(inspectSlideLink('256', link, null), { state: 'pending', activityId: 'activity-a' })
  assert.deepEqual(inspectSlideLink('256', link, saved), { state: 'confirmed', activityId: 'activity-a' })
  assert.deepEqual(inspectSlideLink('257', link, saved), { state: 'copied', activityId: 'activity-a' })
  assert.deepEqual(inspectSlideLink('257', null, saved), { state: 'copied', activityId: 'activity-a' })
  assert.deepEqual(inspectSlideLink('257', null, null), { state: 'none' })
})

test('remplacer le tag exige une nouvelle confirmation', () => {
  const replaced = { ...link, activityId: 'activity-b' }
  assert.equal(sameSlideLink(link, replaced), false)
  assert.deepEqual(inspectSlideLink('256', replaced, saved), { state: 'pending', activityId: 'activity-b' })
})
