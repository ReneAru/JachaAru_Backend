import { ConfigService } from '@nestjs/config';
import { ProveedorIA } from './proveedor-ia';
import { OllamaProveedor } from './ollama.proveedor';
import { OpenAICompatibleProveedor } from './openai-compatible.proveedor';

export * from './proveedor-ia';

/**
 * Elige el proveedor según `IA_PROVEEDOR`. Para añadir otro (p. ej. Anthropic,
 * Gemini) se crea una clase que implemente `ProveedorIA` y se agrega aquí.
 */
export function crearProveedor(config: ConfigService): ProveedorIA {
  const proveedor = config.get<string>('IA_PROVEEDOR', 'ollama');
  const timeoutMs = Number(config.get('IA_TIMEOUT_MS', 120_000));

  switch (proveedor) {
    case 'ollama':
      return new OllamaProveedor({
        url: config
          .get<string>('IA_URL', 'http://localhost:11434')
          .replace(/\/$/, ''),
        modeloChat: config.get('IA_MODELO_CHAT', 'qwen2.5:3b'),
        modeloEmbeddings: config.get('IA_MODELO_EMBEDDINGS', 'bge-m3'),
        timeoutMs,
        contexto: Number(config.get('IA_CONTEXTO', 8192)),
        razonamiento: config.get<string>('IA_RAZONAMIENTO') === 'true',
      });
    case 'openai':
    case 'openai-compatible':
      return new OpenAICompatibleProveedor({
        url: config
          .get<string>('IA_URL', 'https://api.openai.com/v1')
          .replace(/\/$/, ''),
        apiKey: config.get<string>('IA_API_KEY'),
        modeloChat: config.get('IA_MODELO_CHAT', 'gpt-4o-mini'),
        modeloEmbeddings: config.get(
          'IA_MODELO_EMBEDDINGS',
          'text-embedding-3-small',
        ),
        timeoutMs,
      });
    default:
      throw new Error(
        `IA_PROVEEDOR desconocido: "${proveedor}" (use ollama u openai-compatible)`,
      );
  }
}
