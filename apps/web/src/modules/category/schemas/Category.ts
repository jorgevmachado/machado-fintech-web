import { Schema } from '@/src/shared/schema';

import { Subcategory } from './Subcategory';

import type { TCategory } from './types';

export class Category extends Schema {
  public readonly id: string;
  public readonly name: string;
  public readonly icon?: string;
  public readonly color?: string;
  public readonly is_active: boolean;
  public readonly subcategories: Subcategory[];
  public readonly created_at: Date;
  public readonly updated_at?: Date;

  private constructor(props: TCategory) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.icon = props.icon;
    this.color = props.color;
    this.is_active = props.is_active;
    this.subcategories = props.subcategories.map((subcategory) => Subcategory.tryCreate(subcategory));
    this.created_at = props.created_at;
    this.updated_at = props.updated_at;
  }

  public static tryCreate(props: TCategory): Category {
    Schema.validateDefaultSchemaDate({
      alias: 'category',
      data: { createdAt: props.created_at, updatedAt: props.updated_at },
    });

    return new Category(props);
  }

  public static toInterface(category: Category): TCategory {
    return {
      id: category.id,
      name: category.name,
      icon: category.icon,
      color: category.color,
      is_active: category.is_active,
      subcategories: category.subcategories.map(Subcategory.toInterface),
      created_at: category.created_at,
      updated_at: category.updated_at,
    };
  }
}