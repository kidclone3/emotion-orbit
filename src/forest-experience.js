import * as THREE from 'three'
import { gsap } from 'gsap'
import { createForestWorldState } from './forest-world-state.js'

export const FOREST_PLATE_URL = '/assets/forest/hidden-forest-wide.png'

const PALETTES = Object.freeze({
  opening: { fog: 0x83aebe, mote: 0xe4c97c, path: 0xc79252, exposure: 0.92, mist: 0.28 },
  'distant-lights': { fog: 0x86aeca, mote: 0xf1df8a, path: 0xc9a86f, exposure: 0.88, mist: 0.38 },
  'thorn-path': { fog: 0x734a45, mote: 0xff8c54, path: 0xf08042, exposure: 0.82, mist: 0.18 },
  'echoing-fog': { fog: 0xa9c8d0, mote: 0xb8c9ea, path: 0xa4b9bd, exposure: 0.96, mist: 0.62 },
})

function createRadialTexture(inner, outer = 'rgba(0,0,0,0)') {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, inner)
  gradient.addColorStop(0.28, inner)
  gradient.addColorStop(1, outer)
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function seededRandom(seed) {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let result = value
    result = Math.imul(result ^ (result >>> 15), result | 1)
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61)
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

export class ForestExperience {
  constructor({ mount, reduceMotion = false, quality = 'balanced', seed = 17 }) {
    this.mount = mount
    this.reduceMotion = reduceMotion
    this.quality = quality
    this.seed = seed
    this.destroyed = false
    this.hidden = false
    this.elapsed = 0
    this.motion = 'breathe'
    this.pointer = new THREE.Vector2()
    this.pointerTarget = new THREE.Vector2()
    this.worldState = createForestWorldState()
    this.resizeFrame = 0
    this.tickerAttached = false
    this.assetStatus = 'loading'

    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = PALETTES.opening.exposure
    this.renderer.setClearColor(0x061012, 1)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    mount.append(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x10262b, 0.035)
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40)
    this.camera.position.set(0, 0, 8)

    this.world = new THREE.Group()
    this.scene.add(this.world)
    this.createPlate()
    this.createDepthLayers()
    this.createMotes()

    this.renderFrame = this.renderFrame.bind(this)
    this.scheduleResize = this.scheduleResize.bind(this)
    this.handlePointerMove = this.handlePointerMove.bind(this)
    addEventListener('pointermove', this.handlePointerMove, { passive: true })
    this.resize()
    if (!reduceMotion) this.attachTicker()
    else this.renderFrame(0, 0)
  }

  createPlate() {
    this.plateMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false })
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.plateMaterial)
    this.plate.position.z = -4.5
    this.plate.renderOrder = -10
    this.scene.add(this.plate)
    this.plateTexture = null
    this.ready = new THREE.TextureLoader().loadAsync(FOREST_PLATE_URL).then((texture) => {
      if (this.destroyed) {
        texture.dispose()
        return false
      }
      texture.colorSpace = THREE.SRGBColorSpace
      texture.minFilter = THREE.LinearFilter
      this.plateTexture = texture
      this.plateMaterial.map = texture
      this.plateMaterial.needsUpdate = true
      this.assetStatus = 'ready'
      this.mount.dataset.assetStatus = 'ready'
      this.resize()
      this.mount.dispatchEvent(new CustomEvent('foreststatus', { detail: { status: 'ready', asset: FOREST_PLATE_URL } }))
      return true
    }).catch(() => {
      this.assetStatus = 'fallback'
      this.mount.dataset.assetStatus = 'fallback'
      this.mount.dispatchEvent(new CustomEvent('foreststatus', { detail: { status: 'fallback', message: 'The forest plate could not load; layered atmosphere remains available.' } }))
      return false
    })
  }

  createDepthLayers() {
    this.mistTexture = createRadialTexture('rgba(190,220,226,.5)')
    this.mistMaterial = new THREE.SpriteMaterial({ map: this.mistTexture, color: PALETTES.opening.fog, transparent: true, opacity: PALETTES.opening.mist, depthWrite: false, blending: THREE.AdditiveBlending })
    this.mistLayers = []
    for (const [x, y, z, sx, sy] of [[1.2, 1.2, -2.8, 8, 3.8], [2.8, -0.8, -1.4, 7, 2.1], [-1.8, -1.4, .2, 6, 1.5]]) {
      const mist = new THREE.Sprite(this.mistMaterial.clone())
      mist.position.set(x, y, z)
      mist.scale.set(sx, sy, 1)
      this.mistLayers.push(mist)
      this.world.add(mist)
    }

    this.pathTexture = createRadialTexture('rgba(255,211,126,.85)')
    this.pathMaterial = new THREE.SpriteMaterial({ map: this.pathTexture, color: PALETTES.opening.path, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending })
    this.pathLight = new THREE.Sprite(this.pathMaterial)
    this.pathLight.position.set(1.05, -2.55, -.8)
    this.pathLight.scale.set(4.2, 1.2, 1)
    this.world.add(this.pathLight)
  }

  createMotes() {
    const count = this.quality === 'low' ? 42 : this.quality === 'high' ? 110 : 72
    const random = seededRandom(this.seed)
    const positions = new Float32Array(count * 3)
    const drift = new Float32Array(count)
    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = (random() - .5) * 12
      positions[index * 3 + 1] = (random() - .5) * 7
      positions[index * 3 + 2] = -2.5 + random() * 5
      drift[index] = .35 + random() * .9
    }
    this.moteDrift = drift
    this.moteGeometry = new THREE.BufferGeometry()
    this.moteGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this.moteTexture = createRadialTexture('rgba(255,255,220,1)')
    this.moteMaterial = new THREE.PointsMaterial({ map: this.moteTexture, color: PALETTES.opening.mote, size: .12, transparent: true, opacity: .66, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })
    this.motes = new THREE.Points(this.moteGeometry, this.moteMaterial)
    this.world.add(this.motes)
  }

  attachTicker() {
    if (this.tickerAttached || this.destroyed || this.hidden || this.reduceMotion) return
    gsap.ticker.add(this.renderFrame)
    this.tickerAttached = true
  }

  detachTicker() {
    if (!this.tickerAttached) return
    gsap.ticker.remove(this.renderFrame)
    this.tickerAttached = false
  }

  handlePointerMove(event) {
    if (this.reduceMotion) return
    this.pointerTarget.set((event.clientX / innerWidth - .5) * 2, (event.clientY / innerHeight - .5) * 2)
  }

  setWorld(world, { stage = 'story', lightOffered = false, immediate = false } = {}) {
    this.worldState.apply(world, { stage, lightOffered })
    const palette = PALETTES[world.pattern] ?? PALETTES.opening
    const duration = immediate || this.reduceMotion ? 0 : 1.2
    gsap.killTweensOf([this.mistMaterial, ...this.mistLayers.map(({ material }) => material), this.moteMaterial, this.pathMaterial, this.renderer])
    for (const layer of this.mistLayers) gsap.to(layer.material, { opacity: palette.mist, duration })
    const fogColor = new THREE.Color(palette.fog)
    for (const layer of this.mistLayers) {
      gsap.to(layer.material.color, { r: fogColor.r, g: fogColor.g, b: fogColor.b, duration })
    }
    gsap.to(this.moteMaterial.color, { r: new THREE.Color(palette.mote).r, g: new THREE.Color(palette.mote).g, b: new THREE.Color(palette.mote).b, duration })
    gsap.to(this.pathMaterial.color, { r: new THREE.Color(palette.path).r, g: new THREE.Color(palette.path).g, b: new THREE.Color(palette.path).b, duration })
    gsap.to(this.renderer, { toneMappingExposure: palette.exposure, duration })
    gsap.to(this.pathMaterial, { opacity: lightOffered ? .86 : world.shape === 'angular' ? .62 : .42, duration })
    if (this.reduceMotion) this.renderFrame(0, 0)
  }

  pulse() {
    gsap.killTweensOf(this.pathLight.scale)
    const base = this.worldState.getState().lightOffered ? 1.14 : 1.06
    gsap.fromTo(this.pathLight.scale, { x: 4.2, y: 1.2 }, { x: 4.2 * base, y: 1.2 * base, duration: this.reduceMotion ? 0 : .55, yoyo: true, repeat: this.reduceMotion ? 0 : 1, ease: 'sine.inOut' })
    if (this.reduceMotion) this.renderFrame(0, 0)
  }

  reset() {
    this.worldState.reset()
    gsap.killTweensOf([this.world, this.camera.position, this.pointer, this.pointerTarget, this.pathLight.scale, this.pathMaterial, this.moteMaterial, this.renderer, ...this.mistLayers.map(({ material }) => material)])
    this.pointer.set(0, 0)
    this.pointerTarget.set(0, 0)
    this.world.position.set(0, 0, 0)
    this.camera.position.set(0, 0, 8)
    this.pathLight.scale.set(4.2, 1.2, 1)
    this.setWorld(this.worldState.getState(), { stage: 'story', immediate: true })
    this.renderFrame(0, 0)
    return true
  }

  resize() {
    if (this.destroyed) return
    const { width, height } = this.mount.getBoundingClientRect()
    const w = Math.max(1, Math.round(width))
    const h = Math.max(1, Math.round(height))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const pixelRatioCap = this.quality === 'low' ? 1 : this.quality === 'high' ? 1.65 : 1.35
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, pixelRatioCap))
    this.renderer.setSize(w, h, false)
    const distance = this.camera.position.z - this.plate.position.z
    const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * distance
    const visibleWidth = visibleHeight * this.camera.aspect
    const imageAspect = this.plateTexture?.image ? this.plateTexture.image.width / this.plateTexture.image.height : 1.5
    const coverWidth = Math.max(visibleWidth, visibleHeight * imageAspect)
    const coverHeight = Math.max(visibleHeight, visibleWidth / imageAspect)
    this.plate.scale.set(coverWidth / 2, coverHeight / 2, 1)
    this.renderFrame(0, 0)
  }

  scheduleResize() {
    cancelAnimationFrame(this.resizeFrame)
    this.resizeFrame = requestAnimationFrame(() => this.resize())
  }

  setHidden(hidden) {
    this.hidden = hidden
    if (hidden) this.detachTicker()
    else this.attachTicker()
  }

  renderFrame(_time, deltaMs = 16.67) {
    if (this.destroyed || this.hidden) return
    const delta = Math.min(deltaMs, 34) * .001
    this.elapsed += delta
    if (!this.reduceMotion) {
      this.pointer.lerp(this.pointerTarget, 1 - Math.exp(-delta * 2.4))
      this.world.position.x = -this.pointer.x * .16
      this.world.position.y = this.pointer.y * .08
      this.motes.rotation.z = Math.sin(this.elapsed * .08) * .018
      const positions = this.moteGeometry.attributes.position.array
      const motion = this.worldState.getState().motion
      const speed = motion === 'surge' ? 1.8 : motion === 'drift' ? .45 : .8
      for (let index = 0; index < this.moteDrift.length; index += 1) {
        const yIndex = index * 3 + 1
        positions[yIndex] += delta * this.moteDrift[index] * speed
        if (positions[yIndex] > 3.7) positions[yIndex] = -3.5
      }
      this.moteGeometry.attributes.position.needsUpdate = true
      this.mistLayers.forEach((layer, index) => {
        layer.position.x += Math.sin(this.elapsed * (.07 + index * .025) + index) * delta * .035
      })
    }
    this.renderer.render(this.scene, this.camera)
  }

  getState() {
    return {
      renderer: 'forest-2.5d',
      asset: FOREST_PLATE_URL,
      assetStatus: this.assetStatus,
      world: this.worldState.getState(),
      quality: this.quality,
      reducedMotion: this.reduceMotion,
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      motes: this.moteDrift.length,
    }
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.detachTicker()
    cancelAnimationFrame(this.resizeFrame)
    removeEventListener('pointermove', this.handlePointerMove)
    gsap.killTweensOf([this.world, this.camera.position, this.pathLight.scale, this.pathMaterial, this.moteMaterial, this.renderer, ...this.mistLayers.map(({ material }) => material)])
    this.scene.traverse((object) => {
      object.geometry?.dispose?.()
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
      else object.material?.dispose?.()
    })
    this.mistMaterial.dispose()
    for (const texture of [this.plateTexture, this.mistTexture, this.pathTexture, this.moteTexture]) texture?.dispose?.()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
