import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { PreguntaAsistenteDto } from '../../dto/asistente.dto';
import {
  AsistenteService,
  EstadoAsistente,
  RespuestaAsistente,
} from './asistente.service';

@ApiTags('asistente')
@Controller('asistente')
export class AsistenteController {
  constructor(private asistente: AsistenteService) {}

  /** Pregunta al asistente de IA (cualquier usuario con sesión). */
  @Post('preguntar')
  @HttpCode(200)
  preguntar(@Body() dto: PreguntaAsistenteDto): Promise<RespuestaAsistente> {
    return this.asistente.preguntar(dto.pregunta, dto.historial);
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
