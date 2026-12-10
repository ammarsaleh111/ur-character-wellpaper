import { createScene } from './scene.js'

const project = window.urCharacterProject
const scene = createScene(document.getElementById('wallpaper'), project)
window.urCharacterSetDesktopLayout = scene.setDesktopLayout

// Lively serves the installed package locally. A sibling script works with both
// file URLs and virtual hosts, without a network server or filesystem permissions.
function screenLayout() {
  const { height, availHeight, availTop = 0, top = 0 } = window.screen
  const bottom = height > 0 && availHeight > 0 ? (height - availHeight - (availTop - top)) / height : 0
  return { dock: { bottom }, icons: [] }
}

if (project.liveWindowsLayout) {
  let lastUpdate = 0
  window.urCharacterDesktopFrame = (timestamp, layout) => {
    if (Date.now() - timestamp < 20000 && timestamp > lastUpdate) {
      lastUpdate = timestamp
      scene.setDesktopLayout(layout)
    }
  }
  function refresh() {
    if (Date.now() - lastUpdate >= 20000) scene.setDesktopLayout(screenLayout())
    const script = document.createElement('script')
    script.src = './desktop-layout.js?t=' + Date.now()
    script.onload = script.onerror = () => {
      script.remove()
      setTimeout(refresh, document.hidden ? 5000 : 750)
    }
    document.head.append(script)
  }
  refresh()
} else {
  scene.setDesktopLayout(screenLayout())
}
