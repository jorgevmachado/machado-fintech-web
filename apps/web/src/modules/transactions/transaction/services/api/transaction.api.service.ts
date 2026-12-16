import { DateVO } from '@fintech/shared';

import { BaseApiService, ServiceValidationError } from '@/src/shared/services';

import { Transaction } from '../../schemas';
import { TransactionDirectionMap, TransactionStatusMap } from '../../enum';
import { toAccount, toCreditCard, toPayment, toSubcategory } from '../../../shared/nested';
import { optionalNestedId, requiredNestedId, requiredNumber } from '../../../shared/validation';

import type {
  TransactionApiData,
  TransactionFilterApiData,
  TransactionPersistApiData,
} from './types';

export class TransactionApiService extends BaseApiService<
  TransactionApiData,
  Transaction,
  TransactionPersistApiData
> {
  protected readonly filterFields = ['name', 'status', 'direction'] as const;

  constructor() {
    super('transactions');
  }

  protected toData(data: TransactionApiData): Transaction {
    return Transaction.tryCreate({
      id: data.id,
      name: data.name,
      note: data.note,
      value: Number(data.value),
      status: data.status,
      account: toAccount(data.account),
      direction: data.direction,
      credit_card: data.credit_card ? toCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? toSubcategory(data.subcategory) : undefined,
      receipt_payment: data.receipt_payment ? toPayment(data.receipt_payment) : undefined,
      settled_on: DateVO.format.dateStringToDate(data.settled_on),
      expected_on: DateVO.format.dateStringToDate(data.expected_on) as Date,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): TransactionFilterApiData {
    const name = this.getFilterField(params, 'name');
    const status = this.getFilterField(params, 'status');
    const direction = this.getFilterField(params, 'direction');
    const baseFilters = this.getBaseFilters(params);

    return {
      ...baseFilters,
      ...(name ? { name } : {}),
      ...(status ? { status: status as TransactionFilterApiData['status'] } : {}),
      ...(direction ? { direction: direction as TransactionFilterApiData['direction'] } : {}),
    };
  }

  protected toPersistApiData(body: Record<string, unknown>, options: { preserveEmpty?: boolean } = {}): TransactionPersistApiData {
    const name = this.requiredString(body, 'name');
    const note = this.optionalString(body, 'note', options);
    const value = requiredNumber(body, 'value');

    const statusValue = this.optionalString(body, 'status', options) ?? TransactionStatusMap.PENDING;
    const status = Object.values(TransactionStatusMap).find((item) => item === statusValue);
    if (!status) {
      throw new ServiceValidationError('status must be a supported transaction status.');
    }

    const account_id = requiredNestedId(body['account'], 'account');

    const directionValue = this.requiredString(body, 'direction');
    const direction = Object.values(TransactionDirectionMap).find((item) => item === directionValue);
    if (!direction) {
      throw new ServiceValidationError('direction must be a supported transaction direction.');
    }

    const credit_card_id = optionalNestedId(body['credit_card'], 'credit_card');
    const subcategory_id = optionalNestedId(body['subcategory'], 'subcategory');
    const settled_on = this.optionalString(body, 'settled_on', options);
    const expected_on = this.requiredString(body, 'expected_on');

    return {
      name,
      ...(note === undefined ? {} : { note }),
      value,
      status,
      account_id,
      direction,
      ...(credit_card_id === undefined ? {} : { credit_card_id }),
      ...(subcategory_id === undefined ? {} : { subcategory_id }),
      ...(settled_on === undefined ? {} : { settled_on }),
      expected_on,
    };
  }

  }

export const transactionApiService = new TransactionApiService();