const VISUAL_STAGES = new Set([
  'story',
  'follow-up',
  'mirror',
  'closure',
  'safety-exit',
])

const TURN_STATUSES = new Set([
  'idle',
  'requesting',
  'cancelling',
  'cancelled',
  'failed',
  'closed',
])

function sanitizeState(state) {
  return {
    stage: VISUAL_STAGES.has(state?.stage) ? state.stage : 'story',
    closed: state?.closed === true,
    turnStatus: TURN_STATUSES.has(state?.turnStatus) ? state.turnStatus : 'idle',
  }
}

function safelyDispose(renderer) {
  try {
    renderer?.dispose?.()
  } catch {
    // Optional decoration must not affect the encounter lifecycle.
  }
}

export function createOptionalAloneVisual({
  search = '',
  mount,
  lifecycleTarget = globalThis,
  loadJelly = () => import('./jelly-anchor.js'),
}) {
  const visual = new URLSearchParams(search).get('aloneVisual') === 'jelly'
    ? 'jelly'
    : null
  let status = visual ? 'loading' : 'disabled'
  let latestState = sanitizeState()
  let renderer = null
  let disposed = false
  let pageHideBound = false

  function unbindPageHide() {
    if (!pageHideBound) return
    lifecycleTarget.removeEventListener?.('pagehide', handlePageHide)
    pageHideBound = false
  }
  function handlePageHide(event) {
    if (event?.persisted) return
    dispose()
  }


  function dispose() {
    if (disposed) return
    disposed = true
    status = visual ? 'disposed' : 'disabled'
    unbindPageHide()
    const activeRenderer = renderer
    renderer = null
    safelyDispose(activeRenderer)
  }


  function fail() {
    if (disposed) return
    const failedRenderer = renderer
    renderer = null
    status = 'failed'
    safelyDispose(failedRenderer)
    unbindPageHide()
  }

  if (visual && typeof lifecycleTarget?.addEventListener === 'function') {
    lifecycleTarget.addEventListener('pagehide', handlePageHide)
    pageHideBound = true
  }
  const settled = visual
    ? Promise.resolve()
        .then(loadJelly)
        .then((module) => {
          if (disposed) return
          renderer = module.mountJellyAnchor({ mount })
          if (disposed) {
            safelyDispose(renderer)
            renderer = null
            return
          }
          renderer.sync(latestState)
          status = 'ready'
        })
        .catch(fail)
    : Promise.resolve()

  return {
    sync(state) {
      latestState = sanitizeState(state)
      if (!renderer || disposed || status === 'failed') return false
      try {
        renderer.sync(latestState)
        return true
      } catch {
        fail()
        return false
      }
    },
    whenSettled() {
      return settled
    },
    getState() {
      return { visual, status }
    },
    dispose,
  }
}
