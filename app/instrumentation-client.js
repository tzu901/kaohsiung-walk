// Next runs this synchronously before hydration. Keep production untouched.
if (process.env.NODE_ENV === 'development') {
  const source = 'chrome-extension://nimlmejbmnecnaghgmbahmbaddhjbecg/executors/200.js'
  let reported = false
  function handleExtensionError(event) {
    const error = event.reason ?? event.error
    if (error?.message !== "Cannot read properties of undefined (reading 'M_ID')") return
    const firstFrame = error.stack?.split('\n')[1] ?? ''
    if (event.filename !== source && !firstFrame.includes(source + ':')) return

    // Keep this specific extension failure out of the Next development overlay.
    event.stopImmediatePropagation()
    event.preventDefault()
    if (!reported) console.warn('Urban VPN Proxy failed in executors/200.js', error)
    reported = true
  }
  window.addEventListener('error', handleExtensionError, true)
  window.addEventListener('unhandledrejection', handleExtensionError, true)

  const saved = new Map()
  function temporarilyRemove(element, name) {
    if (!element?.hasAttribute(name)) return
    if (!saved.has(element)) saved.set(element, new Map())
    const attributes = saved.get(element)
    // Avoid an endless mutation loop if another observer immediately writes it back.
    const count = attributes.get(name)?.count ?? 0
    if (count >= 5) return
    attributes.set(name, { value: element.getAttribute(name), count: count + 1 })
    element.removeAttribute(name)
  }
  function collectMarkers() {
    temporarilyRemove(document.documentElement, 'data-immersive-translate-page-theme')
    temporarilyRemove(document.body, 'cz-shortcut-listen')
    temporarilyRemove(document.body, 'bis_register')
    for (const name of document.body?.getAttributeNames() ?? []) {
      if (/^__processed_[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}__$/i.test(name))
        temporarilyRemove(document.body, name)
    }
    // A second batch may arrive after bis_register has already been removed.
    for (const div of document.querySelectorAll('div[bis_skin_checked]'))
      temporarilyRemove(div, 'bis_skin_checked')
  }
  const observer = new MutationObserver(collectMarkers)
  observer.observe(document.documentElement, { attributes: true, childList: true, subtree: true })
  collectMarkers()
  function restoreMarkers() {
    observer.disconnect()
    clearTimeout(fallback)
    for (const [element, attributes] of saved) {
      if (!element.isConnected) continue
      for (const [name, { value }] of attributes) {
        if (!element.hasAttribute(name)) element.setAttribute(name, value)
      }
    }
    saved.clear()
  }
  // Also stop if the app fails before React's first effect.
  const fallback = setTimeout(restoreMarkers, 10000)
  window.addEventListener('walk:hydrated', restoreMarkers, { once: true })
}
