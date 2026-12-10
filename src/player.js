import { createScene } from './scene.js'

const scene = createScene(document.getElementById('wallpaper'), window.urCharacterProject)
window.urCharacterSetDesktopLayout = scene.setDesktopLayout
