import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AIServiceResponse {
  text: string;
  modelUsed: string;
  creditsUsed: number;
}

export interface AIServiceOptions {
  model?: 'gemini' | 'openai' | 'claude';
  temperature?: number;
  maxTokens?: number;
  systemInstruction?: string;
  timeoutMs?: number;
}

// Primary fast model verified live (2026-12) with safe fallbacks.
// Legacy gemini-1.5-flash / gemini-2.0-flash / gemini-2.5-flash are retired for new keys.
const GEMINI_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
] as const;

export class AIService {
  private static async getApiKey(provider: 'gemini' | 'openai' | 'claude'): Promise<string | null> {
    const keyMap = {
      gemini: 'gemini_api_key',
      openai: 'openai_api_key',
      claude: 'claude_api_key',
    };
    const envMap = {
      gemini: 'GEMINI_API_KEY',
      openai: 'OPENAI_API_KEY',
      claude: 'CLAUDE_API_KEY',
    };

    try {
      const supabase = createAdminClient();
      const { data: keySetting } = await supabase
        .from('settings')
        .select('value')
        .eq('key', keyMap[provider])
        .is('deleted_at', null)
        .maybeSingle();

      const val = typeof keySetting?.value === 'string' ? keySetting.value.trim() : '';
      if (val && val !== '••••••••') return val;
    } catch {
      // Fall back to environment variable if settings query fails
    }

    const envVal = process.env[envMap[provider]]?.trim();
    return envVal || null;
  }

  /**
   * Generates text content using selected model with automatic fallback to Gemini.
   */
  public static async generate(prompt: string, options: AIServiceOptions = {}): Promise<AIServiceResponse> {
    const model = options.model || 'gemini';
    const systemPrompt =
      options.systemInstruction ||
      'You are an AI assistant for Khabar Cut, an Indian digital newsroom. Be accurate, concise, and professional.';

    // Try selected non-Gemini model first
    try {
      if (model === 'openai') {
        const res = await this.callOpenAI(prompt, systemPrompt, options);
        if (res) return res;
      } else if (model === 'claude') {
        const res = await this.callClaude(prompt, systemPrompt, options);
        if (res) return res;
      }
    } catch (err) {
      console.warn(`AI model ${model} failed, falling back to Gemini.`, err instanceof Error ? err.message : '');
    }

    // Default / Fallback: Gemini
    return this.callGemini(prompt, systemPrompt, options);
  }

  private static async callGemini(
    prompt: string,
    systemPrompt: string,
    options: AIServiceOptions
  ): Promise<AIServiceResponse> {
    const apiKey = await this.getApiKey('gemini');
    if (!apiKey) {
      return {
        text: 'Gemini API key is not configured. Please configure GEMINI_API_KEY in Netlify or Admin Settings > API Keys.',
        modelUsed: 'gemini-fallback-failed',
        creditsUsed: 0,
      };
    }

    let lastStatus = 0;
    for (const modelName of GEMINI_MODEL_CHAIN) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Prompt: ${prompt}` }] }],
              generationConfig: {
                temperature: options.temperature ?? 0.7,
                maxOutputTokens: options.maxTokens ?? 2000,
              },
            }),
            signal: controller.signal,
          }
        );

        if (!res.ok) {
          lastStatus = res.status;
          // Try next fallback model on 404/429/503
          if (res.status === 404 || res.status === 429 || res.status >= 500) {
            continue;
          }
          throw new Error(`Gemini API returned status ${res.status}`);
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string; thought?: boolean }>;
            };
          }>;
        };
        const parts = data.candidates?.[0]?.content?.parts || [];
        const text =
          parts
            .filter((p) => !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('')
            .trim() || 'No content generated.';

        await this.logUsage(modelName, 1);

        return {
          text,
          modelUsed: modelName,
          creditsUsed: 1,
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          lastStatus = 408;
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }

    throw new Error(`Gemini API failed across all configured models (last status ${lastStatus})`);
  }

  private static async callOpenAI(
    prompt: string,
    systemPrompt: string,
    options: AIServiceOptions
  ): Promise<AIServiceResponse | null> {
    const apiKey = await this.getApiKey('openai');
    if (!apiKey) return null;

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 2000,
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI API returned status ${res.status}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || 'No content generated.';

    await this.logUsage('gpt-4o-mini', 2);

    return {
      text,
      modelUsed: 'gpt-4o-mini',
      creditsUsed: 2,
    };
  }

  private static async callClaude(
    prompt: string,
    systemPrompt: string,
    options: AIServiceOptions
  ): Promise<AIServiceResponse | null> {
    const apiKey = await this.getApiKey('claude');
    if (!apiKey) return null;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: options.maxTokens ?? 2000,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: options.temperature ?? 0.7,
      }),
    });

    if (!res.ok) {
      throw new Error(`Claude API returned status ${res.status}`);
    }

    const data = await res.json();
    const text = data.content?.[0]?.text || 'No content generated.';

    await this.logUsage('claude-3-5-sonnet', 5);

    return {
      text,
      modelUsed: 'claude-3-5-sonnet',
      creditsUsed: 5,
    };
  }

  private static async logUsage(modelName: string, credits: number): Promise<void> {
    try {
      const supabase = createAdminClient();
      const now = new Date().toISOString();

      const usageKey = 'ai_credits_used';
      const { data: existing } = await supabase
        .from('settings')
        .select('id, value')
        .eq('key', usageKey)
        .is('deleted_at', null)
        .maybeSingle();

      if (existing) {
        const currentVal = Number(existing.value) || 0;
        await supabase
          .from('settings')
          .update({ value: currentVal + credits, updated_at: now })
          .eq('id', existing.id);
      } else {
        await supabase.from('settings').insert({
          id: crypto.randomUUID(),
          key: usageKey,
          value: credits,
          group: 'ai',
          description: 'Total AI credit usage counter',
          is_public: false,
          updated_at: now,
        });
      }

      const logsKey = 'ai_usage_history';
      const { data: historyRecord } = await supabase
        .from('settings')
        .select('id, value')
        .eq('key', logsKey)
        .is('deleted_at', null)
        .maybeSingle();

      const newLog = {
        timestamp: now,
        model: modelName,
        credits,
      };

      if (historyRecord) {
        const list = Array.isArray(historyRecord.value) ? historyRecord.value : [];
        const updatedList = [newLog, ...list].slice(0, 50);
        await supabase
          .from('settings')
          .update({ value: updatedList, updated_at: now })
          .eq('id', historyRecord.id);
      } else {
        await supabase.from('settings').insert({
          id: crypto.randomUUID(),
          key: logsKey,
          value: [newLog],
          group: 'ai',
          description: 'AI interaction history log',
          is_public: false,
          updated_at: now,
        });
      }
    } catch (e) {
      console.error('Failed to log AI credit usage:', e instanceof Error ? e.message : 'unknown');
    }
  }
}
