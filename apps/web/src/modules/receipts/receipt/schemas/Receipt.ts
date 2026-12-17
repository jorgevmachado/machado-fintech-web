import { Schema } from '@/src/shared/schema';

import type { TReceipt } from './types';

import { ReceiptData } from './receipt-data';

export class Receipt extends Schema {
  public readonly id: string;
  public readonly data?: ReceiptData;
  public readonly status: TReceipt['status'];
  public readonly file_name: string;
  public readonly file_type: string;
  public readonly file_size: string;
  public readonly created_at: Date;
  public readonly updated_at?: Date;

  private constructor(props: TReceipt) {
    super();
    this.id = props.id;
    this.data = props.data ? ReceiptData.tryCreate(props.data) : undefined;
    this.status = props.status;
    this.file_name = props.file_name;
    this.file_type = props.file_type;
    this.file_size = props.file_size;
    this.created_at = props.created_at;
    this.updated_at = props.updated_at;
  }

  public static tryCreate(props: TReceipt): Receipt {
    Schema.validateDefaultSchemaDate({
      alias: 'receipt',
      data: { createdAt: props.created_at, updatedAt: props.updated_at },
    });

    return new Receipt(props);
  }

  public static toInterface(receipt: Receipt): TReceipt {
    return {
      id: receipt.id,
      data: receipt.data ? ReceiptData.toInterface(receipt.data) : undefined,
      status: receipt.status,
      file_name: receipt.file_name,
      file_type: receipt.file_type,
      file_size: receipt.file_size,
      created_at: receipt.created_at,
      updated_at: receipt.updated_at,
    };
  }
}
