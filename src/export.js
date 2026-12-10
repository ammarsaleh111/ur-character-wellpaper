import player from '../.generated/player.js?raw'

import { themes, visibleImage } from './settings.js'

export async function downloadWallpaper(project) {
  const response = await fetch(themes[project.theme].image)
  if (!response.ok) throw new Error('Scene image unavailable')
  const blobImage = await response.blob()
  const background = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blobImage)
  })
  const playerProject = {
    ...project, background,
    characters: project.characters.filter(character => character.visible).map(character => ({
      id: character.id, name: character.name, personality: character.personality, visible: true, size: character.size, strides: character.strides,
      flip: character.flip, sprite: visibleImage(character),
    })),
  }
  const json = JSON.stringify(playerProject).replace(/</g, '\\u003c')
  const script = player.replace(/<\/script/gi, '<\\/script')
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ur Character · Live Wallpaper</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; }
#wallpaper { position: fixed; inset: 0; overflow: hidden; touch-action: none; background: radial-gradient(ellipse at 50% 55%, var(--scene-glow,#433078), transparent 70%), var(--scene-base,#100c23); }
canvas { width: 100%; height: 100%; display: block; }
.unavailable { display: grid; place-items: center; padding: 24px; color: #fff; font: 16px system-ui; }
</style>
</head>
<body>
<main id="wallpaper" aria-label="Live character wallpaper"></main>
<script>window.urCharacterProject=${json}</script>
<script>${script}</script>
</body>
</html>`
  const blob = new Blob([html], { type: 'text/html' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'ur-character-wallpaper.html'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
