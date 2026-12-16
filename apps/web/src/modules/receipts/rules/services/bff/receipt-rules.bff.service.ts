import { HttpClient, Result } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { ReceiptRules } from '../../schemas';
import { reviveDateTime, reviveRequiredDateTime } from '../../../shared/revive';

import type {
  TReceiptRulesBffFilter,
  TReceiptRulesBffPersist,
} from './types';
import type { TReceiptFieldRule, TReceiptRulesSeedResult } from '../../schemas';

/**
 * A rota devolve o domínio serializado: só as datas precisam ser reidratadas.
 * Passa por `tryCreate` para voltar a ser a classe, não um objeto literal.
 */
function reviveReceiptRules(rules: ReceiptRules): ReceiptRules {
  return ReceiptRules.tryCreate({
    ...rules,
    created_at: reviveRequiredDateTime(rules.created_at),
    updated_at: reviveDateTime(rules.updated_at),
    field_rules: rules.field_rules.map((rule) => ({
      ...rule,
      created_at: reviveRequiredDateTime(rule.created_at),
      updated_at: reviveDateTime(rule.updated_at),
    })),
  });
}

export class ReceiptRulesBffService extends BaseBffService<
  ReceiptRules,
  TReceiptRulesBffPersist,
  TReceiptRulesBffFilter
> {
  constructor() {
    super('receipts/rules');
  }

  protected toData(data: ReceiptRules): ReceiptRules {
    return reviveReceiptRules(data);
  }

  protected toFilter(filters?: TReceiptRulesBffFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }

    return {
      ...(filters.page ? { page: filters.page } : {}),
      ...(filters.limit ? { limit: filters.limit } : {}),
      ...(filters.order_by ? { order_by: filters.order_by } : {}),
      ...(filters.clean_cache ? { clean_cache: filters.clean_cache } : {}),
      ...(filters.with_deleted ? { with_deleted: filters.with_deleted } : {}),
      ...(filters.name ? { name: filters.name } : {}),
      ...(filters.institution_id ? { institution_id: filters.institution_id } : {}),
      ...(filters.is_active ? { is_active: filters.is_active } : {}),
      ...(filters.scope ? { scope: filters.scope } : {}),
    };
  }

  /**
   * `identification_rules` e `field_rules` são reconciliadas por `id`: o `id` só vai
   * quando existe (o backend rejeita `id: null`) e `field_rules` só vai quando o
   * chamador a define — no PUT, a chave ausente preserva as regras existentes.
   */
  protected toPersist(data: TReceiptRulesBffPersist): Record<string, unknown> {
    const identification_rules = data.identification_rules.map((rule) => ({
      ...(rule.id ? { id: rule.id } : {}),
      pattern: rule.pattern.trim(),
      weight: rule.weight,
      is_active: rule.is_active,
    }));

    const field_rules = data.field_rules?.map((rule) => ({
      ...(rule.id ? { id: rule.id } : {}),
      field_name: rule.field_name,
      configuration: rule.configuration,
      is_active: rule.is_active,
    }));

    if (data.id) {
      return {
        name: data.name,
        is_active: data.is_active,
        identification_rules,
        ...(field_rules === undefined ? {} : { field_rules }),
      };
    }

    return {
      name: data.name,
      institution_id: data.institution_id,
      is_active: data.is_active,
      identification_rules,
    };
  }

  /**
   * Persiste a coleção completa de `field_rules` de um perfil.
   *
   * É reconciliação, então o array enviado vira o conjunto vivo: quem chama precisa
   * mandar todas as regras que devem sobreviver. Por isso recebe o perfil inteiro e
   * substitui só `field_rules` no body, mantendo nome/`is_active`/`identification_rules`.
   */
  public async persistFieldRules(
    profile: ReceiptRules,
    fieldRules: TReceiptFieldRule[],
  ): Promise<Result<{ message: string }>> {
    // `id` precisa ir no payload: é o que faz `toPersist` escolher o branch de
    // atualização — sem ele o body sai como criação e `field_rules` é descartado.
    return this.update(profile.id, {
      id: profile.id,
      name: profile.name,
      is_active: profile.is_active,
      identification_rules: profile.identification_rules,
      field_rules: fieldRules,
    });
  }

  /** Carrega os perfis padrão na conta do usuário logado. */
  public async seed(): Promise<Result<TReceiptRulesSeedResult>> {
    return HttpClient.post<TReceiptRulesSeedResult>({
      path: `/${this.path}/seed`,
      baseUrl: this.baseUrl,
      config: { body: {} },
    });
  }
}

export const receiptRulesBffService = new ReceiptRulesBffService();
