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
import { IndicadoresService } from './indicadores.service';
import {
  CreateIndicadorDto,
  UpdateIndicadorDto,
} from '../../dto/indicador.dto';
import { Indicador } from '../../entities/indicador.entity';

@Controller('indicadores')
export class IndicadoresController {
  constructor(private indicadoresService: IndicadoresService) {}

  @Public()
  @Get()
  async findAll(@Query('temaId') temaId?: number): Promise<Indicador[]> {
    if (temaId) {
      return this.indicadoresService.findByTema(temaId);
    }
    return this.indicadoresService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Indicador> {
    return this.indicadoresService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(
    @Body() createIndicadorDto: CreateIndicadorDto,
  ): Promise<Indicador> {
    return this.indicadoresService.create(createIndicadorDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateIndicadorDto: UpdateIndicadorDto,
  ): Promise<Indicador> {
    return this.indicadoresService.update(id, updateIndicadorDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.indicadoresService.remove(id);
  }
}
