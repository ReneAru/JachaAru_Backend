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
import { FuenteService } from './fuente.service';
import { CreateFuenteDto, UpdateFuenteDto } from '../../dto/fuente.dto';
import { Fuente } from '../../entities/fuente.entity';

@Controller('fuentes')
export class FuenteController {
  constructor(private fuenteService: FuenteService) {}

  @Public()
  @Get()
  async findAll(): Promise<Fuente[]> {
    return this.fuenteService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Fuente> {
    return this.fuenteService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(@Body() createFuenteDto: CreateFuenteDto): Promise<Fuente> {
    return this.fuenteService.create(createFuenteDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateFuenteDto: UpdateFuenteDto,
  ): Promise<Fuente> {
    return this.fuenteService.update(id, updateFuenteDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.fuenteService.remove(id);
  }
}
