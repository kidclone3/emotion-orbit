import assert from 'node:assert/strict'
import test from 'node:test'

import { createOptionalAloneVisual } from '../src/optional-alone-visual.js'

function deferred() {
  let resolve
  const promise = new Promise((settle) => { resolve = settle })
  return { promise, resolve }
}

test('leaves the control encounter untouched without the exact jelly opt-in', async () => {
  for (const search of ['', '?aloneVisual=JELLY', '?aloneVisual=jellyfish']) {
    let loadCount = 0
    const visual = createOptionalAloneVisual({
      search,
      mount: {},
      loadJelly: async () => {
        loadCount += 1
        throw new Error('must not load')
      },
    })

    visual.sync({ stage: 'mirror', closed: false, turnStatus: 'requesting' })
    await visual.whenSettled()

    assert.equal(loadCount, 0)
    assert.deepEqual(visual.getState(), { visual: null, status: 'disabled' })
  }
})

test('passes only sanitized application-owned state to the opted-in visual', async () => {
  const received = []
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => ({
      mountJellyAnchor() {
        return {
          sync: (state) => received.push(state),
          dispose() {},
        }
      },
    }),
  })

  visual.sync({
    stage: 'mirror',
    closed: 0,
    turnStatus: 'requesting',
    storyText: 'private story',
    modelOutput: '<b>untrusted</b>',
    history: ['private'],
    style: 'position:fixed',
  })
  await visual.whenSettled()

  assert.deepEqual(received, [{
    stage: 'mirror',
    closed: false,
    turnStatus: 'requesting',
  }])
  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'ready' })
})

test('normalizes invalid visual state instead of forwarding arbitrary values', async () => {
  const received = []
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => ({
      mountJellyAnchor: () => ({ sync: (state) => received.push(state), dispose() {} }),
    }),
  })

  visual.sync({ stage: '<script>', closed: 'yes', turnStatus: 'dancing' })
  await visual.whenSettled()

  assert.deepEqual(received, [{ stage: 'story', closed: false, turnStatus: 'idle' }])
})

test('contains optional load and mount failures without exposing exception text', async () => {
  const loadFailure = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => { throw new Error('private load detail') },
  })
  const mountFailure = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => ({
      mountJellyAnchor() { throw new Error('private mount detail') },
    }),
  })

  await assert.doesNotReject(loadFailure.whenSettled())
  await assert.doesNotReject(mountFailure.whenSettled())
  assert.deepEqual(loadFailure.getState(), { visual: 'jelly', status: 'failed' })
  assert.deepEqual(mountFailure.getState(), { visual: 'jelly', status: 'failed' })
  assert.doesNotMatch(JSON.stringify([
    loadFailure.getState(),
    mountFailure.getState(),
  ]), /private|detail/)
})

test('contains renderer update failure and disposes the failed visual once', async () => {
  let disposeCount = 0
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => ({
      mountJellyAnchor: () => ({
        sync() { throw new Error('private update detail') },
        dispose() { disposeCount += 1 },
      }),
    }),
  })

  await assert.doesNotReject(visual.whenSettled())

  assert.equal(disposeCount, 1)
  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'failed' })
})

test('does not mount a late optional load after page disposal', async () => {
  const pending = deferred()
  let mountCount = 0
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: () => pending.promise,
  })

  visual.dispose()
  pending.resolve({
    mountJellyAnchor() {
      mountCount += 1
      return { sync() {}, dispose() {} }
    },
  })
  await visual.whenSettled()

  assert.equal(mountCount, 0)
  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'disposed' })
})

test('forwards the deterministic closure state to a ready visual', async () => {
  const received = []
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    loadJelly: async () => ({
      mountJellyAnchor: () => ({ sync: (state) => received.push(state), dispose() {} }),
    }),
  })
  await visual.whenSettled()

  visual.sync({ stage: 'closure', closed: true, turnStatus: 'closed' })

  assert.deepEqual(received.at(-1), {
    stage: 'closure',
    closed: true,
    turnStatus: 'closed',
  })
})

test('pagehide disposes a loading visual before a late module can mount', async () => {
  const pending = deferred()
  const listeners = new Map()
  const lifecycleTarget = {
    addEventListener(type, listener) {
      listeners.set(type, listener)
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type)
    },
  }
  let mountCount = 0
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    lifecycleTarget,
    loadJelly: () => pending.promise,
  })

  const onPageHide = listeners.get('pagehide')
  assert.equal(typeof onPageHide, 'function')
  onPageHide()
  pending.resolve({
    mountJellyAnchor() {
      mountCount += 1
      return { sync() {}, dispose() {} }
    },
  })
  await visual.whenSettled()

  assert.equal(mountCount, 0)
  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'disposed' })
  assert.equal(listeners.has('pagehide'), false)
})

test('preserves a ready visual through bfcache pagehide and disposes on final pagehide', async () => {
  const listeners = new Map()
  const lifecycleTarget = {
    addEventListener(type, listener, options) {
      listeners.set(type, { listener, once: options?.once === true })
    },
    removeEventListener(type, listener) {
      if (listeners.get(type)?.listener === listener) listeners.delete(type)
    },
    dispatch(type, event) {
      const registration = listeners.get(type)
      if (!registration) return
      registration.listener(event)
      if (registration.once && listeners.get(type) === registration) listeners.delete(type)
    },
  }
  let disposeCount = 0
  const visual = createOptionalAloneVisual({
    search: '?aloneVisual=jelly',
    mount: {},
    lifecycleTarget,
    loadJelly: async () => ({
      mountJellyAnchor: () => ({
        sync() {},
        dispose() { disposeCount += 1 },
      }),
    }),
  })
  await visual.whenSettled()

  lifecycleTarget.dispatch('pagehide', { persisted: true })

  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'ready' })
  assert.equal(listeners.has('pagehide'), true)
  assert.equal(disposeCount, 0)

  lifecycleTarget.dispatch('pagehide', { persisted: false })

  assert.deepEqual(visual.getState(), { visual: 'jelly', status: 'disposed' })
  assert.equal(listeners.has('pagehide'), false)
  assert.equal(disposeCount, 1)
})
