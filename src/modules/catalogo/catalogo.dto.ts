import { IsInt, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class OpcionesQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() categoriaId?: number;
  @IsOptional() @Type(() => Number) @IsInt() temaId?: number;
  @IsOptional() @Type(() => Number) @IsInt() indicadorId?: number;
  @IsOptional() @Type(() => Number) @IsInt() tipoDesegregacionId?: number;
  @IsOptional() @Type(() => Number) @IsInt() desegregacionId?: number;
  @IsOptional() @Type(() => Number) @IsInt() yearId?: number;
}

export class SerieQueryDto {
  @Type(() => Number) @IsInt() indicadorId: number;
  @Type(() => Number) @IsInt() desegregacionId: number;
}
