export function createForestResetCoordinator({
  encounter,
  guideState,
  forestState,
  resetForest = () => forestState.reset(),
  resetGuide,
  resetTranscript,
  resetInterface,
  clearTimer = clearTimeout,
}) {
  const timers = new Set()
  let resets = 0

  return {
    trackTimer(timer) {
      timers.add(timer)
      return timer
    },
    releaseTimer(timer) {
      return timers.delete(timer)
    },
    run() {
      for (const timer of timers) clearTimer(timer)
      timers.clear()
      encounter.reset()
      guideState.reset()
      resetForest()
      resetGuide()
      resetTranscript()
      resetInterface()
      resets += 1
      return true
    },
    getState: () => ({ pendingTimers: timers.size, resets }),
  }
}
