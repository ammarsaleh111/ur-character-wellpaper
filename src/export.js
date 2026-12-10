import player from '../.generated/player.js?raw'
import { zipSync, strToU8 } from 'fflate'
import { projectThemes } from './settings.js'
import { wallpaperFiles } from './wallpaper-file.js'

export async function prepareWallpaper(project) {
  const theme = projectThemes(project)[project.theme]
  const response = await fetch(theme.image)
  if (!response.ok) throw new Error('Could not load the scene artwork.')
  const blob = await response.blob()
  const background = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
  const art = new Image()
  art.src = background
  await art.decode()
  const thumb = document.createElement('canvas')
  thumb.width = 384
  thumb.height = 216
  const scale = Math.max(thumb.width/art.width, thumb.height/art.height)
  thumb.getContext('2d').drawImage(art,(thumb.width-art.width*scale)/2,(thumb.height-art.height*scale)/2,art.width*scale,art.height*scale)
  return {
    title:theme.name, thumbnail:thumb.toDataURL('image/jpeg',0.82),
    project:{
      background, theme:project.theme, dodge:project.dodge, practice:project.practice !== false, playground:project.playground !== false, desktopIcons:project.desktopIcons !== false, range:project.range, speed:project.speed,
      characters:project.characters.filter(c=>c.visible).map(c=>({
        id:c.id,name:c.name,visible:true,personality:c.personality,size:c.size,flip:c.flip,sprite:c.sprite,strides:c.strides || [],
      })),
    },
  }
}

export function downloadPackage(payload) {
  const contents = Object.fromEntries(Object.entries(wallpaperFiles(payload.project,payload.title,player)).map(([name,value])=>[name,strToU8(value)]))
  contents['thumbnail.jpg'] = Uint8Array.from(atob(payload.thumbnail.split(',')[1]), c=>c.charCodeAt(0))
  const blob = new Blob([zipSync(contents)],{type:'application/zip'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href=url
  link.download='ur-character-lively.zip'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
