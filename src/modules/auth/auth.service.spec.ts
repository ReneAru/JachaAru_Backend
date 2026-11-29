import {
  ConflictException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Rol, Usuario } from '../../entities/usuario.entity';
import { Investigador } from '../../entities/investigador.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let usuarios: {
    exists: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
  };
  let investigadores: { findOne: jest.Mock };
  let jwt: { signAsync: jest.Mock };
  let notificaciones: { bienvenida: jest.Mock };
  let servicio: AuthService;

  beforeEach(() => {
    usuarios = {
      exists: jest.fn().mockResolvedValue(false),
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) =>
        Promise.resolve({ ...d, id: 10, rol: Rol.USUARIO }),
      ),
      findOne: jest.fn(),
    };
    investigadores = { findOne: jest.fn().mockResolvedValue(null) };
    jwt = { signAsync: jest.fn().mockResolvedValue('token.jwt') };
    notificaciones = { bienvenida: jest.fn() };
    servicio = new AuthService(
      usuarios as unknown as Repository<Usuario>,
      investigadores as unknown as Repository<Investigador>,
      jwt as unknown as JwtService,
      notificaciones as unknown as NotificacionesService,
    );
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  const registro = {
    nombres: 'Sol',
    apellidos: 'Mamani',
    mail: '  Sol@Correo.BO ',
    pass: 'Secreta123',
  };

  describe('register', () => {
    it('normaliza el correo, guarda la contraseña con bcrypt y devuelve la sesión', async () => {
      const sesion = await servicio.register(registro);
      expect(usuarios.exists).toHaveBeenCalledWith({
        where: { mail: 'sol@correo.bo' },
        withDeleted: true,
      });
      const guardado = usuarios.save.mock.calls[0][0] as {
        pass: string;
        mail: string;
      };
      expect(guardado.mail).toBe('sol@correo.bo');
      expect(guardado.pass).not.toBe(registro.pass);
      expect(await bcrypt.compare(registro.pass, guardado.pass)).toBe(true);
      expect(sesion).toEqual({
        user: {
          id: 10,
          nombres: 'Sol',
          apellidos: 'Mamani',
          mail: 'sol@correo.bo',
          rol: Rol.USUARIO,
          investigadorId: null,
        },
        access_token: 'token.jwt',
      });
      expect(notificaciones.bienvenida).toHaveBeenCalled();
    });

    it('rechaza un correo ya usado, incluso por una cuenta eliminada', async () => {
      usuarios.exists.mockResolvedValue(true);
      await expect(servicio.register(registro)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(usuarios.save).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const conPass = async (pass: string) => ({
      id: 20,
      nombres: 'Ana',
      apellidos: 'Q',
      mail: 'ana@aru.bo',
      rol: Rol.INVESTIGADOR,
      pass: await bcrypt.hash(pass, 4),
    });

    it('con credenciales válidas firma un token con rol e investigador', async () => {
      usuarios.findOne.mockResolvedValue(await conPass('clave'));
      investigadores.findOne.mockResolvedValue({ id: 2 });
      const sesion = await servicio.login({
        mail: ' ANA@aru.bo',
        pass: 'clave',
      });
      expect(usuarios.findOne.mock.calls[0][0].where).toEqual({
        mail: 'ana@aru.bo',
      });
      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: 20,
        mail: 'ana@aru.bo',
        rol: Rol.INVESTIGADOR,
        inv: 2,
      });
      expect(sesion.user.investigadorId).toBe(2);
      expect(sesion.user).not.toHaveProperty('pass');
    });

    it('contraseña incorrecta: 401', async () => {
      usuarios.findOne.mockResolvedValue(await conPass('clave'));
      await expect(
        servicio.login({ mail: 'ana@aru.bo', pass: 'otra' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('usuario inexistente: el mismo 401 (no revela si el correo existe)', async () => {
      usuarios.findOne.mockResolvedValue(null);
      await expect(
        servicio.login({ mail: 'nadie@x.bo', pass: 'x' }),
      ).rejects.toThrow('Credenciales inválidas');
    });
  });
});
