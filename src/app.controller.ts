import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from './common/auth.decorators';

@Controller()
export class AppController {
  constructor(private dataSource: DataSource) {}

  /** Chequeo de salud para el balanceador y el monitoreo. */
  @Public()
  @Get('health')
  async health() {
    await this.dataSource.query('SELECT 1');
    return { status: 'ok' };
  }
}
