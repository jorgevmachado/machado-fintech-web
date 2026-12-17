import { DateVO } from '@fintech/shared';

import { BaseApiService ,ServiceValidationError } from '@/src/shared/services';

import { Account } from '../../schemas';

import type {
  AccountApiData ,
  AccountFilterApiData ,
  AccountPersistApiData,
} from './types';

import { AccountTypesMap } from '../../enum';

export class AccountApiService extends BaseApiService<AccountApiData, Account, AccountPersistApiData>{
  constructor() {
    super('accounts');
  }
  protected toData(data: AccountApiData): Account {
    return Account.tryCreate({
      id: data.id,
      icon: data.icon,
      type: data.type,
      name: data.name,
      color: data.color,
      agency: data.agency,
      isActive: data.is_active,
      description: data.description,
      accountNumber: data.account_number,
      financialInstitution: data.financial_institution,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): AccountFilterApiData {
    const name = this.getFilterField(params, 'name');
    const agency = this.getFilterField(params, 'agency');
    const account_number = this.getFilterField(params, 'accountNumber');
    const financial_institution = this.getFilterField(params, 'financialInstitution');
    const is_active = this.getFilterField(params, 'isActive');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
      ...(agency ? { agency } : {}),
      ...(account_number ? { account_number } : {}),
      ...(financial_institution ? { financial_institution } : {}),
      ...(is_active ? { is_active: is_active === 'true' } : {}),
    }
  }

  /**
   * O corpo chega do `AccountBffService.toPersist`, que já traduziu o domínio
   * camelCase para o snake_case da API — por isso os campos são lidos aqui em
   * snake_case. Ler camelCase fazia `accountNumber`, `financialInstitution` e
   * `isActive` caírem em `undefined` e serem descartados em silêncio.
   */
  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): AccountPersistApiData {
    const icon = this.optionalString(body, 'icon', options);
    const typeValue = this.requiredString(body, 'type');
    const type = Object.values(AccountTypesMap).find((value) => value === typeValue);
    if (!type) {
      throw new ServiceValidationError('type must be a supported account type.');
    }
    const name = this.requiredString(body, 'name');
    const color = this.optionalString(body, 'color', options);
    const agency = this.optionalString(body, 'agency', options);
    const is_active = body['is_active'] === undefined ? true : Boolean(body['is_active']);
    const description = this.optionalString(body, 'description', options);
    const account_number = this.optionalString(body, 'account_number', options);
    /**
     * `null` (ou `''`, que o `mapEmptyStringsToNull` do `BaseApiService` já
     * converte) precisa atravessar até a API: no PUT o backend usa
     * `partial=True` e ignora chaves omitidas, então só o `null` explícito
     * apaga a instituição. Descartá-lo deixava o valor antigo gravado para
     * sempre, mesmo com o campo limpo na tela.
     */
    const financial_institution = this.nullableString(body, 'financial_institution');

    return  {
      ...(icon === undefined ? {} : { icon }),
      name,
      type,
      ...(agency === undefined ? {} : { agency }),
      ...(color === undefined ? {} : { color }),
      is_active,
      ...(account_number === undefined ? {} : { account_number }),
      ...(financial_institution === undefined ? {} : { financial_institution }),
      ...(description === undefined ? {} : { description }),
    };
  }
}

export const accountApiService = new AccountApiService();