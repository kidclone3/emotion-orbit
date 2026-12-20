const endingLine = 'A warm light travels with Alone beyond the closing path.'

export const GUIDE_RENDER_BUDGET = Object.freeze({
  maxDrawCalls: 24,
  maxTriangles: 400000,
  maxTextures: 2,
  maxPixelRatio: 1.35,
})

export function createForestGuideState() {
  let lightOffered = false
  return {
    offerLight(stage) {
      if (stage !== 'discovery' || lightOffered) return { accepted: false, announcement: '' }
      lightOffered = true
      return {
        accepted: true,
        announcement: "Your light rests in Alone's lantern. The forest path brightens ahead.",
      }
    },
    reset() {
      lightOffered = false
      return true
    },
    getState: () => ({
      lightOffered,
      consequence: lightOffered ? 'carried-light' : 'empty-cradle',
    }),
    getEndingConsequence: () => lightOffered ? endingLine : '',
  }
}

export function guideArrivalPose(value, reducedMotion) {
  const progress = reducedMotion ? 1 : Math.min(1, Math.max(0, value))
  return {
    progress,
    y: Number((-1.4 * (1 - progress)).toFixed(3)),
    scale: Number((0.72 + progress * 0.28).toFixed(3)),
    opacity: progress,
  }
}
