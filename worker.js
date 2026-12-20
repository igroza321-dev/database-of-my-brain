/**
 * Cloudflare Worker proxy for Database of My Brain
 * Routes:
 *   GET  /api/ai/status  -> checks whether GEMINI_API_KEY is configured (never exposes the key)
 *   POST /api/ai         -> forwards { system?, prompt?, messages?, json? } to Gemini API
 *   *                    -> serves static Vite build from env.ASSETS
 */

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
  } else {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  return headers;
}

function jsonResponse(payload, status, request) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

function buildGeminiContents(body) {
  if (Array.isArray(body.messages) && body.messages.length > 0) {
    return body.messages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
  }
  const promptText = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!promptText) return [];
  return [{ role: 'user', parts: [{ text: promptText }] }];
}

function extractSystemText(body) {
  if (typeof body.system === 'string' && body.system.trim()) {
    return body.system.trim();
  }
  if (Array.isArray(body.messages)) {
    const sys = body.messages
      .filter((m) => m && m.role === 'system' && typeof m.content === 'string')
      .map((m) => m.content.trim())
      .filter(Boolean)
      .join('\n\n');
    return sys || '';
  }
  return '';
}

function friendlyGeminiError(status, rawText) {
  let apiMessage = '';
  try {
    const parsed = JSON.parse(rawText);
    apiMessage = parsed?.error?.message || '';
  } catch {
    apiMessage = rawText ? String(rawText).slice(0, 240) : '';
  }
  if (status === 401 || status === 403) {
    return apiMessage
      ? `Ключ Gemini API отклонён (${status}): ${apiMessage}`
      : `Ключ Gemini API отклонён (${status}). Проверьте GEMINI_API_KEY в Cloudflare Secrets.`;
  }
  if (status === 404) {
    return apiMessage
      ? `Модель Gemini не найдена (404): ${apiMessage}`
      : 'Модель Gemini не найдена (404). Проверьте переменную GEMINI_MODEL в Cloudflare.';
  }
  if (status === 429) {
    return apiMessage
      ? `Превышен лимит запросов Gemini (429): ${apiMessage}`
      : 'Превышен бесплатный лимит запросов Gemini (429). Подождите минуту и попробуйте снова.';
  }
  return apiMessage ? `Ошибка Gemini API (${status}): ${apiMessage}` : `Ошибка Gemini API (${status}).`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Handle CORS preflight for /api/*
    if (request.method === 'OPTIONS' && pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    // Status endpoint: tells UI whether GEMINI_API_KEY is configured
    if (pathname === '/api/ai/status' && request.method === 'GET') {
      const configured = Boolean(env && env.GEMINI_API_KEY && String(env.GEMINI_API_KEY).trim());
      const model = (env && env.GEMINI_MODEL && String(env.GEMINI_MODEL).trim()) || DEFAULT_GEMINI_MODEL;
      return jsonResponse({ configured, model, provider: 'gemini-worker' }, 200, request);
    }

    // Main AI proxy endpoint
    if (pathname === '/api/ai' && request.method === 'POST') {
      const apiKey = env && env.GEMINI_API_KEY ? String(env.GEMINI_API_KEY).trim() : '';
      const model = (env && env.GEMINI_MODEL && String(env.GEMINI_MODEL).trim()) || DEFAULT_GEMINI_MODEL;

      if (!apiKey) {
        return jsonResponse(
          {
            error:
              'Секрет GEMINI_API_KEY не задан в Cloudflare Worker. Добавьте его в Settings → Variables and Secrets (или выполните npx wrangler secret put GEMINI_API_KEY).',
            configured: false,
          },
          503,
          request
        );
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Некорректный JSON в теле запроса.' }, 400, request);
      }

      const contents = buildGeminiContents(body || {});
      if (contents.length === 0) {
        return jsonResponse({ error: 'Пустой запрос: передайте prompt или messages.' }, 400, request);
      }

      const systemText = extractSystemText(body || {});
      const generationConfig = {
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.3,
      };
      if (body.json) {
        generationConfig.responseMimeType = 'application/json';
      }

      const geminiPayload = {
        contents,
        generationConfig,
      };
      if (systemText) {
        geminiPayload.systemInstruction = { parts: [{ text: systemText }] };
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let geminiRes;
      try {
        geminiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(geminiPayload),
        });
      } catch (err) {
        return jsonResponse(
          { error: `Не удалось подключиться к Gemini API: ${err instanceof Error ? err.message : String(err)}` },
          502,
          request
        );
      }

      const rawText = await geminiRes.text();
      if (!geminiRes.ok) {
        return jsonResponse(
          { error: friendlyGeminiError(geminiRes.status, rawText), status: geminiRes.status, model },
          geminiRes.status,
          request
        );
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: 'Gemini вернул некорректный JSON-ответ.' }, 502, request);
      }

      const text = (parsed?.candidates?.[0]?.content?.parts || [])
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim();

      if (!text) {
        const blockReason = parsed?.promptFeedback?.blockReason || parsed?.candidates?.[0]?.finishReason;
        return jsonResponse(
          {
            error: blockReason
              ? `Gemini не вернул текст (причина: ${blockReason}).`
              : 'Gemini вернул пустой ответ.',
            model,
          },
          502,
          request
        );
      }

      return jsonResponse({ text, model }, 200, request);
    }

    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'API route not found.' }, 404, request);
    }

    // Serve static frontend assets (Vite dist/)
    return env.ASSETS.fetch(request);
  },
};
