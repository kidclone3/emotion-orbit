function presentationFor({ stage, closed, turnStatus }) {
  if (closed || stage === 'closure' || stage === 'safety-exit' || turnStatus === 'closed') {
    return 'closure'
  }
  if (turnStatus === 'requesting' || turnStatus === 'cancelling') return 'listening'
  if (stage === 'mirror') return 'correction'
  return 'idle'
}

export function mountJellyAnchor({
  mount,
  document: ownerDocument = mount?.ownerDocument ?? globalThis.document,
}) {
  if (!mount?.append || !ownerDocument?.createElement) {
    throw new TypeError('A DOM mount is required.')
  }

  const root = ownerDocument.createElement('div')
  root.className = 'alone-anchor'
  root.dataset.presentation = 'idle'
  root.setAttribute('aria-hidden', 'true')
  root.setAttribute('inert', '')
  root.style.pointerEvents = 'none'

  const shadow = ownerDocument.createElement('span')
  shadow.className = 'alone-anchor-shadow'

  const body = ownerDocument.createElement('span')
  body.className = 'alone-anchor-body'

  const highlight = ownerDocument.createElement('span')
  highlight.className = 'alone-anchor-highlight'

  const face = ownerDocument.createElement('span')
  face.className = 'alone-anchor-face'

  const leftEye = ownerDocument.createElement('span')
  leftEye.className = 'alone-anchor-eye is-left'
  const rightEye = ownerDocument.createElement('span')
  rightEye.className = 'alone-anchor-eye is-right'
  const mouth = ownerDocument.createElement('span')
  mouth.className = 'alone-anchor-mouth'

  face.append(leftEye, rightEye, mouth)
  body.append(highlight, face)
  root.append(shadow, body)
  mount.append(root)

  let disposed = false
  let presentation = 'idle'

  return {
    sync(state) {
      if (disposed) return false
      presentation = presentationFor(state)
      root.dataset.presentation = presentation
      return true
    },
    getState() {
      return { presentation, disposed }
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.remove()
    },
  }
}
