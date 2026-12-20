import assert from 'node:assert/strict'
import test from 'node:test'

import * as guideActions from '../src/forest-guide-actions.js'

import {
  FOREST_GUIDE_ACTIONS,
  actionForEncounterState,
  getForestGuideAction,
  presentationForEncounterState,
} from '../src/forest-guide-actions.js'

test('the semantic action manifest covers every inspected animated SVG export', () => {
  const actions = Object.values(FOREST_GUIDE_ACTIONS)

  assert.equal(actions.length, 9)
  assert.equal(new Set(actions.map(({ asset }) => asset)).size, 9)
  assert.ok(actions.every(({ id, asset, evidence }) => (
    id.length > 0
    && asset.startsWith('/assets/characters/alone/actions/')
    && asset.endsWith('.svg')
    && evidence.length > 0
  )))
})

test('encounter stages resolve to authored semantic actions', () => {
  assert.equal(actionForEncounterState({ stage: 'story' }), 'idle-breathe')
  assert.equal(actionForEncounterState({ stage: 'question-one' }), 'gentle-speak')
  assert.equal(actionForEncounterState({ stage: 'question-two' }), 'thoughtful-sway')
  assert.equal(actionForEncounterState({ stage: 'discovery' }), 'surprised-react')
  assert.equal(actionForEncounterState({ stage: 'discovery' }, { lightOffered: true }), 'warm-receive')
  assert.equal(actionForEncounterState({ stage: 'ending' }), 'quiet-reflect')
})

test('encounter presentation keeps character action and visible forest state in one fixed mapping', () => {
  assert.deepEqual(presentationForEncounterState({ stage: 'story' }), {
    action: 'idle-breathe',
    forest: {
      stage: 'story',
      pattern: 'opening',
      atmosphere: 'moonlit-mist',
      discovery: null,
      consequence: 'empty-cradle',
    },
  })
  assert.deepEqual(
    presentationForEncounterState({
      stage: 'discovery',
      pattern: 'thorn-path',
      atmosphere: 'ember-spores',
      discovery: 'ember',
    }, { lightOffered: true }),
    {
      action: 'warm-receive',
      forest: {
        stage: 'discovery',
        pattern: 'thorn-path',
        atmosphere: 'ember-spores',
        discovery: 'ember',
        consequence: 'carried-light',
      },
    },
  )
  assert.equal(presentationForEncounterState({ stage: 'ending' }).action, 'quiet-reflect')
})

test('unknown semantic actions fall back to idle without exposing a missing asset', () => {
  assert.equal(getForestGuideAction('not-an-action'), FOREST_GUIDE_ACTIONS['idle-breathe'])
})


test('guide action target is available only during an uncompleted discovery', () => {
  assert.equal(guideActions.isGuideActionAvailable?.({ stage: 'story' }), false)
  assert.equal(guideActions.isGuideActionAvailable?.({ stage: 'discovery' }), true)
  assert.equal(guideActions.isGuideActionAvailable?.({ stage: 'discovery' }, { lightOffered: true }), false)
  assert.equal(guideActions.isGuideActionAvailable?.({ stage: 'ending' }), false)
})
