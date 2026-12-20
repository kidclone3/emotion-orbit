import './style.css'
import { EMOTIONS } from './emotions.js'
import { resolveInitialQuality } from './render-policy.js'
import { createForestEncounter } from './forest-encounter.js'
import { ForestGuideLayer } from './forest-guide.js'
import { isGuideActionAvailable, presentationForEncounterState } from './forest-guide-actions.js'
import { createForestGuideState } from './forest-guide-state.js'
import { createForestResetCoordinator } from './forest-reset.js'
import { createForestWorldState } from './forest-world-state.js'
import { probeWebGLCapability } from './webgl-capability.js'

const encounter = createForestEncounter()
const guideState = createForestGuideState()
const opening = encounter.getOpening()
const STAGES = ['story', 'question-one', 'question-two', 'discovery', 'ending']
const OPENING_VISUAL = {
  ...EMOTIONS.wonder,
  primary: '#315f4d',
  accent: '#d0b56e',
  background: '#020705',
  glow: '#5abf8c',
  energy: 0.38,
  flowSpeed: 0.12,
  pulseRate: 0.16,
  orbit: 0.34,
  aperture: 0.58,
}
const STAGE_COPY = {
  story: {
    label: 'Your story',
    placeholder: 'Tell Alone what was on your mind…',
    note: 'Begin anywhere. The forest responds without deciding what your story means.',
  },
  'question-one': {
    label: 'First guided question',
    placeholder: 'Answer in your own words…',
    note: 'The forest has chosen one response pattern. Your words stay in this session.',
  },
  'question-two': {
    label: 'Second guided question',
    placeholder: 'Notice what changes, then answer…',
    note: 'One final question before the forest reveals what is waiting.',
  },
  discovery: {
    label: 'Your response to the discovery',
    placeholder: 'Speak, watch, touch, or keep walking…',
    note: 'This is the last response. The path will close after you choose what to do.',
  },
  ending: {
    label: 'Encounter complete',
    placeholder: 'This encounter has ended.',
    note: 'Nothing from this encounter is saved after the session ends.',
  },
}

const app = document.querySelector('#app')
app.innerHTML = `
<main class="experience" data-emotion="wonder" data-encounter-stage="story" data-forest-pattern="opening" data-forest-motion="breathe" data-forest-shape="open">
  <header class="topbar">
    <div class="brand" aria-label="Emotion Orbit">
      <span class="brand-mark" aria-hidden="true"></span>
      <span>EMOTION ORBIT</span>
    </div>
    <div class="session-tools">
      <p class="session-mark">ONE SESSION <span aria-hidden="true">·</span> ONE PATH</p>
      <button class="reset-control" id="reset-encounter" type="button">Reset encounter</button>
    </div>
  </header>

  <section class="copy" aria-labelledby="main-title">
    <p class="chapter-label">CHAPTER I <span aria-hidden="true">/</span> THE HIDDEN FOREST</p>
    <h1 id="main-title">The forest makes room <em>for what you bring.</em></h1>
    <p class="product-thesis">A brief encounter shaped by one story, two questions, and what the path chooses to reveal.</p>
    <p class="intro" id="emotion-copy">Alone walks beside you as a guide. It will not tell you what you feel.</p>

    <div class="encounter-status" aria-label="Encounter progress">
      <p class="field-transition" id="field-transition">The path is waiting.</p>
      <ol class="stage-track" id="stage-track">
        <li data-stage="story" class="is-current"><span>01</span> Story</li>
        <li data-stage="question-one"><span>02</span> Listen</li>
        <li data-stage="question-two"><span>03</span> Notice</li>
        <li data-stage="discovery"><span>04</span> Discover</li>
        <li data-stage="ending"><span>05</span> Leave</li>
      </ol>
    </div>

    <aside class="world-event" id="world-event" aria-live="polite">
      <span>THE FOREST <b>· OPENING</b></span>
      <p>Mist moves between roots that have not chosen where to grow.</p>
    </aside>

    <section class="chat-panel" aria-label="Guided encounter in the hidden forest">
      <div class="chat-log" id="chat-log" role="log" aria-live="polite" aria-relevant="additions">
        <article class="chat-message is-guide"><span>${opening.speaker}</span><p>${opening.text}</p></article>
      </div>
      <form class="mood-form" id="chat-form">
        <label class="prompt-label" id="input-label" for="chat-input">${STAGE_COPY.story.label}</label>
        <div class="input-row">
          <textarea id="chat-input" name="message" rows="2" maxlength="2000" aria-describedby="form-note" placeholder="${STAGE_COPY.story.placeholder}" required></textarea>
          <button id="send-button" type="submit"><span>Continue</span><svg aria-hidden="true" viewBox="0 0 16 16"><path d="M3 13 13 3M6 3h7v7"/></svg></button>
        </div>
        <p class="form-note" id="form-note" role="status" aria-live="polite">${STAGE_COPY.story.note}</p>
      </form>
    </section>
  </section>

  <div class="scene-wrap" id="scene-wrap" aria-hidden="true">
    <div class="scene" id="scene"></div>
    <div class="forest-world">
      <div class="moon-haze"></div>
      <div class="path-glow"></div>
      <div class="fog fog-one"></div>
      <div class="fog fog-two"></div>
      <div class="fireflies">
        ${Array.from({ length: 12 }, (_, index) => `<i style="--i:${index}"></i>`).join('')}
      </div>
      <div class="discovery-shape"><i></i><b></b></div>
    </div>
  </div>
  <div class="guide-layer" id="guide-layer">
    <div class="guide-stage" id="guide-stage" aria-hidden="true"></div>
    <button class="guide-action-target" id="guide-action-target" type="button" aria-label="Offer your light to Alone" disabled hidden></button>
  </div>

  <aside class="discovery-card" id="discovery-card" aria-live="polite" hidden>
    <p id="discovery-kind">A PRESENCE IN THE FOREST</p>
    <h2 id="discovery-name">The Watcher</h2>
    <div class="discovery-rule" aria-hidden="true"></div>
    <p id="discovery-text"></p>
    <button class="world-action" id="world-action" type="button" disabled>
      <span class="world-action-mark" aria-hidden="true"></span>
      <span><b>Offer your light</b><small>Press L · tap Alone · or choose here</small></span>
    </button>
  </aside>

  <p class="render-status" id="render-status" role="status" aria-live="polite" hidden></p>
  <p class="sr-only" id="emotion-announcement" aria-live="polite"></p>
  <p class="sr-only" id="world-action-status" role="status" aria-live="assertive"></p>
</main>`

const $ = (selector) => document.querySelector(selector)
const experience = $('.experience')
const sceneMount = $('#scene')
const sceneWrap = $('#scene-wrap')
const guideLayer = $('#guide-layer')
const guideMount = $('#guide-stage')
const guideActionTarget = $('#guide-action-target')
const emotionCopy = $('#emotion-copy')
const fieldTransition = $('#field-transition')
const announcement = $('#emotion-announcement')
const formNote = $('#form-note')
const chatForm = $('#chat-form')
const chatInput = $('#chat-input')
const chatLog = $('#chat-log')
const chatSubmit = $('#send-button')
const inputLabel = $('#input-label')
const renderStatus = $('#render-status')
const worldEvent = $('#world-event')
const discoveryCard = $('#discovery-card')
const discoveryKind = $('#discovery-kind')
const discoveryName = $('#discovery-name')
const discoveryText = $('#discovery-text')
const worldAction = $('#world-action')
const worldActionStatus = $('#world-action-status')
const resetControl = $('#reset-encounter')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const params = new URLSearchParams(location.search)
const requestedQuality = ['low', 'balanced', 'high'].includes(params.get('quality'))
  ? params.get('quality')
  : 'auto'
const quality = resolveInitialQuality({
  requested: requestedQuality,
  coarsePointer: matchMedia('(pointer: coarse)').matches,
  hardwareConcurrency: navigator.hardwareConcurrency,
  deviceMemory: navigator.deviceMemory,
})
const seedValue = Number(params.get('seed'))
const seed = Number.isFinite(seedValue) && params.has('seed') ? seedValue : 17

guideMount.addEventListener('guideassetstatus', (event) => {
  if (event.detail.status === 'fallback') showRenderStatus('fallback', event.detail.message)
})

function showRenderStatus(status, message) {
  renderStatus.hidden = false
  renderStatus.dataset.status = status
  renderStatus.textContent = message
}

sceneMount.addEventListener('foreststatus', (event) => {
  if (event.detail.status === 'fallback') showRenderStatus('fallback', event.detail.message)
})

function createStaticForestExperience() {
  const worldState = createForestWorldState()
  return {
    ready: Promise.resolve(false),
    worldState,
    setWorld: (world, options) => worldState.apply(world, options),
    pulse() {},
    reset: () => worldState.reset(),
    scheduleResize() {},
    setHidden() {},
    destroy() {},
    getState: () => ({ renderer: 'static-forest', asset: '/assets/forest/hidden-forest-wide.png', assetStatus: 'fallback', world: worldState.getState() }),
  }
}

function renderStaticFallback() {
  experience.classList.add('is-fallback')
  sceneMount.innerHTML = '<img class="static-forest-plate" src="/assets/forest/hidden-forest-wide.png" alt="">'
  showRenderStatus('fallback', 'The forest is using its still-image fallback. The encounter remains available.')
}

const webglCapability = probeWebGLCapability()
let forest
const guide = new ForestGuideLayer({ mount: guideMount, reducedMotion: reduceMotion })
if (!webglCapability.supported) {
  renderStaticFallback()
  forest = createStaticForestExperience()
} else {
  try {
    const { ForestExperience } = await import('./forest-experience.js')
    forest = new ForestExperience({ mount: sceneMount, reduceMotion, quality, seed })
  } catch {
    renderStaticFallback()
    forest = createStaticForestExperience()
  }
}

function syncGuideActionTarget(state = encounter.getState()) {
  const available = isGuideActionAvailable(state, { lightOffered: guideState.getState().lightOffered })
  guideActionTarget.hidden = !available
  guideActionTarget.disabled = !available
  guideLayer.dataset.actionAvailable = String(available)
  return available
}

function offerLight() {
  const stage = encounter.getState().stage
  const result = guideState.offerLight(stage)
  if (!result.accepted) return false
  guide.offerLight()
  const currentWorld = forest.getState().world
  forest.setWorld(currentWorld, { stage, lightOffered: true })
  syncPresentation(encounter.getState())
  worldAction.disabled = true
  worldAction.classList.add('is-complete')
  worldAction.querySelector('b').textContent = 'Light offered'
  worldAction.querySelector('small').textContent = 'Alone will carry it beyond this encounter'
  discoveryText.textContent = result.announcement
  worldActionStatus.textContent = result.announcement
  fieldTransition.textContent = 'A light now travels with Alone.'
  forest.pulse()
  return true
}

function setCssPalette(visual) {
  document.documentElement.style.setProperty('--emotion-primary', visual.primary)
  document.documentElement.style.setProperty('--emotion-accent', visual.accent)
  document.documentElement.style.setProperty('--emotion-bg', visual.background)
  document.documentElement.style.setProperty('--emotion-glow', visual.glow)
}

function applyVisualState(world, progress) {
  const baseVisual = EMOTIONS[world.visual]
  const stageScale = progress.terminal ? 0.28 : 1 + Math.max(0, progress.step - 1) * 0.14
  const visual = {
    ...baseVisual,
    energy: world.sphere.energy * stageScale,
    flowSpeed: world.sphere.flowSpeed * stageScale,
    pulseRate: world.sphere.pulseRate * stageScale,
    foldDepth: baseVisual.foldDepth * stageScale,
    orbit: baseVisual.orbit * (progress.terminal ? 0.22 : stageScale),
  }

  forest.setWorld(world, {
    stage: encounter.getState().stage,
    lightOffered: guideState.getState().lightOffered,
  })
  experience.dataset.emotion = world.visual
  setCssPalette(visual)
  announcement.textContent = `The forest shifts to ${world.palette}: ${world.motion} motion with ${world.atmosphere.replaceAll('-', ' ')}.`
}

function appendMessage(role, text, authorLabel) {
  const article = document.createElement('article')
  article.className = `chat-message is-${role}`
  const author = document.createElement('span')
  author.textContent = authorLabel
  const body = document.createElement('p')
  body.textContent = text
  article.append(author, body)
  chatLog.append(article)
  chatLog.scrollTop = chatLog.scrollHeight
}

function syncStage(stage) {
  const stageIndex = STAGES.indexOf(stage)
  experience.dataset.encounterStage = stage
  document.querySelectorAll('#stage-track li').forEach((item) => {
    const itemIndex = STAGES.indexOf(item.dataset.stage)
    const isCurrent = itemIndex === stageIndex
    item.classList.toggle('is-current', isCurrent)
    item.classList.toggle('is-complete', itemIndex < stageIndex)
    if (isCurrent) item.setAttribute('aria-current', 'step')
    else item.removeAttribute('aria-current')
  })

  const copy = STAGE_COPY[stage]
  inputLabel.textContent = copy.label
  chatInput.placeholder = copy.placeholder
  formNote.textContent = copy.note
}

function syncPresentation(state) {
  const presentation = presentationForEncounterState({
    ...state,
    pattern: experience.dataset.forestPattern,
    atmosphere: experience.dataset.forestAtmosphere,
    discovery: experience.dataset.discovery,
  }, { lightOffered: guideState.getState().lightOffered })
  guide.setAction(presentation.action)
  experience.dataset.consequence = presentation.forest.consequence
  syncGuideActionTarget(state)
  return presentation
}

function revealDiscovery(discovery) {
  experience.dataset.discovery = discovery.id
  discoveryKind.textContent = discovery.kind === 'character'
    ? 'CHARACTER DISCOVERED'
    : 'FOREST PHENOMENON'
  discoveryName.textContent = discovery.name
  discoveryText.textContent = discovery.text
  discoveryCard.hidden = false
  worldAction.disabled = false
}

function applyWorldResponse(result) {
  const state = encounter.getState()
  syncStage(state.stage)

  if (result.world) {
    experience.dataset.forestPattern = result.world.pattern
    experience.dataset.forestMotion = result.world.motion
    experience.dataset.forestShape = result.world.shape
    experience.dataset.forestAtmosphere = result.world.atmosphere
    experience.dataset.worldVisual = result.world.visual
    worldEvent.dataset.pattern = result.world.pattern
    worldEvent.querySelector('span b').textContent = `· ${result.world.pattern.replaceAll('-', ' ').toUpperCase()}`
    worldEvent.querySelector('p').textContent = result.world.text
    applyVisualState(result.world, result.progress)
    forest.pulse()
  }

  if (result.type === 'guided-question') {
    emotionCopy.textContent = state.stage === 'question-one'
      ? 'The forest answers with a pattern, not a verdict.'
      : 'The first answer settles into the path. Alone asks once more.'
    fieldTransition.textContent = state.stage === 'question-one'
      ? 'The environment has shifted.'
      : 'The pattern gathers around your answer.'
  }

  if (result.type === 'discovery') {
    emotionCopy.textContent = 'Something distinct has stepped out of the pattern.'
    fieldTransition.textContent = `${result.discovery.name} has been discovered.`
    revealDiscovery(result.discovery)
  }

  if (result.type === 'ending') {
    emotionCopy.textContent = 'The guide leaves the meaning with you.'
    fieldTransition.textContent = 'The path closes behind you.'
    discoveryKind.textContent = 'THE ENCOUNTER CLOSES'
    discoveryName.textContent = 'A line of light remains'
    const consequence = guideState.getEndingConsequence()
    discoveryText.textContent = consequence || result.world.text
    discoveryCard.hidden = false
    worldAction.disabled = true
    guide.setEnding()
  }

  syncPresentation(state)
}

chatForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const message = chatInput.value.trim()
  if (!message || encounter.getState().closed) {
    chatInput.focus()
    return
  }

  const result = encounter.respond(message)
  appendMessage('user', message, 'You')
  chatInput.value = ''

  appendMessage(
    result.type === 'discovery' ? 'discovery' : 'guide',
    result.text,
    result.speaker ?? 'Forest',
  )
  applyWorldResponse(result)

  if (result.type === 'ending') {
    chatInput.disabled = true
    chatSubmit.disabled = true
    chatSubmit.querySelector('span').textContent = 'Complete'
  } else {
    chatInput.focus()
  }
})

chatInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    chatForm.requestSubmit()
  }
})

worldAction.addEventListener('click', offerLight)
guideActionTarget.addEventListener('click', offerLight)
document.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'l' && !event.repeat && document.activeElement !== chatInput && syncGuideActionTarget()) offerLight()
})

const handleResize = forest.scheduleResize
const handleVisibilityChange = () => forest.setHidden(document.hidden)
const sceneObserver = new ResizeObserver(forest.scheduleResize)

function shutdown() {
  sceneObserver.disconnect()
  removeEventListener('resize', handleResize)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  forest.destroy()
  guide.destroy()
}

addEventListener('beforeunload', shutdown, { once: true })
addEventListener('resize', handleResize, { passive: true })
sceneObserver.observe(sceneWrap)
document.addEventListener('visibilitychange', handleVisibilityChange)
setCssPalette(OPENING_VISUAL)
syncStage('story')

function resetTranscript() {
  chatLog.replaceChildren()
  appendMessage('guide', opening.text, opening.speaker)
}

function resetInterface() {
  experience.dataset.emotion = 'wonder'
  experience.dataset.encounterStage = 'story'
  experience.dataset.forestPattern = 'opening'
  experience.dataset.forestMotion = 'breathe'
  experience.dataset.forestShape = 'open'
  experience.dataset.forestAtmosphere = 'moonlit-mist'
  delete experience.dataset.discovery
  delete experience.dataset.consequence
  delete experience.dataset.worldVisual

  syncStage('story')
  syncPresentation(encounter.getState())
  emotionCopy.textContent = 'Alone walks beside you as a guide. It will not tell you what you feel.'
  fieldTransition.textContent = 'The path is waiting.'
  worldEvent.dataset.pattern = 'opening'
  worldEvent.querySelector('span b').textContent = '· OPENING'
  worldEvent.querySelector('p').textContent = 'Mist moves between roots that have not chosen where to grow.'
  discoveryCard.hidden = true
  discoveryKind.textContent = 'A PRESENCE IN THE FOREST'
  discoveryName.textContent = 'The Watcher'
  discoveryText.textContent = ''
  worldAction.disabled = true
  worldAction.classList.remove('is-complete')
  worldAction.querySelector('b').textContent = 'Offer your light'
  worldAction.querySelector('small').textContent = 'Press L · tap Alone · or choose here'
  chatInput.disabled = false
  chatInput.value = ''
  chatSubmit.disabled = false
  chatSubmit.querySelector('span').textContent = 'Continue'
  worldActionStatus.textContent = ''
  setCssPalette(OPENING_VISUAL)
}

const resetCoordinator = createForestResetCoordinator({
  encounter,
  guideState,
  forestState: forest.worldState,
  resetForest: () => forest.reset(),
  resetGuide: () => guide.reset(),
  resetTranscript,
  resetInterface,
})

function resetEncounter() {
  resetCoordinator.run()
  announcement.textContent = 'The encounter has restarted. The forest returns to its opening state.'
  chatInput.focus()
  return true
}

resetControl.addEventListener('click', resetEncounter)

function advanceToDiscovery() {
  if (encounter.getState().stage !== 'story') return false
  ;['Everyone went out without asking me', 'It made me wonder if I mattered', 'Keep the part where I stayed'].forEach((message) => {
    const result = encounter.respond(message)
    appendMessage('user', message, 'You')
    appendMessage(result.type === 'discovery' ? 'discovery' : 'guide', result.text, result.speaker ?? 'Forest')
    applyWorldResponse(result)
  })
  return true
}

function finishEncounter(message = 'Carry it with you.') {
  if (encounter.getState().stage !== 'discovery') return false
  const result = encounter.respond(message)
  appendMessage('user', message, 'You')
  appendMessage('guide', result.text, result.speaker ?? 'Forest')
  applyWorldResponse(result)
  chatInput.disabled = true
  chatSubmit.disabled = true
  return true
}

window.__emotionOrbit = {
  getState: () => ({
    ...forest.getState(),
    emotion: experience.dataset.emotion,
    webglCapability,
    encounter: encounter.getState(),
    environment: {
      pattern: experience.dataset.forestPattern,
      motion: experience.dataset.forestMotion,
      shape: experience.dataset.forestShape,
      atmosphere: experience.dataset.forestAtmosphere ?? null,
      discovery: experience.dataset.discovery ?? null,
      consequence: guideState.getState().consequence,
    },
    guide: guide.getState(),
    reset: resetCoordinator.getState(),
  }),
  pulse: () => forest.pulse(),
  offerLight,
  advanceToDiscovery,
  finishEncounter,
  reset: resetEncounter,
}

if (params.get('testState') === 'discovery') advanceToDiscovery()
if (params.get('testState') === 'ending') {
  advanceToDiscovery()
  offerLight()
  finishEncounter()
}
