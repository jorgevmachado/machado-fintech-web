import { Schema } from '@/src/shared/schema';

import type {
  TReceiptFieldRuleSummary,
  TReceiptIdentificationRule,
  TReceiptRuleScope,
  TReceiptRules,
} from './types';

/**
 * Perfil de regras de interpretação de recibo.
 *
 * O agregado carrega duas coleções reconciliadas no PUT: `identification_rules`
 * (quais regex identificam a instituição) e `field_rules` (como extrair cada
 * campo). `field_rules` tem formulário próprio — ver `services/api`.
 */
export class ReceiptRules extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly institution_id: string | null;
  public readonly institution_code: string | null;
  public readonly scope: TReceiptRuleScope;
  public readonly is_active: boolean;
  public readonly identification_rules: TReceiptIdentificationRule[];
  public readonly field_rules: TReceiptFieldRuleSummary[];
  public readonly created_at: Date;
  public readonly updated_at?: Date;

  private constructor(props: TReceiptRules) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.institution_id = props.institution_id;
    this.institution_code = props.institution_code;
    this.scope = props.scope;
    this.is_active = props.is_active;
    this.identification_rules = props.identification_rules;
    this.field_rules = props.field_rules;
    this.created_at = props.created_at;
    this.updated_at = props.updated_at;
  }

  /** Perfis de sistema (`Default`) não aceitam edição nem exclusão: a API responde 403. */
  public get isReadOnly(): boolean {
    return this.scope === 'system';
  }

  public static tryCreate(props: TReceiptRules): ReceiptRules {
    Schema.validateDefaultSchemaDate({
      alias: 'receipt rules',
      data: { createdAt: props.created_at, updatedAt: props.updated_at },
    });

    props.field_rules.forEach((rule) => {
      Schema.validateDefaultSchemaDate({
        alias: `receipt field rule ${rule.field_name}`,
        data: { createdAt: rule.created_at, updatedAt: rule.updated_at },
      });
    });

    return new ReceiptRules(props);
  }

  public static toInterface(rules: ReceiptRules): TReceiptRules {
    return {
      id: rules.id,
      name: rules.name,
      institution_id: rules.institution_id,
      institution_code: rules.institution_code,
      scope: rules.scope,
      is_active: rules.is_active,
      identification_rules: rules.identification_rules,
      field_rules: rules.field_rules,
      created_at: rules.created_at,
      updated_at: rules.updated_at,
    };
  }
}
