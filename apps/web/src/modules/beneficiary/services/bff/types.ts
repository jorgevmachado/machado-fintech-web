import type { TBaseFilter } from '@fintech/ui';

export type TBeneficiaryFilter  = TBaseFilter & {
  name?: string;
};

export type TBeneficiaryPersist = {
  id?: string;
  name: string;
};