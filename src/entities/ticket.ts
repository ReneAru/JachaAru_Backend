export enum Prioridad {
  BAJA = 'baja',
  MEDIA = 'media',
  ALTA = 'alta',
  URGENTE = 'urgente',
}

/** Tipos de consulta que comparten las tablas de tickets (mensajes, colaboradores, historial). */
export type TipoTicket = 'rapidas' | 'filtros' | 'complejas';
