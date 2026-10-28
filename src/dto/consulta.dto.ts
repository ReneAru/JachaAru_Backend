import {
  IsNotEmpty,
  IsString,
  IsDateString,
  IsOptional,
  IsInt,
  IsEnum,
  IsNumber,
  Min,
  MaxLength,
  IsUrl,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EstadoConsulta } from '../entities/consulta-estado';

// El solicitante siempre es el usuario del token: ningún DTO acepta usuarioId.

export class CreateConsultaRapidaDto {
  @Type(() => Number)
  @IsInt()
  filtroId: number;
}

export class CreateConsultaFiltroDto {
  @Type(() => Number)
  @IsInt()
  filtroId: number;

  /** Opcional: si se omite, se asigna al investigador del área con menos carga. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  investigadorId?: number;

  /** Fecha límite deseada por el solicitante. */
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class CreateConsultaComplejaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  consulta: string;

  /** Área temática; permite asignar automáticamente un investigador. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  categoriaId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  investigadorId?: number;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

/** Cambios que puede hacer el investigador asignado o un administrador. */
export class UpdateConsultaDto {
  @IsOptional()
  @IsEnum(EstadoConsulta)
  estado?: EstadoConsulta;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  /** Solo administrador. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  investigadorId?: number;
}

export class CreateRespuestaDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costo: number;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  documento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  detalle?: string;
}
