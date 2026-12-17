import type { TBaseFilter } from '@fintech/ui';

import { AccountTypesEnum } from '../../enum';

export type AccountApiData = {
  id: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  is_active: boolean;
  description?: string;
  account_number?: string;
  financial_institution?: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export type AccountFilterApiData = TBaseFilter & {
  name?: string;
  agency?: string;
  is_active?: boolean;
  account_number?: string;
  financial_institution?: string;
}

export type AccountPersistApiData = {
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  is_active: boolean;
  description?: string;
  account_number?: string;
  /** `null` é o único valor que apaga o campo: no PUT, chave omitida é preservada. */
  financial_institution?: string | null;
}