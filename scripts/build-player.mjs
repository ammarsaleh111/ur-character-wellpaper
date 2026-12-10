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
