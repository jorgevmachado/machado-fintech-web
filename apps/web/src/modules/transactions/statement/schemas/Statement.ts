import { Schema } from '@/src/shared/schema';

import { Account } from '@/src/modules/account';
import { CreditCard } from '@/src/modules/credit-card';
import { Subcategory } from '@/src/modules/category';

import { TransactionSeries } from '../../transaction-series/schemas';
import { StatementSourceMap } from '../enum';

import type { TStatement } from './types';

/**
 * Identity of an entry in the statement list.
 *
 * A projected occurrence has no stored `id` — it only exists while the series
 * generates it — so it is addressed by its series and index instead. The
 * `:` separator never appears in a uuid, which keeps the two shapes apart.
 */
export function statementEntryKey(entry: {
  id?: string;
  seriesId?: string;
  occurrence_index?: number;
}): string {
  if (entry.id) {
    return entry.id;
  }

  if (entry.seriesId !== undefined && entry.occurrence_index !== undefined) {
    return `${entry.seriesId}:${entry.occurrence_index}`;
  }

  return '';
}

/**
 * Whether the entry belongs to a series instead of standing on its own. Both a
 * stored occurrence (`SCHEDULED`) and the one the series still generates
 * (`PROJECTED`) are edited, settled and reverted through their series.
 */
export function isSeriesOccurrence(entry: Pick<Statement, 'source'>): boolean {
  return entry.source === StatementSourceMap.SCHEDULED
    || entry.source === StatementSourceMap.PROJECTED;
}

export class Statement extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly note?: string;
  public readonly value: number;
  public readonly source: TStatement['source'];
  public readonly status: TStatement['status'];
  public readonly account: Account;
  public readonly direction: TStatement['direction'];
  public readonly settled_on?: Date;
  public readonly credit_card?: CreditCard;
  public readonly subcategory?: Subcategory;
  public readonly subcategory_name?: string;
  public readonly expected_on: Date;
  public readonly series_name?: string;
  public readonly series_kind?: TStatement['series_kind'];
  public readonly installments?: number;
  public readonly occurrence_on?: Date;
  public readonly category_id?: string;
  public readonly category_name?: string;
  public readonly occurrence_index?: number;
  public readonly transaction_serie?: TransactionSeries;

  private constructor(props: TStatement) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.note = props.note;
    this.value = props.value;
    this.source = props.source;
    this.status = props.status;
    this.account = Account.tryCreate(props.account);
    this.direction = props.direction;
    this.settled_on = props.settled_on;
    this.credit_card = props.credit_card ? CreditCard.tryCreate(props.credit_card) : undefined;
    this.subcategory = props.subcategory ? Subcategory.tryCreate(props.subcategory) : undefined;
    this.subcategory_name = props.subcategory_name;
    this.expected_on = props.expected_on;
    this.series_name = props.series_name;
    this.series_kind = props.series_kind;
    this.installments = props.installments;
    this.occurrence_on = props.occurrence_on;
    this.category_id = props.category_id;
    this.category_name = props.category_name;
    this.occurrence_index = props.occurrence_index;
    this.transaction_serie = props.transaction_serie
      ? TransactionSeries.tryCreate(props.transaction_serie)
      : undefined;
  }

  public static tryCreate(props: TStatement): Statement {
    return new Statement(props);
  }

  public static toInterface(statement: Statement): TStatement {
    return {
      id: statement.id,
      name: statement.name,
      note: statement.note,
      value: statement.value,
      source: statement.source,
      status: statement.status,
      account: Account.toInterface(statement.account),
      direction: statement.direction,
      settled_on: statement.settled_on,
      credit_card: statement.credit_card
        ? CreditCard.toInterface(statement.credit_card)
        : undefined,
      subcategory: statement.subcategory
        ? {
            id: statement.subcategory.id,
            name: statement.subcategory.name,
            order: statement.subcategory.order,
            icon: statement.subcategory.icon,
            color: statement.subcategory.color,
            is_active: statement.subcategory.is_active,
            created_at: statement.subcategory.created_at,
            updated_at: statement.subcategory.updated_at,
          }
        : undefined,
      subcategory_name: statement.subcategory_name,
      expected_on: statement.expected_on,
      series_name: statement.series_name,
      series_kind: statement.series_kind,
      installments: statement.installments,
      occurrence_on: statement.occurrence_on,
      category_id: statement.category_id,
      category_name: statement.category_name,
      occurrence_index: statement.occurrence_index,
      transaction_serie: statement.transaction_serie
        ? TransactionSeries.toInterface(statement.transaction_serie)
        : undefined,
    };
  }
}