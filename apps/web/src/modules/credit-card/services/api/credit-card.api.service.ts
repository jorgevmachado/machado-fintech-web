import { DateVO } from '@fintech/shared';

import { BaseApiService ,ServiceValidationError } from '@/src/shared/services';

import { CreditCard } from '../../schemas';
import { CreditCardBrandsMap } from '../../enum';

import type {
  CreditCardApiData ,
  CreditCardFilterApiData ,
  CreditCardPersistApiData,
} from './types';

export class CreditCardApiService extends BaseApiService<CreditCardApiData, CreditCard, CreditCardPersistApiData> {
  constructor() {
    super('credit-cards');
  }

  protected toData(data: CreditCardApiData): CreditCard {
    return CreditCard.tryCreate({
      id: data.id,
      icon: data.icon,
      name: data.name,
      brand: data.brand,
      limit: this.parseLimit(data.limit),
      color: data.color,
      dueDay: data.due_day,
      isActive: data.is_active,
      closingDay: data.closing_day,
      description: data.description,
      lastFourDigits: data.last_four_digits,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  /**
   * O backend devolve `limit` como string decimal (`"1500.00"`). Converter com `Number`
   * preserva os centavos; o form envia número e a API aceita os dois.
   */
  private parseLimit(value: CreditCardApiData['limit']): number | undefined {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }

    const limit = Number(value);
    if (!Number.isFinite(limit)) {
      throw new ServiceValidationError(`limit must be a finite number, received: ${value}`);
    }

    return limit;
  }

  protected toFilterApiData(params: Record<string, string>): CreditCardFilterApiData {
    const name = this.getFilterField(params, 'name');
    const brand = this.getFilterField(params, 'brand');
    const is_active = this.getFilterField(params, 'isActive');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
      ...(brand ? { brand: brand as CreditCardFilterApiData['brand'] } : {}),
      ...(is_active ? { is_active: is_active === 'true' } : {}),
    }
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): CreditCardPersistApiData {
    const icon = this.optionalString(body, 'icon', options);
    const name = this.requiredString(body, 'name');
    const brandValue = this.requiredString(body, 'brand');
    const brand = Object.values(CreditCardBrandsMap).find((value) => value === brandValue);
    if (!brand) {
      throw new ServiceValidationError('brand must be a supported credit card brand.');
    }
    const limit = body['limit'] === undefined || body['limit'] === null
      ? undefined
      : Number(body['limit']);
    if (limit !== undefined && !Number.isFinite(limit)) {
      throw new ServiceValidationError('limit must be a finite number.');
    }
    const color = this.optionalString(body, 'color', options);
    const due_day = Number(body['due_day']);
    if (!Number.isInteger(due_day)) {
      throw new ServiceValidationError('due_day must be an integer.');
    }
    const is_active = body['is_active'] === undefined ? true : Boolean(body['is_active']);
    const closing_day = Number(body['closing_day']);
    if (!Number.isInteger(closing_day)) {
      throw new ServiceValidationError('closing_day must be an integer.');
    }
    const description = this.optionalString(body, 'description', options);
    const last_four_digits = this.optionalString(body, 'last_four_digits', options);

    return {
      ...(icon === undefined ? {} : { icon }),
      name,
      brand,
      ...(limit === undefined ? {} : { limit }),
      ...(color === undefined ? {} : { color }),
      due_day,
      is_active,
      closing_day,
      ...(last_four_digits === undefined ? {} : { last_four_digits }),
      ...(description === undefined ? {} : { description }),
    };
  }
}

export const creditCardApiService = new CreditCardApiService();