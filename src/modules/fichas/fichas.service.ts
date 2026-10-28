import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FichaMetodologica } from '../../entities/ficha-metodologica.entity';
import { Filtro } from '../../entities/filtro.entity';
import { CreateFichaDto, UpdateFichaDto } from '../../dto/ficha.dto';

@Injectable()
export class FichasService {
  constructor(
    @InjectRepository(FichaMetodologica)
    private fichaRepo: Repository<FichaMetodologica>,
    @InjectRepository(Filtro) private filtroRepo: Repository<Filtro>,
  ) {}

  findAll(): Promise<FichaMetodologica[]> {
    return this.fichaRepo.find({ order: { titulo: 'ASC' } });
  }

  async findOne(id: number): Promise<FichaMetodologica> {
    const ficha = await this.fichaRepo.findOne({
      where: { id },
      relations: ['fichaFuentes', 'fichaFuentes.fuente'],
    });
    if (!ficha)
      throw new NotFoundException(`Ficha metodológica ${id} no encontrada`);
    return ficha;
  }

  async create(dto: CreateFichaDto): Promise<FichaMetodologica> {
    const saved = await this.fichaRepo.save(this.fichaRepo.create(dto));
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateFichaDto): Promise<FichaMetodologica> {
    await this.findOne(id);
    await this.fichaRepo.update(id, dto);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    const enUso = await this.filtroRepo.count({
      where: { fichaMetodologicaId: id },
    });
    if (enUso)
      throw new BadRequestException(
        `La ficha está asociada a ${enUso} filtros`,
      );
    await this.fichaRepo.softDelete(id);
  }
}
