import { ConsultaCompleja } from './consulta-compleja.entity';
import { ConsultaFiltro } from './consulta-filtro.entity';
import { EstadoConsulta } from './consulta-estado';

/** `calcularVencida` (@AfterLoad) en las dos entidades de ticket con plazo. */
describe.each([
  ['ConsultaCompleja', () => new ConsultaCompleja()],
  ['ConsultaFiltro', () => new ConsultaFiltro()],
])('%s.calcularVencida', (_nombre, crear) => {
  beforeAll(() => {
    jest.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
  });
  afterAll(() => jest.useRealTimers());

  const evaluar = (
    estado: EstadoConsulta,
    fechaCompromiso: string | null,
  ): boolean => {
    const c = crear();
    c.estado = estado;
    c.fechaCompromiso = fechaCompromiso;
    c.calcularVencida();
    return c.vencida;
  };

  it.each([EstadoConsulta.PENDIENTE, EstadoConsulta.EN_PROCESO])(
    'abierta (%s) con fecha pasada está vencida',
    (estado) => {
      expect(evaluar(estado, '2026-06-14')).toBe(true);
    },
  );

  it('la fecha de hoy aún no está vencida', () => {
    expect(evaluar(EstadoConsulta.PENDIENTE, '2026-06-15')).toBe(false);
  });

  it('una fecha futura no está vencida', () => {
    expect(evaluar(EstadoConsulta.EN_PROCESO, '2026-07-01')).toBe(false);
  });

  it('sin fecha comprometida nunca está vencida', () => {
    expect(evaluar(EstadoConsulta.PENDIENTE, null)).toBe(false);
  });

  it.each([EstadoConsulta.RESPONDIDA, EstadoConsulta.CANCELADA])(
    'cerrada (%s) no está vencida aunque la fecha haya pasado',
    (estado) => {
      expect(evaluar(estado, '2020-01-01')).toBe(false);
    },
  );
});
