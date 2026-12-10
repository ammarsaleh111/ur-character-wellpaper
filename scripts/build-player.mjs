import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir: '.generated',
    emptyOutDir: true,
    lib: {
      entry: 'src/player.js',
      name: 'UrCharacterWallpaper',
      formats: ['iife'],
      fileName: () => 'player.js',
    },
  },
})

const playerFile = new URL('../.generated/player.js', import.meta.url)
const threeLicense = await readFile(new URL('../node_modules/three/LICENSE', import.meta.url), 'utf8')
const player = await readFile(playerFile, 'utf8')
await writeFile(playerFile, '/*! Three.js\n' + threeLicense + '*/\n' + player)
