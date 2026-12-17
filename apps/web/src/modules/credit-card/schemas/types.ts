import { CreditCardBrandsEnum } from '@/src/modules/credit-card/enum';

export type TCreditCard = {
  id: string;
  icon?: string;
  name: string;
  brand: CreditCardBrandsEnum;
  limit?: number;
  color?: string;
  dueDay: number;
  isActive: boolean;
  closingDay: number;
  description?: string;
  lastFourDigits?: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}