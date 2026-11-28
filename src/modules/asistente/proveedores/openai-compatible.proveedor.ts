import { MensajeChat, ProveedorIA, postJson } from './proveedor-ia';

export interface ConfigOpenAICompatible {
  /** Base de la API, p. ej. https://api.openai.com/v1 */
  url: string;
  apiKey?: string;
  modeloChat: string;
  modeloEmbeddings: string;
  timeoutMs: number;
}

/**
 * Cualquier servicio con la API de OpenAI (`/chat/completions` y `/embeddings`):
 * OpenAI, Azure OpenAI, Groq, Together, Mistral, OpenRouter, vLLM, LM Studio,
 * LocalAI o el endpoint `/v1` del propio Ollama.
 */
export class OpenAICompatibleProveedor implements ProveedorIA {
  readonly nombre = 'openai-compatible';
  readonly modeloChat: string;
  readonly modeloEmbeddings: string;

  constructor(private config: ConfigOpenAICompatible) {
    this.modeloChat = config.modeloChat;
    this.modeloEmbeddings = config.modeloEmbeddings;
  }

  private get headers(): Record<string, string> {
    return this.config.apiKey
      ? { Authorization: `Bearer ${this.config.apiKey}` }
      : {};
  }

  async embeddings(textos: string[]): Promise<number[][]> {
    const data = await postJson<{
      data: { index: number; embedding: number[] }[];
    }>(
      `${this.config.url}/embeddings`,
      { model: this.modeloEmbeddings, input: textos },
      { headers: this.headers, timeoutMs: this.config.timeoutMs },
    );
    return [...data.data]
      .sort((a, b) => a.index - b.index)
      .map((d) => d.embedding);
  }

  async chat(mensajes: MensajeChat[]): Promise<string> {
    const data = await postJson<{
      choices: { message: { content: string } }[];
    }>(
      `${this.config.url}/chat/completions`,
      { model: this.modeloChat, messages: mensajes, temperature: 0.2 },
      { headers: this.headers, timeoutMs: this.config.timeoutMs },
    );
    return data.choices[0]?.message.content ?? '';
  }

  async disponible(): Promise<boolean> {
    try {
      const res = await fetch(`${this.config.url}/models`, {
        headers: this.headers,
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
