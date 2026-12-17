import { Schema } from '@/src/shared/schema';

import { CreditCardBrandsEnum, CreditCardBrandsList } from '../enum';

import type { TCreditCard } from './types';

export class CreditCard extends Schema {
  public readonly id: string;
  public readonly icon?: string;
  public readonly name: string;
  public readonly brand: CreditCardBrandsEnum;
  public readonly limit?: number;
  public readonly color?: string;
  public readonly dueDay: number;
  public readonly isActive: boolean;
  public readonly closingDay: number;
  public readonly description?: string;
  public readonly lastFourDigits?: string;
  public readonly createdAt: Date;
  public readonly updatedAt?: Date;
  public readonly deletedAt?: Date;

  private constructor(props: TCreditCard) {
    super();
    this.id = props.id;
    this.icon = props.icon;
    this.name = props.name;
    this.brand = props.brand;
    this.limit = props.limit;
    this.color = props.color;
    this.dueDay = props.dueDay;
    this.isActive = props.isActive;
    this.closingDay = props.closingDay;
    this.description = props.description;
    this.lastFourDigits = props.lastFourDigits;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  public static tryCreate(props: TCreditCard): CreditCard {
    Schema.validateDefaultSchemaDate({
      alias: 'credit card',
      data: {
        createdAt: props.createdAt,
        updatedAt: props.updatedAt,
        deletedAt: props.deletedAt,
      },
    });
    return new CreditCard(props);
  }

  public static toInterface(creditCard: CreditCard): TCreditCard {
    return {
      id: creditCard.id,
      icon: creditCard.icon,
      name: creditCard.name,
      brand: creditCard.brand,
      limit: creditCard.limit,
      color: creditCard.color,
      dueDay: creditCard.dueDay,
      isActive: creditCard.isActive,
      closingDay: creditCard.closingDay,
      description: creditCard.description,
      lastFourDigits: creditCard.lastFourDigits,
      createdAt: creditCard.createdAt,
      updatedAt: creditCard.updatedAt,
      deletedAt: creditCard.deletedAt,
    };
  }

  /** Rótulos de bandeira usados pelo `<select>` do form (`Visa`, `Mastercard`, …). */
  public static get brands(): Array<string> {
    return CreditCardBrandsList.map(
      (brand) => brand[0] + brand.slice(1).toLowerCase(),
    );
  }
}