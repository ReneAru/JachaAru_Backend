import {
  IsEmail,
  IsEnum,
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
} from 'class-validator';
import { Rol } from '../entities/usuario.entity';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  nombres?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  apellidos?: string;

  @IsOptional()
  @IsEmail()
  mail?: string;
}

/** Solo el administrador puede cambiar el rol. */
export class AdminUpdateUserDto extends UpdateUserDto {
  @IsOptional()
  @IsEnum(Rol)
  rol?: Rol;
}

export class ChangePasswordDto {
  @IsString()
  actual: string;

  @IsString()
  @MinLength(8)
  nueva: string;
}

export class UserResponseDto {
  id: number;
  nombres: string;
  apellidos: string;
  mail: string;
  rol: Rol;
  telegramId?: string;
  createdAt: Date;
  updatedAt: Date;
}
