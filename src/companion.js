const lines = {
  playful: {
    greet: ['High five!', 'You found me!', 'One more round?'],
    chase: ['Catch me!', 'Nice try!', 'Zoom!'],
    rest: ['That was close.', 'Rematch?'],
  },
  calm: {
    greet: ['Here with you.', 'Hey, friend.', 'Take a breather?'],
    chase: ['A little space?', 'Scooting over.'],
    rest: ['All settled.', 'Comfy here.'],
  },
  bold: {
    greet: ['Ready, partner?', 'On your team!', 'Adventure time?'],
    chase: ['Watch this!', 'Race you there!'],
    rest: ['Mission complete.', 'Back at base.'],
  },
}

function greet(actor, firstThisVisit, name) {
  const key = 'ur-character:greeting:' + actor.character.id
  let memory = actor.memory
  if (!memory) {
    try { memory = JSON.parse(localStorage.getItem(key)) } catch { /* Storage is optional in wallpaper hosts. */ }
  }
  const count = Number(memory?.count) || 0
  const last = Number(memory?.last) || 0
  actor.memory = { count: count + 1, last: Date.now() }
  try { localStorage.setItem(key, JSON.stringify(actor.memory)) } catch { /* In-session greetings still work. */ }
  // Familiar buddies linger when greeted, even when cursor dodging is enabled.
  actor.greetUntil = performance.now() + Math.min(3800, 1600 + count * 160)
  if (count === 0) return 'Hey! I’m ' + name + '.'
  if (firstThisVisit && Date.now() - last > 60000) {
    return new Date().getHours() < 12 ? 'Morning, friend!' : 'Welcome back, friend!'
  }
  return null
}

export function speak(actor, event, now) {
  const mood = actor.character.personality || 'playful'
  if (mood === 'quiet') return
  actor.visits ??= {}
  const previous = actor.visits[event] || 0
  const choices = (lines[mood] || lines.playful)[event]
  const name = Array.from(actor.character.name || 'Buddy').slice(0,16).join('')
  const personal = event === 'greet' ? greet(actor, !previous, name) : null
  const words = personal || choices[previous % choices.length]
  actor.visits[event] = previous + 1
  actor.bubble = {words, until:now + (event === 'greet' ? 2500 : 1750)}
}

export function drawSpeech(ctx, actor, now, width, height) {
  if (!actor.bubble || actor.bubble.until < now || actor.character.personality === 'quiet') return
  const {words,until} = actor.bubble
  ctx.save()
  ctx.font = '600 13px system-ui, sans-serif'
  const w = Math.min(width - 8, Math.ceil(ctx.measureText(words).width) + 20)
  const x = Math.max(4,Math.min(width-w-4, actor.x-w/2))
  const y = Math.max(4, Math.min(height-34,actor.y-actor.h/2-36))
  ctx.globalAlpha = Math.min(1,(until-now)/180)
  ctx.fillStyle = '#fff6e6'
  ctx.strokeStyle = '#282139'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(x,y,w,26,8)
  ctx.fill()
  ctx.stroke()
  const tail = Math.max(x+10,Math.min(x+w-10,actor.x))
  ctx.beginPath()
  ctx.moveTo(tail-5,y+25)
  ctx.lineTo(tail,y+32)
  ctx.lineTo(tail+5,y+25)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#282139'
  ctx.textBaseline='middle'
  ctx.fillText(words,x+10,y+13,w-18)
  ctx.restore()
}
