import type { TBaseFilter } from '@fintech/ui';

export type BeneficiaryApiData = {
  id: string;
  name: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string;
}

export type BeneficiaryFilterApiData = TBaseFilter & {
  name?: string;
}

export type BeneficiaryPersistApiData = {
  name: string;
}