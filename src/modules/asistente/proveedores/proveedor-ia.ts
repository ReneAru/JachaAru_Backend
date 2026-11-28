/**
 * Contrato que cumple cualquier proveedor de IA usado por el asistente.
 * Para cambiar de proveedor basta con implementar esta interfaz y registrarla
 * en `crearProveedor` (proveedores/index.ts); el resto del módulo no cambia.
 */
export interface MensajeChat {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ProveedorIA {
  /** Nombre legible, p. ej. `ollama`. */
  readonly nombre: string;
  /** Modelo de chat en uso. */
  readonly modeloChat: string;
  /** Modelo de embeddings en uso (forma parte de la huella de cada fragmento). */
  readonly modeloEmbeddings: string;

  /** Devuelve un vector por cada texto, en el mismo orden. */
  embeddings(textos: string[]): Promise<number[][]>;

  /** Genera la respuesta del modelo a la conversación. */
  chat(mensajes: MensajeChat[]): Promise<string>;

  /** Indica si el proveedor responde (para el estado del asistente). */
  disponible(): Promise<boolean>;
}

export const PROVEEDOR_IA = Symbol('PROVEEDOR_IA');

/** Llamada HTTP JSON con tiempo límite; lanza un error legible si falla. */
export async function postJson<T>(
  url: string,
  body: unknown,
  opciones: { headers?: Record<string, string>; timeoutMs: number },
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...opciones.headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(opciones.timeoutMs),
  });
  if (!res.ok) {
    const detalle = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`${url} respondió ${res.status}: ${detalle}`);
  }
  return (await res.json()) as T;
}
