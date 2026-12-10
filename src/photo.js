import { FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision'
import { skinTones } from './settings.js'

const LIMIT = 960
let detectorPromise

async function detector() {
  detectorPromise ??= (async () => {
    const simd = await FilesetResolver.isSimdSupported()
    const standardLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', import.meta.url)
    const standardBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', import.meta.url)
    const portableLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js', import.meta.url)
    const portableBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm', import.meta.url)
    const model = new URL(import.meta.env.BASE_URL + 'models/blaze-face.tflite', document.baseURI)
    return FaceDetector.createFromOptions({
      wasmLoaderPath: (simd ? standardLoader : portableLoader).href,
      wasmBinaryPath: (simd ? standardBinary : portableBinary).href,
    }, {
      baseOptions: { modelAssetPath: model.href, delegate: 'CPU' },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.55,
    })
  })().catch(error => {
    detectorPromise = null
    throw error
  })
  return detectorPromise
}

export async function loadImage(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function loadPhoto(file) {
  if (!file || (file.type && !file.type.startsWith('image/'))) throw new Error('Choose a JPG, PNG, or WebP image.')
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const scale = Math.min(1, LIMIT / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.fillStyle = '#d0c2af'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const short = Math.min(canvas.width, canvas.height)
    let framing = { x: 50, y: 50, zoom: 1.15 }
    let suggestedSkin
    let found = false
    try {
      const model = await detector()
      const faces = model.detect(canvas).detections
      const face = faces.sort((a, b) => b.boundingBox?.width - a.boundingBox?.width)[0]
      const bounds = face?.boundingBox
      if (bounds) {
        found = true
        const size = Math.max(bounds.width * 1.17, bounds.height * 1.07)
        framing = {
          x: Math.min(100, Math.max(0, 100 * (bounds.originX + bounds.width * 0.5) / canvas.width)),
          y: Math.min(100, Math.max(0, 100 * (bounds.originY + bounds.height * 0.53) / canvas.height)),
          zoom: Math.min(12, Math.max(0.8, short / size)),
        }
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round(bounds.originX + bounds.width * 0.59)))
        const py = Math.max(0, Math.min(canvas.height - 1, Math.round(bounds.originY + bounds.height * 0.57)))
        const sample = ctx.getImageData(px, py, Math.min(7, canvas.width - px), Math.min(7, canvas.height - py)).data
        let lightness = 0
        for (let i = 0; i < sample.length; i += 4) {
          lightness += (sample[i] * 0.27 + sample[i + 1] * 0.58 + sample[i + 2] * 0.15) / (sample.length / 4)
        }
        const tone = lightness > 193 ? 1 : lightness > 151 ? 2 : lightness > 114 ? 3 : lightness > 83 ? 4 : 5
        suggestedSkin = skinTones[tone]
      }
    } catch (error) {
      console.warn('Automatic face framing is unavailable.', error)
    }

    return { source: canvas.toDataURL('image/jpeg', 0.87), framing, suggestedSkin, found }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function drawCrop(canvas, image, framing, feather = false) {
  const { width, height } = canvas
  const crop = Math.min(image.naturalWidth, image.naturalHeight) / framing.zoom
  const x = Math.min(image.naturalWidth - crop, Math.max(0, image.naturalWidth * framing.x / 100 - crop / 2))
  const y = Math.min(image.naturalHeight - crop, Math.max(0, image.naturalHeight * framing.y / 100 - crop / 2))
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.filter = feather ? 'saturate(0.88) contrast(0.94)' : 'none'
  ctx.drawImage(image, x, y, crop, crop, 0, 0, width, height)
  ctx.restore()
  if (feather) {
    const mask = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.49)
    mask.addColorStop(0, 'rgba(0,0,0,1)')
    mask.addColorStop(0.57, 'rgba(0,0,0,1)')
    mask.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = mask
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  }
}

export function faceTexture(image, framing) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  drawCrop(canvas, image, framing, true)
  return canvas.toDataURL('image/png')
}
