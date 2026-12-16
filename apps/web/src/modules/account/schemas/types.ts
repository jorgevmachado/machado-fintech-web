import { AccountTypesEnum } from '@/src/modules/account/enum';

export type TAccount = {
  id: string;
  icon?: string;
  type: AccountTypesEnum;
  name: string;
  color?: string;
  agency?: string;
  isActive: boolean;
  description?: string;
  accountNumber?: string;
  financialInstitution?: string;
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

