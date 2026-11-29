import { MensajeChat, ProveedorIA, postJson } from './proveedor-ia';

export interface ConfigOllama {
  url: string;
  modeloChat: string;
  modeloEmbeddings: string;
  timeoutMs: number;
  /** Tokens de contexto; el valor por defecto de Ollama corta el contexto recuperado. */
  contexto: number;
  /** Modo "pensar" de modelos como Qwen3: mejora el razonamiento pero es mucho más lento. */
  razonamiento: boolean;
}

/** Modelos locales servidos por Ollama (https://ollama.com). */
export class OllamaProveedor implements ProveedorIA {
  readonly nombre = 'ollama';
  readonly modeloChat: string;
  readonly modeloEmbeddings: string;

  constructor(private config: ConfigOllama) {
    this.modeloChat = config.modeloChat;
    this.modeloEmbeddings = config.modeloEmbeddings;
  }

  async embeddings(textos: string[]): Promise<number[][]> {
    const data = await postJson<{ embeddings: number[][] }>(
      `${this.config.url}/api/embed`,
      { model: this.modeloEmbeddings, input: textos },
      { timeoutMs: this.config.timeoutMs },
    );
    return data.embeddings;
  }

  async chat(mensajes: MensajeChat[]): Promise<string> {
    const data = await postJson<{ message: { content: string } }>(
      `${this.config.url}/api/chat`,
      {
        model: this.modeloChat,
        messages: mensajes,
        stream: false,
        think: this.config.razonamiento,
        options: { temperature: 0.2, num_ctx: this.config.contexto },
      },
      { timeoutMs: this.config.timeoutMs },
    );
    return data.message.content;
  }

  async disponible(): Promise<boolean> {
    try {
      const res = await fetch(`${this.config.url}/api/tags`, {
        signal: AbortSignal.timeout(3000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
