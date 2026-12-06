export async function ask(stage, instructions, data, properties, maxOutputTokens) {
  let requestId
  try {
    if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is missing')
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      signal: AbortSignal.timeout(18000),
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        store: false,
        max_output_tokens: maxOutputTokens,
        instructions,
        input: JSON.stringify(data),
        text: {
          format: {
            type: 'json_schema', name: stage, strict: true,
            schema: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false },
          },
        },
      }),
    })
    requestId = response.headers.get('x-request-id')
    const body = await response.json()
    if (!response.ok) {
      const code = body.error?.code || body.error?.type
      throw new Error(`HTTP ${response.status}${code ? ` (${code})` : ''}`)
    }
    const content = (body.output ?? []).flatMap(item => item.content ?? [])
    if (content.some(item => item.type === 'refusal')) throw new Error('Model refused the request')
    if (body.status !== 'completed') throw new Error(body.incomplete_details?.reason || body.status || 'Incomplete response')
    const json = content.filter(item => item.type === 'output_text').map(item => item.text).join('')
    const parsed = JSON.parse(json)
    if (Object.keys(properties).some(key => !Object.hasOwn(parsed, key))) throw new Error('Incomplete structured output')
    return parsed
  } catch (error) {
    console.error('OpenAI turn failed', { stage, requestId, cause: error.name === 'SyntaxError' ? 'Invalid JSON response' : error.cause?.code || error.message })
    throw Object.assign(new Error('OpenAI could not finish this turn. Nothing was saved.'), { status: 503, retryable: true })
  }
}

