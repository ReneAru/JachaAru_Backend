import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { Public, Roles } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';
import { CategoriasService } from './categorias.service';
import {
  CreateCategoriaDto,
  UpdateCategoriaDto,
} from '../../dto/categoria.dto';
import { Categoria } from '../../entities/categoria.entity';

@Controller('categorias')
export class CategoriasController {
  constructor(private categoriasService: CategoriasService) {}

  @Public()
  @Get()
  async findAll(): Promise<Categoria[]> {
    return this.categoriasService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Categoria> {
    return this.categoriasService.findOne(id);
  }

  @Public()
  @Get(':id/temas')
  async findTemas(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.findTemas(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(
    @Body() createCategoriaDto: CreateCategoriaDto,
  ): Promise<Categoria> {
    return this.categoriasService.create(createCategoriaDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCategoriaDto: UpdateCategoriaDto,
  ): Promise<Categoria> {
    return this.categoriasService.update(id, updateCategoriaDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.categoriasService.remove(id);
  }
}
