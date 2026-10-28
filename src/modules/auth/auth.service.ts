import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Usuario } from '../../entities/usuario.entity';
import { Investigador } from '../../entities/investigador.entity';
import { LoginDto, RegisterDto } from '../../dto/auth.dto';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
    @InjectRepository(Investigador)
    private investigadorRepository: Repository<Investigador>,
    private jwtService: JwtService,
    private notificaciones: NotificacionesService,
  ) {}

  async register(registerDto: RegisterDto) {
    const mail = registerDto.mail.trim().toLowerCase();

    // Un correo, aunque pertenezca a una cuenta eliminada, no se reutiliza:
    // restaurarla daría acceso al historial de otra persona.
    const exists = await this.usuarioRepository.exists({
      where: { mail },
      withDeleted: true,
    });
    if (exists) {
      throw new ConflictException('El correo ya está registrado');
    }

    const user = await this.usuarioRepository.save(
      this.usuarioRepository.create({
        nombres: registerDto.nombres,
        apellidos: registerDto.apellidos,
        mail,
        pass: await bcrypt.hash(registerDto.pass, BCRYPT_ROUNDS),
      }),
    );
    this.logger.log(`Usuario registrado (ID: ${user.id})`);
    this.notificaciones.bienvenida(user);
    return this.buildSession(user);
  }

  async login(loginDto: LoginDto) {
    const user = await this.usuarioRepository.findOne({
      where: { mail: loginDto.mail.trim().toLowerCase() },
      select: ['id', 'nombres', 'apellidos', 'mail', 'rol', 'pass'],
    });

    if (!user || !(await bcrypt.compare(loginDto.pass, user.pass))) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return this.buildSession(user);
  }

  private async buildSession(user: Usuario) {
    const investigador = await this.investigadorRepository.findOne({
      where: { usuarioId: user.id },
      select: ['id'],
    });
    const payload = {
      sub: user.id,
      mail: user.mail,
      rol: user.rol,
      inv: investigador?.id ?? null,
    };

    return {
      user: {
        id: user.id,
        nombres: user.nombres,
        apellidos: user.apellidos,
        mail: user.mail,
        rol: user.rol,
        investigadorId: investigador?.id ?? null,
      },
      access_token: await this.jwtService.signAsync(payload),
    };
  }
}
