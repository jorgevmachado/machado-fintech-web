import type { TBaseFilter } from '@fintech/ui';

export type CategoryApiData = {
  id: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
  subcategories: SubcategoryApiData[];
}

export type SubcategoryApiData = {
  id: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  is_active: boolean;
  order: number;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
}

export type CategoryFilterApiData = TBaseFilter & {
  name?: string;
}

/**
 * `null` é o valor que apaga `color`/`icon` no PUT: a API recusa `''` (o pattern do
 * hex não casa) e aceita `null` (`CategoryUpdateSchema`).
 */
export type CategoryPersistApiData = {
  name: string;
  icon?: string | null;
  color?: string | null;
  is_active: boolean;
  subcategories: SubcategoryPersistApiData[];
}

export type SubcategoryPersistApiData = {
  id?: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  is_active: boolean;
  order: number;
}