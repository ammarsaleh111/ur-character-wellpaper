import { ImageSegmenter, FilesetResolver } from '@mediapipe/tasks-vision'

const LIMIT = 960
let segmenterPromise

async function segmenter() {
  segmenterPromise ??= (async () => {
    const simd = await FilesetResolver.isSimdSupported()
    const standardLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', import.meta.url)
    const standardBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', import.meta.url)
    const portableLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js', import.meta.url)
    const portableBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm', import.meta.url)
    const model = new URL(import.meta.env.BASE_URL + 'models/body-segmenter.tflite', document.baseURI)
    return ImageSegmenter.createFromOptions({
      wasmLoaderPath: (simd ? standardLoader : portableLoader).href,
      wasmBinaryPath: (simd ? standardBinary : portableBinary).href,
    }, {
      baseOptions: { modelAssetPath: model.href, delegate: 'CPU' },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
    })
  })().catch(error => {
    segmenterPromise = null
    throw error
  })
  return segmenterPromise
}

export async function loadImage(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function trim(canvas) {
  const { width, height } = canvas
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 18) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left || bottom < top) return null
  const result = canvasOf(right - left + 1, bottom - top + 1)
  result.getContext('2d').drawImage(canvas, -left, -top)
  return result.toDataURL('image/webp', 0.94)
}

export async function loadBody(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const scale = Math.min(1, LIMIT / Math.max(image.width, image.height))
    const canvas = canvasOf(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const original = canvas.toDataURL('image/webp', 0.94)
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let transparent = 0
    for (let i = 3; i < pixels.data.length; i += 4) if (pixels.data[i] < 16) transparent++
    if (transparent > canvas.width * canvas.height * 0.015) {
      const sprite = trim(canvas)
      if (!sprite) throw new Error('This image is empty.')
      return { sprite, original, cutout: true }
    }
    let sprite
    try {
      const model = await segmenter()
      model.segment(canvas, result => {
        const mask = result.confidenceMasks[0]
        const background = mask.getAsFloat32Array()
        for (let y = 0; y < canvas.height; y++) {
          const row = Math.floor(y * mask.height / canvas.height) * mask.width
          for (let x = 0; x < canvas.width; x++) {
            const confidence = 1 - background[row + Math.floor(x * mask.width / canvas.width)]
            pixels.data[(y * canvas.width + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, (confidence - 0.16) / 0.67))
          }
        }
        ctx.putImageData(pixels, 0, 0)
        sprite = trim(canvas)
      })
    } catch (error) {
      console.warn('Automatic cutout unavailable', error)
    }
    return { sprite: sprite || original, original, cutout: Boolean(sprite) }
  } finally {
    URL.revokeObjectURL(url)
  }
}
