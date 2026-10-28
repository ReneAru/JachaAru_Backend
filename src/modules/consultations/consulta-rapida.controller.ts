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
import { ConsultaRapidaService } from './consulta-rapida.service';
import {
  CreateConsultaRapidaDto,
  UpdateConsultaDto,
  CreateRespuestaDto,
} from '../../dto/consulta.dto';
import { ConsultaRapida } from '../../entities/consulta-rapida.entity';
import { RespuestaConsultaRapida } from '../../entities/respuesta-consulta-rapida.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import { CurrentUser, Roles } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';

@ApiTags('consultations')
@ApiBearerAuth('JWT-auth')
@Controller('consultations/rapidas')
export class ConsultaRapidaController {
  constructor(private service: ConsultaRapidaService) {}

  /** Usuario: sus consultas. Investigador: las asignadas. Administrador: todas. */
  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('estado', new ParseEnumPipe(EstadoConsulta, { optional: true }))
    estado?: EstadoConsulta,
  ): Promise<ConsultaRapida[]> {
    return this.service.findAllFor(user, estado);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaRapida> {
    return this.service.findOneFor(id, user);
  }

  @Post()
  create(
    @Body() dto: CreateConsultaRapidaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaRapida> {
    return this.service.create(dto, user);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaRapida> {
    return this.service.update(id, dto, user);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<ConsultaRapida> {
    return this.service.cancel(id, user);
  }

  @Get(':id/respuestas')
  findRespuestas(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<RespuestaConsultaRapida[]> {
    return this.service.findRespuestas(id, user);
  }

  @Post(':id/respuestas')
  addRespuesta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateRespuestaDto,
    @CurrentUser() user: AuthUser,
  ): Promise<RespuestaConsultaRapida> {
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
}
