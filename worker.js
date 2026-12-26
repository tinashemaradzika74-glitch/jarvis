
export default {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGIN || '').trim().replace(/\/+$/, '');

    const cors = {
      'Access-Control-Allow-Origin': allowed,
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Vary': 'Origin'
    };

    const reply = (data, status = 200) =>
      Response.json(data, { status, headers: cors });

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors });
    }

    if (request.method === 'GET') {
      return reply({
        ok: Boolean(env.GROQ_API_KEY && env.ACCESS_CODE && allowed),
        groqKey: Boolean(env.GROQ_API_KEY),
        accessCode: Boolean(env.ACCESS_CODE),
        origin: Boolean(allowed),
        elevenLabs: Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID)
      });
    }

    if (request.method !== 'POST') {
      return reply({ error: 'Method not allowed.' }, 405);
    }

    if (!env.ACCESS_CODE) {
      return reply({ error: 'Access code is missing.' }, 500);
    }

    if (request.headers.get('Origin') !== allowed) {
      return reply({ error: 'Website not allowed.' }, 403);
    }

    if (request.headers.get('Authorization') !== 'Bearer ' + env.ACCESS_CODE) {
      return reply({ error: 'Wrong access code.' }, 401);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return reply({ error: 'Invalid request.' }, 400);
    }

    // ElevenLabs speech generation
    if (body.action === 'speak') {
      if (!env.ELEVENLABS_API_KEY || !env.ELEVENLABS_VOICE_ID) {
        return reply({ error: 'ElevenLabs settings are missing.' }, 500);
      }

      const text = typeof body.text === 'string'
        ? body.text.trim().slice(0, 2500)
        : '';

      if (!text) {
        return reply({ error: 'No text to speak.' }, 400);
      }

      try {
        const audioResponse = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${env.ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`,
          {
            method: 'POST',
            headers: {
              'xi-api-key': env.ELEVENLABS_API_KEY,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              text,
              model_id: 'eleven_multilingual_v2'
            })
          }
        );

        if (!audioResponse.ok) {
          return reply({ error: 'ElevenLabs error. Check your account and voice settings.' }, 502);
        }

        return new Response(await audioResponse.arrayBuffer(), {
          headers: {
            ...cors,
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'no-store'
          }
        });
      } catch {
        return reply({ error: 'Could not reach ElevenLabs.' }, 502);
      }
    }

    // Groq chat
    if (!env.GROQ_API_KEY) {
      return reply({ error: 'Groq key is missing.' }, 500);
    }

    const messages = (Array.isArray(body?.messages) ? body.messages : [])
      .filter(m =>
        m &&
        ['user', 'assistant'].includes(m.role) &&
        typeof m.content === 'string'
      )
      .slice(-12)
      .map(m => ({
        role: m.role,
        content: m.content.slice(0, 4000)
      }));

    if (!messages.length) {
      return reply({ error: 'No message received.' }, 400);
    }

    const system =
      'You are JARVIS, a personal AI assistant. Be calm, intelligent, polite, confident and slightly witty. ' +
      'Be concise unless detail is needed. Use plain text. ' +
      (body.useSir ? 'Address the user as Sir.' : 'Do not address the user as Sir.');

    const model = env.GROQ_MODEL || 'openai/gpt-oss-120b';

    const payload = {
      model,
      messages: [
        { role: 'system', content: system },
        ...messages
      ],
      max_completion_tokens: 2048
    };

    if (model.includes('gpt-oss')) {
      payload.reasoning_effort = 'low';
    }

    try {
      const res = await fetch(
        env.GROQ_URL || 'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + env.GROQ_API_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        }
      );

      if (!res.ok) {
        const hint = {
          401: 'Groq rejected the API key.',
          404: 'Model not found. Check GROQ_MODEL.',
          429: 'Groq free limit reached. Try again shortly.'
        };

        return reply({
          error: hint[res.status] || 'Groq error ' + res.status
        }, 502);
      }

      const data = await res.json();
      const answer = data.choices?.[0]?.message?.content;

      return answer
        ? reply({ reply: answer })
        : reply({ error: 'Groq sent an empty reply.' }, 502);

    } catch {
      return reply({ error: 'Could not reach Groq.' }, 502);
    }
  }
};
