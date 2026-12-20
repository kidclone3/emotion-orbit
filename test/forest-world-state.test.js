import assert from 'node:assert/strict'
import test from 'node:test'

import { createForestWorldState } from '../src/forest-world-state.js'

test('forest responses become a complete serializable world state', () => {
  const world = createForestWorldState()

  world.apply({
    pattern: 'thorn-path',
    motion: 'surge',
    shape: 'angular',
    atmosphere: 'ember-spores',
    visual: 'anger',
  }, { stage: 'question-one', lightOffered: false })

  assert.deepEqual(world.getState(), {
    pattern: 'thorn-path',
    motion: 'surge',
    shape: 'angular',
    atmosphere: 'ember-spores',
    visual: 'anger',
    stage: 'question-one',
    lightOffered: false,
  })
})

test('forest reset restores opening state idempotently', () => {
  const world = createForestWorldState()
  world.apply({ pattern: 'distant-lights', motion: 'drift', shape: 'scattered', atmosphere: 'firefly-glow', visual: 'melancholy' }, { stage: 'discovery', lightOffered: true })

  assert.equal(world.reset(), true)
  const opening = {
    pattern: 'opening',
    motion: 'breathe',
    shape: 'open',
    atmosphere: 'moonlit-mist',
    visual: 'wonder',
    stage: 'story',
    lightOffered: false,
  }
  assert.deepEqual(world.getState(), opening)
  assert.equal(world.reset(), true)
  assert.deepEqual(world.getState(), opening)
})
