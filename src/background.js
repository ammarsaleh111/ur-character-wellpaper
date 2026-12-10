export async function importBackground(file) {
  const url=URL.createObjectURL(file)
  try {
    const art=new Image()
    art.src=url
    await art.decode()
    const scale=Math.min(1,3840/Math.max(art.width,art.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(art.width*scale))
    canvas.height=Math.max(1,Math.round(art.height*scale))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#16121e'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(art,0,0,canvas.width,canvas.height)
    return {name:file.name.replace(/\.[^.]+$/,'').slice(0,96) || 'My background',image:canvas.toDataURL('image/webp',0.94)}
  } finally { URL.revokeObjectURL(url) }
}
