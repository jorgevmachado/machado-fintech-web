import { Schema } from '@/src/shared/schema';

import { AccountTypesEnum } from '../enum';

import type { TAccount } from './types';

export class Account extends Schema {
  public readonly id: string;
  public readonly icon?: string;
  public readonly type: AccountTypesEnum;
  public readonly name: string;
  public readonly color?: string;
  public readonly agency?: string;
  public readonly isActive: boolean;
  public readonly description?: string;
  public readonly accountNumber?: string;
  public readonly financialInstitution?: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TAccount) {
    super();
    this.id = props.id;
    this.icon = props.icon;
    this.type = props.type;
    this.name = props.name;
    this.color = props.color;
    this.agency = props.agency;
    this.isActive = props.isActive;
    this.description = props.description;
    this.accountNumber = props.accountNumber;
    this.financialInstitution = props.financialInstitution;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TAccount): Account {
    Schema.validateDefaultSchemaDate({ alias: 'account', data: props });
    return new Account(props);
  }

  public static toInterface(account: Account): TAccount {
    return {
      id: account.id,
      icon: account.icon,
      type: account.type,
      name: account.name,
      color: account.color,
      agency: account.agency,
      isActive: account.isActive,
      description: account.description,
      accountNumber: account.accountNumber,
      financialInstitution: account.financialInstitution,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
      deletedAt: account.deletedAt,
    };
}
}