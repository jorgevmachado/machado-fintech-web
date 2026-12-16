import { DateVO } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { Transaction } from '../../schemas';
import {
  reviveAccount,
  reviveCreditCard,
  reviveDateOnly,
  reviveDateTime,
  reviveRequiredDateTime,
  reviveSubcategory,
} from '../../../shared/revive';

import type { TTransactionFilter, TTransactionPersist } from './types';

export class TransactionBffService extends BaseBffService<
  Transaction,
  Omit<TTransactionPersist, 'id'>,
  TTransactionFilter
> {
  constructor() {
    super('transactions');
  }

  protected toFilter(filters?: TTransactionFilter): Record<string, unknown> | undefined {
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
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
    };
  }

  /** A rota entrega a interface serializada; o `Date` só volta a existir aqui. */
  protected toData(data: Transaction): Transaction {
    return Transaction.tryCreate({
      ...data,
      account: reviveAccount(data.account),
      credit_card: data.credit_card ? reviveCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? reviveSubcategory(data.subcategory) : undefined,
      settled_on: reviveDateOnly(data.settled_on),
      expected_on: reviveDateOnly(data.expected_on) as Date,
      createdAt: reviveRequiredDateTime(data.createdAt),
      updatedAt: reviveDateTime(data.updatedAt),
      deletedAt: reviveDateTime(data.deletedAt),
    });
  }

  /**
   * A rota só lê o `id` de cada recurso aninhado — é o que o formulário tem em mãos
   * (o select devolve o id, não o objeto). Converter o domínio inteiro aqui estoura:
   * o stub `{ id }` não tem `createdAt`.
   */
  protected toPersist(data: Omit<TTransactionPersist, 'id'>): Record<string, unknown> {
    return {
      name: data.name,
      note: data.note,
      value: data.value,
      status: data.status,
      account: { id: data.account.id },
      direction: data.direction,
      credit_card: data.credit_card ? { id: data.credit_card.id } : undefined,
      subcategory: data.subcategory ? { id: data.subcategory.id } : undefined,
      settled_on: DateVO.format.dateToDateString(data.settled_on),
      expected_on: DateVO.format.dateToDateString(data.expected_on),
    };
  }
}

export const transactionBffService = new TransactionBffService();