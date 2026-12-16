import { DateVO } from '@fintech/shared';

import { ReceiptRules } from '../../schemas';

import type { ReceiptFieldRuleApiData, ReceiptRulesApiData } from './types';
import type { TReceiptFieldRuleSummary } from '../../schemas';

const CONTEXT = 'receipt rules';

/** Data/hora ISO → `Date`, lançando com o campo no erro quando o formato é inválido. */
function toDateTime(value: string | null | undefined, field: string): Date {
  if (value == null) {
    throw new Error(`Invalid ${CONTEXT} ${field}: ${value}`);
  }

  const date = DateVO.format.dateTimeStringToDate(value);
  if (!date) {
    throw new Error(`Invalid ${CONTEXT} ${field}: ${value}`);
  }

  return date;
}

function toOptionalDateTime(
  value: string | null | undefined,
  field: string,
): Date | undefined {
  return value == null ? undefined : toDateTime(value, field);
}

function toFieldRule(rule: ReceiptFieldRuleApiData): TReceiptFieldRuleSummary {
  return {
    id: rule.id,
    field_name: rule.field_name,
    configuration: rule.configuration,
    is_active: rule.is_active,
    created_at: toDateTime(rule.created_at, 'field_rules.created_at'),
    updated_at: toOptionalDateTime(rule.updated_at, 'field_rules.updated_at'),
  };
}

/** ApiData → domínio. Exportado porque a rota devolve o domínio serializado. */
export function receiptRulesApiDataToDomain(data: ReceiptRulesApiData): ReceiptRules {
  return ReceiptRules.tryCreate({
    id: data.id,
    name: data.name,
    institution_id: data.institution_id,
    institution_code: data.institution_code,
    scope: data.scope,
    is_active: data.is_active,
    identification_rules: data.identification_rules.map((rule) => ({
      id: rule.id,
      pattern: rule.pattern,
      weight: rule.weight,
      is_active: rule.is_active,
    })),
    field_rules: data.field_rules.map(toFieldRule),
    created_at: toDateTime(data.created_at, 'created_at'),
    updated_at: toOptionalDateTime(data.updated_at, 'updated_at'),
  });
}
