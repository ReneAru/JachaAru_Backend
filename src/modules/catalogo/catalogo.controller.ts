import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth.decorators';
import { CatalogoService } from './catalogo.service';
import { OpcionesQueryDto, SerieQueryDto } from './catalogo.dto';

/** Exploración pública del catálogo estadístico. */
@ApiTags('catalogo')
@Public()
@Controller('catalogo')
export class CatalogoController {
  constructor(private catalogo: CatalogoService) {}

  @Get('resumen')
  resumen() {
    return this.catalogo.resumen();
  }

  @Get('indicadores')
  indicadores() {
    return this.catalogo.indicadores();
  }

  @Get('opciones')
  opciones(@Query() query: OpcionesQueryDto) {
    return this.catalogo.opciones(query);
  }

  @Get('serie')
  serie(@Query() query: SerieQueryDto) {
    return this.catalogo.serie(query);
  }
}
