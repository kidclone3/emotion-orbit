import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createForestEncounter,
  FOREST_DISCOVERIES,
  FOREST_PATTERNS,
} from '../src/forest-encounter.js'

test('opens with Alone as a guide without assigning the user an emotion', () => {
  const encounter = createForestEncounter()

  assert.deepEqual(encounter.getState(), {
    stage: 'story',
    turn: 0,
    pattern: null,
    discovery: null,
    closed: false,
  })
  assert.equal(encounter.getOpening().speaker, 'Alone')
  assert.match(encounter.getOpening().text, /do not have to name/i)
  assert.doesNotMatch(encounter.getOpening().text, /you (?:are|feel)/i)
})

test('the first story selects one of three world patterns and asks a contextual question', () => {
  const cases = [
    ['Everyone went out without asking me', FOREST_PATTERNS.DISTANT_LIGHTS],
    ['I am angry that they ignored what I said', FOREST_PATTERNS.THORN_PATH],
    ['I keep going in circles and cannot decide', FOREST_PATTERNS.ECHOING_FOG],
  ]

  for (const [story, expectedPattern] of cases) {
    const encounter = createForestEncounter()
    const result = encounter.respond(story)

    assert.equal(result.type, 'guided-question')
    assert.equal(result.world.pattern, expectedPattern.id)
    assert.ok(result.world.text.length > 0)
    assert.equal(encounter.getState().stage, 'question-one')
  }
})

test('pattern keywords match complete words instead of substrings', () => {
  const encounter = createForestEncounter()

  const result = encounter.respond('I made a choice, but I still cannot decide whether it was right')

  assert.equal(result.world.pattern, FOREST_PATTERNS.ECHOING_FOG.id)
})

test('each pattern exposes a distinct environment response contract', () => {
  const responses = [
    createForestEncounter().respond('Everyone went without me').world,
    createForestEncounter().respond('I am furious about the fight').world,
    createForestEncounter().respond('I cannot decide which way to go').world,
  ]

  assert.equal(new Set(responses.map(({ pattern }) => pattern)).size, 3)
  assert.equal(new Set(responses.map(({ palette }) => palette)).size, 3)
  assert.equal(new Set(responses.map(({ motion }) => motion)).size, 3)
  assert.equal(new Set(responses.map(({ shape }) => shape)).size, 3)
  assert.equal(new Set(responses.map(({ atmosphere }) => atmosphere)).size, 3)
  assert.equal(new Set(responses.map(({ sphere }) => sphere.energy)).size, 3)
  assert.equal(new Set(responses.map(({ sphere }) => sphere.flowSpeed)).size, 3)
  assert.equal(new Set(responses.map(({ sphere }) => sphere.pulseRate)).size, 3)
  assert.ok(responses.every(({ visual }) => ['melancholy', 'anger', 'wonder'].includes(visual)))
})

test('two guided answers lead to a system-selected discovery', () => {
  const cases = [
    ['I was left out again', 'It made me think nobody notices me', FOREST_DISCOVERIES.WATCHER],
    ['I am furious about the argument', 'I wanted them to hear me', FOREST_DISCOVERIES.EMBER],
    ['I cannot decide what to do next', 'Every option feels unfinished', FOREST_DISCOVERIES.UNFINISHED_GATE],
  ]

  for (const [story, firstAnswer, expectedDiscovery] of cases) {
    const encounter = createForestEncounter()
    encounter.respond(story)
    const secondQuestion = encounter.respond(firstAnswer)
    const discovery = encounter.respond('I would rather look at it before deciding')

    assert.equal(secondQuestion.type, 'guided-question')
    assert.equal(discovery.type, 'discovery')
    assert.equal(discovery.discovery.id, expectedDiscovery.id)
    assert.equal(encounter.getState().stage, 'discovery')
  }
})

test('every response reports bounded encounter progress', () => {
  const encounter = createForestEncounter()
  const responses = [
    encounter.respond('I cannot decide which path to take'),
    encounter.respond('The consequence is what stays with me'),
    encounter.respond('I want to notice what is already here'),
    encounter.respond('I will keep walking'),
  ]

  assert.deepEqual(
    responses.map(({ progress }) => progress),
    [
      { step: 1, total: 4, terminal: false },
      { step: 2, total: 4, terminal: false },
      { step: 3, total: 4, terminal: false },
      { step: 4, total: 4, terminal: true },
    ],
  )
})

test('the encounter closes after one response to the discovery and keeps state in memory only', () => {
  const encounter = createForestEncounter()
  encounter.respond('Everyone left without me')
  encounter.respond('I wondered whether I mattered')
  encounter.respond('I want to understand it')

  const ending = encounter.respond('I will keep walking for now')

  assert.equal(ending.type, 'ending')
  assert.equal(encounter.getState().closed, true)
  assert.equal(encounter.respond('another message').type, 'closed')
  assert.equal('save' in encounter, false)
})


test('reset restores the complete encounter state and is idempotent', () => {
  const encounter = createForestEncounter()
  encounter.respond('Everyone left without me')
  encounter.respond('I wondered whether I mattered')
  encounter.respond('I want to understand it')
  encounter.respond('I will keep walking')

  assert.equal(encounter.reset(), true)
  assert.deepEqual(encounter.getState(), {
    stage: 'story',
    turn: 0,
    pattern: null,
    discovery: null,
    closed: false,
  })
  assert.equal(encounter.reset(), true)
  assert.deepEqual(encounter.getState(), {
    stage: 'story',
    turn: 0,
    pattern: null,
    discovery: null,
    closed: false,
  })
})
