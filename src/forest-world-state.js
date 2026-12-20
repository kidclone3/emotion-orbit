const openingState = () => ({
  pattern: 'opening',
  motion: 'breathe',
  shape: 'open',
  atmosphere: 'moonlit-mist',
  visual: 'wonder',
  stage: 'story',
  lightOffered: false,
})

export function createForestWorldState() {
  let state = openingState()
  return {
    apply(world, { stage, lightOffered = false }) {
      state = {
        pattern: world.pattern,
        motion: world.motion,
        shape: world.shape,
        atmosphere: world.atmosphere,
        visual: world.visual,
        stage,
        lightOffered,
      }
      return this.getState()
    },
    reset() {
      state = openingState()
      return true
    },
    getState: () => ({ ...state }),
  }
}
