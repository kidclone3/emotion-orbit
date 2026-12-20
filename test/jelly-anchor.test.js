import assert from 'node:assert/strict'
import test from 'node:test'

import { mountJellyAnchor } from '../src/jelly-anchor.js'

class FakeElement {
  constructor(tagName, ownerDocument) {
    this.tagName = tagName.toUpperCase()
    this.ownerDocument = ownerDocument
    this.attributes = new Map()
    this.children = []
    this.className = ''
    this.dataset = {}
    this.parentNode = null
    this.style = {}
  }

  append(...children) {
    for (const child of children) {
      child.parentNode = this
      this.children.push(child)
    }
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value))
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null
  }

  remove() {
    if (!this.parentNode) return
    this.parentNode.children = this.parentNode.children.filter((child) => child !== this)
    this.parentNode = null
  }

  querySelectorAll(selector) {
    const className = selector.startsWith('.') ? selector.slice(1) : null
    const matches = []
    for (const child of this.children) {
      if (className && child.className.split(/\s+/).includes(className)) matches.push(child)
      matches.push(...child.querySelectorAll(selector))
    }
    return matches
  }
}

function createFakeDocument() {
  const fakeDocument = {
    createElement(tagName) {
      return new FakeElement(tagName, fakeDocument)
    },
  }
  return fakeDocument
}

test('mounts a decorative non-interactive anchor with a clear neutral face', () => {
  const document = createFakeDocument()
  const mount = document.createElement('main')

  mountJellyAnchor({ mount, document })

  const [anchor] = mount.children
  assert.equal(anchor.className, 'alone-anchor')
  assert.equal(anchor.getAttribute('aria-hidden'), 'true')
  assert.equal(anchor.getAttribute('tabindex'), null)
  assert.equal(anchor.style.pointerEvents, 'none')
  assert.equal(anchor.querySelectorAll('.alone-anchor-eye').length, 2)
  assert.equal(anchor.querySelectorAll('.alone-anchor-mouth').length, 1)
})

test('maps role-play state to four restrained deterministic presentations', () => {
  const document = createFakeDocument()
  const mount = document.createElement('main')
  const anchor = mountJellyAnchor({ mount, document })
  const root = mount.children[0]

  assert.equal(root.dataset.presentation, 'idle')

  anchor.sync({ stage: 'story', closed: false, turnStatus: 'requesting' })
  assert.equal(root.dataset.presentation, 'listening')

  anchor.sync({ stage: 'mirror', closed: false, turnStatus: 'idle' })
  assert.equal(root.dataset.presentation, 'correction')

  anchor.sync({ stage: 'closure', closed: true, turnStatus: 'closed' })
  assert.equal(root.dataset.presentation, 'closure')
})

test('removes the anchor safely and ignores later state updates', () => {
  const document = createFakeDocument()
  const mount = document.createElement('main')
  const anchor = mountJellyAnchor({ mount, document })

  anchor.dispose()

  assert.equal(mount.children.length, 0)
  assert.doesNotThrow(() => {
    anchor.sync({ stage: 'mirror', closed: false, turnStatus: 'idle' })
    anchor.dispose()
  })
})
