/**
 * Cloudflare Worker proxy for Database of My Brain
 * Routes:
 *   GET  /api/ai/status  -> checks whether GEMINI_API_KEY is configured (never exposes the key)
 *   POST /api/ai         -> forwards { system?, prompt?, messages?, json? } to Gemini API with auto-fallback
 *   *                    -> serves static Vite build from env.ASSETS
 */

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_FALLBACK_MODELS = 'gemini-3.6-flash,gemini-3.8-flash';
const FALLBACK_STATUSES = new Set([404, 429, 503]);

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  headers['Access-Control-Allow-Origin'] = origin || '*';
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

function parseModelList(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
}

function getModelChain(env) {
  const primary =
    (env && env.GEMINI_MODEL && String(env.GEMINI_MODEL).trim()) || DEFAULT_GEMINI_MODEL;
  const fallbackRaw =
    (env && env.GEMINI_FALLBACK_MODELS && String(env.GEMINI_FALLBACK_MODELS).trim()) ||
    DEFAULT_FALLBACK_MODELS;
  const seen = new Set();
  const chain = [];
  for (const m of [primary, ...parseModelList(fallbackRaw)]) {
    if (!seen.has(m)) {
      seen.add(m);
      chain.push(m);
    }
  }
  return { primary, fallbackModels: chain.slice(1), chain };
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

function friendlyGeminiError(status, rawText, model) {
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
      ? `Модель ${model} не найдена (404): ${apiMessage}`
      : `Модель ${model} не найдена (404). Проверьте GEMINI_MODEL / GEMINI_FALLBACK_MODELS.`;
  }
  if (status === 429) {
    return apiMessage
      ? `Превышен лимит запросов (${model}, 429): ${apiMessage}`
      : `Превышен бесплатный лимит запросов (${model}, 429). Подождите минуту и попробуйте снова.`;
  }
  if (status === 503) {
    return apiMessage
      ? `Модель ${model} временно перегружена (503): ${apiMessage}`
      : `Модель ${model} временно перегружена (503). Попробуйте повторить через несколько секунд.`;
  }
  return apiMessage
    ? `Ошибка Gemini API (${model}, ${status}): ${apiMessage}`
    : `Ошибка Gemini API (${model}, ${status}).`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === 'OPTIONS' && pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if (pathname === '/api/ai/status' && request.method === 'GET') {
      const configured = Boolean(env && env.GEMINI_API_KEY && String(env.GEMINI_API_KEY).trim());
      const { primary, fallbackModels } = getModelChain(env);
      return jsonResponse(
        { configured, model: primary, fallbackModels, provider: 'gemini-worker' },
        200,
        request
      );
    }

    if (pathname === '/api/ai' && request.method === 'POST') {
      const apiKey = env && env.GEMINI_API_KEY ? String(env.GEMINI_API_KEY).trim() : '';
      const { primary, chain } = getModelChain(env);

      if (!apiKey) {
        return jsonResponse(
          {
            error:
              'Секрет GEMINI_API_KEY не задан в Cloudflare Worker. Добавьте его в Settings → Variables and Secrets (тип Secret) или через npx wrangler secret put GEMINI_API_KEY.',
            configured: false,
            model: primary,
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

      let lastStatus = 502;
      let lastRaw = '';
      let lastModel = primary;

      for (let i = 0; i < chain.length; i++) {
        const currentModel = chain[i];
        lastModel = currentModel;
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          currentModel
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        let geminiRes;
        try {
          geminiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(geminiPayload),
          });
        } catch (err) {
          lastStatus = 502;
          lastRaw = err instanceof Error ? err.message : String(err);
          if (i < chain.length - 1) continue;
          return jsonResponse(
            { error: `Не удалось подключиться к Gemini API: ${lastRaw}`, model: currentModel },
            502,
            request
          );
        }

        const rawText = await geminiRes.text();
        if (!geminiRes.ok) {
          lastStatus = geminiRes.status;
          lastRaw = rawText;
          // Auto-fallback on 404 / 429 / 503 if another model remains in chain
          if (FALLBACK_STATUSES.has(geminiRes.status) && i < chain.length - 1) {
            continue;
          }
          return jsonResponse(
            {
              error: friendlyGeminiError(geminiRes.status, rawText, currentModel),
              status: geminiRes.status,
              model: currentModel,
            },
            geminiRes.status,
            request
          );
        }

        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return jsonResponse({ error: 'Gemini вернул некорректный JSON-ответ.', model: currentModel }, 502, request);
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
                ? `Gemini (${currentModel}) не вернул текст (причина: ${blockReason}).`
                : `Gemini (${currentModel}) вернул пустой ответ.`,
              model: currentModel,
            },
            502,
            request
          );
        }

        const payload = { text, model: currentModel };
        if (i > 0) {
          payload.fallbackFrom = primary;
        }
        return jsonResponse(payload, 200, request);
      }

      return jsonResponse(
        {
          error: friendlyGeminiError(lastStatus, lastRaw, lastModel),
          status: lastStatus,
          model: lastModel,
        },
        lastStatus,
        request
      );
    }

    if (pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'API route not found.' }, 404, request);
    }

    return env.ASSETS.fetch(request);
  },
};
