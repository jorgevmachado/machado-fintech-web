import { Schema } from '@/src/shared/schema';

import { Account } from '@/src/modules/account';
import { CreditCard } from '@/src/modules/credit-card';
import { Subcategory } from '@/src/modules/category';
import { Payment } from '@/src/modules/receipts/payment';

import type { TTransaction } from './types';

export class Transaction extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly note?: string;
  public readonly value: number;
  public readonly status: TTransaction['status'];
  public readonly account: Account;
  public readonly direction: TTransaction['direction'];
  public readonly credit_card?: CreditCard;
  public readonly subcategory?: Subcategory;
  public readonly receipt_payment?: Payment;
  public readonly settled_on?: Date;
  public readonly expected_on: Date;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TTransaction) {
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
    this.receipt_payment = props.receipt_payment ? Payment.tryCreate(props.receipt_payment) : undefined;
    this.settled_on = props.settled_on;
    this.expected_on = props.expected_on;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TTransaction): Transaction {
    Schema.validateDefaultSchemaDate({
      alias: 'transaction',
      data: {
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        deletedAt: props.deletedAt,
      },
    });

    return new Transaction(props);
  }

  public static toInterface(transaction: Transaction): TTransaction {
    return {
      id: transaction.id,
      name: transaction.name,
      note: transaction.note,
      value: transaction.value,
      status: transaction.status,
      account: Account.toInterface(transaction.account),
      direction: transaction.direction,
      credit_card: transaction.credit_card
        ? CreditCard.toInterface(transaction.credit_card)
        : undefined,
      subcategory: transaction.subcategory
        ? {
            id: transaction.subcategory.id,
            name: transaction.subcategory.name,
            order: transaction.subcategory.order,
            icon: transaction.subcategory.icon,
            color: transaction.subcategory.color,
            is_active: transaction.subcategory.is_active,
            created_at: transaction.subcategory.created_at,
            updated_at: transaction.subcategory.updated_at,
          }
        : undefined,
      receipt_payment: transaction.receipt_payment,
      settled_on: transaction.settled_on,
      expected_on: transaction.expected_on,
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
      deletedAt: transaction.deletedAt,
    };
  }
}