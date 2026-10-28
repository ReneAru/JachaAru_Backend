/**
 * Pruebas de punta a punta contra una base PostgreSQL con migraciones y seed aplicados
 * (ver README: `npm run seed` y luego `npm run test:e2e`).
 */
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

jest.setTimeout(30000);

describe('Jacha Aru API (e2e)', () => {
  let app: INestApplication;
  const run = Date.now();
  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const registrar = async (nombre: string) => {
    const res = await http()
      .post('/api/auth/register')
      .send({
        nombres: nombre,
        apellidos: 'Prueba',
        mail: `${nombre.toLowerCase()}.${run}@test.bo`,
        pass: 'clave-segura-1',
      })
      .expect(201);
    return res.body as {
      access_token: string;
      user: { id: number; rol: string };
    };
  };

  let ana: { access_token: string; user: { id: number } };
  let beto: { access_token: string; user: { id: number } };
  let admin: string;
  let filtroId: number;
  let categoriaId: number;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    ana = await registrar('Ana');
    beto = await registrar('Beto');
    const login = await http()
      .post('/api/auth/login')
      .send({ mail: process.env.ADMIN_EMAIL, pass: process.env.ADMIN_PASSWORD })
      .expect(200);
    admin = login.body.access_token;
  });

  afterAll(() => app.close());

  describe('acceso público y autenticación', () => {
    it('responde el chequeo de salud sin token', () =>
      http().get('/api/health').expect(200, { status: 'ok' }));

    it('expone el resumen del catálogo sin token', async () => {
      const res = await http().get('/api/catalogo/resumen').expect(200);
      expect(res.body.indicadores).toBeGreaterThanOrEqual(30);
      expect(res.body.valores).toBeGreaterThan(700);
    });

    it('rechaza un correo ya registrado con 409', () =>
      http()
        .post('/api/auth/register')
        .send({
          nombres: 'Otra',
          apellidos: 'Ana',
          mail: `ana.${run}@test.bo`,
          pass: 'clave-segura-2',
        })
        .expect(409));

    it('rechaza credenciales inválidas con 401', () =>
      http()
        .post('/api/auth/login')
        .send({ mail: `ana.${run}@test.bo`, pass: 'incorrecta' })
        .expect(401));

    it('exige token en rutas privadas', () =>
      http().get('/api/usuarios/me').expect(401));

    it('nunca devuelve la contraseña en el perfil', async () => {
      const res = await http()
        .get('/api/usuarios/me')
        .set(auth(ana.access_token))
        .expect(200);
      expect(res.body.pass).toBeUndefined();
      expect(res.body.rol).toBe('usuario');
    });

    it('permite listar usuarios solo al administrador', async () => {
      await http().get('/api/usuarios').set(auth(ana.access_token)).expect(403);
      await http().get('/api/usuarios').set(auth(admin)).expect(200);
    });

    it('permite modificar el catálogo solo al administrador', async () => {
      await http()
        .post('/api/categorias')
        .set(auth(ana.access_token))
        .send({ categoria: 'X' })
        .expect(403);
    });

    it('explica los errores de validación en español', async () => {
      const res = await http()
        .post('/api/auth/register')
        .send({
          nombres: 'A',
          apellidos: 'Prueba',
          mail: 'no-es-correo',
          pass: '123',
        })
        .expect(400);
      expect(res.body.message).toEqual(
        expect.arrayContaining([
          'mail debe ser un correo electrónico válido',
          'pass debe tener al menos 6 caracteres',
        ]),
      );
    });

    it('responde 400 ante un id que no es numérico', () =>
      http().get('/api/categorias/abc').expect(400));
  });

  describe('catálogo', () => {
    it('navega en cascada hasta un filtro con valor', async () => {
      const nivel1 = await http().get('/api/catalogo/opciones').expect(200);
      const pobreza = nivel1.body.indicadores.find((i: { nombre: string }) =>
        i.nombre.startsWith('Incidencia de pobreza moderada'),
      );
      expect(pobreza).toBeDefined();

      const nivel2 = await http()
        .get(`/api/catalogo/opciones?indicadorId=${pobreza.id}`)
        .expect(200);
      const rural = nivel2.body.desegregaciones.find(
        (d: { nombre: string }) => d.nombre === 'Rural',
      );
      const nivel3 = await http()
        .get(
          `/api/catalogo/opciones?indicadorId=${pobreza.id}&desegregacionId=${rural.id}`,
        )
        .expect(200);
      const y2025 = nivel3.body.years.find(
        (y: { nombre: string }) => y.nombre === '2025',
      );

      const final = await http()
        .get(
          `/api/catalogo/opciones?indicadorId=${pobreza.id}&desegregacionId=${rural.id}&yearId=${y2025.id}`,
        )
        .expect(200);
      expect(final.body.filtros).toHaveLength(1);
      expect(final.body.filtros[0].valor).toBeCloseTo(58.06, 2); // INE, Encuesta de Hogares 2025
      filtroId = final.body.filtros[0].id;
      categoriaId = nivel1.body.categorias.find(
        (c: { nombre: string }) => c.nombre === 'Social',
      ).id;
    });

    it('lista los indicadores con su cobertura', async () => {
      const res = await http().get('/api/catalogo/indicadores').expect(200);
      expect(res.body.length).toBeGreaterThanOrEqual(30);
      expect(res.body[0]).toEqual(
        expect.objectContaining({
          categoria: expect.any(String),
          desde: expect.any(Number),
        }),
      );
      expect(res.body[0].desegregaciones[0]).toEqual(
        expect.objectContaining({ tipo: expect.any(String) }),
      );
    });

    it('devuelve mensajes de error como texto', async () => {
      const res = await http().get('/api/usuarios/me').expect(401);
      expect(res.body.message).toBe('Token requerido');
    });

    it('devuelve la serie anual de un indicador', async () => {
      const opciones = await http().get(`/api/catalogo/opciones`).expect(200);
      const ind = opciones.body.indicadores[0];
      const des = (
        await http().get(`/api/catalogo/opciones?indicadorId=${ind.id}`)
      ).body.desegregaciones[0];
      const res = await http()
        .get(
          `/api/catalogo/serie?indicadorId=${ind.id}&desegregacionId=${des.id}`,
        )
        .expect(200);
      expect(res.body.puntos.length).toBeGreaterThan(3);
    });
  });

  describe('consultas', () => {
    let rapidaId: number;

    it('responde al instante una consulta rápida con el dato del catálogo', async () => {
      const res = await http()
        .post('/api/consultations/rapidas')
        .set(auth(ana.access_token))
        .send({ filtroId })
        .expect(201);
      rapidaId = res.body.id;
      expect(res.body.usuarioId).toBe(ana.user.id);
      expect(res.body.estado).toBe('respondida');
      expect(res.body.respuestas[0].detalle).toContain('58,06');
    });

    it('rechaza un usuarioId enviado por el cliente', () =>
      http()
        .post('/api/consultations/rapidas')
        .set(auth(ana.access_token))
        .send({ filtroId, usuarioId: beto.user.id })
        .expect(400));

    it('impide ver consultas ajenas', async () => {
      await http()
        .get(`/api/consultations/rapidas/${rapidaId}`)
        .set(auth(beto.access_token))
        .expect(403);
      const lista = await http()
        .get('/api/consultations/rapidas')
        .set(auth(beto.access_token))
        .expect(200);
      expect(
        lista.body.find((c: { id: number }) => c.id === rapidaId),
      ).toBeUndefined();
    });

    it('asigna, responde y notifica una consulta con filtro', async () => {
      // El administrador vincula a Beto como investigador del área Social.
      const inv = await http()
        .post('/api/investigadores')
        .set(auth(admin))
        .send({
          nombre: 'Beto',
          apellido: 'Prueba',
          correo: `inv.${run}@test.bo`,
          usuarioId: beto.user.id,
          categoriaIds: [categoriaId],
          especialidad: 'Pobreza',
        })
        .expect(201);

      // Beto vuelve a iniciar sesión para obtener el token con rol investigador.
      const login = await http()
        .post('/api/auth/login')
        .send({ mail: `beto.${run}@test.bo`, pass: 'clave-segura-1' })
        .expect(200);
      expect(login.body.user.rol).toBe('investigador');
      const betoInv = login.body.access_token as string;

      // Se fuerza el investigador para que la prueba no dependa de la carga de otros.
      const consulta = await http()
        .post('/api/consultations/filtros')
        .set(auth(ana.access_token))
        .send({ filtroId, investigadorId: inv.body.id })
        .expect(201);
      expect(consulta.body.estado).toBe('pendiente');

      const asignadas = await http()
        .get('/api/consultations/filtros')
        .set(auth(betoInv))
        .expect(200);
      expect(
        asignadas.body.some((c: { id: number }) => c.id === consulta.body.id),
      ).toBe(true);

      // La solicitante no puede responder su propia consulta.
      await http()
        .post(`/api/consultations/filtros/${consulta.body.id}/respuestas`)
        .set(auth(ana.access_token))
        .send({ costo: 0 })
        .expect(403);

      await http()
        .post(`/api/consultations/filtros/${consulta.body.id}/respuestas`)
        .set(auth(betoInv))
        .send({
          costo: 150.5,
          documento: 'https://www.aru.org.bo/informe.pdf',
          detalle: 'Serie procesada',
        })
        .expect(201);

      const final = await http()
        .get(`/api/consultations/filtros/${consulta.body.id}`)
        .set(auth(ana.access_token))
        .expect(200);
      expect(final.body.estado).toBe('respondida');
      expect(Number(final.body.respuestas[0].costo)).toBe(150.5);
    });

    it('asigna automáticamente una consulta compleja según el área y permite cancelarla', async () => {
      const res = await http()
        .post('/api/consultations/complejas')
        .set(auth(ana.access_token))
        .send({
          consulta:
            'Tasa de subocupación de mujeres jóvenes en El Alto, 2020-2024',
          categoriaId,
        })
        .expect(201);
      expect(res.body.investigadorId).not.toBeNull();

      const cancelada = await http()
        .post(`/api/consultations/complejas/${res.body.id}/cancelar`)
        .set(auth(ana.access_token))
        .expect(200);
      expect(cancelada.body.estado).toBe('cancelada');
      await http()
        .post(`/api/consultations/complejas/${res.body.id}/cancelar`)
        .set(auth(ana.access_token))
        .expect(400);
    });

    it('resume las consultas del usuario por estado', async () => {
      const res = await http()
        .get('/api/consultations/resumen')
        .set(auth(ana.access_token))
        .expect(200);
      expect(res.body.rapidas.respondida).toBeGreaterThanOrEqual(1);
      expect(res.body.complejas.cancelada).toBeGreaterThanOrEqual(1);
    });
  });

  describe('investigadores', () => {
    it('publica perfiles sin datos de contacto', async () => {
      const res = await http().get('/api/investigadores').expect(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0].correo).toBeUndefined();
      expect(res.body[0].telegramId).toBeUndefined();
    });
  });
});
