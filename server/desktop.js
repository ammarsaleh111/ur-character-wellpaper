import { macInstallation, launchMac } from './mac-desktop.js'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, mkdtemp, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { wallpaperFiles } from '../src/wallpaper-file.js'

const run = promisify(execFile)
const localHost = new Set(['localhost','127.0.0.1','[::1]'])
const raster = /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/
export function validPayload(data) {
  const p = data?.project
  const number = (n,min,max) => Number.isFinite(n) && n >= min && n <= max
  const image = value => typeof value === 'string' && raster.test(value)
  return typeof data?.title === 'string' && data.title.length <= 150 && image(data.thumbnail) && data.thumbnail.startsWith('data:image/jpeg;') &&
    image(p?.background) && number(p.range,0,100) && number(p.speed,0,100) &&
    Array.isArray(p.characters) && p.characters.every(c => c && typeof c.id === 'string' && typeof c.name === 'string' &&
      number(c.size, 1, 200) && image(c.sprite) && Array.isArray(c.strides) && c.strides.length <= 2 && c.strides.every(image))
}

function windowsShell() {
  return path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
}

async function watchWindowsLayout(folder, installation, includeIcons) {
  const source = await readFile(new URL('../native/DesktopLayout.ps1', import.meta.url), 'utf8')
  const marker = path.join(installation.library, '.ur-character-monitor')
  const token = randomUUID()
  await writeFile(marker, token)
  const child = spawn(windowsShell(), ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(source, 'utf16le').toString('base64')], {
    windowsHide: true, detached: true, stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, BRICK_LIVELY_PID: String(installation.pid), BRICK_WALLPAPER_FOLDER: folder,
      BRICK_DESKTOP_ICONS: includeIcons ? '1' : '0', BRICK_MONITOR_MARKER: marker, BRICK_MONITOR_TOKEN: token },
  })
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Desktop geometry monitor timed out.')), 15000)
      let output = ''
      const finish = error => { clearTimeout(timer); error ? reject(error) : resolve() }
      child.once('error', finish)
      child.once('exit', () => finish(new Error('Desktop geometry monitor exited.')))
      child.stdout.on('data', chunk => {
        output += chunk.toString()
        if (output.includes('READY')) finish()
      })
    })
  } catch (error) {
    child.kill()
    throw error
  } finally {
    child.stdout.destroy()
    child.unref()
  }
}

async function livelyInstallation() {
  if (process.platform === 'darwin') return macInstallation()
  if (process.platform !== 'win32') throw new Error('Open the studio locally on your Mac or on Windows with Lively Wallpaper running.')
  let executable, pid
  try {
    const {stdout} = await run(windowsShell(),['-NoProfile','-NonInteractive','-Command',"[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Process -Name Lively -ErrorAction Stop | Select-Object -First 1 -Property Path,Id | ConvertTo-Json -Compress"],{windowsHide:true,timeout:7000})
    const processInfo = JSON.parse(stdout.trim())
    executable = processInfo.Path
    pid = processInfo.Id
  } catch { /* Report the same instruction when the process is unavailable. */ }
  if (!executable || path.basename(executable).toLowerCase() !== 'lively.exe') throw new Error('Start Lively Wallpaper on this PC, then try again.')
  const local = process.env.LOCALAPPDATA
  const storeLocal = path.join(local,'Packages','12030rocksdanister.LivelyWallpaper_97hta09mmv6hy','LocalCache','Local')
  const store = executable.toLowerCase().includes('windowsapps')
  const root = store ? storeLocal : local
  const settingsPath = path.join(root,'Lively Wallpaper','Settings.json')
  let library
  try {
    const settings = JSON.parse((await readFile(settingsPath,'utf8')).replace(/^\uFEFF/,''))
    library = settings.WallpaperDir
    if (!path.isAbsolute(library)) throw new Error()
    if (store && library.toLowerCase().startsWith((local+'\\Lively Wallpaper\\').toLowerCase())) library=path.join(storeLocal,path.relative(local,library))
    if (!(await stat(path.join(library,'wallpapers'))).isDirectory()) throw new Error()
  } catch { throw new Error('Open Lively and finish its library setup, then try again.') }
  return {executable, library, pid, watch:watchWindowsLayout}
}

export async function installWallpaper(payload, installation, command = run) {
  const player = await readFile(new URL('../.generated/player.js',import.meta.url),'utf8')
  const project = { ...payload.project, desktopLayout: undefined, liveWindowsLayout: Boolean(installation.watch) }
  const files = wallpaperFiles(project,payload.title,player)
  if (installation.watch) files['desktop-layout.js'] = '// Waiting for Explorer geometry.'
  files['thumbnail.jpg'] = Buffer.from(payload.thumbnail.split(',')[1],'base64')
  const hash = createHash('sha256').update(files['index.html']).update(files['LivelyInfo.json']).digest('hex').slice(0,24)
  const mac = installation.platform === 'darwin'
  if (mac) await mkdir(installation.library,{recursive:true})
  const folder = mac ? path.join(installation.library,hash) : path.join(installation.library,'wallpapers','ur-character-'+hash)
  const temp = await mkdtemp(path.join(installation.library,'.ur-character-'))
  try {
    for (const [name,content] of Object.entries(files)) await writeFile(path.join(temp,name),content)
    try { await rename(temp,folder) }
    catch (error) {
      if (!['EEXIST','ENOTEMPTY','EPERM'].includes(error.code) || !(await stat(path.join(folder,'LivelyInfo.json'))).isFile()) throw error
    }
  } finally { await rm(temp,{recursive:true,force:true}) }
  if (mac) return launchMac(installation,hash)
  await command(installation.executable,['setwp','--file',folder],{windowsHide:true,timeout:15000})
  if (installation.watch) {
    try { await installation.watch(folder, installation, project.desktopIcons !== false) }
    catch (cause) { throw new Error('Lively received the wallpaper, but desktop tracking could not start. Reopen Lively and select Set wallpaper again.', { cause }) }
  }
}

export function desktopMiddleware(discover = livelyInstallation, install = installWallpaper) {
  let busy = false
  return async (req,res) => {
    const reply = (code,data) => {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    let url
    try { url=new URL('http://'+req.headers.host) } catch { return reply(400,{error:'Invalid host.'}) }
    if (!localHost.has(url.hostname) || !['::1','127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return reply(403,{error:'Open Brick Studio on localhost on your Mac or Windows desktop to apply directly.'})
    if (req.method !== 'GET' && req.method !== 'POST') return reply(405,{error:'Unsupported method.'})
    if (req.method === 'POST' && (!['https://'+url.host,url.origin].includes(req.headers.origin) || req.headers['content-type'] !== 'application/json')) return reply(403,{error:'Use the local studio to set the wallpaper.'})
    let installation
    try { installation=await discover() } catch (e) { return reply(409,{error:e.message}) }
    if (req.method === 'GET') return reply(200,{ready:true,platform:installation.platform || 'win32'})
    if (busy) return reply(409,{error:'A wallpaper is being applied. Try again in a moment.'})
    busy=true
    try {
      let bytes=0
      const chunks=[]
      for await (const chunk of req) {
        bytes+=chunk.length
        if (bytes>64*1024*1024) return reply(413,{error:'This scene is too large. Use a smaller background or fewer visible buddies.'})
        chunks.push(chunk)
      }
      let data
      try { data=JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { return reply(400,{error:'Invalid wallpaper data.'}) }
      if (!validPayload(data)) return reply(400,{error:'Invalid wallpaper assets.'})
      await install(data,installation)
      reply(200,{sent:true,platform:installation.platform || 'win32'})
    } catch (error) { console.error('Desktop wallpaper:',error); reply(500,{error:error.cause && installation.watch ? error.message : 'The desktop host could not start or load the wallpaper. Check the local studio terminal and try again.'}) }
    finally { busy=false }
  }
}
