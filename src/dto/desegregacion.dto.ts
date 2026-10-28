import { IsNotEmpty, IsString, IsNumber, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateTipoDesegregacionDto {
  @IsString()
  @IsNotEmpty()
  tipoDesg: string;
}

export class UpdateTipoDesegregacionDto {
  @IsOptional()
  @IsString()
  tipoDesg?: string;
}

export class CreateDesegregacionDto {
  @IsNumber()
  @IsNotEmpty()
  @Type(() => Number)
  tipoDesegregacionId: number;

  @IsString()
  @IsNotEmpty()
  desagregacion: string;
}

export class UpdateDesegregacionDto {
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  tipoDesegregacionId?: number;

  @IsOptional()
  @IsString()
  desagregacion?: string;
}
