import type { TBaseFilter } from '@fintech/ui';

import type { TBeneficiary } from '@/src/modules/beneficiary/schemas';
import type { TInstitution } from '@/src/modules/institution/schemas';
import type { TPayer } from '@/src/modules/payer/schemas';
import type { TSubCategory } from '@/src/modules/category/schemas';

import type { TReceipt } from '../../receipt/schemas';

export type TPayment = {
  id: string;
  amount: number;
  payer: TPayer;
  receipt: TReceipt;
  subcategory: TSubCategory;
  beneficiary: TBeneficiary;
  payment_date: Date;
  description?: string;
  source_institution: TInstitution;
  destination_institution?: TInstitution;
  created_at: Date;
  updated_at?: Date;
};

/**
 * Filtros aceitos pelo endpoint de lista. As datas viajam como `YYYY-MM-DD`
 * (nunca `Date`): o `HttpUrl` serializa o valor direto na query string.
 */
export type TPaymentFilter = TBaseFilter & {
  start_date?: string;
  end_date?: string;
  payer?: string;
  subcategory?: string;
  source_institution?: string;
  order?: TPaymentOrder;
  order_by?: TPaymentOrderBy;
};

export type TPaymentOrder = 'asc' | 'desc';

export type TPaymentOrderBy = 'payment_date' | 'amount' | 'created_at';

export type TPaymentDashboardParams = {
  start_date: string;
  end_date: string;
  institution?: string;
  payer_id?: string;
  subcategory_id?: string;
  beneficiary_id?: string;
};

export type TPaymentDashboardSummary = {
  total: number;
  count: number;
  average: number;
  highest: number;
};

export type TPaymentDashboardMonthly = {
  period: string;
  total: number;
  count: number;
};

export type TPaymentDashboardInstitution = {
  institution: string;
  total: number;
  count: number;
};

export type TPaymentDashboardSubcategory = {
  name: string;
  subcategory_id: string;
  total: number;
  count: number;
};

export type TPaymentDashboardPayer = {
  name: string;
  payer_id: string;
  total: number;
  count: number;
};

export type TPaymentDashboardBeneficiary = {
  name: string;
  beneficiary_id: string;
  total: number;
  count: number;
};

export type TPaymentDashboard = {
  payers: Array<TPaymentDashboardPayer>;
  period: { start_date: Date; end_date: Date };
  summary: TPaymentDashboardSummary;
  monthly: Array<TPaymentDashboardMonthly>;
  subcategories: Array<TPaymentDashboardSubcategory>;
  institutions: Array<TPaymentDashboardInstitution>;
  beneficiaries: Array<TPaymentDashboardBeneficiary>;
};
