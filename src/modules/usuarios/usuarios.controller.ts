import {
  Controller,
  Get,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UsuariosService } from './usuarios.service';
import {
  AdminUpdateUserDto,
  ChangePasswordDto,
  UpdateUserDto,
  UserResponseDto,
} from '../../dto/user.dto';
import { CurrentUser, Roles } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { TelegramService } from '../notificaciones/telegram.service';
import { MailService } from '../notificaciones/mail.service';

@Controller('usuarios')
export class UsuariosController {
  constructor(
    private usuariosService: UsuariosService,
    private telegram: TelegramService,
    private mail: MailService,
  ) {}

  @Get('me')
  getMyProfile(@CurrentUser() user: AuthUser): Promise<UserResponseDto> {
    return this.usuariosService.perfil(user.id);
  }

  @Put('me')
  updateMyProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return this.usuariosService.update(user.id, dto);
  }

  @Put('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.usuariosService.changePassword(user.id, dto);
  }

  /** Estado de los avisos: vinculación con Telegram, enlace para vincular y si el correo está configurado. */
  @Get('me/telegram')
  async telegramEstado(@CurrentUser() user: AuthUser) {
    const perfil = await this.usuariosService.findOne(user.id);
    return {
      habilitado: this.telegram.habilitado,
      bot: this.telegram.bot,
      vinculado: Boolean(perfil.telegramId),
      enlace: this.telegram.enlaceVinculacion(user.id),
      correoHabilitado: this.mail.habilitado,
    };
  }

  @Delete('me/telegram')
  @HttpCode(HttpStatus.NO_CONTENT)
  async telegramDesvincular(@CurrentUser() user: AuthUser): Promise<void> {
    await this.usuariosService.desvincularTelegram(user.id);
  }

  @Roles(Rol.ADMIN)
  @Get()
  findAll(): Promise<UserResponseDto[]> {
    return this.usuariosService.findAll();
  }

  @Roles(Rol.ADMIN)
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<UserResponseDto> {
    return this.usuariosService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdminUpdateUserDto,
  ): Promise<UserResponseDto> {
    return this.usuariosService.update(id, dto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.usuariosService.remove(id);
  }
}
