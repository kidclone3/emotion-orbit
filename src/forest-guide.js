import { gsap } from 'gsap'
import {
  FOREST_GUIDE_ASSETS,
  actionForEncounterState,
  getForestGuideAction,
} from './forest-guide-actions.js'

function preloadActionAsset(asset) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(true)
    image.onerror = () => resolve(false)
    image.src = asset
  })
}

export class ForestGuideLayer {
  constructor({ mount, reducedMotion = false }) {
    this.mount = mount
    this.reducedMotion = reducedMotion
    this.destroyed = false
    this.swapToken = 0
    this.currentIndex = 0
    this.currentAction = null
    mount.innerHTML = '<span class="guide-aura" aria-hidden="true"></span><span class="guide-light" aria-hidden="true"></span><img class="guide-action is-current" alt="" decoding="async"><img class="guide-action" alt="" decoding="async">'
    this.images = [...mount.querySelectorAll('.guide-action')]
    this.aura = mount.querySelector('.guide-aura')
    this.light = mount.querySelector('.guide-light')
    this.ready = Promise.all(FOREST_GUIDE_ASSETS.map(preloadActionAsset)).then((results) => {
      const ready = results.every(Boolean)
      mount.dataset.assetStatus = ready ? 'ready' : 'fallback'
      mount.dispatchEvent(new CustomEvent('guideassetstatus', {
        detail: ready
          ? { status: 'ready', assets: results.length }
          : { status: 'fallback', message: 'One guide action could not preload; the encounter remains available.' },
      }))
      return ready
    })
    this.setAction('idle-breathe', { immediate: true })
  }

  setEncounterState(state, options) {
    return this.setAction(actionForEncounterState(state, options))
  }

  setAction(actionId, { immediate = false } = {}) {
    if (this.destroyed) return false
    const action = getForestGuideAction(actionId)
    if (action.id === this.currentAction && !immediate) return false

    const token = ++this.swapToken
    const nextIndex = this.currentAction === null ? this.currentIndex : 1 - this.currentIndex
    const next = this.images[nextIndex]
    const previous = this.images[this.currentIndex]
    next.dataset.action = action.id
    this.mount.dataset.action = action.id
    this.currentAction = action.id

    const reveal = () => {
      if (this.destroyed || token !== this.swapToken) return
      gsap.killTweensOf(this.images)
      if (immediate || this.reducedMotion || previous === next) {
        for (const image of this.images) {
          image.classList.toggle('is-current', image === next)
          image.style.opacity = image === next ? '1' : '0'
        }
      } else {
        next.classList.add('is-current')
        gsap.fromTo(next, { opacity: 0, scale: 0.965 }, { opacity: 1, scale: 1, duration: 0.34, ease: 'power2.out' })
        gsap.to(previous, {
          opacity: 0,
          duration: 0.2,
          ease: 'power1.out',
          onComplete: () => previous.classList.remove('is-current'),
        })
      }
      this.currentIndex = nextIndex
    }

    let revealed = false
    const revealOnce = () => {
      if (revealed) return
      revealed = true
      reveal()
    }
    next.addEventListener('load', revealOnce, { once: true })
    next.addEventListener('error', revealOnce, { once: true })
    next.src = action.asset
    if (next.complete) queueMicrotask(revealOnce)
    return true
  }

  offerLight() {
    this.mount.dataset.consequence = 'carried-light'
    this.setAction('warm-receive')
    gsap.killTweensOf(this.light)
    gsap.to(this.light, { opacity: 1, scale: 1, duration: this.reducedMotion ? 0 : 0.65, ease: 'back.out(1.8)' })
  }

  setEnding() {
    this.mount.dataset.ending = 'true'
    this.setAction('quiet-reflect')
  }

  reset() {
    this.swapToken += 1
    gsap.killTweensOf([...this.images, this.light, this.aura])
    delete this.mount.dataset.ending
    delete this.mount.dataset.consequence
    this.light.removeAttribute('style')
    this.currentAction = null
    this.currentIndex = 0
    for (const image of this.images) {
      image.classList.remove('is-current')
      image.removeAttribute('style')
    }
    this.setAction('idle-breathe', { immediate: true })
    return true
  }

  getState() {
    const action = getForestGuideAction(this.currentAction)
    return {
      renderer: 'dom-img',
      character: 'Alone',
      action: action.id,
      asset: action.asset,
      assetStatus: this.mount.dataset.assetStatus ?? 'loading',
      consequence: this.mount.dataset.consequence ?? 'empty-cradle',
      reducedMotion: this.reducedMotion,
      preloadedAssets: FOREST_GUIDE_ASSETS.length,
    }
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.swapToken += 1
    gsap.killTweensOf([...this.images, this.light, this.aura])
    this.mount.replaceChildren()
  }
}