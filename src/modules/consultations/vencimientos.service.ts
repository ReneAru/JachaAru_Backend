import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  NotificacionesService,
  TipoConsulta,
} from '../notificaciones/notificaciones.service';

const TABLAS: { tabla: string; tipo: TipoConsulta }[] = [
  { tabla: 'consulta_filtro', tipo: 'filtros' },
  { tabla: 'consulta_compleja', tipo: 'complejas' },
];

/**
 * Revisa cada hora los tickets abiertos cuya fecha comprometida ya pasó:
 * avisa una sola vez al equipo y al solicitante, y lo deja en el historial.
 */
@Injectable()
export class VencimientosService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(VencimientosService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private dataSource: DataSource,
    private notificaciones: NotificacionesService,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.revisar(), 60 * 60 * 1000);
    this.timer.unref();
    void this.revisar();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async revisar(): Promise<number> {
    let total = 0;
    try {
      for (const { tabla, tipo } of TABLAS) {
        const vencidas: {
          id: number;
          codigo: string | null;
          usuario_id: number;
          investigador_id: number | null;
          fecha_compromiso: string;
        }[] = await this.dataSource
          .query(
            `UPDATE "${tabla}" SET alerta_vencida = true
              WHERE estado IN ('pendiente', 'en_proceso') AND fecha_compromiso < current_date
                AND alerta_vencida = false AND "deletedAt" IS NULL
            RETURNING id, codigo, usuario_id, investigador_id, fecha_compromiso::text`,
          )
          .then(
            (r: [unknown[], number] | unknown[]) =>
              (Array.isArray(r[0]) ? r[0] : r) as never,
          );
        for (const c of vencidas) {
          total++;
          const ticket = c.codigo ?? `#${c.id}`;
          const texto = `El ticket ${ticket} superó la fecha comprometida (${c.fecha_compromiso}) y sigue abierto.`;
          await this.dataSource.query(
            `INSERT INTO evento_consulta (tipo, consulta_id, actor_id, accion, detalle) VALUES ($1, $2, NULL, 'vencida', $3)`,
            [tipo, c.id, `Venció el ${c.fecha_compromiso}`],
          );
          const colaboradores: { investigador_id: number }[] =
            await this.dataSource.query(
              `SELECT investigador_id FROM colaborador_consulta WHERE tipo = $1 AND consulta_id = $2 AND "deletedAt" IS NULL`,
              [tipo, c.id],
            );
          const equipo = [
            c.investigador_id,
            ...colaboradores.map((x) => x.investigador_id),
          ].filter((x): x is number => !!x);
          for (const inv of equipo) {
            this.notificaciones.avisarInvestigador(
              inv,
              `Ticket ${ticket} vencido`,
              texto,
              tipo,
              c.id,
            );
          }
          this.notificaciones.avisarUsuario(
            c.usuario_id,
            `Ticket ${ticket}: plazo vencido`,
            `${texto} El equipo de investigación ya fue notificado.`,
            tipo,
            c.id,
          );
        }
      }
      if (total) this.logger.log(`Tickets vencidos notificados: ${total}`);
    } catch (e) {
      this.logger.warn(
        `No se pudo revisar vencimientos: ${(e as Error).message}`,
      );
    }
    return total;
  }
}
