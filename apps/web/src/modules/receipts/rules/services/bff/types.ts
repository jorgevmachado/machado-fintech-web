import type { TBaseFilter } from '@fintech/ui';

import type {
  TReceiptFieldRule,
  TReceiptIdentificationRule,
  TReceiptRuleScope,
} from '../../schemas';

/** Filtros que a rota `/api/receipts/rules` repassa ao backend. */
export type TReceiptRulesBffFilter = TBaseFilter & {
  name?: string;
  institution_id?: string;
  is_active?: 'true' | 'false';
  scope?: TReceiptRuleScope;
};

/**
 * Payload de criação/edição do perfil.
 *
 * `institution_id` é obrigatório na criação e proibido na edição; a regra vive no
 * `toPersist` do service. `field_rules` só é enviada por `persistFieldRules`.
 */
export type TReceiptRulesBffPersist = {
  id?: string;
  name: string;
  institution_id?: string | null;
  is_active: boolean;
  identification_rules: TReceiptIdentificationRule[];
  field_rules?: TReceiptFieldRule[];
};
