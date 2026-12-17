import { Schema } from '@/src/shared/schema';

import { Account } from '@/src/modules/account';
import { CreditCard } from '@/src/modules/credit-card';
import { Subcategory } from '@/src/modules/category';

import { TransactionSeries } from '../../transaction-series/schemas';

import type { TScheduledTransaction } from './types';

export class ScheduledTransaction extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly note?: string;
  public readonly value: number;
  public readonly status: TScheduledTransaction['status'];
  public readonly account: Account;
  public readonly direction: TScheduledTransaction['direction'];
  public readonly credit_card?: CreditCard;
  public readonly subcategory?: Subcategory;
  public readonly settled_on?: Date;
  public readonly expected_on: Date;
  public readonly occurrence_on: Date;
  public readonly occurrence_index: number;
  public readonly transaction_serie: TransactionSeries;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TScheduledTransaction) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.note = props.note;
    this.value = props.value;
    this.status = props.status;
    this.account = Account.tryCreate(props.account);
    this.direction = props.direction;
    this.credit_card = props.credit_card ? CreditCard.tryCreate(props.credit_card) : undefined;
    this.subcategory = props.subcategory ? Subcategory.tryCreate(props.subcategory) : undefined;
    this.settled_on = props.settled_on;
    this.expected_on = props.expected_on;
    this.occurrence_on = props.occurrence_on;
    this.occurrence_index = props.occurrence_index;
    this.transaction_serie = TransactionSeries.tryCreate(props.transaction_serie);
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TScheduledTransaction): ScheduledTransaction {
    Schema.validateDefaultSchemaDate({
      alias: 'scheduled transaction',
      data: {
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        deletedAt: props.deletedAt,
      },
    });

    return new ScheduledTransaction(props);
  }

  public static toInterface(scheduled: ScheduledTransaction): TScheduledTransaction {
    return {
      id: scheduled.id,
      name: scheduled.name,
      note: scheduled.note,
      value: scheduled.value,
      status: scheduled.status,
      account: Account.toInterface(scheduled.account),
      direction: scheduled.direction,
      credit_card: scheduled.credit_card
        ? CreditCard.toInterface(scheduled.credit_card)
        : undefined,
      subcategory: scheduled.subcategory
        ? {
            id: scheduled.subcategory.id,
            name: scheduled.subcategory.name,
            order: scheduled.subcategory.order,
            icon: scheduled.subcategory.icon,
            color: scheduled.subcategory.color,
            is_active: scheduled.subcategory.is_active,
            created_at: scheduled.subcategory.created_at,
            updated_at: scheduled.subcategory.updated_at,
          }
        : undefined,
      settled_on: scheduled.settled_on,
      expected_on: scheduled.expected_on,
      occurrence_on: scheduled.occurrence_on,
      occurrence_index: scheduled.occurrence_index,
      transaction_serie: TransactionSeries.toInterface(scheduled.transaction_serie),
      createdAt: scheduled.createdAt,
      updatedAt: scheduled.updatedAt,
      deletedAt: scheduled.deletedAt,
    };
  }
}