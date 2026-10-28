import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Elige al investigador del área (categoría) con menos consultas abiertas.
 * Devuelve null si el área no tiene investigadores; un administrador asigna después.
 */
@Injectable()
export class AsignacionService {
  constructor(private dataSource: DataSource) {}

  async investigadorParaCategoria(
    categoriaId: number | null | undefined,
  ): Promise<number | null> {
    if (!categoriaId) return null;
    const rows: { id: number }[] = await this.dataSource.query(
      `SELECT ia.investigador_id AS id,
              (SELECT COUNT(*) FROM consulta_filtro cf
                WHERE cf.investigador_id = ia.investigador_id AND cf."deletedAt" IS NULL
                  AND cf.estado IN ('pendiente', 'en_proceso'))
            + (SELECT COUNT(*) FROM consulta_compleja cc
                WHERE cc.investigador_id = ia.investigador_id AND cc."deletedAt" IS NULL
                  AND cc.estado IN ('pendiente', 'en_proceso')) AS carga
         FROM investigador_area ia
         JOIN investigador i ON i.id = ia.investigador_id AND i."deletedAt" IS NULL
        WHERE ia.categoria_id = $1 AND ia."deletedAt" IS NULL
        ORDER BY carga ASC, ia.investigador_id ASC
        LIMIT 1`,
      [categoriaId],
    );
    return rows[0]?.id ?? null;
  }
}
