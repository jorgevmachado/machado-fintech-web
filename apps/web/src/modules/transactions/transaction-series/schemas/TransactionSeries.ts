import { Schema } from '@/src/shared/schema';

import { Account } from '@/src/modules/account';
import { CreditCard } from '@/src/modules/credit-card';
import { Subcategory } from '@/src/modules/category';

import type { TTransactionSeries } from './types';

export class TransactionSeries extends Schema {
  public readonly id: string;
  public readonly kind: TTransactionSeries['kind'];
  public readonly name: string;
  public readonly note?: string;
  public readonly value: number;
  public readonly month?: number;
  public readonly account: Account;
  public readonly week_day?: number;
  public readonly end_date?: Date;
  public readonly direction: TTransactionSeries['direction'];
  public readonly start_date: Date;
  public readonly credit_card?: CreditCard;
  public readonly subcategory?: Subcategory;
  public readonly day_of_month?: number;
  public readonly installments?: number;
  public readonly frequency_unit: TTransactionSeries['frequency_unit'];
  public readonly frequency_interval: number;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TTransactionSeries) {
    super();
    this.id = props.id;
    this.kind = props.kind;
    this.name = props.name;
    this.note = props.note;
    this.value = props.value;
    this.month = props.month;
    this.account = Account.tryCreate(props.account);
    this.week_day = props.week_day;
    this.end_date = props.end_date;
    this.direction = props.direction;
    this.start_date = props.start_date;
    this.credit_card = props.credit_card ? CreditCard.tryCreate(props.credit_card) : undefined;
    this.subcategory = props.subcategory ? Subcategory.tryCreate(props.subcategory) : undefined;
    this.day_of_month = props.day_of_month;
    this.installments = props.installments;
    this.frequency_unit = props.frequency_unit;
    this.frequency_interval = props.frequency_interval;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TTransactionSeries): TransactionSeries {
    Schema.validateDefaultSchemaDate({
      alias: 'transaction series',
      data: {
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        deletedAt: props.deletedAt,
      },
    });

    return new TransactionSeries(props);
  }

  public static toInterface(series: TransactionSeries): TTransactionSeries {
    return {
      id: series.id,
      kind: series.kind,
      name: series.name,
      note: series.note,
      value: series.value,
      month: series.month,
      account: Account.toInterface(series.account),
      week_day: series.week_day,
      end_date: series.end_date,
      direction: series.direction,
      start_date: series.start_date,
      credit_card: series.credit_card
        ? CreditCard.toInterface(series.credit_card)
        : undefined,
      subcategory: series.subcategory
        ? {
            id: series.subcategory.id,
            name: series.subcategory.name,
            order: series.subcategory.order,
            icon: series.subcategory.icon,
            color: series.subcategory.color,
            is_active: series.subcategory.is_active,
            created_at: series.subcategory.created_at,
            updated_at: series.subcategory.updated_at,
          }
        : undefined,
      day_of_month: series.day_of_month,
      installments: series.installments,
      frequency_unit: series.frequency_unit,
      frequency_interval: series.frequency_interval,
      createdAt: series.createdAt,
      updatedAt: series.updatedAt,
      deletedAt: series.deletedAt,
    };
  }
}