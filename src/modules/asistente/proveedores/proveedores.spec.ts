import { ConfigService } from '@nestjs/config';
import { crearProveedor, postJson } from './index';
import { OllamaProveedor } from './ollama.proveedor';
import { OpenAICompatibleProveedor } from './openai-compatible.proveedor';

const respuesta = (body: unknown, status = 200) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
    text: () =>
      Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
  }) as Response;

let fetchMock: jest.Mock;
const fetchOriginal = global.fetch;

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterEach(() => {
  global.fetch = fetchOriginal;
});

/** URL, cuerpo JSON y cabeceras de la n-ésima llamada a fetch. */
const llamada = (n = 0) => {
  const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit];
  return {
    url,
    init,
    body: init.body ? JSON.parse(init.body as string) : undefined,
    headers: init.headers as Record<string, string>,
  };
};

describe('postJson', () => {
  it('envía JSON por POST con tiempo límite y devuelve la respuesta', async () => {
    fetchMock.mockResolvedValue(respuesta({ ok: 1 }));
    await expect(
      postJson('http://x/a', { a: 1 }, { timeoutMs: 50, headers: { X: 'y' } }),
    ).resolves.toEqual({ ok: 1 });
    const { init, body, headers } = llamada();
    expect(init.method).toBe('POST');
    expect(body).toEqual({ a: 1 });
    expect(headers).toEqual({ 'Content-Type': 'application/json', X: 'y' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('ante un estado de error lanza un mensaje con la URL, el estado y el detalle recortado', async () => {
    fetchMock.mockResolvedValue(respuesta('z'.repeat(1000), 500));
    const error = await postJson('http://x/a', {}, { timeoutMs: 50 }).catch(
      (e: Error) => e,
    );
    expect((error as Error).message).toBe(
      `http://x/a respondió 500: ${'z'.repeat(300)}`,
    );
  });

  it('si no puede leer el cuerpo del error igual informa el estado', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      text: () => Promise.reject(new Error('x')),
    });
    await expect(postJson('http://x/a', {}, { timeoutMs: 50 })).rejects.toThrow(
      'http://x/a respondió 502: ',
    );
  });
});

describe('OllamaProveedor', () => {
  const crear = (razonamiento = false) =>
    new OllamaProveedor({
      url: 'http://ollama:11434',
      modeloChat: 'qwen',
      modeloEmbeddings: 'bge-m3',
      timeoutMs: 1000,
      contexto: 8192,
      razonamiento,
    });

  it('expone nombre y modelos', () => {
    const p = crear();
    expect([p.nombre, p.modeloChat, p.modeloEmbeddings]).toEqual([
      'ollama',
      'qwen',
      'bge-m3',
    ]);
  });

  it('embeddings usa /api/embed con todos los textos en una llamada', async () => {
    fetchMock.mockResolvedValue(respuesta({ embeddings: [[1], [2]] }));
    await expect(crear().embeddings(['a', 'b'])).resolves.toEqual([[1], [2]]);
    const { url, body } = llamada();
    expect(url).toBe('http://ollama:11434/api/embed');
    expect(body).toEqual({ model: 'bge-m3', input: ['a', 'b'] });
  });

  it('chat usa /api/chat sin streaming, con contexto y modo razonamiento configurables', async () => {
    fetchMock.mockResolvedValue(respuesta({ message: { content: 'hola' } }));
    const mensajes = [{ role: 'user' as const, content: 'hi' }];
    await expect(crear(true).chat(mensajes)).resolves.toBe('hola');
    const { url, body } = llamada();
    expect(url).toBe('http://ollama:11434/api/chat');
    expect(body).toEqual({
      model: 'qwen',
      messages: mensajes,
      stream: false,
      think: true,
      options: { temperature: 0.2, num_ctx: 8192 },
    });
  });

  it('disponible consulta /api/tags y nunca lanza', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({}));
    await expect(crear().disponible()).resolves.toBe(true);
    expect(llamada().url).toBe('http://ollama:11434/api/tags');
    fetchMock.mockResolvedValueOnce(respuesta({}, 503));
    await expect(crear().disponible()).resolves.toBe(false);
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(crear().disponible()).resolves.toBe(false);
  });

  it('propaga los errores HTTP del modelo', async () => {
    fetchMock.mockResolvedValue(respuesta('model not found', 404));
    await expect(crear().embeddings(['a'])).rejects.toThrow(
      'respondió 404: model not found',
    );
  });
});

describe('OpenAICompatibleProveedor', () => {
  const crear = (apiKey?: string) =>
    new OpenAICompatibleProveedor({
      url: 'https://api.ejemplo/v1',
      apiKey,
      modeloChat: 'gpt',
      modeloEmbeddings: 'emb',
      timeoutMs: 1000,
    });

  it('embeddings ordena los vectores por índice y envía la clave como Bearer', async () => {
    fetchMock.mockResolvedValue(
      respuesta({
        data: [
          { index: 1, embedding: [2] },
          { index: 0, embedding: [1] },
        ],
      }),
    );
    await expect(crear('sk-1').embeddings(['a', 'b'])).resolves.toEqual([
      [1],
      [2],
    ]);
    const { url, body, headers } = llamada();
    expect(url).toBe('https://api.ejemplo/v1/embeddings');
    expect(body).toEqual({ model: 'emb', input: ['a', 'b'] });
    expect(headers.Authorization).toBe('Bearer sk-1');
  });

  it('sin clave no envía Authorization (servidores locales)', async () => {
    fetchMock.mockResolvedValue(respuesta({ data: [] }));
    await crear().embeddings([]);
    expect(llamada().headers).not.toHaveProperty('Authorization');
  });

  it('chat usa /chat/completions y toma la primera opción', async () => {
    fetchMock.mockResolvedValue(
      respuesta({ choices: [{ message: { content: 'respuesta' } }] }),
    );
    const mensajes = [{ role: 'user' as const, content: 'hi' }];
    await expect(crear().chat(mensajes)).resolves.toBe('respuesta');
    const { url, body } = llamada();
    expect(url).toBe('https://api.ejemplo/v1/chat/completions');
    expect(body).toEqual({
      model: 'gpt',
      messages: mensajes,
      temperature: 0.2,
    });
  });

  it('chat sin opciones devuelve texto vacío', async () => {
    fetchMock.mockResolvedValue(respuesta({ choices: [] }));
    await expect(crear().chat([])).resolves.toBe('');
  });

  it('disponible consulta /models con la clave y nunca lanza', async () => {
    fetchMock.mockResolvedValueOnce(respuesta({}));
    await expect(crear('k').disponible()).resolves.toBe(true);
    expect(llamada().url).toBe('https://api.ejemplo/v1/models');
    expect(llamada().headers).toEqual({ Authorization: 'Bearer k' });
    fetchMock.mockResolvedValueOnce(respuesta({}, 401));
    await expect(crear('k').disponible()).resolves.toBe(false);
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    await expect(crear('k').disponible()).resolves.toBe(false);
  });
});

describe('crearProveedor', () => {
  const config = (valores: Record<string, string>) =>
    ({
      get: (clave: string, defecto?: unknown) => valores[clave] ?? defecto,
    }) as unknown as ConfigService;

  it('por defecto usa Ollama local con sus modelos por defecto', () => {
    const p = crearProveedor(config({}));
    expect(p).toBeInstanceOf(OllamaProveedor);
    expect(p.modeloChat).toBe('qwen2.5:3b');
    expect(p.modeloEmbeddings).toBe('bge-m3');
  });

  it('Ollama: quita la barra final de la URL y lee razonamiento/contexto', async () => {
    const p = crearProveedor(
      config({
        IA_PROVEEDOR: 'ollama',
        IA_URL: 'http://gpu:11434/',
        IA_MODELO_CHAT: 'qwen3',
        IA_RAZONAMIENTO: 'true',
        IA_CONTEXTO: '4096',
      }),
    );
    fetchMock.mockResolvedValue(respuesta({ message: { content: '' } }));
    await p.chat([]);
    const { url, body } = llamada();
    expect(url).toBe('http://gpu:11434/api/chat');
    expect(body.model).toBe('qwen3');
    expect(body.think).toBe(true);
    expect(body.options.num_ctx).toBe(4096);
  });

  it.each(['openai', 'openai-compatible'])(
    '"%s" crea el proveedor compatible con OpenAI',
    async (nombre) => {
      const p = crearProveedor(
        config({
          IA_PROVEEDOR: nombre,
          IA_API_KEY: 'sk',
          IA_URL: 'http://vllm/v1/',
        }),
      );
      expect(p).toBeInstanceOf(OpenAICompatibleProveedor);
      expect(p.modeloChat).toBe('gpt-4o-mini');
      expect(p.modeloEmbeddings).toBe('text-embedding-3-small');
      fetchMock.mockResolvedValue(respuesta({ data: [] }));
      await p.embeddings([]);
      expect(llamada().url).toBe('http://vllm/v1/embeddings');
      expect(llamada().headers.Authorization).toBe('Bearer sk');
    },
  );

  it('un proveedor desconocido produce un error explicativo', () => {
    expect(() => crearProveedor(config({ IA_PROVEEDOR: 'gemini' }))).toThrow(
      'IA_PROVEEDOR desconocido: "gemini" (use ollama u openai-compatible)',
    );
  });
});
