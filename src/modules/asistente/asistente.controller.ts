import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { Public, Roles } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { PreguntaAsistenteDto } from '../../dto/asistente.dto';
import {
  AsistenteService,
  EstadoAsistente,
  RespuestaAsistente,
} from './asistente.service';
import { LimitePreguntas } from './limite-preguntas';

@ApiTags('asistente')
@Controller('asistente')
export class AsistenteController {
  private limite: LimitePreguntas;

  constructor(
    private asistente: AsistenteService,
    config: ConfigService,
  ) {
    this.limite = new LimitePreguntas(
      Number(config.get('IA_PREGUNTAS_POR_HORA', 30)),
      60 * 60 * 1000,
    );
  }

  /**
   * Pregunta al asistente (chat visible en todo el sitio). Sin sesión responde
   * solo con el catálogo; con sesión también usa las consultas ya atendidas.
   */
  @Public()
  @Post('preguntar')
  @HttpCode(200)
  preguntar(
    @Body() dto: PreguntaAsistenteDto,
    @Req() req: Request & { user?: AuthUser },
  ): Promise<RespuestaAsistente> {
    const ip = String(req.headers['x-real-ip'] ?? req.ip ?? 'desconocida');
    this.limite.verificar(req.user ? `u:${req.user.id}` : `ip:${ip}`);
    return this.asistente.preguntar(dto.pregunta, dto.historial, {
      incluirPrivados: !!req.user,
    });
  }

  @Roles(Rol.ADMIN)
  @Get('estado')
  estado(): Promise<EstadoAsistente> {
    return this.asistente.estado();
  }

  /** Vuelve a indexar la base de conocimiento (solo lo que cambió). */
  @Roles(Rol.ADMIN)
  @Post('reindexar')
  @HttpCode(200)
  async reindexar(): Promise<{ indexados: number }> {
    return { indexados: await this.asistente.indexar() };
  }
}
