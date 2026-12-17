import { Schema } from '@/src/shared/schema';

import type { TSubCategory } from './types';

export class Subcategory extends Schema {
  public readonly id: string;
  public readonly order: number;
  public readonly name: string;
  public readonly icon?: string;
  public readonly color?: string;
  public readonly is_active: boolean;
  public readonly created_at: Date;
  public readonly updated_at?: Date;

  private constructor(props: TSubCategory) {
    super();
    this.id = props.id;
    this.order = props.order;
    this.name = props.name;
    this.icon = props.icon;
    this.color = props.color;
    this.is_active = props.is_active;
    this.created_at = props.created_at;
    this.updated_at = props.updated_at;
  }

  public static tryCreate(props: TSubCategory): Subcategory {
    Schema.validateDefaultSchemaDate({
      alias: 'subcategory',
      data: { createdAt: props.created_at, updatedAt: props.updated_at },
    });

    return new Subcategory(props);
  }

  public static toInterface(subcategory: Subcategory): TSubCategory {
    return {
      id: subcategory.id,
      order: subcategory.order,
      name: subcategory.name,
      icon: subcategory.icon,
      color: subcategory.color,
      is_active: subcategory.is_active,
      created_at: subcategory.created_at,
      updated_at: subcategory.updated_at,
    };
  }
}