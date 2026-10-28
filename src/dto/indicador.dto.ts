import { IsString, IsOptional, MaxLength } from 'class-validator';

export class CreateIndicadorDto {
  @IsString()
  @MaxLength(150)
  indicador: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  codigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidad?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;
}

export class UpdateIndicadorDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  indicador?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  codigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidad?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;
}
