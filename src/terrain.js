export const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

// Native hosts supply screen fractions, so Retina/DPI and wallpaper resolution can differ.
export function terrain(width, height, layout, playground) {
  const unit = Math.min(width, height)
  const dock = layout?.dock
  const inset = key => clamp(Number(dock?.[key]) || 0, 0, 0.24)
  const left = width * inset('left')
  const right = width * (1 - inset('right'))
  const floorY = height * (1 - (dock ? inset('bottom') : 0.075)) - 2
  const floor = { id: 'floor', left, right, top: floorY, bottom: height, kind: 'floor' }

  if (layout?.icons?.length) {
    const icons = layout.icons.slice(0, 150).flatMap((rect, index) => {
      if (![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) || rect.w <= 0 || rect.h <= 0) return []
      const x = clamp(rect.x * width, left, right)
      const endX = clamp((rect.x + rect.w) * width, left, right)
      const y = Math.max(4, rect.y * height)
      const bottom = Math.min(floorY, (rect.y + rect.h) * height)
      if (endX - x < 8 || bottom - y < 8) return []
      return [{ id: 'icon-' + index, left: x, right: endX, top: y, bottom, kind: 'native' }]
    })
    return [floor, ...icons]
  }
  if (!playground || width < 210 || height < 170) return [floor]

  const props = [
    ['folder', 0.18, 0.15], ['file', 0.36, 0.25],
    ['folder', 0.68, 0.14], ['file', 0.81, 0.34],
    ['folder', 0.59, 0.47],
  ].map(([kind, x, lift], index) => {
    const w = clamp(unit * (kind === 'folder' ? 0.125 : 0.088), 30, 100)
    const h = w * (kind === 'folder' ? 0.65 : 1.05)
    const center = left + (right - left) * x
    const top = floorY - height * lift
    return { id: 'prop-' + index, left: center - w / 2, right: center + w / 2, top, bottom: top + h, kind }
  })
  return [floor, ...props]
}

export function drawTerrain(ctx, surfaces, width, height, native) {
  const floor = surfaces[0]
  if (!native && surfaces.length > 1) {
    ctx.fillStyle = '#11102388'
    ctx.beginPath()
    ctx.roundRect(floor.left + width * 0.12, floor.top, width * 0.76, height - floor.top + 10, Math.max(6, height * 0.024))
    ctx.fill()
    ctx.strokeStyle = '#ffecd74a'
    ctx.stroke()
  }
  for (const prop of surfaces) {
    if (prop.kind !== 'file' && prop.kind !== 'folder') continue
    const { left: x, top: y } = prop
    const w = prop.right - x, h = prop.bottom - y
    const folder = prop.kind === 'folder'
    ctx.fillStyle = '#16122c62'
    ctx.beginPath()
    ctx.roundRect(x + 2, y + 4, w, h, 5)
    ctx.fill()
    ctx.fillStyle = folder ? '#e3a658' : '#b8cbea'
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 4)
    ctx.fill()
    ctx.fillStyle = folder ? '#ffe1a0' : '#eef4ff'
    if (folder) {
      ctx.beginPath()
      ctx.roundRect(x, y, w * 0.52, h * 0.32, 4)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(x + 2, y + h * 0.22, w - 4, h * 0.73, 3)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(x + w * 0.65, y)
      ctx.lineTo(x + w, y + h * 0.22)
      ctx.lineTo(x + w * 0.65, y + h * 0.22)
      ctx.fill()
      for (const offset of [0.38, 0.55, 0.72]) ctx.fillRect(x + w * 0.18, y + h * offset, w * 0.58, Math.max(1.5, h * 0.05))
    }
  }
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
