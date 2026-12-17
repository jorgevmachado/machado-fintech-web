import type { TBaseFilter } from '@fintech/ui';

import type { BeneficiaryApiData } from '@/src/modules/beneficiary/services/api/types';
import type { InstitutionApiData } from '@/src/modules/institution/services/api/types';
import type { PayerApiData } from '@/src/modules/payer/services/api/types';
import type { TSubcategoryApiData as SubcategoryApiData } from '@/src/modules/category/schemas';

import type { ReceiptApiData } from '../../../receipt/services/api/types';

import type { TPaymentOrder, TPaymentOrderBy } from '../../schemas';

export type PaymentApiData = {
  id: string;
  /** O backend serializa o `Decimal` monetário como string. */
  amount: number | string;
  payer: PayerApiData;
  receipt: ReceiptApiData;
  subcategory: SubcategoryApiData;
  beneficiary: BeneficiaryApiData;
  payment_date: string;
  source_institution: InstitutionApiData;
  description?: string;
  destination_institution?: InstitutionApiData;
  created_at: string;
  updated_at?: string | null;
};

/** `order_by` é estreitado: o backend só aceita as três colunas do enum. */
export type PaymentFilterApiData = Omit<TBaseFilter, 'order_by'> & {
  start_date?: string;
  end_date?: string;
  payer?: string;
  subcategory?: string;
  source_institution?: string;
  order?: TPaymentOrder;
  order_by?: TPaymentOrderBy;
};

type TPaymentDashboardNumber = number | string;

export type PaymentDashboardSummaryApiData = {
  total: TPaymentDashboardNumber;
  count: number;
  average: TPaymentDashboardNumber;
  highest: TPaymentDashboardNumber;
};

export type PaymentDashboardMonthlyApiData = {
  period: string;
  total: TPaymentDashboardNumber;
  count: number;
};

export type PaymentDashboardInstitutionApiData = {
  institution: string;
  total: TPaymentDashboardNumber;
  count: number;
};

export type PaymentDashboardSubcategoryApiData = {
  name: string;
  subcategory_id: string;
  total: TPaymentDashboardNumber;
  count: number;
};

export type PaymentDashboardPayerApiData = {
  name: string;
  payer_id: string;
  total: TPaymentDashboardNumber;
  count: number;
};

export type PaymentDashboardBeneficiaryApiData = {
  name: string;
  beneficiary_id: string;
  total: TPaymentDashboardNumber;
  count: number;
};

export type PaymentDashboardApiData = {
  payers: Array<PaymentDashboardPayerApiData>;
  period: { start_date: string; end_date: string };
  summary: PaymentDashboardSummaryApiData;
  monthly: Array<PaymentDashboardMonthlyApiData>;
  subcategories: Array<PaymentDashboardSubcategoryApiData>;
  institutions: Array<PaymentDashboardInstitutionApiData>;
  beneficiaries: Array<PaymentDashboardBeneficiaryApiData>;
};
