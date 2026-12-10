async function decode(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

async function png(file) {
  const url = URL.createObjectURL(file)
  let blob
  try {
    const image = await decode(url)
    const scale = Math.min(1, 1200 / Math.max(image.width,image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'))
  } finally { URL.revokeObjectURL(url) }
  return blob
}

export async function generateBuddy(file,signal,notes='',refs={}) {
  const headers={'X-Buddy-Details':encodeURIComponent(notes)}
  const primary=await png(file)
  let body=primary
  if(refs.face || refs.fabric) {
    body=new FormData()
    body.set('primary',primary,'person.png')
    for(const key of ['face','fabric']) if(refs[key]) body.set(key,await png(refs[key]),key+'.png')
  } else headers['Content-Type']='image/png'
  const response = await fetch('./api/buddy',{method:'POST',headers,body,signal})
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Buddy generation failed.')
  const sheet = await decode('data:image/png;base64,' + result.sheet)
  const canvas = document.createElement('canvas')
  canvas.width = sheet.width
  canvas.height = sheet.height
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  ctx.drawImage(sheet,0,0)
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
  const poses = []
  for (let col=0; col<3; col++) {
    const start = Math.round(col * canvas.width / 3), end = Math.round((col+1) * canvas.width / 3)
    let left=end, right=start, top=canvas.height, bottom=-1, count=0
    for (let y=0; y<canvas.height; y++) {
      for (let x=start; x<end; x++) {
        if (pixels[(y*canvas.width+x)*4+3] < 32) continue
        count++
        left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y)
      }
    }
    if (bottom<=top || right<=left || count < 300 || count > (end-start)*canvas.height*0.97) {
      throw new Error('The generated sheet needs three transparent poses. Try generating again.')
    }
    poses.push({left,top,w:right-left+1,h:bottom-top+1})
  }
  const height=480
  const scale=height/Math.max(...poses.map(p=>p.h))
  const width=Math.ceil(Math.max(...poses.map(p=>p.w))*scale)
  const frames=poses.map(p=>{
    const output=document.createElement('canvas')
    output.width=width
    output.height=height
    output.getContext('2d').drawImage(canvas,p.left,p.top,p.w,p.h,(width-p.w*scale)/2,height-p.h*scale,p.w*scale,p.h*scale)
    return output.toDataURL('image/png')
  })
  return { generated:true, look:null, sprite:frames[0], strides:frames.slice(1) }
}
