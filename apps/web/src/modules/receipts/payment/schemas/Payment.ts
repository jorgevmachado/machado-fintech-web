import { Schema } from '@/src/shared/schema';

import { Beneficiary } from '@/src/modules/beneficiary/schemas';
import { Institution } from '@/src/modules/institution/schemas';
import { Payer } from '@/src/modules/payer/schemas';
import { Subcategory } from '@/src/modules/category/schemas';

import { Receipt } from '../../receipt/schemas';

import type { TPayment } from './types';

/**
 * Um pagamento é a ponte entre o recibo e o lançamento: ele carrega o recibo
 * confirmado mais as entidades que o originaram. Todas são validadas na criação
 * porque a tela assume que o pagamento listado está íntegro.
 */
export class Payment extends Schema {
  public readonly id: string;
  public readonly payer: Payer;
  public readonly amount: number;
  public readonly receipt: Receipt;
  public readonly subcategory: Subcategory;
  public readonly beneficiary: Beneficiary;
  public readonly payment_date: Date;
  public readonly description?: string;
  public readonly source_institution: Institution;
  public readonly destination_institution?: Institution;
  public readonly created_at: Date;
  public readonly updated_at?: Date;

  private constructor(props: TPayment) {
    super();
    this.id = props.id;
    this.payer = Payer.tryCreate(props.payer);
    this.amount = props.amount;
    this.receipt = Receipt.tryCreate(props.receipt);
    this.subcategory = Subcategory.tryCreate(props.subcategory);
    this.beneficiary = Beneficiary.tryCreate(props.beneficiary);
    this.payment_date = props.payment_date;
    this.description = props.description;
    this.source_institution = Institution.tryCreate(props.source_institution);
    this.destination_institution = props.destination_institution
      ? Institution.tryCreate(props.destination_institution)
      : undefined;
    this.created_at = props.created_at;
    this.updated_at = props.updated_at;
  }

  public static tryCreate(props: TPayment): Payment {
    Schema.validateDefaultSchemaDate({
      alias: 'payment',
      data: { createdAt: props.created_at, updatedAt: props.updated_at },
    });

    return new Payment(props);
  }

  public static toInterface(payment: Payment): TPayment {
    return {
      id: payment.id,
      amount: payment.amount,
      payer: Payer.toInterface(payment.payer),
      receipt: Receipt.toInterface(payment.receipt),
      subcategory: Subcategory.toInterface(payment.subcategory),
      beneficiary: Beneficiary.toInterface(payment.beneficiary),
      payment_date: payment.payment_date,
      description: payment.description,
      source_institution: Institution.toInterface(payment.source_institution),
      destination_institution: payment.destination_institution
        ? Institution.toInterface(payment.destination_institution)
        : undefined,
      created_at: payment.created_at,
      updated_at: payment.updated_at,
    };
  }
}
