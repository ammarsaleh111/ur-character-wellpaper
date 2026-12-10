import player from '../.generated/player.js?raw'

export function downloadWallpaper(project) {
  const playerProject = {
    ...project,
    characters: project.characters.filter(character => character.visible).map(character => ({
      ...character,
      photo: character.photo ? { texture: character.photo.texture } : null,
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
