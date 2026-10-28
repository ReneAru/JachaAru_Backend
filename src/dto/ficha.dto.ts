import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateFichaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  metodologia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  fuente_datos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  periodicidad?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  version?: number;
}

export class UpdateFichaDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  titulo?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  metodologia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  fuente_datos?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  periodicidad?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  version?: number;
}
