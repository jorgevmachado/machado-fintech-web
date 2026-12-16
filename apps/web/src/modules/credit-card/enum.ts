export const CreditCardBrandsMap = {
  VISA: 'VISA',
  MASTERCARD: 'MASTERCARD',
  ELO: 'ELO',
  AMEX: 'AMEX',
  HIPERCARD: 'HIPERCARD',
  DINERS: 'DINERS',
  OTHER: 'OTHER',
} as const;

export type CreditCardBrandsEnum = typeof CreditCardBrandsMap[keyof typeof CreditCardBrandsMap];

export const CreditCardBrandsList: Array<CreditCardBrandsEnum> = [
  'VISA',
  'MASTERCARD',
  'ELO',
  'AMEX',
  'HIPERCARD',
  'DINERS',
  'OTHER',
];

export const CreditCardBrandLabels: Record<CreditCardBrandsEnum, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  ELO: 'Elo',
  AMEX: 'American Express',
  HIPERCARD: 'Hipercard',
  DINERS: 'Diners Club',
  OTHER: '',
};