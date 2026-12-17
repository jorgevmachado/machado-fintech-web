import { Schema } from '@/src/shared/schema';

import type { TInstitution } from './types';

export class Institution extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly name_code: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  protected constructor(props: TInstitution) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.name_code = props.name_code;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TInstitution): Institution {
    Schema.validateDefaultSchemaDate({ alias: 'institution', data: props });
    return new Institution(props);
  }

  public static toInterface(props: Institution): TInstitution {
    return {
      id: props.id,
      name: props.name,
      name_code: props.name_code,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    };
  }
}
