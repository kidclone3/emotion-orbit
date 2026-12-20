const freeze = (value) => Object.freeze(value)

export const FOREST_PATTERNS = freeze({
  DISTANT_LIGHTS: freeze({
    id: 'distant-lights',
    visual: 'melancholy',
    palette: 'twilight',
    motion: 'drift',
    shape: 'scattered',
    atmosphere: 'firefly-glow',
    sphere: freeze({ energy: 0.32, flowSpeed: 0.09, pulseRate: 0.08 }),
    text: 'Across the forest, several lights drift farther apart. One remains near the path.',
    firstQuestion: 'Was it their absence that stayed with you, or what it made you think about yourself?',
    secondQuestion: 'If the forest could hold one part of that story without explaining it, which part should it keep?',
  }),
  THORN_PATH: freeze({
    id: 'thorn-path',
    visual: 'anger',
    palette: 'ember',
    motion: 'surge',
    shape: 'angular',
    atmosphere: 'ember-spores',
    sphere: freeze({ energy: 1.58, flowSpeed: 0.74, pulseRate: 0.78 }),
    text: 'Fine red branches rise along the path. They do not block the way, but they refuse to be ignored.',
    firstQuestion: 'What needed to be heard in that moment?',
    secondQuestion: 'Would you rather the forest carry the force of it, or show what the force was protecting?',
  }),
  ECHOING_FOG: freeze({
    id: 'echoing-fog',
    visual: 'wonder',
    palette: 'moonlit',
    motion: 'veil',
    shape: 'divided',
    atmosphere: 'silver-mist',
    sphere: freeze({ energy: 0.84, flowSpeed: 0.32, pulseRate: 0.42 }),
    text: 'The path divides inside a pale moving fog. Each direction returns a different fragment of your words.',
    firstQuestion: 'Which part feels unfinished: the choice, the consequence, or something you cannot yet name?',
    secondQuestion: 'What would you want to notice before taking even one step?',
  }),
})

export const FOREST_DISCOVERIES = freeze({
  WATCHER: freeze({
    id: 'watcher',
    kind: 'character',
    name: 'The Watcher',
    text: 'Between two distant lights, a quiet figure turns toward you. It has been counting every place where someone might have noticed.',
    prompt: 'You may speak to it, watch it, or continue along the path.',
  }),
  EMBER: freeze({
    id: 'ember',
    kind: 'character',
    name: 'Ember',
    text: 'A small figure steps out from the red branches. Its light is fierce, but both hands are wrapped around something fragile.',
    prompt: 'You may ask what it protects, watch it, or continue along the path.',
  }),
  UNFINISHED_GATE: freeze({
    id: 'unfinished-gate',
    kind: 'phenomenon',
    name: 'The Unfinished Gate',
    text: 'The fog opens around a gate with no wall and no destination beyond it. New marks appear whenever you try to read the old ones.',
    prompt: 'You may touch the gate, wait beside it, or continue along the path.',
  }),
})

const PATTERN_RULES = [
  {
    pattern: FOREST_PATTERNS.THORN_PATH,
    terms: ['angry', 'anger', 'furious', 'mad', 'hate', 'unfair', 'ignored', 'argument', 'fight'],
  },
  {
    pattern: FOREST_PATTERNS.DISTANT_LIGHTS,
    terms: ['alone', 'lonely', 'left out', 'without me', 'without asking me', 'nobody', 'no one', 'forgot', 'excluded'],
  },
]

function selectPattern(story) {
  const normalized = ` ${story.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `
  return PATTERN_RULES.find(({ terms }) => terms.some((term) => normalized.includes(` ${term} `)))?.pattern
    ?? FOREST_PATTERNS.ECHOING_FOG
}

function discoveryFor(pattern) {
  if (pattern === FOREST_PATTERNS.DISTANT_LIGHTS) return FOREST_DISCOVERIES.WATCHER
  if (pattern === FOREST_PATTERNS.THORN_PATH) return FOREST_DISCOVERIES.EMBER
  return FOREST_DISCOVERIES.UNFINISHED_GATE
}

function worldFor(pattern, text) {
  return {
    pattern: pattern.id,
    visual: pattern.visual,
    palette: pattern.palette,
    motion: pattern.motion,
    shape: pattern.shape,
    atmosphere: pattern.atmosphere,
    sphere: { ...pattern.sphere },
    text,
  }
}

const progressFor = (step, terminal = false) => ({ step, total: 4, terminal })

const createInitialState = () => ({
  stage: 'story',
  turn: 0,
  pattern: null,
  discovery: null,
  closed: false,
})

export function createForestEncounter() {
  let state = createInitialState()

  function update(next) {
    state = { ...state, ...next, turn: state.turn + 1 }
  }

  return {
    getOpening() {
      return {
        speaker: 'Alone',
        text: 'Most people arrive carrying something. You do not have to name yours yet. What was still on your mind before you came here?',
      }
    },

    getState() {
      return { ...state }
    },

    reset() {
      state = createInitialState()
      return true
    },

    respond(input) {
      const message = String(input ?? '').trim()
      if (state.closed) {
        return { type: 'closed', text: 'This path has ended for now.', progress: progressFor(4, true) }
      }
      if (!message) {
        return { type: 'invalid', text: 'The forest waits for a few words.', progress: progressFor(state.turn) }
      }

      if (state.stage === 'story') {
        const pattern = selectPattern(message)
        update({ stage: 'question-one', pattern: pattern.id })
        return {
          type: 'guided-question',
          speaker: 'Alone',
          text: pattern.firstQuestion,
          world: worldFor(pattern, pattern.text),
          progress: progressFor(state.turn),
        }
      }

      const pattern = Object.values(FOREST_PATTERNS).find(({ id }) => id === state.pattern)
      if (state.stage === 'question-one') {
        update({ stage: 'question-two' })
        return {
          type: 'guided-question',
          speaker: 'Alone',
          text: pattern.secondQuestion,
          world: worldFor(pattern, 'The forest keeps your answer without giving it a name.'),
          progress: progressFor(state.turn),
        }
      }

      if (state.stage === 'question-two') {
        const discovery = discoveryFor(pattern)
        update({ stage: 'discovery', discovery: discovery.id })
        return {
          type: 'discovery',
          speaker: discovery.name,
          text: discovery.prompt,
          discovery,
          world: worldFor(pattern, discovery.text),
          progress: progressFor(state.turn),
        }
      }

      update({ stage: 'ending', closed: true })
      return {
        type: 'ending',
        speaker: 'Alone',
        text: 'The forest does not keep you here. The path changes shape behind you, leaving only what you noticed.',
        world: worldFor(
          pattern,
          'The discovered shape recedes into the forest. A narrow line of light remains where the path changed.',
        ),
        progress: progressFor(state.turn, true),
      }
    },
  }
}
