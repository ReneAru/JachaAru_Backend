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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FichasService } from './fichas.service';
import { CreateFichaDto, UpdateFichaDto } from '../../dto/ficha.dto';
import { FichaMetodologica } from '../../entities/ficha-metodologica.entity';
import { Public, Roles } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';

@ApiTags('fichas-metodologicas')
@Controller('fichas-metodologicas')
export class FichasController {
  constructor(private fichas: FichasService) {}

  @Public()
  @Get()
  findAll(): Promise<FichaMetodologica[]> {
    return this.fichas.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<FichaMetodologica> {
    return this.fichas.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  create(@Body() dto: CreateFichaDto): Promise<FichaMetodologica> {
    return this.fichas.create(dto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFichaDto,
  ): Promise<FichaMetodologica> {
    return this.fichas.update(id, dto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.fichas.remove(id);
  }
}
