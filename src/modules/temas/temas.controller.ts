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
import { TemasService } from './temas.service';
import { CreateTemaDto, UpdateTemaDto } from '../../dto/tema.dto';
import { Tema } from '../../entities/tema.entity';

@Controller('temas')
export class TemasController {
  constructor(private temasService: TemasService) {}

  @Public()
  @Get()
  async findAll(@Query('categoriaId') categoriaId?: number): Promise<Tema[]> {
    if (categoriaId) {
      return this.temasService.findByCategoria(categoriaId);
    }
    return this.temasService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Tema> {
    return this.temasService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(@Body() createTemaDto: CreateTemaDto): Promise<Tema> {
    return this.temasService.create(createTemaDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateTemaDto: UpdateTemaDto,
  ): Promise<Tema> {
    return this.temasService.update(id, updateTemaDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.temasService.remove(id);
  }
}
