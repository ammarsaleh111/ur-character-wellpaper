// All shapes are drawn in a 180 × 232 illustration coordinate system.
export const baseLook = {
  skin: '#dfaa7a', hair: '#362b45', shirt: '#299b9f', trousers: '#35365a', accent: '#ffba69',
  hairstyle: 'wave', outfit: 'jacket', eyewear: 'none', facialHair: 'none', build: 'classic',
  sleeves:'long', pattern:'plain', skinDetail:'smooth', eyeGap: 1, smile: 1, faceWidth: 1,
}

function tint(hex, amount) {
  const rgb = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16))
  return 'rgb(' + rgb.map(value => Math.round(amount > 0 ? value + (255 - value) * amount : value * (1 + amount))).join(',') + ')'
}

export function drawFigure(look, step = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = 360
  canvas.height = 464
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const ink = '#292339'
  const { skin, hair, shirt, trousers, accent } = look
  const hairLight=look.hairLight || tint(hair,0.32)
  function path(d, fill, outline = ink, width = 2.1) {
    const shape = new Path2D(d)
    if (fill) { ctx.fillStyle = fill; ctx.fill(shape) }
    if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = width; ctx.stroke(shape) }
  }
  function round(x, y, w, h, r, fill, outline = ink, weight = 2) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fill
    ctx.fill()
    if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = weight; ctx.stroke() }
  }
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function gradient(color, x, end) {
    const grad = ctx.createLinearGradient(x, 0, end, 7)
    grad.addColorStop(0, tint(color, 0.2))
    grad.addColorStop(0.55, color)
    grad.addColorStop(1, tint(color, -0.2))
    return grad
  }
  function leg(x, side) {
    ctx.save()
    ctx.translate(x, 156)
    ctx.rotate(step * side * 0.37)
    ctx.scale(1.03,0.86)
    round(-14, 0, 29, 52, 4, gradient(trousers, -14, 16))
    oval(-4,8,7,5,tint(trousers,-0.27))
    path('M-13 39 L12 39 L15 43 L-13 43Z',tint(trousers,0.10),ink,1.2)
    path('M-11 9 L9 9 M-9 16 Q-8 21 -4 23', null, tint(trousers, 0.30), 1.5)
    round(-15, 42, 32, 17, 4, tint(trousers, -0.37))
    path('M-11 47 L10 47', null, tint(trousers, 0.33), 2.2)
    round(-15, 54, 32, 5, 2, '#d4ccbb', ink, 1.5)
    ctx.restore()
  }
  function arm(side) {
    ctx.save()
    ctx.translate(90 + side * 26, 99)
    ctx.scale(side, 1)
    ctx.rotate(-0.1 + step * side * 0.4)
    path('M0 2 Q8 -5 15 3 L25 23 Q27 28 24 33 L18 43 L4 37 L9 25 L0 15 Q-4 9 0 2Z', gradient(shirt, 2, 24))
    path('M6 3 Q12 1 15 9 L19 16', null, tint(shirt, 0.46), 2.6)
    if (look.sleeves==='short') {
      path('M9 23 L23 19 Q28 28 24 33 L18 43 L4 37Z',gradient(skin,5,24))
      path('M7 22 L23 18 L24 22 L8 27Z',tint(shirt,-0.16),ink,1.2)
    }
    path('M6 32 L21 38 L18 45 L2 39Z', look.sleeves==='short' ? skin : tint(shirt,-0.26))
    // Open C-shaped grip, with the gap cut into the outer silhouette.
    path('M5 40 L16 44 L15 47 Q24 54 16 64 L12 59 Q16 55 11 53 Q7 52 6 57 L8 62 L3 65 Q-5 57 0 49 Q2 46 5 45Z', gradient(skin, 0, 19))
    ctx.restore()
  }

  ctx.save()
  ctx.translate(90, 0)
  ctx.scale(look.build === 'broad' ? 1.12 : look.build === 'slim' ? 0.9 : 1, 1)
  ctx.translate(-90, 0)
  leg(73, -1)
  leg(105, 1)
  round(61, 150, 58, 15, 3, tint(trousers, -0.17))
  arm(-1)
  arm(1)
  path('M65 94 Q89 89 112 94 L122 152 Q123 156 118 157 L62 157 Q57 157 58 152Z', gradient(shirt, 58, 122))
  path('M65 101 L61 147', null, tint(shirt, 0.38), 2.4)
  path('M61 149 Q90 154 120 149 L120 156 L60 156Z', tint(shirt, -0.22), null)
  ctx.save()
  ctx.clip(new Path2D('M66 95 Q89 90 111 95 L120 150 L60 150Z'))
  if (look.pattern==='reference' && look.printMap?.length===48) {
    const inks=[shirt,accent,...(look.inks || [])]
    for(let i=0;i<48;i++) if(look.printMap[i]>0){
      ctx.fillStyle=inks[look.printMap[i]] || shirt
      ctx.globalAlpha=0.82
      ctx.fillRect(58+(i%6)*11,94+Math.floor(i/6)*7.3,11.1,7.4)
    }
  }
  if (look.pattern==='check') {
    ctx.globalAlpha=0.52
    for(let x=64;x<124;x+=13)path('M'+x+' 93v60',null,accent,3)
    for(let y=102;y<153;y+=12)path('M58 '+y+'h65',null,accent,3)
  }
  if (look.pattern==='block') path('M55 104 L121 116 L122 132 L55 119Z',accent,null)
  ctx.restore()
  if (look.outfit==='collar') {
    path('M71 94 L82 94 L90 103 L83 108Z M109 94 L97 94 L90 103 L98 108Z',tint(shirt,0.25),ink,1.3)
    path('M90 103v36',null,tint(shirt,-0.27),1.2)
    for(const y of [111,122,133]) oval(91,y,1.4,1.4,accent)
  } else if (look.outfit === 'jacket') {
    path('M77 94 L102 94 L96 133 L92 153 L84 153Z', gradient(accent, 77, 103))
    path('M76 94 L71 105 L81 112 L77 116 L85 145Z M103 94 L111 105 L100 112 L104 117 L95 143Z', tint(shirt, 0.17), ink, 1.4)
    path('M62 138 L75 134 M104 135 L117 138', null, ink, 2)
    oval(100, 127, 1.5, 1.5, '#ffe4aa')
  } else if (look.outfit === 'stripes') {
    for (const y of [113, 125, 137]) path('M' + (64-(y-113)/10) + ' ' + y + 'h' + (52+(y-113)/5), null, accent, 4)
  } else if (look.outfit === 'hoodie') {
    path('M69 95 Q88 117 110 95 L103 93 L77 92Z', tint(shirt, -0.26))
    path('M83 105 L82 117 M96 105 L96 116', null, accent, 2)
    path('M76 136 L81 129 L99 129 L105 136 L103 141 L77 141Z', tint(shirt, -0.08), tint(shirt, -0.35), 1.5)
  } else {
    path('M99 111 L112 111 L112 120 L106 123 L99 120Z', tint(shirt, 0.15), tint(shirt, -0.35), 1.3)
  }
  round(77, 85, 25, 13, 4, tint(skin, -0.12))
  ctx.restore()

  ctx.save()
  ctx.translate(90, 0)
  ctx.scale(look.faceWidth, 1)
  ctx.translate(-90, 0)
  if (look.hairstyle === 'long') path('M49 41 Q47 8 87 8 Q132 5 133 46 L140 104 Q130 111 116 100 L65 99 Q52 108 42 103Z', gradient(hair, 42, 138))
  round(76, 12, 28, 13, 5, gradient(skin, 76, 104))
  path('M52 32 Q52 22 68 20 Q89 16 111 20 Q128 22 128 32 L128 78 Q127 85 117 89 Q90 94 63 88 Q52 84 52 78Z',gradient(skin,53,127),ink,2.6)
  path('M56 78 Q77 88 117 82 Q124 80 126 75 Q125 84 115 87 Q79 94 59 84Z',tint(skin,-0.095),null)
  oval(90,13,12,2.5,tint(skin,0.32))
  if (look.skinDetail==='freckles') for (const [x,y] of [[67,66],[71,68],[74,65],[105,66],[110,68],[113,65]]) oval(x,y,0.9,0.85,tint(skin,-0.32))
  path('M58 46 L58 65', null, tint(skin, 0.46), 2.4)
  oval(70, 70, 5, 2.6, tint(skin, -0.10))
  oval(110, 70, 5, 2.6, tint(skin, -0.10))
  for (const side of [-1, 1]) {
    const x = 89 + side * 14 * look.eyeGap
    path('M' + (x-5) + ' 50 q5 -3 10 -1', null, tint(hair, -0.16), 2.6)
    oval(x, 59, 3.4, 4.5, ink)
    oval(x-0.8, 57.5, 1, 1.25, '#fff8ec')
  }
  if (look.facialHair === 'beard') {
    path('M55 62 Q59 74 70 76 Q79 69 88 71 Q96 69 105 75 Q119 72 126 61 L125 76 Q123 89 107 90 L71 90 Q56 87 55 76Z', tint(hair, 0.12), null)
    path('M77 75 Q88 72 101 75 Q91 84 78 79Z', skin, null)
  }
  if (look.facialHair === 'moustache') {
    path('M75 73 Q80 67 88 69 Q97 66 103 73 Q95 75 89 72 Q83 75 75 73Z', hair, null)
  }
  path('M87 64 Q86 68 91 67', null, tint(skin, -0.26), 1.4)
  path('M79 74 Q89 ' + (77 + look.smile * 6) + ' 100 73', null, ink, 2.2)
  if (look.eyewear === 'glasses') {
    round(62, 52, 22, 16, 6, '#cad9de22', ink, 2.5)
    round(94, 52, 22, 16, 6, '#cad9de22', ink, 2.5)
    path('M84 58 Q89 55 94 58 M54 53 L62 56 M116 56 L126 52', null, ink, 2.3)
  }
  const hairFill = gradient(hair, 48, 131)
  if (look.hairstyle==='bun') {
    oval(110,14,16,13,ink);oval(110,14,14,11,hairFill)
    path('M50 50 Q46 32 54 21 Q77 2 109 15 Q132 20 130 46 L123 49 Q118 39 112 30 Q96 42 64 35 L57 50Z',hairFill)
    path('M56 29 Q75 14 99 18 M66 32 Q85 27 101 19 M104 10 Q111 5 118 12',null,hairLight,2)
  } else if (look.hairstyle==='locs') {
    path('M50 51 Q39 15 72 10 Q113 -1 130 28 L129 58 L121 56 L118 38 L62 41 L58 55Z',hairFill)
    for(let i=0;i<8;i++){
      const x=53+i*9
      path('M'+x+' 26 q-4 12 -2 '+(14+(i%3)*4),null,ink,7)
      path('M'+x+' 26 q-4 12 -2 '+(14+(i%3)*4),null,hairLight,3)
    }
  } else if (look.hairstyle === 'wave' || look.hairstyle === 'long') {
    path('M50 53 Q45 48 47 35 Q41 25 52 19 Q56 8 71 11 Q79 1 95 8 Q111 4 121 15 Q133 17 133 34 L128 54 L120 51 L117 34 Q105 39 97 37 L101 32 Q86 44 65 43 L69 37 Q59 39 57 51Z', hairFill)
    if(look.hairstyle==='long') path('M50 48 Q47 70 49 96 M126 47 Q127 75 135 95',null,hairLight,2.4)
    path('M55 29 Q65 16 81 17 M78 26 Q92 13 106 17', null, hairLight, 2.4)
  } else if (look.hairstyle === 'curls') {
    path('M50 50 Q40 47 44 37 Q36 28 48 22 Q47 11 61 11 Q68 2 79 8 Q89 0 100 8 Q113 2 122 14 Q135 14 135 27 Q143 36 133 44 L128 52 L121 47 L121 36 Q110 42 104 34 Q95 44 85 36 Q75 45 66 38 L57 50Z', hairFill)
    path('M51 28 Q52 20 61 21 M70 17 Q75 12 80 16 M93 20 Q99 13 105 20 M114 25 Q119 20 124 26', null, hairLight, 2.5)
  } else if (look.hairstyle === 'crop') {
    path('M51 48 L49 34 Q48 12 73 11 L107 10 Q127 11 130 29 L128 47 L120 42 L117 32 Q93 29 65 34 L58 46Z', hairFill)
    path('M58 26 Q69 17 83 18 L102 17', null, hairLight, 2.3)
  }
  ctx.restore()
  return canvas.toDataURL('image/png')
}

export function illustrate(look) {
  return { figureVersion:2, look, sprite: drawFigure(look), strides: [-1, 1].map(step => drawFigure(look, step)) }
}
