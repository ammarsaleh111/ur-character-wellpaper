import { defineConfig, loadEnv } from 'vite'
import { desktopMiddleware } from './server/desktop.js'
import { buddyMiddleware } from './server/buddy.js'

export default defineConfig(({mode}) => {
  const key = process.env.OPENAI_API_KEY || loadEnv(mode, process.cwd(), 'OPENAI_API_KEY').OPENAI_API_KEY
  const attach = server => {
    server.middlewares.use('/api/buddy', buddyMiddleware(key))
    server.middlewares.use('/api/desktop', desktopMiddleware())
  }
  return {
    base: './', build: { license: true },
    plugins: [{name:'local-buddy-artist', configureServer:attach, configurePreviewServer:attach}],
  }
})
