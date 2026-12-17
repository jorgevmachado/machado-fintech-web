import { DateVO } from '@fintech/shared';

import type { TReceiptData, TReceiptDataField } from './types';

/**
 * Campos extraídos do recibo pelo OCR, cada um com o `status` da extração.
 *
 * As duas datas são validadas na criação: o resto do app assume que, quando
 * `status` é `FOUND`, o `value` é utilizável. Sem a validação, um
 * `due_date` malformado só estouraria na tela.
 */
export class ReceiptData {
  public readonly fine: TReceiptDataField<number>;
  public readonly payer: TReceiptDataField<string>;
  public readonly barcode: TReceiptDataField<string>;
  public readonly due_date: TReceiptDataField<Date>;
  public readonly discount: TReceiptDataField<number>;
  public readonly category: TReceiptDataField<string>;
  public readonly interest: TReceiptDataField<number>;
  public readonly description: TReceiptDataField<string>;
  public readonly paid_amount: TReceiptDataField<number>;
  public readonly beneficiary: TReceiptDataField<string>;
  public readonly payment_date: TReceiptDataField<Date>;
  public readonly total_charges: TReceiptDataField<number>;
  public readonly authentication: TReceiptDataField<string>;
  public readonly transaction_id: TReceiptDataField<string>;
  public readonly effective_payer: TReceiptDataField<string>;
  public readonly document_amount: TReceiptDataField<number>;
  public readonly source_institution: TReceiptDataField<string>;
  public readonly destination_institution: TReceiptDataField<string>;

  private constructor(props: TReceiptData) {
    this.fine = props.fine;
    this.payer = props.payer;
    this.barcode = props.barcode;
    this.due_date = props.due_date;
    this.discount = props.discount;
    this.category = props.category;
    this.interest = props.interest;
    this.description = props.description;
    this.paid_amount = props.paid_amount;
    this.beneficiary = props.beneficiary;
    this.payment_date = props.payment_date;
    this.total_charges = props.total_charges;
    this.authentication = props.authentication;
    this.transaction_id = props.transaction_id;
    this.effective_payer = props.effective_payer;
    this.document_amount = props.document_amount;
    this.source_institution = props.source_institution;
    this.destination_institution = props.destination_institution;
  }

  public static tryCreate(props: TReceiptData): ReceiptData {
    if (props.due_date?.value) {
      const dueDateResult = DateVO.tryCreate(props.due_date.value);
      if (dueDateResult.isFailure) {
        throw new Error(`Invalid receipt due_date: ${props.due_date.value}`);
      }
    }

    if (props.payment_date?.value) {
      const paymentDateResult = DateVO.tryCreate(props.payment_date.value);
      if (paymentDateResult.isFailure) {
        throw new Error(`Invalid receipt payment_date: ${props.payment_date.value}`);
      }
    }

    return new ReceiptData(props);
  }

  public static toInterface(data: ReceiptData): TReceiptData {
    return {
      fine: data.fine,
      payer: data.payer,
      barcode: data.barcode,
      due_date: data.due_date,
      discount: data.discount,
      category: data.category,
      interest: data.interest,
      description: data.description,
      paid_amount: data.paid_amount,
      beneficiary: data.beneficiary,
      payment_date: data.payment_date,
      total_charges: data.total_charges,
      authentication: data.authentication,
      transaction_id: data.transaction_id,
      effective_payer: data.effective_payer,
      document_amount: data.document_amount,
      source_institution: data.source_institution,
      destination_institution: data.destination_institution,
    };
  }
}
