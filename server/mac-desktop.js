import { mkdir, readFile, writeFile, rename, access, mkdtemp, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'

const run=promisify(execFile)
export async function macInstallation() {
  const library=path.join(homedir(),'Library','Application Support','Ur Character')
  const source=fileURLToPath(new URL('../native/Wallpaper.swift',import.meta.url))
  const version=createHash('sha256').update(await readFile(source)).digest('hex').slice(0,12)
  const bundle=path.join(library,'host-'+version,'Ur Character.app')
  try { await access(path.join(bundle,'Contents','MacOS','Wallpaper')) }
  catch {
    try { await run('/usr/bin/xcrun',['--find','swiftc']) }
    catch { throw new Error('Install Apple Command Line Tools with xcode-select --install, then try again.') }
  }
  return {library,bundle,source,platform:'darwin'}
}

export async function launchMac(installation,hash) {
  const {library,bundle,source}=installation
  try { await access(path.join(bundle,'Contents','MacOS','Wallpaper')) }
  catch {
    const dir=await mkdtemp(path.join(library,'.host-'))
    try {
      const app=path.join(dir,'Ur Character.app'), contents=path.join(app,'Contents')
      await mkdir(path.join(contents,'MacOS'),{recursive:true})
      const info={CFBundleIdentifier:'studio.urcharacter.wallpaper',CFBundleExecutable:'Wallpaper',CFBundleName:'Ur Character',CFBundlePackageType:'APPL',LSUIElement:true,CFBundleVersion:'2',NSAppleEventsUsageDescription:'Ur Character uses Finder desktop icon positions so buddies can climb them.'}
      await writeFile(path.join(contents,'Info.plist'),JSON.stringify(info))
      await run('/usr/bin/plutil',['-convert','xml1',path.join(contents,'Info.plist')])
      await run('/usr/bin/xcrun',['swiftc',source,'-o',path.join(contents,'MacOS','Wallpaper')],{timeout:180000})
      await mkdir(path.dirname(bundle),{recursive:true})
      await rename(app,bundle)
    } finally { await rm(dir,{recursive:true,force:true}) }
  }
  await writeFile(path.join(library,'current.tmp'),hash)
  await rename(path.join(library,'current.tmp'),path.join(library,'current.txt'))
  await run('/usr/bin/open',['-g',bundle],{timeout:15000})
}
