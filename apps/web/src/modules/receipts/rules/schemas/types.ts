import type { TBaseFilter } from '@fintech/ui';

import type {
  TReceiptFieldName,
  TReceiptNormalization,
  TReceiptParser,
} from '../enum';

export type TReceiptRuleScope = 'system' | 'private';

/** Regra de identificação: casa um regex no texto do recibo e soma `weight`. */
export type TReceiptIdentificationRule = {
  /** Ausente = cria uma nova regra; presente = atualiza a existente. */
  id?: string;
  pattern: string;
  weight: number;
  is_active: boolean;
};

export type TReceiptTextMapping = {
  contains: string;
  value: string;
};

/** Configuração de regex: a única que aceita `patterns`, `parser` e `normalization`. */
export type TReceiptRegexConfiguration = {
  strategy: 'regex';
  patterns: string[];
  parser: TReceiptParser;
  normalization: TReceiptNormalization;
  /** Só para `effective_payer` (payer) e `document_amount` (paid_amount). */
  fallback_field: 'payer' | 'paid_amount' | null;
};

export type TReceiptConstantConfiguration = {
  strategy: 'constant';
  value: string;
};

export type TReceiptNotFoundConfiguration = {
  strategy: 'not_found';
};

/** `source`: valor fixo quando identificado, com extração opcional e mapeamentos. */
export type TReceiptSourceConfiguration = {
  strategy: 'source';
  identified_value: string;
  matches: TReceiptTextMapping[];
  /** Só texto puro (`parser: 'text'`, `strip`, sem fallback). */
  extraction: TReceiptRegexConfiguration | null;
  mappings: TReceiptTextMapping[];
};

export type TReceiptFieldRuleConfiguration =
  | TReceiptRegexConfiguration
  | TReceiptConstantConfiguration
  | TReceiptNotFoundConfiguration
  | TReceiptSourceConfiguration;

/** `field_rules` são editáveis: cada item é reconciliado por `id` no PUT. */
export type TReceiptFieldRule = {
  /** Ausente = cria uma nova regra; presente = atualiza a existente. */
  id?: string;
  field_name: TReceiptFieldName;
  configuration: TReceiptFieldRuleConfiguration;
  is_active: boolean;
};

/** Item como o domínio o expõe: sempre tem `id` e datas. */
export type TReceiptFieldRuleSummary = TReceiptFieldRule & {
  id: string;
  created_at: Date;
  updated_at?: Date;
};

export type TReceiptRules = {
  id: string;
  name: string;
  institution_id: string | null;
  institution_code: string | null;
  scope: TReceiptRuleScope;
  is_active: boolean;
  identification_rules: TReceiptIdentificationRule[];
  field_rules: TReceiptFieldRuleSummary[];
  created_at: Date;
  updated_at?: Date;
};

export type TReceiptRulesFilter = TBaseFilter & {
  name?: string;
  institution_id?: string;
  is_active?: string;
  scope?: TReceiptRuleScope;
};

/**
 * Payload de criação/edição do perfil.
 *
 * `institution_id` é obrigatório na criação e proibido na edição (o backend usa
 * `extra="forbid"` e responde 422); fica opcional no tipo e a regra vive no
 * `toPersistApiData` do `services/api`.
 *
 * `field_rules` é opcional e só existe para o fluxo de `persistFieldRules`: o formulário do
 * perfil nunca preenche a chave, e no PUT a chave ausente preserva as regras existentes
 * (`exclude_unset`). Enviar `field_rules: []` apagaria todas.
 */
export type TReceiptRulesPersist = {
  id?: string;
  name: string;
  institution_id?: string | null;
  is_active: boolean;
  identification_rules: TReceiptIdentificationRule[];
  field_rules?: TReceiptFieldRule[];
};

export type TReceiptRulesSeedResult = {
  created: number;
  skipped: number;
};
