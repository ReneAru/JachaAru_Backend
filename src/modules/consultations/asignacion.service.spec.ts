import { DataSource } from 'typeorm';
import { AsignacionService } from './asignacion.service';

/**
 * La consulta SQL ya ordena por carga y desempata por id; aquí se verifica que
 * el servicio la invoque correctamente y respete su resultado.
 */
describe('AsignacionService', () => {
  let query: jest.Mock;
  let servicio: AsignacionService;

  beforeEach(() => {
    query = jest.fn();
    servicio = new AsignacionService({ query } as unknown as DataSource);
  });

  it('sin categoría no consulta la base y devuelve null', async () => {
    expect(await servicio.investigadorParaCategoria(undefined)).toBeNull();
    expect(await servicio.investigadorParaCategoria(null)).toBeNull();
    expect(await servicio.investigadorParaCategoria(0)).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('devuelve el investigador menos cargado del área (primera fila)', async () => {
    query.mockResolvedValue([{ id: 7 }]);
    expect(await servicio.investigadorParaCategoria(3)).toBe(7);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(params).toEqual([3]);
    expect(sql).toContain('ia.categoria_id = $1');
  });

  it('cuenta solo tickets abiertos y no eliminados en ambas tablas', async () => {
    query.mockResolvedValue([{ id: 1 }]);
    await servicio.investigadorParaCategoria(1);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('FROM consulta_filtro');
    expect(sql).toContain('FROM consulta_compleja');
    expect(sql.match(/estado IN \('pendiente', 'en_proceso'\)/g)).toHaveLength(
      2,
    );
    expect(sql).toContain('i."deletedAt" IS NULL');
    expect(sql).toContain('ia."deletedAt" IS NULL');
  });

  it('ante empate de carga desempata por el id más bajo y toma uno solo', async () => {
    query.mockResolvedValue([{ id: 2 }]);
    await servicio.investigadorParaCategoria(5);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toMatch(
      /ORDER BY carga ASC, ia\.investigador_id ASC\s+LIMIT 1/,
    );
  });

  it('devuelve null si el área no tiene investigadores', async () => {
    query.mockResolvedValue([]);
    expect(await servicio.investigadorParaCategoria(9)).toBeNull();
  });
});
