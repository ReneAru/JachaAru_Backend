/**
 * Valida las variables de entorno al arrancar: la aplicación no inicia
 * con configuración insegura o incompleta.
 */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];
  const secret = config.JWT_SECRET;

  if (
    typeof secret !== 'string' ||
    secret.length < 32 ||
    secret === 'your_jwt_secret_here'
  ) {
    errors.push(
      'JWT_SECRET debe definirse con al menos 32 caracteres aleatorios',
    );
  }
  for (const key of ['DB_HOST', 'DB_USERNAME', 'DB_PASSWORD', 'DB_NAME']) {
    if (!config[key]) errors.push(`${key} es obligatorio`);
  }
  if (errors.length) {
    throw new Error(`Configuración inválida:\n- ${errors.join('\n- ')}`);
  }
  return config;
}
