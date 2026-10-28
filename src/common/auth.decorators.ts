import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { Rol } from '../entities/usuario.entity';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Marca una ruta como accesible sin token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Restringe una ruta a los roles indicados. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthUser {
  id: number;
  mail: string;
  rol: Rol;
  investigadorId: number | null;
}

/** Usuario autenticado, tomado del token JWT. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
