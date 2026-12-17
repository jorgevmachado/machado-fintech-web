import type { TBaseFilter } from '@fintech/ui';

import { CreditCardBrandsEnum } from '../../enum';

export type TCreditCardFilter = TBaseFilter & {
  name?: string;
  brand?: CreditCardBrandsEnum;
  isActive?: boolean;
}

export type TCreditCardPersist = {
  id?: string;
  icon?: string;
  name: string;
  brand: CreditCardBrandsEnum;
  limit?: number;
  color?: string;
  dueDay: number;
  isActive: boolean;
  closingDay: number;
  description?: string;
  lastFourDigits?: string;
}