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
} from '@nestjs/common';
import { Public, Roles } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import {
  TipoDesegregacionService,
  DesegregacionService,
} from './desegregacion.service';
import {
  CreateTipoDesegregacionDto,
  UpdateTipoDesegregacionDto,
  CreateDesegregacionDto,
  UpdateDesegregacionDto,
} from '../../dto/desegregacion.dto';
import { TipoDesegregacion } from '../../entities/tipo-desegregacion.entity';
import { Desegregacion } from '../../entities/desegregacion.entity';

@Controller('tipos-desegregacion')
export class TipoDesegregacionController {
  constructor(private tipoDesegregacionService: TipoDesegregacionService) {}

  @Public()
  @Get()
  async findAll(): Promise<TipoDesegregacion[]> {
    return this.tipoDesegregacionService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<TipoDesegregacion> {
    return this.tipoDesegregacionService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(
    @Body() createTipoDesegregacionDto: CreateTipoDesegregacionDto,
  ): Promise<TipoDesegregacion> {
    return this.tipoDesegregacionService.create(createTipoDesegregacionDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTipoDesegregacionDto: UpdateTipoDesegregacionDto,
  ): Promise<TipoDesegregacion> {
    return this.tipoDesegregacionService.update(id, updateTipoDesegregacionDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.tipoDesegregacionService.remove(id);
  }
}

@Controller('desegregaciones')
export class DesegregacionController {
  constructor(private desegregacionService: DesegregacionService) {}

  @Public()
  @Get()
  async findAll(
    @Query('tipoDesegregacionId') tipoDesegregacionId?: number,
  ): Promise<Desegregacion[]> {
    if (tipoDesegregacionId) {
      return this.desegregacionService.findByTipo(tipoDesegregacionId);
    }
    return this.desegregacionService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Desegregacion> {
    return this.desegregacionService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(
    @Body() createDesegregacionDto: CreateDesegregacionDto,
  ): Promise<Desegregacion> {
    return this.desegregacionService.create(createDesegregacionDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDesegregacionDto: UpdateDesegregacionDto,
  ): Promise<Desegregacion> {
    return this.desegregacionService.update(id, updateDesegregacionDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.desegregacionService.remove(id);
  }
}
