import { HttpClient, Result } from '@fintech/shared';

import { BaseBffService } from '@/src/shared/services';

import { Statement } from '../../schemas';
import {
  reviveAccount,
  reviveCreditCard,
  reviveDateOnly,
  reviveSeries,
  reviveSubcategory,
} from '../../../shared/revive';

import type { TStatementFilter } from './types';

/** Leitura apenas: `/api/statement` devolve o período inteiro num array. */
export class StatementBffService extends BaseBffService<
  Statement,
  never,
  TStatementFilter
> {
  constructor() {
    super('statement');
  }

  protected toFilter(filters?: TStatementFilter): Record<string, unknown> | undefined {
    if (!filters) {
      return undefined;
    }
    return {
      start_date: filters.start_date,
      end_date: filters.end_date,
      ...(filters.search ? { search: filters.search } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.account_id ? { account_id: filters.account_id } : {}),
      ...(filters.direction ? { direction: filters.direction } : {}),
      ...(filters.credit_card_id ? { credit_card_id: filters.credit_card_id } : {}),
      ...(filters.subcategory_id ? { subcategory_id: filters.subcategory_id } : {}),
      ...(filters.only_credit_card !== undefined
        ? { only_credit_card: filters.only_credit_card }
        : {}),
    };
  }

  /**
   * A rota entrega a interface serializada; sem reidratar, `formatDateOnly`
   * recebe string e `Intl.DateTimeFormat` estoura com `Invalid time value`.
   */
  protected toData(data: Statement): Statement {
    return Statement.tryCreate({
      ...data,
      account: reviveAccount(data.account),
      credit_card: data.credit_card ? reviveCreditCard(data.credit_card) : undefined,
      subcategory: data.subcategory ? reviveSubcategory(data.subcategory) : undefined,
      expected_on: reviveDateOnly(data.expected_on) as Date,
      settled_on: reviveDateOnly(data.settled_on),
      occurrence_on: reviveDateOnly(data.occurrence_on),
      transaction_serie: data.transaction_serie ? reviveSeries(data.transaction_serie) : undefined,
    });
  }

  public async fetchList(filters: TStatementFilter): Promise<Result<Array<Statement>>> {
    const response = await HttpClient.get<Array<Statement>>({
      path: `/${this.path}`,
      baseUrl: this.baseUrl,
      config: { params: this.toFilter(filters) },
    });
    if (response.isFailure) {
      return Result.fail(response.error);
    }
    return Result.try(() => response.instance.map((item) => this.toData(item)));
  }
}

export const statementBffService = new StatementBffService();