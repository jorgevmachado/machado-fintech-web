import type { TBaseFilter } from '@fintech/ui';

export type TInstitutionFilter  = TBaseFilter & {
  name?: string;
};

export type TInstitutionPersist = {
  id?: string;
  name: string;
};