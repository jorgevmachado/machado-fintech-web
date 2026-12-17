import { ServiceValidationError } from '@/src/shared/services';

/**
 * Validações dos bodies de persist que os três submódulos de escrita compartilham.
 *
 * O `BaseApiService` só oferece `requiredString`/`optionalString`; número e
 * recurso aninhado (`{ id }`) eram reimplementados em cada service. Ficam aqui —
 * não em `mappers/` — porque são regra de entrada, não conversão.
 */

export function requiredNumber(body: Record<string, unknown>, field: string): number {
  const value = body[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ServiceValidationError(`${field} must be a finite number.`);
  }
  return value;
}

export function optionalNumber(
  body: Record<string, unknown>,
  field: string,
): number | undefined {
  const value = body[field];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ServiceValidationError(`${field} must be a finite number.`);
  }
  return value;
}

/** `{ id }` obrigatório — o `account` que todo body de transação carrega. */
export function requiredNestedId(value: unknown, field: string): string {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ServiceValidationError(`${field} must be an object.`);
  }
  const id = (value as Record<string, unknown>)['id'];
  if (typeof id !== 'string' || !id.trim()) {
    throw new ServiceValidationError(`${field}.id must be a non-empty string.`);
  }
  return id;
}

/** `{ id }` opcional: o form manda o objeto aninhado e o backend só aceita o id. */
export function optionalNestedId(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ServiceValidationError(`${field} must be an object.`);
  }
  const id = (value as Record<string, unknown>)['id'];
  if (typeof id !== 'string' || !id.trim()) {
    throw new ServiceValidationError(`${field}.id must be a non-empty string.`);
  }
  return id;
}