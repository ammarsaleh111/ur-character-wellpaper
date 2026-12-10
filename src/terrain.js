export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Native hosts supply screen fractions, so Retina/DPI and wallpaper resolution can differ.
export function terrain(width, height, layout) {
  const dock = layout?.dock
  const inset = key => clamp(Number(dock?.[key]) || 0, 0, 1)
  const left = width * inset('left')
  const right = width * (1 - inset('right'))
  const floorY = height * (1 - inset('bottom'))
  const floor = { id: 'floor', left, right, top: floorY, bottom: height, kind: 'floor' }

  if (layout?.icons?.length) {
    const icons = layout.icons.flatMap(rect => {
      if (!rect || ![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) || rect.w <= 0 || rect.h <= 0) return []
      const x = clamp(rect.x * width, left, right)
      const endX = clamp((rect.x + rect.w) * width, left, right)
      const y = Math.max(0, rect.y * height)
      const bottom = Math.min(floorY, (rect.y + rect.h) * height)
      if (endX - x < 8 || bottom - y < 8) return []
      return [{ id: [rect.x, rect.y, rect.w, rect.h].join(','), left: x, right: endX, top: y, bottom, kind: 'native' }]
    })
    return [floor, ...icons]
  }
  return [floor]
}

export function drawStar(ctx, x, y, size, alpha = 1) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = '#ffdb83'
  ctx.strokeStyle = '#6a462c'
  ctx.lineWidth = Math.max(1, size * 0.16)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 - Math.PI / 2
    const radius = i % 2 ? size * 0.48 : size
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
