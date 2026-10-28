import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class CreateFuenteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  fuente: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nombreCompleto?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  url?: string;
}

export class UpdateFuenteDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  fuente?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nombreCompleto?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  url?: string;
}
