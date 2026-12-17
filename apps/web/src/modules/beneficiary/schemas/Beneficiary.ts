import { Schema } from '@/src/shared/schema';

import type { TBeneficiary } from './types';

export class Beneficiary extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  protected constructor(props: TBeneficiary) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TBeneficiary): Beneficiary {
    Schema.validateDefaultSchemaDate({ alias: 'beneficiary', data: props });
    return new Beneficiary(props);
  }

  public static toInterface(props: Beneficiary): TBeneficiary {
    return {
      id: props.id,
      name: props.name,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    };
  }
}