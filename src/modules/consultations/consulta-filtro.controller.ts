import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  ParseEnumPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConsultaFiltroService } from './consulta-filtro.service';
import {
  CreateConsultaFiltroDto,
  UpdateConsultaDto,
  CreateRespuestaDto,
  CreateMensajeDto,
} from '../../dto/consulta.dto';
import { ConsultaFiltro } from '../../entities/consulta-filtro.entity';
import { RespuestaConsultaFiltro } from '../../entities/respuesta-consulta-filtro.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { CurrentUser, Roles } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';

@ApiTags('consultations')
@ApiBearerAuth('JWT-auth')
@Controller('consultations/filtros')
export class ConsultaFiltroController {
  constructor(private service: ConsultaFiltroService) {}

  /** Usuario: sus consultas. Investigador: las asignadas. Administrador: todas. */
  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('estado', new ParseEnumPipe(EstadoConsulta, { optional: true }))
    estado?: EstadoConsulta,
  ): Promise<ConsultaFiltro[]> {
    return this.service.findAllFor(user, estado);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaFiltro> {
    return this.service.findOneFor(id, user);
  }

  @Post()
  create(
    @Body() dto: CreateConsultaFiltroDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaFiltro> {
    return this.service.create(dto, user);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaFiltro> {
    return this.service.update(id, dto, user);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaFiltro> {
    return this.service.cancel(id, user);
  }

  @Get(':id/respuestas')
  findRespuestas(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<RespuestaConsultaFiltro[]> {
    return this.service.findRespuestas(id, user);
  }

  @Post(':id/respuestas')
  addRespuesta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateRespuestaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<RespuestaConsultaFiltro> {
    return this.service.addRespuesta(id, dto, user);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }

  @Get(':id/historial')
  historial(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.findHistorial(id, user);
  }

  @Get(':id/mensajes')
  mensajes(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.findMensajes(id, user);
  }

  @Post(':id/mensajes')
  addMensaje(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateMensajeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.addMensaje(id, dto, user);
  }

  @Get(':id/colaboradores')
  colaboradores(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.findColaboradores(id, user);
  }

  @Post(':id/colaboradores/:investigadorId')
  addColaborador(
    @Param('id', ParseIntPipe) id: number,
    @Param('investigadorId', ParseIntPipe) investigadorId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.addColaborador(id, investigadorId, user);
  }

  @Delete(':id/colaboradores/:investigadorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeColaborador(
    @Param('id', ParseIntPipe) id: number,
    @Param('investigadorId', ParseIntPipe) investigadorId: number,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    return this.service.removeColaborador(id, investigadorId, user);
  }
}
