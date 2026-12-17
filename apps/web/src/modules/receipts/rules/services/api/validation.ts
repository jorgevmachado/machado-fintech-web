import { ServiceValidationError } from '@/src/shared/services';

import { ReceiptFieldNamesMap } from '../../enum';

import type {
  ReceiptFieldRulePersistApiData,
  ReceiptRulesIdentificationRulePersistApiData,
} from './types';
import type { TReceiptFieldName } from '../../enum';

/**
 * Validação dos bodies de persist do agregado de regras.
 *
 * É regra de entrada, não conversão: por isso mora aqui e não em `mappers/`.
 * A compatibilidade entre campo, parser e normalização é regra de negócio do
 * backend — aqui só validamos a forma, para o 422 da API continuar sendo a
 * fonte da verdade.
 */

const MAX_RULES = 100;
const MAX_PATTERN_LENGTH = 2000;
const MAX_PATTERNS = 20;
const MAX_MAPPINGS = 20;
const MAX_TEXT_LENGTH = 200;

const FIELD_NAMES = new Set<string>(Object.values(ReceiptFieldNamesMap));

const PARSERS = new Set([
  'text',
  'decimal_br',
  'date_numeric_br',
  'date_month_name_pt_br',
]);

const NORMALIZATIONS = new Set(['strip', 'remove_whitespace', 'ocr_day']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireBoolean(body: Record<string, unknown>, field: string): boolean {
  const value = body[field];
  if (typeof value !== 'boolean') {
    throw new ServiceValidationError(`${field} must be a boolean.`);
  }
  return value;
}

function requireTrimmedString(
  value: unknown,
  field: string,
  maxLength: number,
): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ServiceValidationError(`${field} must be a non-empty string.`);
  }
  if (value.length > maxLength) {
    throw new ServiceValidationError(
      `${field} must be at most ${maxLength} characters.`,
    );
  }
  return value;
}

/** `id` só é aceito no PUT; no POST ele sugeriria editar uma regra inexistente. */
function parseRuleId(value: unknown, field: string, allowId: boolean): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!allowId) {
    throw new ServiceValidationError(
      `${field}.id is not accepted when creating a profile.`,
    );
  }
  if (typeof value !== 'string' || !value.trim()) {
    throw new ServiceValidationError(`${field}.id must be a non-empty string.`);
  }
  return value;
}

/**
 * `identification_rules` é uma coleção reconciliada no PUT: item com `id` atualiza,
 * sem `id` cria, e o que existe no banco mas não vier no array é apagado.
 */
export function parseIdentificationRules(
  value: unknown,
  options: { allowId: boolean },
): ReceiptRulesIdentificationRulePersistApiData[] {
  if (!Array.isArray(value)) {
    throw new ServiceValidationError('identification_rules must be an array.');
  }
  if (value.length > MAX_RULES) {
    throw new ServiceValidationError(
      `identification_rules must contain at most ${MAX_RULES} items.`,
    );
  }

  return value.map((item, index) => {
    const field = `identification_rules[${index}]`;
    if (!isRecord(item)) {
      throw new ServiceValidationError(`${field} must be an object.`);
    }

    const id = parseRuleId(item['id'], field, options.allowId);
    const pattern = requireTrimmedString(
      item['pattern'],
      `${field}.pattern`,
      MAX_PATTERN_LENGTH,
    );

    const weight = item['weight'];
    if (typeof weight !== 'number' || !Number.isInteger(weight) || weight <= 0) {
      throw new ServiceValidationError(`${field}.weight must be a positive integer.`);
    }

    const isActive = item['is_active'];
    if (typeof isActive !== 'boolean') {
      throw new ServiceValidationError(`${field}.is_active must be a boolean.`);
    }

    return {
      ...(id === undefined ? {} : { id }),
      pattern,
      weight,
      is_active: isActive,
    };
  });
}

function parseMappings(value: unknown, field: string): Array<Record<string, string>> {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new ServiceValidationError(`${field} must be an array.`);
  }
  if (value.length > MAX_MAPPINGS) {
    throw new ServiceValidationError(
      `${field} must contain at most ${MAX_MAPPINGS} items.`,
    );
  }

  return value.map((item, index) => {
    const itemField = `${field}[${index}]`;
    if (!isRecord(item)) {
      throw new ServiceValidationError(`${itemField} must be an object.`);
    }
    return {
      contains: requireTrimmedString(item['contains'], `${itemField}.contains`, MAX_TEXT_LENGTH),
      value: requireTrimmedString(item['value'], `${itemField}.value`, MAX_TEXT_LENGTH),
    };
  });
}

/** Espelha `ReceiptFieldConfiguration` de `rules/configuration/schema.py`. */
function parseRegexConfiguration(
  value: Record<string, unknown>,
  field: string,
): Record<string, unknown> {
  const patterns = value['patterns'];
  if (!Array.isArray(patterns) || patterns.length === 0) {
    throw new ServiceValidationError(`${field}.patterns must be a non-empty array.`);
  }
  if (patterns.length > MAX_PATTERNS) {
    throw new ServiceValidationError(
      `${field}.patterns must contain at most ${MAX_PATTERNS} items.`,
    );
  }
  const parsedPatterns = patterns.map((pattern, index) =>
    requireTrimmedString(pattern, `${field}.patterns[${index}]`, MAX_PATTERN_LENGTH),
  );

  const parser = value['parser'];
  if (typeof parser !== 'string' || !PARSERS.has(parser)) {
    throw new ServiceValidationError(
      `${field}.parser must be one of ${[...PARSERS].join(', ')}.`,
    );
  }

  const normalization = value['normalization'] ?? 'strip';
  if (typeof normalization !== 'string' || !NORMALIZATIONS.has(normalization)) {
    throw new ServiceValidationError(
      `${field}.normalization must be one of ${[...NORMALIZATIONS].join(', ')}.`,
    );
  }

  const fallback = value['fallback_field'] ?? null;
  if (fallback !== null && fallback !== 'payer' && fallback !== 'paid_amount') {
    throw new ServiceValidationError(
      `${field}.fallback_field must be null, payer or paid_amount.`,
    );
  }

  return {
    strategy: 'regex',
    patterns: parsedPatterns,
    parser,
    normalization,
    fallback_field: fallback,
  };
}

/** A configuração é uma union discriminada por `strategy`. */
function parseConfiguration(value: unknown, field: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new ServiceValidationError(`${field} must be an object.`);
  }

  switch (value['strategy']) {
    case 'regex':
      return parseRegexConfiguration(value, field);
    case 'constant':
      return {
        strategy: 'constant',
        value: requireTrimmedString(value['value'], `${field}.value`, MAX_TEXT_LENGTH),
      };
    case 'not_found':
      return { strategy: 'not_found' };
    case 'source': {
      const extraction = value['extraction'];
      if (extraction !== undefined && extraction !== null && !isRecord(extraction)) {
        throw new ServiceValidationError(
          `${field}.extraction must be an object or null.`,
        );
      }
      return {
        strategy: 'source',
        identified_value: requireTrimmedString(
          value['identified_value'],
          `${field}.identified_value`,
          MAX_TEXT_LENGTH,
        ),
        matches: parseMappings(value['matches'], `${field}.matches`),
        extraction:
          extraction === undefined || extraction === null
            ? null
            : parseRegexConfiguration(extraction, `${field}.extraction`),
        mappings: parseMappings(value['mappings'], `${field}.mappings`),
      };
    }
    default:
      throw new ServiceValidationError(
        `${field}.strategy must be one of regex, constant, not_found, source.`,
      );
  }
}

/**
 * `field_rules` também é coleção reconciliada. Ausente no body = preservado;
 * por isso o retorno é `undefined` e não `[]` — `[]` apagaria todas.
 */
export function parseFieldRules(
  value: unknown,
  options: { allowId: boolean } = { allowId: true },
): ReceiptFieldRulePersistApiData[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new ServiceValidationError('field_rules must be an array.');
  }
  if (value.length > MAX_RULES) {
    throw new ServiceValidationError(
      `field_rules must contain at most ${MAX_RULES} items.`,
    );
  }

  const seen = new Set<string>();

  return value.map((item, index) => {
    const field = `field_rules[${index}]`;
    if (!isRecord(item)) {
      throw new ServiceValidationError(`${field} must be an object.`);
    }

    const id = parseRuleId(item['id'], field, options.allowId);

    const fieldName = item['field_name'];
    if (typeof fieldName !== 'string' || !FIELD_NAMES.has(fieldName)) {
      throw new ServiceValidationError(`${field}.field_name is not a receipt field.`);
    }
    if (seen.has(fieldName)) {
      throw new ServiceValidationError(
        `field_rules must not repeat the field ${fieldName}.`,
      );
    }
    seen.add(fieldName);

    const isActive = item['is_active'];
    if (typeof isActive !== 'boolean') {
      throw new ServiceValidationError(`${field}.is_active must be a boolean.`);
    }

    return {
      ...(id === undefined ? {} : { id }),
      field_name: fieldName as TReceiptFieldName,
      configuration: parseConfiguration(
        item['configuration'],
        `${field}.configuration`,
      ) as ReceiptFieldRulePersistApiData['configuration'],
      is_active: isActive,
    };
  });
}

export function requireInstitutionId(body: Record<string, unknown>): string {
  const value = body['institution_id'];
  if (typeof value !== 'string' || !value.trim()) {
    throw new ServiceValidationError('institution_id must be a non-empty string.');
  }
  return value;
}

export function requireIsActive(body: Record<string, unknown>): boolean {
  return requireBoolean(body, 'is_active');
}
