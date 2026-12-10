import { ImageSegmenter, FaceDetector, FilesetResolver } from '@mediapipe/tasks-vision'
import { readDetails, readSwatch } from './wardrobe.js'
import { baseLook, illustrate } from './figure.js'

let modelsPromise
async function models() {
  modelsPromise ??= (async () => {
    const simd = await FilesetResolver.isSimdSupported()
    const standardLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', import.meta.url)
    const standardBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', import.meta.url)
    const portableLoader = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js', import.meta.url)
    const portableBinary = new URL('../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm', import.meta.url)
    const files = {
      wasmLoaderPath: (simd ? standardLoader : portableLoader).href,
      wasmBinaryPath: (simd ? standardBinary : portableBinary).href,
    }
    const options = filename => ({
      baseOptions: { modelAssetPath: new URL(import.meta.env.BASE_URL + 'models/' + filename, document.baseURI).href, delegate: 'CPU' },
      runningMode: 'IMAGE',
    })
    const body = await ImageSegmenter.createFromOptions(files, {
      ...options('body-segmenter.tflite'), outputCategoryMask: true, outputConfidenceMasks: false,
    })
    try {
      const face = await FaceDetector.createFromOptions(files, options('face-landmarks.tflite'))
      return { body, face }
    } catch (error) {
      body.close()
      throw error
    }
  })().catch(error => { modelsPromise = null; throw error })
  return modelsPromise
}

// Quantize colors before choosing the dominant cluster so shadows and antialiasing
// do not turn a multicolored outfit into a single gray average.
function colorBin(bins, pixels, offset) {
  const [r, g, b] = pixels.subarray(offset, offset + 3)
  const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
  const bin = bins.get(key) || [0, 0, 0, 0]
  bin[0]++
  bin[1] += r
  bin[2] += g
  bin[3] += b
  bins.set(key, bin)
}
function palette(bins) {
  return Array.from(bins.values()).sort((a,b) => b[0] - a[0]).map(([count,r,g,b]) => ({
    count, hex: '#' + [r,g,b].map(value => Math.round(value/count).toString(16).padStart(2,'0')).join(''),
  }))
}
function bounds() { return { left: Infinity, right: -1, top: Infinity, bottom: -1, count: 0 } }
function extend(rect, x, y) {
  rect.left = Math.min(rect.left, x)
  rect.right = Math.max(rect.right, x)
  rect.top = Math.min(rect.top, y)
  rect.bottom = Math.max(rect.bottom, y)
  rect.count++
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function analyze(canvas, pixels, mask, detection) {
  const labels = mask.getAsUint8Array()
  const w = mask.width, h = mask.height
  const person = bounds(), head = bounds(), locks = bounds()
  const colors = Array.from({length: 5}, () => new Map())
  const offsetAt = (x, y) => 4 * (Math.floor(y * canvas.height / h) * canvas.width + Math.floor(x * canvas.width / w))
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i]
    if (!label) continue
    const x = i % w, y = Math.floor(i / w)
    const offset = offsetAt(x, y)
    if (pixels[offset+3] < 100) continue
    extend(person, x, y)
    if (label === 1) extend(locks, x, y)
    if (label === 3) extend(head, x, y)
    if (label <= 3) colorBin(colors[label], pixels, offset)
  }
  if (!person.count && !detection) throw new Error('No person found')
  const split = person.top + (person.bottom - person.top) * 0.62
  const top = new Map(), bottom = new Map()
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] !== 4) continue
    const y = Math.floor(i/w)
    const offset = offsetAt(i % w, y)
    if (pixels[offset+3] > 100) colorBin(y < split ? top : bottom, pixels, offset)
  }
  const look = {...baseLook}
  const shirts = palette(top)
  look.skin = palette(colors[3])[0]?.hex || palette(colors[2])[0]?.hex || look.skin
  look.hair = palette(colors[1])[0]?.hex || look.hair
  look.shirt = shirts[0]?.hex || look.shirt
  look.trousers = palette(bottom)[0]?.hex || look.trousers
  const mainRGB = parseInt(look.shirt.slice(1),16)
  const contrast = shirts.find(({hex,count}) => {
    const rgb = parseInt(hex.slice(1),16)
    return count > shirts[0].count * 0.14 && [0,8,16].some(shift => Math.abs((rgb >> shift & 255) - (mainRGB >> shift & 255)) > 72)
  })
  look.accent = contrast?.hex || '#f6e2c2'
  look.outfit = contrast ? 'jacket' : 'tee'
  const headHeight = Math.max(1, head.bottom-head.top)
  if (head.count) {
    look.hairstyle = !locks.count ? 'bald' : locks.bottom > head.bottom + headHeight * 0.18 ? 'long'
      : locks.count > head.count * 0.9 ? 'curls' : locks.count < head.count * 0.28 ? 'crop' : 'wave'
    look.faceWidth = clamp((head.right-head.left) / headHeight * 1.3, 0.89, 1.11)
    const shoulders = bounds()
    const y = Math.min(h-1, Math.round(head.bottom + headHeight * 0.72))
    for (let x = 0; x < w; x++) if (labels[y*w+x] === 4) extend(shoulders,x,y)
    if (shoulders.count) {
      const proportion = shoulders.count / Math.max(1,head.right-head.left)
      look.build = proportion > 3.05 ? 'broad' : proportion < 2.15 ? 'slim' : 'classic'
    }
  }
  if (detection?.keypoints.length >= 4 && detection.boundingBox?.width) {
    const [a,b,nose,mouth] = detection.keypoints
    const box = detection.boundingBox
    look.eyeGap = clamp(Math.abs(a.x-b.x) * canvas.width / box.width * 2.55, 0.82, 1.19)
    look.smile = clamp((mouth.y-nose.y) * canvas.height / box.height * 5.8, 0.48, 1.4)
  }
  readDetails(look,{w,h,head,person,locks,labels,pixels,offsetAt,split})
  return look
}

async function readCanvas(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  const scale = Math.min(1, 800 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  return canvas
}

async function readLook(url) {
  const canvas=await readCanvas(url)
  const ctx=canvas.getContext('2d')
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
  const {body, face} = await models()
  const detection = face.detect(canvas).detections.sort((a,b) => b.boundingBox.width - a.boundingBox.width)[0]
  let result
  body.segment(canvas, output => { result = analyze(canvas, pixels, output.categoryMask, detection) })
  return result
}

export async function illustratePhoto(url) {
  return illustrate(await readLook(url))
}

async function fromFile(file,reader) {
  const url=URL.createObjectURL(file)
  try { return await reader(url) }
  finally { URL.revokeObjectURL(url) }
}
export async function loadBody(file,refs={}) {
  const look=await fromFile(file,readLook)
  if(refs.face) {
    const face=await fromFile(refs.face,readLook)
    for(const key of ['skin','hair','hairstyle','hairLight','faceWidth','eyeGap','smile']) {
      if(face[key]!==undefined) look[key]=face[key]
    }
  }
  if(refs.fabric) readSwatch(look,await fromFile(refs.fabric,readCanvas))
  return illustrate(look)
}
