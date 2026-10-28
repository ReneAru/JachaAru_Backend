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
import { FiltrosService } from './filtros.service';
import { CreateFiltroDto, UpdateFiltroDto } from '../../dto/filtro.dto';
import { Filtro } from '../../entities/filtro.entity';

@Controller('filtros')
export class FiltrosController {
  constructor(private filtrosService: FiltrosService) {}

  @Public()
  @Get()
  async findAll(
    @Query('categoriaId') categoriaId?: number,
    @Query('temaId') temaId?: number,
  ): Promise<Filtro[]> {
    if (categoriaId) {
      return this.filtrosService.findByCategoria(Number(categoriaId));
    }

    if (temaId) {
      return this.filtrosService.findByTema(Number(temaId));
    }

    return this.filtrosService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Filtro> {
    return this.filtrosService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(@Body() createFiltroDto: CreateFiltroDto): Promise<Filtro> {
    return this.filtrosService.create(createFiltroDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateFiltroDto: UpdateFiltroDto,
  ): Promise<Filtro> {
    return this.filtrosService.update(id, updateFiltroDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.filtrosService.remove(id);
  }
}
