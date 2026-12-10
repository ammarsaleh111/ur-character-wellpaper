// Use spatial samples so a jacket, undershirt and sleeve do not collapse into a single swatch.
function quantile(pixels, fraction) {
  if (!pixels.length) return null
  const sorted=pixels.slice().sort((a,b)=>light(a)-light(b))
  const center=Math.floor((sorted.length-1)*fraction), radius=Math.max(1,Math.floor(sorted.length*0.055))
  const group=sorted.slice(Math.max(0,center-radius),center+radius+1)
  const rgb=[0,1,2].map(i=>Math.round(group.reduce((sum,p)=>sum+p[i],0)/group.length))
  return '#'+rgb.map(c=>c.toString(16).padStart(2,'0')).join('')
}
function light(rgb) { return rgb[0]*0.24+rgb[1]*0.62+rgb[2]*0.14 }
function difference(a,b) {
  const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16))
  const one=rgb(a),two=rgb(b)
  return Math.hypot(...one.map((c,i)=>c-two[i]))
}

export function readDetails(look,{w,h,head,person,locks,labels,pixels,offsetAt,split}) {
  if (!head.count) return
  const faceH=Math.max(1,head.bottom-head.top), faceW=Math.max(1,head.right-head.left)
  const center=(head.left+head.right)/2
  const chestTop=head.bottom+faceH*0.18, chestBottom=Math.min(split,head.bottom+faceH*2.65)
  const halfWidth=Math.min(faceW*1.05,(person.right-person.left)*0.42)
  const cheeks=[], highlights=[], inner=[], outer=[]
  const cells=Array.from({length:48},()=>[])
  let armSkin=0,armCloth=0
  const stride=Math.max(1,Math.floor(Math.max(w,h)/450))
  for(let y=0;y<h;y+=stride) for(let x=0;x<w;x+=stride) {
    const label=labels[y*w+x]
    if (!label) continue
    const off=offsetAt(x,y)
    if (pixels[off+3]<180) continue
    const rgb=pixels.subarray(off,off+3)
    const fy=(y-head.top)/faceH, fx=Math.abs(x-center)/faceW
    if (label===3 && fx<0.39 && ((fy>0.45 && fy<0.73 && fx>0.11) || (fy>0.16 && fy<0.30))) cheeks.push(rgb)
    if (label===1 && y<locks.top+(locks.bottom-locks.top)*0.72) highlights.push(rgb)
    if (chestBottom<=chestTop || y<chestTop || y>=chestBottom) continue
    const relativeX=(x-center)/Math.max(1,halfWidth), relativeY=(y-chestTop)/(chestBottom-chestTop)
    if (Math.abs(relativeX)>0.74 && Math.abs(relativeX)<1.65 && relativeY>0.30) {
      if (label===2) armSkin++
      if (label===4) armCloth++
    }
    if(label!==4 || Math.abs(relativeX)>=1) continue
    cells[Math.floor(relativeY*8)*6+Math.floor((relativeX+1)*3)].push(rgb)
    if(Math.abs(relativeX)<0.25) inner.push(rgb)
    if(Math.abs(relativeX)>0.45) outer.push(rgb)
  }
  if(cheeks.length>6) look.skin=quantile(cheeks,0.54)
  if(highlights.length>6) look.hairLight=quantile(highlights,0.82)
  if(armSkin+armCloth>8) look.sleeves=armSkin>armCloth*0.50 ? 'short' : 'long'
  let fabric=cells.map(group=>quantile(group,0.5))
  if(fabric.filter(Boolean).length>=18) {
    const outerColor=quantile(outer,0.5), innerColor=quantile(inner,0.5)
    if(outerColor && innerColor && difference(innerColor,outerColor)>80) {
      look.outfit='jacket';look.shirt=outerColor;look.accent=innerColor
    }
    applyPrint(look,fabric)
  }
}

function applyPrint(look,fabric) {
  // Reduce the observed fabric to a few print inks, storing only color regions.
  const inks=[look.shirt,look.accent]
  look.printMap=fabric.map(color=>{
    if(!color) return -1
    let best=0
    for(let i=1;i<inks.length;i++) if(difference(color,inks[i])<difference(color,inks[best])) best=i
    if(difference(color,inks[best])>60 && inks.length<6){best=inks.length;inks.push(color)}
    return best
  })
  look.inks=inks.slice(2)
  look.pattern='reference'
}

export function readSwatch(look,canvas) {
  const small=document.createElement('canvas')
  small.width=60
  small.height=80
  const ctx=small.getContext('2d')
  ctx.drawImage(canvas,0,0,60,80)
  const pixels=ctx.getImageData(0,0,60,80).data
  const cells=Array.from({length:48},()=>[])
  const colors=new Map()
  for(let i=0;i<4800;i++){
    const offset=4*i
    if(pixels[offset+3]<128) continue
    const rgb=pixels.subarray(offset,offset+3)
    const cell=Math.floor(Math.floor(i/60)/10)*6 + Math.floor((i%60)/10)
    cells[cell].push(rgb)
    const bin=(rgb[0]>>5)*64+(rgb[1]>>5)*8+(rgb[2]>>5)
    if(!colors.has(bin)) colors.set(bin,[])
    colors.get(bin).push(rgb)
  }
  const groups=[...colors.values()].sort((a,b)=>b.length-a.length)
  if(!groups.length) throw new Error('Empty clothing detail')
  look.shirt=quantile(groups[0],0.5)
  const contrasting=groups.map(group=>quantile(group,0.5)).find(hex=>difference(hex,look.shirt)>65)
  if(contrasting) look.accent=contrasting
  applyPrint(look,cells.map(group=>quantile(group,0.5)))
}
