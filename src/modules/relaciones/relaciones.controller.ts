import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RelacionesService } from './relaciones.service';
import { Public, Roles } from '../../common/auth.decorators';
import { Rol } from '../../entities/usuario.entity';

/** Relaciones del catálogo. Lectura pública; cambios solo para administradores. */
@ApiTags('relaciones')
@Controller()
export class RelacionesController {
  constructor(private rel: RelacionesService) {}

  @Public()
  @Get('indicadores/:id/temas')
  temasDeIndicador(@Param('id', ParseIntPipe) id: number) {
    return this.rel.listar('indicadorTema', id, 'tema');
  }

  @Roles(Rol.ADMIN)
  @Post('indicadores/:id/temas/:temaId')
  vincularTema(
    @Param('id', ParseIntPipe) id: number,
    @Param('temaId', ParseIntPipe) temaId: number,
  ) {
    return this.rel.vincular('indicadorTema', id, temaId);
  }

  @Roles(Rol.ADMIN)
  @Delete('indicadores/:id/temas/:temaId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desvincularTema(
    @Param('id', ParseIntPipe) id: number,
    @Param('temaId', ParseIntPipe) temaId: number,
  ) {
    return this.rel.desvincular('indicadorTema', id, temaId);
  }

  @Public()
  @Get('indicadores/:id/tipos-desegregacion')
  tiposDeIndicador(@Param('id', ParseIntPipe) id: number) {
    return this.rel.listar('indicadorTipo', id, 'tipoDesegregacion');
  }

  @Roles(Rol.ADMIN)
  @Post('indicadores/:id/tipos-desegregacion/:tipoId')
  vincularTipo(
    @Param('id', ParseIntPipe) id: number,
    @Param('tipoId', ParseIntPipe) tipoId: number,
  ) {
    return this.rel.vincular('indicadorTipo', id, tipoId);
  }

  @Roles(Rol.ADMIN)
  @Delete('indicadores/:id/tipos-desegregacion/:tipoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desvincularTipo(
    @Param('id', ParseIntPipe) id: number,
    @Param('tipoId', ParseIntPipe) tipoId: number,
  ) {
    return this.rel.desvincular('indicadorTipo', id, tipoId);
  }

  @Public()
  @Get('fuentes/:id/years')
  yearsDeFuente(@Param('id', ParseIntPipe) id: number) {
    return this.rel.listar('fuenteYear', id, 'year');
  }

  @Roles(Rol.ADMIN)
  @Post('fuentes/:id/years/:yearId')
  vincularFuenteYear(
    @Param('id', ParseIntPipe) id: number,
    @Param('yearId', ParseIntPipe) yearId: number,
  ) {
    return this.rel.vincular('fuenteYear', id, yearId);
  }

  @Roles(Rol.ADMIN)
  @Delete('fuentes/:id/years/:yearId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desvincularFuenteYear(
    @Param('id', ParseIntPipe) id: number,
    @Param('yearId', ParseIntPipe) yearId: number,
  ) {
    return this.rel.desvincular('fuenteYear', id, yearId);
  }

  @Public()
  @Get('desegregaciones/:id/years')
  yearsDeDesegregacion(@Param('id', ParseIntPipe) id: number) {
    return this.rel.listar('desegregacionYear', id, 'year');
  }

  @Roles(Rol.ADMIN)
  @Post('desegregaciones/:id/years/:yearId')
  vincularDesegregacionYear(
    @Param('id', ParseIntPipe) id: number,
    @Param('yearId', ParseIntPipe) yearId: number,
  ) {
    return this.rel.vincular('desegregacionYear', id, yearId);
  }

  @Roles(Rol.ADMIN)
  @Delete('desegregaciones/:id/years/:yearId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desvincularDesegregacionYear(
    @Param('id', ParseIntPipe) id: number,
    @Param('yearId', ParseIntPipe) yearId: number,
  ) {
    return this.rel.desvincular('desegregacionYear', id, yearId);
  }

  @Public()
  @Get('fuentes/:id/fichas')
  fichasDeFuente(@Param('id', ParseIntPipe) id: number) {
    return this.rel.listar('fuenteFicha', id, 'fichaMetodologica');
  }

  @Roles(Rol.ADMIN)
  @Post('fuentes/:id/fichas/:fichaId')
  vincularFicha(
    @Param('id', ParseIntPipe) id: number,
    @Param('fichaId', ParseIntPipe) fichaId: number,
  ) {
    return this.rel.vincular('fuenteFicha', id, fichaId);
  }

  @Roles(Rol.ADMIN)
  @Delete('fuentes/:id/fichas/:fichaId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desvincularFicha(
    @Param('id', ParseIntPipe) id: number,
    @Param('fichaId', ParseIntPipe) fichaId: number,
  ) {
    return this.rel.desvincular('fuenteFicha', id, fichaId);
  }
}
