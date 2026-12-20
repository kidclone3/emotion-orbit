import assert from 'node:assert/strict'
import test from 'node:test'

import { ForestGuideLayer } from '../src/forest-guide.js'

class FakeClassList {
  constructor() {
    this.values = new Set()
  }

  add(value) {
    this.values.add(value)
  }

  remove(value) {
    this.values.delete(value)
  }

  toggle(value, force) {
    if (force) this.values.add(value)
    else this.values.delete(value)
  }
}

function createFakeElement() {
  const listeners = new Map()
  return {
    classList: new FakeClassList(),
    dataset: {},
    style: {},
    complete: true,
    naturalWidth: 128,
    addEventListener(type, listener) {
      listeners.set(type, listener)
    },
    removeAttribute(name) {
      delete this[name]
    },
    set src(value) {
      this._src = value
      listeners.get('load')?.()
    },
    get src() {
      return this._src
    },
    get contentDocument() {
      throw new Error('img rendering must not access contentDocument')
    },
  }
}

function createFakeMount() {
  const images = [createFakeElement(), createFakeElement()]
  const aura = createFakeElement()
  const light = createFakeElement()
  return {
    images,
    dataset: {},
    markup: '',
    set innerHTML(value) {
      this.markup = value
    },
    querySelectorAll(selector) {
      return selector === '.guide-action' ? images : []
    },
    querySelector(selector) {
      if (selector === '.guide-aura') return aura
      if (selector === '.guide-light') return light
      return null
    },
    dispatchEvent() {},
    replaceChildren() {},
  }
}

test('guide actions render as inert images and reduced motion swaps without active SVG access', () => {
  const OriginalImage = globalThis.Image
  globalThis.Image = class {
    set src(_value) {
      queueMicrotask(() => this.onload?.())
    }
  }

  try {
    const mount = createFakeMount()
    const guide = new ForestGuideLayer({ mount, reducedMotion: true })

    assert.match(mount.markup, /<img\b/)
    assert.doesNotMatch(mount.markup, /<object\b/)
    assert.equal(mount.images[0].src, '/assets/characters/alone/actions/file_7.svg')
    assert.equal(guide.getState().renderer, 'dom-img')
    guide.destroy()
  } finally {
    globalThis.Image = OriginalImage
  }
})