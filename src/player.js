import { createScene } from './scene.js'

const surface = document.getElementById('wallpaper')
try {
  createScene(surface, window.urCharacterProject)
} catch (error) {
  surface.textContent = 'This wallpaper needs a browser with WebGL 2 and hardware acceleration.'
  surface.classList.add('unavailable')
  console.error(error)
}
