export const skills = {
  jump:{name:'Jump',duration:920}, double:{name:'Double jump',duration:1450},
  dash:{name:'Dash',duration:680}, flip:{name:'Somersault',duration:1250},
  flight:{name:'Jet flight',duration:3300}, nap:{name:'Power nap',duration:4100}, toss:{name:'Star toss',duration:1300},
}
const clamp = (n,a,b)=>Math.min(b,Math.max(a,n))
const ease = t => t*t*(3-2*t)
const arc = t => 4*t*(1-t)

export function beginSkill(actor,key,now,width,height) {
  if (!skills[key] || !actor?.w || actor.x == null) return false
  const direction = actor.x < width/2 ? 1 : -1
  const travel = {jump:0.07,double:0.20,dash:0.31,flip:0.20,flight:0.42,nap:0,toss:0}[key]
  const toX=clamp(actor.x+direction*width*travel, actor.w/2+4,width-actor.w/2-4)
  actor.action={key,start:now,from:actor.x,to:toX,direction,
    amplitude:Math.max(0,Math.min(height*(key==='flight'?0.38:0.23),actor.y-actor.h/2-5))}
  actor.target=null
  actor.bubble=null
  return true
}

export function advanceSkill(actor,now) {
  const action=actor.action
  if (!action) return null
  const {key,start,from,to,amplitude,direction}=action
  const t=clamp((now-start)/skills[key].duration,0,1)
  // Anticipation and impact keep a clear contact point before and after each move.
  const air=clamp((t-0.11)/0.76,0,1)
  const squash=t<0.11 ? 0.15*Math.sin(Math.PI*t/0.11) : t>0.87 ? 0.13*Math.sin(Math.PI*(t-0.87)/0.13) : 0
  let lift=arc(air), tilt=0
  if (key==='double') lift=air<0.4 ? 0.73*arc(air/0.55) : (1-(air-0.4)/0.6)*0.58+0.78*arc((air-0.4)/0.6)
  if (key==='flight') {
    lift=air<0.25 ? ease(air/0.25) : air>0.72 ? 1-ease((air-0.72)/0.28) : 1
    tilt=direction*-0.20*Math.sin(Math.PI*air)
  }
  if (key==='nap') { lift=0; tilt=Math.PI*0.5*Math.min(ease(clamp(t/0.16,0,1)),ease(clamp((1-t)/0.15,0,1))) }
  if (key==='toss') { lift=0;tilt=-0.14*direction*Math.sin(t*Math.PI*2) }
  if (key==='flip') tilt=direction*2*Math.PI*ease(air)
  if (key==='dash') { lift=0.055*Math.sin(Math.PI*air); tilt=direction*0.25*Math.sin(Math.PI*air) }
  actor.x=from+(to-from)*ease(air)
  const altitude=Math.min(amplitude*lift,actor.y-actor.h/2-3)
  if (t===1) {
    actor.action=null
    actor.nextPractice=now+10000+Math.random()*7000
    actor.greetUntil=now+450
  }
  return {key,air,t,altitude:Math.max(0,altitude),tilt,squash,direction}
}

export function drawEffects(ctx,actor,motion,now) {
  if (!motion) return
  const {key,t,air,direction,altitude}=motion
  const foot=actor.y+actor.h*0.43
  const unit=Math.max(2,actor.h/15)
  ctx.save()
  if (key==='nap' && air>0 && air<1) {
    ctx.font='bold '+Math.max(11,unit*2.3)+'px system-ui';ctx.fillStyle='#f6f0ff'
    ctx.fillText('z Z',actor.x+actor.w*0.3,actor.y-unit*(2+Math.sin(now/300)))
  }
  if (key==='toss') {
    const u=clamp((t-0.15)/0.78,0,1)
    const x=actor.x+direction*unit*(1.5+u*10), y=actor.y-arc(u)*unit*9
    ctx.translate(x,y);ctx.rotate(u*6);ctx.fillStyle='#ffe090';ctx.beginPath()
    for(let i=0;i<10;i++) {
      const r=(i%2 ? 0.55 : 1.35)*unit, a=i*Math.PI/5
      if(i)ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.moveTo(r,0)
    }
    ctx.fill();ctx.restore();return
  }
  if (key==='flight' && air>0 && air<1) {
    for (const side of [-1,1]) {
      const x=actor.x+side*actor.w*0.12, y=foot-altitude
      const flame=unit*(1.4+0.7*Math.sin(now/34+side))
      ctx.fillStyle='#ff8a54'
      ctx.beginPath(); ctx.moveTo(x-unit*0.46,y-unit);ctx.lineTo(x+unit*0.46,y-unit);ctx.lineTo(x-direction*unit*0.32,y+flame);ctx.fill()
      ctx.fillStyle='#ffef99'
      ctx.fillRect(x-unit*0.15,y-unit*0.34,unit*0.3,flame*0.65)
    }
  }
  if (key==='dash' && air>0 && air<1) {
    ctx.strokeStyle='#f3e8bb';ctx.lineWidth=unit*0.22
    for(let i=0;i<3;i++){
      const x=actor.x-direction*actor.w*0.3, y=actor.y+unit*(i-1)
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-direction*unit*(3+i),y);ctx.stroke()
    }
  }
  if(t>0.84){
    const impact=(t-0.84)/0.16
    ctx.globalAlpha=1-impact;ctx.fillStyle='#eed9ae'
    for(const side of [-1,1])for(let i=1;i<=3;i++)
      ctx.fillRect(actor.x+side*unit*(1+i*impact),foot-unit*Math.sin(impact*Math.PI)*i/2,unit*0.35,unit*0.35)
  }
  ctx.restore()
}
