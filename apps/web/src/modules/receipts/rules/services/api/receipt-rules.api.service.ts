import { HttpClient, Result } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { ReceiptRules } from '../../schemas';
import { receiptRulesApiDataToDomain } from './converter';
import {
  parseFieldRules,
  parseIdentificationRules,
  requireInstitutionId,
  requireIsActive,
} from './validation';

import type {
  ReceiptRulesApiData,
  ReceiptRulesFilterApiData,
  ReceiptRulesPersistApiData,
} from './types';
import type { TReceiptRulesSeedResult } from '../../schemas';

export class ReceiptRulesApiService extends BaseApiService<
  ReceiptRulesApiData,
  ReceiptRules,
  ReceiptRulesPersistApiData
> {
  constructor() {
    super('receipts/rules');
  }

  protected readonly filterFields: ReadonlyArray<string> = [
    'name',
    'institution_id',
    'is_active',
    'scope',
  ];

  protected toData(data: ReceiptRulesApiData): ReceiptRules {
    return receiptRulesApiDataToDomain(data);
  }

  protected toFilterApiData(params: Record<string, string>): ReceiptRulesFilterApiData {
    const name = this.getFilterField(params, 'name');
    const institution_id = this.getFilterField(params, 'institution_id');
    const isActive = this.getFilterField(params, 'is_active');
    const scope = this.getFilterField(params, 'scope');

    if (isActive !== undefined && isActive !== 'true' && isActive !== 'false') {
      throw new ServiceValidationError('is_active must be true or false.');
    }
    if (scope !== undefined && scope !== 'system' && scope !== 'private') {
      throw new ServiceValidationError('scope must be system or private.');
    }

    return {
      ...this.getBaseFilters(params),
      ...(name ? { name } : {}),
      ...(institution_id ? { institution_id } : {}),
      ...(isActive ? { is_active: isActive as ReceiptRulesFilterApiData['is_active'] } : {}),
      ...(scope ? { scope: scope as ReceiptRulesFilterApiData['scope'] } : {}),
    };
  }

  /**
   * O body muda de forma conforme o verbo: `id` presente significa PUT.
   *
   * - criação exige `institution_id` e recusa `id` dentro das coleções;
   * - edição proíbe `institution_id` (o backend usa `extra="forbid"` → 422) e
   *   aceita `id` nas coleções para reconciliar.
   */
  protected toPersistApiData(body: Record<string, unknown>): ReceiptRulesPersistApiData {
    const isUpdate = typeof body['id'] === 'string' && body['id'].trim() !== '';

    if (isUpdate) {
      if (body['institution_id'] !== undefined) {
        throw new ServiceValidationError(
          'institution_id is not editable; delete the profile and create a new one.',
        );
      }
    }

    const name = this.requiredString(body, 'name');
    const is_active = requireIsActive(body);
    const identification_rules = parseIdentificationRules(
      body['identification_rules'],
      { allowId: isUpdate },
    );
    const field_rules = parseFieldRules(body['field_rules'], { allowId: isUpdate });

    if (isUpdate) {
      return {
        name,
        is_active,
        identification_rules,
        ...(field_rules === undefined ? {} : { field_rules }),
      };
    }

    return {
      name,
      institution_id: requireInstitutionId(body),
      is_active,
      identification_rules,
      ...(field_rules === undefined ? {} : { field_rules }),
    };
  }

  /** Carrega os perfis padrão (`Default`, Nubank, Itaú, Caixa) para o usuário logado. */
  public async seed(token: string): Promise<Result<TReceiptRulesSeedResult>> {
    return HttpClient.post<TReceiptRulesSeedResult>({
      path: `/${this.path}/seed`,
      baseUrl: this.baseUrl,
      config: { token, body: {} },
    });
  }
}

export const receiptRulesApiService = new ReceiptRulesApiService();
