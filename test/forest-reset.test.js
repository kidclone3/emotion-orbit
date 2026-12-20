import assert from 'node:assert/strict'
import test from 'node:test'

import { createForestEncounter } from '../src/forest-encounter.js'
import { createForestGuideState } from '../src/forest-guide-state.js'
import { createForestWorldState } from '../src/forest-world-state.js'
import { createForestResetCoordinator } from '../src/forest-reset.js'

const openingEncounter = {
  stage: 'story',
  turn: 0,
  pattern: null,
  discovery: null,
  closed: false,
}

const openingWorld = {
  pattern: 'opening',
  motion: 'breathe',
  shape: 'open',
  atmosphere: 'moonlit-mist',
  visual: 'wonder',
  stage: 'story',
  lightOffered: false,
}

test('full reset clears transcript, encounter, actions, discoveries, carried light, forest, and timers', () => {
  const encounter = createForestEncounter()
  const guideState = createForestGuideState()
  const forestState = createForestWorldState()
  const transcript = ['opening', 'user story', 'guide reply']
  const presentation = { action: 'quiet-reflect', discovery: 'ember' }
  const clearedTimers = []

  encounter.respond('I am angry they ignored me')
  guideState.offerLight('discovery')
  forestState.apply({
    pattern: 'thorn-path',
    motion: 'surge',
    shape: 'angular',
    atmosphere: 'ember-spores',
    visual: 'anger',
  }, { stage: 'discovery', lightOffered: true })

  const reset = createForestResetCoordinator({
    encounter,
    guideState,
    forestState,
    resetGuide: () => { presentation.action = 'idle-breathe' },
    resetTranscript: () => transcript.splice(0, transcript.length, 'opening'),
    resetInterface: () => { presentation.discovery = null },
    clearTimer: (timer) => clearedTimers.push(timer),
  })
  reset.trackTimer(41)
  reset.trackTimer(42)

  assert.equal(reset.run(), true)
  assert.deepEqual(encounter.getState(), openingEncounter)
  assert.deepEqual(guideState.getState(), { lightOffered: false, consequence: 'empty-cradle' })
  assert.deepEqual(forestState.getState(), openingWorld)
  assert.deepEqual(transcript, ['opening'])
  assert.deepEqual(presentation, { action: 'idle-breathe', discovery: null })
  assert.deepEqual(clearedTimers, [41, 42])
  assert.deepEqual(reset.getState(), { pendingTimers: 0, resets: 1 })
})

test('full reset is idempotent and never restarts persistent resources', () => {
  let guideResets = 0
  let transcriptResets = 0
  let interfaceResets = 0
  let resourceStarts = 0
  const reset = createForestResetCoordinator({
    encounter: createForestEncounter(),
    guideState: createForestGuideState(),
    forestState: createForestWorldState(),
    resetGuide: () => { guideResets += 1 },
    resetTranscript: () => { transcriptResets += 1 },
    resetInterface: () => { interfaceResets += 1 },
    startResources: () => { resourceStarts += 1 },
  })

  reset.run()
  reset.run()

  assert.equal(guideResets, 2)
  assert.equal(transcriptResets, 2)
  assert.equal(interfaceResets, 2)
  assert.equal(resourceStarts, 0)
  assert.deepEqual(reset.getState(), { pendingTimers: 0, resets: 2 })
})
