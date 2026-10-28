import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth.decorators';
import type { AuthUser } from '../../common/auth.decorators';
import { ConsultaRapidaService } from './consulta-rapida.service';
import { ConsultaFiltroService } from './consulta-filtro.service';
import { ConsultaComplejaService } from './consulta-compleja.service';

/** Conteo de consultas por tipo y estado, para el panel del usuario. */
@ApiTags('consultations')
@ApiBearerAuth('JWT-auth')
@Controller('consultations/resumen')
export class ResumenController {
  constructor(
    private rapidas: ConsultaRapidaService,
    private filtros: ConsultaFiltroService,
    private complejas: ConsultaComplejaService,
  ) {}

  @Get()
  async resumen(@CurrentUser() user: AuthUser) {
    const [rapidas, filtros, complejas] = await Promise.all([
      this.rapidas.countByEstado(user),
      this.filtros.countByEstado(user),
      this.complejas.countByEstado(user),
    ]);
    return { rapidas, filtros, complejas };
  }
}
