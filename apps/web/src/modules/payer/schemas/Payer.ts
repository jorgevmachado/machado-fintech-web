import { Schema } from '@/src/shared/schema';

import type { TPayer } from './types';

export class Payer extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  protected constructor(props: TPayer) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TPayer): Payer {
    Schema.validateDefaultSchemaDate({ alias: 'payer', data: props });
    return new Payer(props);
  }

  public static toInterface(payer: Payer): TPayer {
    return {
      id: payer.id,
      name: payer.name,
      createdAt: payer.createdAt,
      updatedAt: payer.updatedAt,
      deletedAt: payer.deletedAt,
    };
  }
}