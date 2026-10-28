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
import { YearService } from './year.service';
import { CreateYearDto, UpdateYearDto } from '../../dto/year.dto';
import { Year } from '../../entities/year.entity';

@Controller('years')
export class YearController {
  constructor(private yearService: YearService) {}

  @Public()
  @Get()
  async findAll(): Promise<Year[]> {
    return this.yearService.findAll();
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Year> {
    return this.yearService.findOne(id);
  }

  @Roles(Rol.ADMIN)
  @Post()
  async create(@Body() createYearDto: CreateYearDto): Promise<Year> {
    return this.yearService.create(createYearDto);
  }

  @Roles(Rol.ADMIN)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateYearDto: UpdateYearDto,
  ): Promise<Year> {
    return this.yearService.update(id, updateYearDto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.yearService.remove(id);
  }
}
