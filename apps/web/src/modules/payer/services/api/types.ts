import type { TBaseFilter } from '@fintech/ui';

export type PayerApiData = {
  id: string;
  name: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export type PayerFilterApiData = TBaseFilter & {
  name?: string;
}

export type PayerPersistApiData = {
  name: string;
}