export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GrokCallResult {
  ok: boolean;
  content: string;
  provider: string;
  model: string;
  error?: string;
}

function getConfiguredApiKey(): string {
  return (
    process.env.GROK_API_KEY ||
    process.env.XAI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.AI_API_KEY ||
    ''
  ).trim();
}

export function getAiIntegrationStatus() {
  const key = getConfiguredApiKey();
  const explicitBase = (process.env.AI_BASE_URL || '').trim();
  const explicitModel = (process.env.AI_MODEL || '').trim();
  const baseUrl =
    explicitBase ||
    (key.startsWith('gsk_')
      ? 'https://api.groq.com/openai/v1'
      : key.startsWith('AIza')
      ? 'https://generativelanguage.googleapis.com/v1beta/openai'
      : key.startsWith('sk-')
      ? 'https://api.openai.com/v1'
      : 'https://api.x.ai/v1');
  const model =
    explicitModel ||
    (baseUrl.includes('groq.com')
      ? 'llama-3.3-70b-versatile'
      : baseUrl.includes('googleapis.com')
      ? 'gemini-2.5-flash'
      : baseUrl.includes('openai.com')
      ? 'gpt-4o-mini'
      : 'grok-3-mini');

  return {
    configured: Boolean(key),
    keyPrefix: key ? `${key.slice(0, 6)}...` : 'none',
    baseUrl,
    model,
  };
}

function resolveCandidateTargets(key: string): { baseUrl: string; model: string; label: string }[] {
  const explicitBase = (process.env.AI_BASE_URL || '').trim().replace(/\/+$/, '');
  const explicitModel = (process.env.AI_MODEL || '').trim();

  if (explicitBase) {
    return [
      {
        baseUrl: explicitBase,
        model: explicitModel || (explicitBase.includes('groq.com') ? 'llama-3.3-70b-versatile' : 'grok-3-mini'),
        label: explicitBase,
      },
    ];
  }

  if (key.startsWith('gsk_')) {
    return [
      {
        baseUrl: 'https://api.groq.com/openai/v1',
        model: explicitModel || 'llama-3.3-70b-versatile',
        label: 'Groq LPU',
      },
    ];
  }

  if (key.startsWith('AIza')) {
    return [
      {
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        model: explicitModel || 'gemini-2.5-flash',
        label: 'Google Gemini',
      },
    ];
  }

  if (key.startsWith('sk-')) {
    return [
      {
        baseUrl: 'https://api.openai.com/v1',
        model: explicitModel || 'gpt-4o-mini',
        label: 'OpenAI',
      },
    ];
  }

  if (key.startsWith('xai-')) {
    return [
      {
        baseUrl: 'https://api.x.ai/v1',
        model: explicitModel || 'grok-3-mini',
        label: 'xAI Grok',
      },
      {
        baseUrl: 'https://api.x.ai/v1',
        model: explicitModel || 'grok-2-latest',
        label: 'xAI Grok',
      },
    ];
  }

  return [
    {
      baseUrl: 'https://api.x.ai/v1',
      model: explicitModel || 'grok-3-mini',
      label: 'xAI Grok',
    },
    {
      baseUrl: 'https://api.x.ai/v1',
      model: explicitModel || 'grok-2-latest',
      label: 'xAI Grok',
    },
    {
      baseUrl: 'https://api.groq.com/openai/v1',
      model: explicitModel || 'llama-3.3-70b-versatile',
      label: 'Groq LPU',
    },
  ];
}

export async function callGrokChat(params: {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}): Promise<GrokCallResult> {
  const key = getConfiguredApiKey();
  if (!key) {
    return {
      ok: false,
      content: '',
      provider: 'none',
      model: 'none',
      error: 'GROK_API_KEY is not configured in .env.local',
    };
  }

  const targets = resolveCandidateTargets(key);
  let lastError = 'AI request failed';

  for (const target of targets) {
    const attemptModes = params.jsonMode ? [true, false] : [false];
    for (const useJsonMode of attemptModes) {
      try {
        const res = await fetch(`${target.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: target.model,
            messages: params.messages,
            temperature: params.temperature ?? 0.5,
            max_tokens: params.maxTokens ?? 1200,
            ...(useJsonMode ? { response_format: { type: 'json_object' } } : {}),
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          lastError = `${target.label} (${res.status}): ${errBody.slice(0, 180)}`;
          if (useJsonMode && res.status === 400) {
            continue;
          }
          break;
        }

        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data.choices?.[0]?.message?.content?.trim() || '';
        if (!content) {
          lastError = `${target.label} returned an empty completion`;
          continue;
        }

        return {
          ok: true,
          content,
          provider: target.label,
          model: target.model,
        };
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : 'Network error calling AI provider';
        break;
      }
    }
  }

  return {
    ok: false,
    content: '',
    provider: targets[0]?.label || 'xAI Grok',
    model: targets[0]?.model || 'grok-3-mini',
    error: lastError,
  };
}

export function extractJsonFromAiText<T>(raw: string): T | null {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}
