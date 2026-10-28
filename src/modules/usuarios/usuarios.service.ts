import {
  Injectable,
  NotFoundException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Usuario } from '../../entities/usuario.entity';
import { Investigador } from '../../entities/investigador.entity';
import {
  AdminUpdateUserDto,
  ChangePasswordDto,
  UserResponseDto,
} from '../../dto/user.dto';

const PUBLIC_FIELDS: (keyof Usuario)[] = [
  'id',
  'nombres',
  'apellidos',
  'mail',
  'rol',
  'telegramId',
  'createdAt',
  'updatedAt',
];

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private usuarioRepository: Repository<Usuario>,
  ) {}

  findAll(): Promise<UserResponseDto[]> {
    return this.usuarioRepository.find({
      select: PUBLIC_FIELDS,
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number): Promise<UserResponseDto> {
    const user = await this.usuarioRepository.findOne({
      where: { id },
      select: PUBLIC_FIELDS,
    });
    if (!user) {
      throw new NotFoundException(`Usuario ${id} no encontrado`);
    }
    return user;
  }

  /** Perfil propio, con el investigador vinculado (si lo hay). */
  async perfil(
    id: number,
  ): Promise<UserResponseDto & { investigadorId: number | null }> {
    const user = await this.findOne(id);
    const inv = await this.usuarioRepository.manager.findOne(Investigador, {
      where: { usuarioId: id },
      select: ['id'],
    });
    return { ...user, investigadorId: inv?.id ?? null };
  }

  async update(id: number, dto: AdminUpdateUserDto): Promise<UserResponseDto> {
    await this.findOne(id);
    if (dto.mail) {
      dto.mail = dto.mail.trim().toLowerCase();
      const taken = await this.usuarioRepository.exists({
        where: { mail: dto.mail, id: Not(id) },
        withDeleted: true,
      });
      if (taken) throw new ConflictException('El correo ya está registrado');
    }
    await this.usuarioRepository.update(id, dto);
    return this.findOne(id);
  }

  async changePassword(id: number, dto: ChangePasswordDto): Promise<void> {
    const user = await this.usuarioRepository.findOne({
      where: { id },
      select: ['id', 'pass'],
    });
    if (!user || !(await bcrypt.compare(dto.actual, user.pass))) {
      throw new UnauthorizedException('La contraseña actual no es correcta');
    }
    await this.usuarioRepository.update(id, {
      pass: await bcrypt.hash(dto.nueva, 10),
    });
  }

  async desvincularTelegram(id: number): Promise<void> {
    await this.usuarioRepository.update(id, {
      telegramId: null as unknown as string,
    });
  }

  async remove(id: number): Promise<void> {
    const result = await this.usuarioRepository.softDelete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Usuario ${id} no encontrado`);
    }
  }
}
