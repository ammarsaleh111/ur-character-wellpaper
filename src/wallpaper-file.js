// The studio and native bridge assemble exactly the same offline player.
export function wallpaperFiles(project, title, player) {
  const json = JSON.stringify(project).replace(/</g, '\\u003c')
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Ur Character</title>
<style>*{box-sizing:border-box}body{margin:0;background:#151321}#wallpaper{position:fixed;inset:0;overflow:hidden;touch-action:none}canvas{width:100%;height:100%;display:block}</style></head>
<body><main id="wallpaper" aria-label="Interactive buddy wallpaper"></main>
<script>window.urCharacterProject=${json}</script><script>${player.replace(/<\/script/gi,'<\\/script')}</script></body></html>`
  return {
    'index.html':html,
    'LivelyInfo.json':JSON.stringify({
      AppVersion:'2.0.0.0', Title:title, Author:'Ur Character', Desc:'Interactive desktop buddies',
      Type:1, FileName:'index.html', IsAbsolutePath:false, Thumbnail:'thumbnail.jpg',
    },null,2),
  }
}
