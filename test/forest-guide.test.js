import assert from 'node:assert/strict'
import test from 'node:test'

import { createForestGuideState, guideArrivalPose, GUIDE_RENDER_BUDGET } from '../src/forest-guide-state.js'

test('the guide accepts one offered light only after discovery and keeps it through the ending', () => {
  const guide = createForestGuideState()

  assert.equal(guide.offerLight('story').accepted, false)
  assert.deepEqual(guide.getState(), { lightOffered: false, consequence: 'empty-cradle' })

  const offered = guide.offerLight('discovery')
  assert.equal(offered.accepted, true)
  assert.match(offered.announcement, /light rests in Alone's lantern/i)
  assert.deepEqual(guide.getState(), { lightOffered: true, consequence: 'carried-light' })

  assert.equal(guide.offerLight('ending').accepted, false)
  assert.equal(guide.getEndingConsequence(), 'A warm light travels with Alone beyond the closing path.')

  guide.reset()
  assert.deepEqual(guide.getState(), { lightOffered: false, consequence: 'empty-cradle' })
  assert.equal(guide.getEndingConsequence(), '')
})

test('arrival pose is deterministic and reduced motion resolves immediately', () => {
  assert.deepEqual(guideArrivalPose(0, false), { progress: 0, y: -1.4, scale: 0.72, opacity: 0 })
  assert.deepEqual(guideArrivalPose(1, false), { progress: 1, y: 0, scale: 1, opacity: 1 })
  assert.deepEqual(guideArrivalPose(0, true), { progress: 1, y: 0, scale: 1, opacity: 1 })
})

test('the embodied guide has an explicit provisional render budget', () => {
  assert.deepEqual(GUIDE_RENDER_BUDGET, {
    maxDrawCalls: 24,
    maxTriangles: 400000,
    maxTextures: 2,
    maxPixelRatio: 1.35,
  })
})
