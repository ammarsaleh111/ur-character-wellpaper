const prompt = `Create an original pixel-art desktop buddy directly inspired by the person in the supplied photograph. Design a new 2D collectible brick-toy character, with an expressive face, toy head, blocky torso and articulated toy limbs. Make the toy silhouette unmistakable: a cylindrical beveled barrel head with neck stud, molded hairpiece with grooves and colored highlights, rigid tapered torso, separate bent arms, C-grip hands, short hinged rectangular legs and square feet. Match the person's actual skin tone and undertone under neutral light. Show hair parting, edges, texture, length, curl pattern and highlights. Recreate garment construction, matching sleeves, collar, open layers, panel placement, print scale, pockets, trim, jewelry and footwear using printed details on toy parts. Translate the person's visible face shape, hairline, hairstyle and texture, glasses, facial hair, skin tone, body shape, outfit layers, colors, shoes and accessories into deliberate sprite art. Preserve their individual visual signature. Give each item of clothing recognizable drawn details. Crisp confident contours, careful pixel clusters, beautifully art-directed highlights. Deliver a single sprite sheet, wide landscape, THREE equally wide columns in ONE row: neutral standing full body, running stride A, opposite running stride B. Same character, scale, outfit and head in all three. Center each pose inside its own third with clear transparent margins all around; all feet on the same baseline. Transparent background throughout. No text, ground, shadows, labels, panels or reference photograph.`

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
    const contentType=req.headers['content-type'] || ''
    const multiple=contentType.startsWith('multipart/form-data;')
    if (!multiple && contentType !== 'image/png') return reply(res, 415, { error: 'A PNG reference is required.' })
    busy = true
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > (multiple ? 24 : 8) * 1024 * 1024) return reply(res, 413, { error: 'Please choose a smaller photo.' })
        chunks.push(chunk)
      }
      const image = Buffer.concat(chunks)
      const references=[]
      if(multiple) {
        try {
          const fields=await new Response(image,{headers:{'Content-Type':contentType}}).formData()
          for (const key of ['primary','face','fabric']) {
            const part=fields.get(key)
            if (!part && key!=='primary') continue
            if (!(part instanceof Blob) || part.size>8*1024*1024) throw new Error()
            references.push({key,bytes:Buffer.from(await part.arrayBuffer())})
          }
        } catch {return reply(res,400,{error:'Invalid detail photos.'})}
      } else references.push({key:'primary',bytes:image})
      if(references.some(ref=>!ref.bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))) return reply(res,400,{error:'Invalid PNG reference.'})
      let details
      try { details=decodeURIComponent(String(req.headers['x-buddy-details'] || '')).slice(0,220) }
      catch { return reply(res,400,{error:'Could not read the requested visual details.'}) }
      const referenceGuide=references.slice(1).map((ref,i)=>'Reference '+(i+2)+(ref.key==='face'?' is a close-up for skin tone, face and hair.':' is a close-up for garment color, texture, seams and prints.')).join(' ')
      const artPrompt=details ? prompt + '\nAdditional visual details requested by the user: ' + details : prompt
      const form = new FormData()
      for (const [name,value] of Object.entries({
        model: 'gpt-image-1.5', prompt:artPrompt+' '+referenceGuide, size: '1536x1024', quality: 'medium', background: 'transparent',
        input_fidelity: 'high', output_format: 'png',
      })) form.set(name,value)
      for(const ref of references) form.append(references.length===1?'image':'image[]',new Blob([ref.bytes],{type:'image/png'}),ref.key+'.png')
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
