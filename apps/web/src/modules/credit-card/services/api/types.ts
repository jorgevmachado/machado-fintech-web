import type { TBaseFilter } from '@fintech/ui';

import { CreditCardBrandsEnum } from '../../enum';

export type CreditCardApiData = {
  id: string;
  icon?: string;
  name: string;
  brand: CreditCardBrandsEnum;
  limit?: number | string | null;
  color?: string;
  due_day: number;
  is_active: boolean;
  closing_day: number;
  description?: string;
  last_four_digits?: string;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
}

export type CreditCardFilterApiData = TBaseFilter & {
  name?: string;
  brand?: CreditCardBrandsEnum;
  is_active?: boolean;
}

export type CreditCardPersistApiData = {
  icon?: string;
  name: string;
  brand: CreditCardBrandsEnum;
  limit?: number;
  color?: string;
  due_day: number;
  is_active: boolean;
  closing_day: number;
  description?: string;
  last_four_digits?: string;
}