import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  InvestigadoresService,
  InvestigadorPublico,
} from './investigadores.service';
import {
  CreateInvestigadorDto,
  UpdateInvestigadorDto,
} from '../../dto/investigador.dto';
import { Investigador } from '../../entities/investigador.entity';
import { CurrentUser, Public, Roles } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';

@ApiTags('investigadores')
@Controller('investigadores')
export class InvestigadoresController {
  constructor(private investigadoresService: InvestigadoresService) {}

  /** Perfiles públicos: quién está detrás de cada investigación. */
  @Public()
  @Get()
  findAll(): Promise<InvestigadorPublico[]> {
    return this.investigadoresService.findAllPublic();
  }

  /** Consultas asignadas al investigador que inició sesión. */
  @Roles(Rol.INVESTIGADOR)
  @Get('me/consultas')
  myConsultas(@CurrentUser() user: AuthUser) {
    if (!user.investigadorId)
      throw new ForbiddenException(
        'La cuenta no está vinculada a un investigador',
      );
    return this.investigadoresService.findConsultas(user.investigadorId);
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<InvestigadorPublico> {
    return this.investigadoresService.findOnePublic(id);
  }

  @Roles(Rol.ADMIN)
  @Get(':id/detalle')
  findDetalle(@Param('id', ParseIntPipe) id: number): Promise<Investigador> {
    return this.investigadoresService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Get(':id/consultas')
  findConsultas(@Param('id', ParseIntPipe) id: number) {
    return this.investigadoresService.findConsultas(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  create(@Body() dto: CreateInvestigadorDto): Promise<Investigador> {
    return this.investigadoresService.create(dto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInvestigadorDto,
  ): Promise<Investigador> {
    return this.investigadoresService.update(id, dto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.investigadoresService.remove(id);
  }
}
