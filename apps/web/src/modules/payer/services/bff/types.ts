import type { TBaseFilter } from '@fintech/ui';

export type TPayerFilter  = TBaseFilter & {
  name?: string;
};

export type TPayerPersist = {
  id?: string;
  name: string;
};