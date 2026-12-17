import type { TBaseFilter } from '@fintech/ui';

export type TCategoryFilter = TBaseFilter & {
  name?: string;
}

export type TCategoryPersist = {
  id?: string;
  name: string;
  icon?: string;
  color?: string;
  is_active: boolean;
  subcategories: TSubCategoryPersist[];
}

export type TSubCategoryPersist = {
  id?: string;
  name: string;
  icon?: string;
  color?: string;
  is_active: boolean;
  order: number;
}