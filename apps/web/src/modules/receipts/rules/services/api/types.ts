import type { TBaseFilter } from '@fintech/ui';

import type {
  TReceiptFieldRule,
  TReceiptFieldRuleSummary,
  TReceiptIdentificationRule,
  TReceiptRuleScope,
  TReceiptRules,
} from '../../schemas';

/** Regra de identificação como o backend devolve: sempre tem `id`. */
export type ReceiptRulesIdentificationRuleApiData = Omit<
  TReceiptIdentificationRule,
  'id'
> & { id: string };

/** Regra de identificação no body: `id` ausente cria, presente atualiza. */
export type ReceiptRulesIdentificationRulePersistApiData = Omit<
  TReceiptIdentificationRule,
  'id'
> & { id?: string };

/** Regra de campo como o backend devolve: `id` e datas obrigatórios. */
export type ReceiptFieldRuleApiData = Omit<TReceiptFieldRule, 'id'> & {
  id: string;
  created_at: string;
  updated_at?: string | null;
};

/** Regra de campo no body: `id` ausente cria, presente atualiza. */
export type ReceiptFieldRulePersistApiData = Omit<TReceiptFieldRule, 'id'> & {
  id?: string;
};

export type ReceiptRulesApiData = Omit<
  TReceiptRules,
  'created_at' | 'updated_at' | 'identification_rules' | 'field_rules'
> & {
  created_at: string;
  updated_at?: string | null;
  identification_rules: ReceiptRulesIdentificationRuleApiData[];
  field_rules: ReceiptFieldRuleApiData[];
};

export type ReceiptRulesFilterApiData = TBaseFilter & {
  name?: string;
  institution_id?: string;
  is_active?: 'true' | 'false';
  scope?: TReceiptRuleScope;
};

/**
 * Body de criação/edição do perfil.
 *
 * `institution_id` só existe na criação: o PUT da API usa `extra="forbid"` e
 * responde 422 se o campo aparecer. `field_rules` só vai quando o chamador a
 * define (`persistFieldRules`) — a chave ausente preserva as regras existentes.
 */
export type ReceiptRulesPersistApiData = {
  name: string;
  institution_id?: string;
  is_active: boolean;
  identification_rules: ReceiptRulesIdentificationRulePersistApiData[];
  field_rules?: ReceiptFieldRulePersistApiData[];
};

/** Domínio exposto para o `field_rules` — mantém o tipo do schema alinhado. */
export type ReceiptFieldRuleDomain = TReceiptFieldRuleSummary;
