import { DateVO } from '@fintech/shared';

import { BaseApiService } from '@/src/shared/services';

import { Institution } from '../../schemas';
import { InstitutionApiData ,InstitutionFilterApiData, InstitutionPersistApiData } from './types';

export class InstitutionApiService extends BaseApiService<InstitutionApiData, Institution, InstitutionPersistApiData> {

  constructor() {
    super('institutions');
  }

  protected toData(data: InstitutionApiData): Institution {
    return Institution.tryCreate({
      id: data.id,
      name: data.name,
      name_code: data.name_code,
      createdAt: DateVO.format.dateTimeStringToDate(data.created_at) as Date,
      updatedAt: DateVO.format.dateTimeStringToDate(data.updated_at),
      deletedAt: DateVO.format.dateTimeStringToDate(data.deleted_at),
    });
  }

  protected toFilterApiData(params: Record<string, string>): InstitutionFilterApiData {
    const name = this.getFilterField(params, 'name');
    const baseFilters = this.getBaseFilters(params);
    return {
      ...baseFilters,
      ...(name ? { name } : {}),
    }
  }

  protected toPersistApiData(body: Record<string, unknown>): InstitutionPersistApiData {
    const name = this.requiredString(body, 'name');
    return {
      name
    };
  }
}

export const institutionApiService = new InstitutionApiService();