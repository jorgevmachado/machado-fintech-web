import type { TBaseFilter } from '@fintech/ui';

import { AccountTypesEnum } from '../../enum';

export type TAccountFilter = TBaseFilter & {
  name?: string;
  agency?: string;
  isActive?: boolean;
  accountNumber?: string;
  financialInstitution?: string;
}

export type TAccountPersist = {
  id?: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  isActive: boolean;
  description?: string;
  accountNumber?: string;
  financialInstitution?: string;
}