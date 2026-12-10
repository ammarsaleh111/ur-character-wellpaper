const prompt = `Create an original pixel-art desktop buddy directly inspired by the person in the supplied photograph. Design a new 2D collectible brick-toy character, with an expressive face, toy head, blocky torso and articulated toy limbs. Translate the person's visible face shape, hairline, hairstyle and texture, glasses, facial hair, skin tone, body shape, outfit layers, colors, shoes and accessories into deliberate sprite art. Preserve their individual visual signature. Give each item of clothing recognizable drawn details. Crisp confident contours, careful pixel clusters, beautifully art-directed highlights. Deliver a single sprite sheet, wide landscape, THREE equally wide columns in ONE row: neutral standing full body, running stride A, opposite running stride B. Same character, scale, outfit and head in all three. Center each pose inside its own third with clear transparent margins all around; all feet on the same baseline. Transparent background throughout. No text, ground, shadows, labels, panels or reference photograph.`

const localHosts = new Set(['127.0.0.1', 'localhost', '[::1]'])
function reply(res, status, value) {
  if (res.destroyed) return
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

export function buddyMiddleware(key, request = fetch) {
  let busy = false
  return async (req, res) => {
    let host
    try { host = new URL('http://' + req.headers.host) } catch { return reply(res, 400, { error: 'Invalid host.' }) }
    const local = localHosts.has(host.hostname) && ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    if (req.method === 'GET') return reply(res, 200, { enabled: Boolean(key && local) })
    if (req.method !== 'POST') return reply(res, 405, { error: 'Use POST to generate a buddy.' })
    if (!local || ![host.origin, 'https://' + host.host].includes(req.headers.origin)) {
      return reply(res, 403, { error: 'Open the studio on localhost to use the local AI server.' })
    }
    if (!key) return reply(res, 503, { error: 'Set OPENAI_API_KEY in .env.local and restart the studio.' })
    if (busy) return reply(res, 429, { error: 'A buddy is already being drawn. Wait for that generation to finish.' })
    if (req.headers['content-type'] !== 'image/png') return reply(res, 415, { error: 'A PNG reference is required.' })
    busy = true
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8 * 1024 * 1024) return reply(res, 413, { error: 'Please choose a smaller photo.' })
        chunks.push(chunk)
      }
      const image = Buffer.concat(chunks)
      if (!image.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) return reply(res, 400, { error: 'Invalid PNG reference.' })
      const form = new FormData()
      for (const [name,value] of Object.entries({
        model: 'gpt-image-1.5', prompt, size: '1536x1024', quality: 'medium', background: 'transparent',
        input_fidelity: 'high', output_format: 'png',
      })) form.set(name,value)
      form.set('image', new Blob([image], { type:'image/png' }), 'reference.png')
      const upstream = await request('https://api.openai.com/v1/images/edits', {
        method:'POST', headers:{ Authorization:'Bearer ' + key }, body:form,
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(300000)]),
      })
      if (!upstream.ok) {
        const message = upstream.status === 401 ? 'The local OpenAI API key was rejected.'
          : upstream.status === 429 ? 'OpenAI rate or billing limit reached. Check your API account.'
          : upstream.status === 403 ? 'Your OpenAI account needs access to the image model.'
          : 'The image service could not generate this buddy. Try another clear photo.'
        return reply(res, 502, {error:message})
      }
      const sheet = (await upstream.json()).data?.[0]?.b64_json
      if (!sheet) return reply(res, 502, {error:'The image service returned an empty sprite sheet.'})
      reply(res, 200, {sheet})
    } catch {
      reply(res, 502, {error:'The image service could not be reached or timed out.'})
    } finally { busy = false }
  }
}
