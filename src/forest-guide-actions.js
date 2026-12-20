const ACTION_ROOT = '/assets/characters/alone/actions/'

function action(id, file, evidence) {
  return Object.freeze({ id, asset: ACTION_ROOT + file, evidence })
}

// Evidence comes from inspecting the visible pose and intrinsic five-second SMIL motion.
export const FOREST_GUIDE_ACTIONS = Object.freeze({
  'idle-breathe': action('idle-breathe', 'file_7.svg', 'Soft smile with a repeating squash-and-bob cycle.'),
  'warm-receive': action('warm-receive', 'file_4.svg', 'Open smile with the same buoyant body cycle.'),
  'gentle-speak': action('gentle-speak', 'file_5.svg', 'Bright open mouth reads as a friendly spoken response.'),
  'surprised-react': action('surprised-react', 'file_6.svg', 'Wide eyes and round mouth form a clear surprised reaction.'),
  'concerned-listen': action('concerned-listen', 'file_8.svg', 'Lifted eyes and downturned mouth read as attentive concern.'),
  'empathetic-pause': action('empathetic-pause', 'file_10.svg', 'Large reflective eyes and a deeper frown hold a sad pause.'),
  'thoughtful-sway': action('thoughtful-sway', 'file_12.svg', 'Gentle smile with authored side-to-side rotation and flower sway.'),
  'soft-speak': action('soft-speak', 'file_13.svg', 'Mouth path morphs while the body compresses, indicating speech.'),
  'quiet-reflect': action('quiet-reflect', 'Untitled file.svg', 'Closed eyes, downturned mouth, and layered floral motion read as reflection.'),
})

const STAGE_ACTIONS = Object.freeze({
  story: 'idle-breathe',
  'question-one': 'gentle-speak',
  'question-two': 'thoughtful-sway',
  discovery: 'surprised-react',
  ending: 'quiet-reflect',
})

export function getForestGuideAction(actionId) {
  return FOREST_GUIDE_ACTIONS[actionId] ?? FOREST_GUIDE_ACTIONS['idle-breathe']
}

export function actionForEncounterState(state, { lightOffered = false } = {}) {
  if (lightOffered && state.stage === 'discovery') return 'warm-receive'
  return STAGE_ACTIONS[state.stage] ?? 'idle-breathe'
}

export function isGuideActionAvailable(state, { lightOffered = false } = {}) {
  return state?.stage === 'discovery' && !lightOffered
}

export function presentationForEncounterState(state, { lightOffered = false } = {}) {
  return {
    action: actionForEncounterState(state, { lightOffered }),
    forest: {
      stage: state.stage ?? 'story',
      pattern: state.pattern ?? 'opening',
      atmosphere: state.atmosphere ?? 'moonlit-mist',
      discovery: state.discovery ?? null,
      consequence: lightOffered ? 'carried-light' : 'empty-cradle',
    },
  }
}

export const FOREST_GUIDE_ASSETS = Object.freeze(
  Object.values(FOREST_GUIDE_ACTIONS).map(({ asset }) => asset),
)