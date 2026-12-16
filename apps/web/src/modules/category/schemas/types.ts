import type { TBaseFilter } from '@fintech/ui';

type TCategoryBase = {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  is_active: boolean;
  created_at: Date;
  updated_at?: Date;
}

export type TSubCategory = TCategoryBase & {
  order: number;
};

export type TCategory = TCategoryBase & {
  subcategories: TSubCategory[];
}

export type TCategoryFilter = TBaseFilter & {
  name?: string;
}

export type TSubcategoryApiData = Omit<TSubCategory, 'created_at' | 'updated_at'> & {
  created_at: string;
  updated_at?: string | null;
};

export type TCategoryApiData = Omit<TCategory, 'created_at' | 'updated_at' | 'subcategories'>  & {
  created_at: string;
  updated_at?: string | null;
  subcategories: TSubcategoryApiData[];
};

export type TCategoryPersistBase = {
  id?: string;
  name: string;
  icon?: string;
  color?: string;
  is_active: boolean;
}

export type TSubCategoryPersist = TCategoryPersistBase & {
  order: number;
}

export type TCategoryPersist = TCategoryPersistBase & {
  id?: string;
  subcategories: TSubCategoryPersist[];
}