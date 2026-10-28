import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { Investigador } from '../../entities/investigador.entity';
import { InvestigadorArea } from '../../entities/investigador-area.entity';
import { Usuario, Rol } from '../../entities/usuario.entity';
import { ConsultaFiltro } from '../../entities/consulta-filtro.entity';
import { ConsultaCompleja } from '../../entities/consulta-compleja.entity';
import { EstadoConsulta } from '../../entities/consulta-estado';
import {
  CreateInvestigadorDto,
  UpdateInvestigadorDto,
} from '../../dto/investigador.dto';

/** Perfil visible para cualquier visitante: sin correo ni Telegram. */
export interface InvestigadorPublico {
  id: number;
  nombre: string;
  apellido: string;
  especialidad: string | null;
  biografia: string | null;
  linkedin: string | null;
  areas: { id: number; nombre: string }[];
}

@Injectable()
export class InvestigadoresService {
  constructor(
    @InjectRepository(Investigador)
    private investigadorRepository: Repository<Investigador>,
    private dataSource: DataSource,
  ) {}

  async findAllPublic(): Promise<InvestigadorPublico[]> {
    const list = await this.investigadorRepository.find({
      relations: ['investigadorAreas', 'investigadorAreas.categoria'],
      order: { apellido: 'ASC', nombre: 'ASC' },
    });
    return list.map((i) => this.toPublic(i));
  }

  async findOnePublic(id: number): Promise<InvestigadorPublico> {
    return this.toPublic(await this.findOne(id));
  }

  async findOne(id: number): Promise<Investigador> {
    const investigador = await this.investigadorRepository.findOne({
      where: { id },
      relations: ['investigadorAreas', 'investigadorAreas.categoria'],
    });
    if (!investigador) {
      throw new NotFoundException(`Investigador ${id} no encontrado`);
    }
    return investigador;
  }

  async findConsultas(id: number) {
    await this.findOne(id);
    const [consultasFiltros, consultasComplejas] = await Promise.all([
      this.dataSource.getRepository(ConsultaFiltro).find({
        where: { investigadorId: id },
        relations: ['usuario', 'filtro', 'filtro.indicador'],
        order: { id: 'DESC' },
      }),
      this.dataSource.getRepository(ConsultaCompleja).find({
        where: { investigadorId: id },
        relations: ['usuario'],
        order: { id: 'DESC' },
      }),
    ]);
    return { consultasFiltros, consultasComplejas };
  }

  create(dto: CreateInvestigadorDto): Promise<Investigador> {
    return this.dataSource
      .transaction(async (em) => {
        const { categoriaIds, ...data } = dto;
        await this.assertCorreoLibre(em, data.correo);
        if (data.usuarioId) await this.vincularUsuario(em, data.usuarioId);
        const saved = await em.save(em.create(Investigador, data));
        if (categoriaIds) await this.setAreas(em, saved.id, categoriaIds);
        return saved;
      })
      .then((saved) => this.findOne(saved.id));
  }

  update(id: number, dto: UpdateInvestigadorDto): Promise<Investigador> {
    return this.dataSource
      .transaction(async (em) => {
        const actual = await em.findOne(Investigador, { where: { id } });
        if (!actual)
          throw new NotFoundException(`Investigador ${id} no encontrado`);
        const { categoriaIds, ...data } = dto;
        if (data.correo && data.correo !== actual.correo)
          await this.assertCorreoLibre(em, data.correo, id);
        if (data.usuarioId && data.usuarioId !== actual.usuarioId)
          await this.vincularUsuario(em, data.usuarioId);
        if (Object.keys(data).length) await em.update(Investigador, id, data);
        if (categoriaIds !== undefined)
          await this.setAreas(em, id, categoriaIds);
      })
      .then(() => this.findOne(id));
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    const abiertas = {
      investigadorId: id,
      estado: In([EstadoConsulta.PENDIENTE, EstadoConsulta.EN_PROCESO]),
    };
    const pendientes =
      (await this.dataSource
        .getRepository(ConsultaFiltro)
        .count({ where: abiertas })) +
      (await this.dataSource
        .getRepository(ConsultaCompleja)
        .count({ where: abiertas }));
    if (pendientes > 0) {
      throw new BadRequestException(
        `El investigador tiene ${pendientes} consultas abiertas; reasígnelas primero`,
      );
    }
    await this.dataSource.transaction(async (em) => {
      await em.delete(InvestigadorArea, { investigadorId: id });
      await em.softDelete(Investigador, id);
    });
  }

  private toPublic(i: Investigador): InvestigadorPublico {
    return {
      id: i.id,
      nombre: i.nombre,
      apellido: i.apellido,
      especialidad: i.especialidad ?? null,
      biografia: i.biografia ?? null,
      linkedin: i.linkedin ?? null,
      areas: (i.investigadorAreas ?? [])
        .filter((a) => a.categoria)
        .map((a) => ({ id: a.categoria.id, nombre: a.categoria.categoria })),
    };
  }

  private async assertCorreoLibre(
    em: EntityManager,
    correo: string,
    exceptId?: number,
  ) {
    const where = exceptId ? { correo, id: Not(exceptId) } : { correo };
    if (await em.exists(Investigador, { where, withDeleted: true })) {
      throw new ConflictException(
        `Ya existe un investigador con el correo ${correo}`,
      );
    }
  }

  private async vincularUsuario(em: EntityManager, usuarioId: number) {
    if (!(await em.exists(Usuario, { where: { id: usuarioId } }))) {
      throw new NotFoundException(`Usuario ${usuarioId} no encontrado`);
    }
    if (await em.exists(Investigador, { where: { usuarioId } })) {
      throw new ConflictException(
        'Ese usuario ya está vinculado a otro investigador',
      );
    }
    await em.update(
      Usuario,
      { id: usuarioId, rol: Rol.USUARIO },
      { rol: Rol.INVESTIGADOR },
    );
  }

  private async setAreas(
    em: EntityManager,
    investigadorId: number,
    categoriaIds: number[],
  ) {
    await em.delete(InvestigadorArea, { investigadorId });
    const unicas = [...new Set(categoriaIds)];
    if (unicas.length) {
      await em.insert(
        InvestigadorArea,
        unicas.map((categoriaId) => ({ investigadorId, categoriaId })),
      );
    }
  }
}
