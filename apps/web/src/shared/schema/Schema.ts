import { DateVO } from '@fintech/shared';

type DefaultSchemaDates = {
  createdAt: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

type ValidateDefaultSchemaDatesParams = {
  alias: string;
  data: DefaultSchemaDates;
}

export abstract class Schema {
  public static validateDefaultSchemaDate({ alias, data }: ValidateDefaultSchemaDatesParams): void {
    const createdAtResult = DateVO.tryCreate(data.createdAt);
    if (createdAtResult.isFailure) {
      throw new Error(`Invalid ${alias} created_at: ${createdAtResult.error}`);
    }

    if (data.updatedAt) {
      const updatedAtResult = DateVO.tryCreate(data.updatedAt);
      if (updatedAtResult.isFailure) {
        throw new Error(`Invalid ${alias} updated_at: ${updatedAtResult.error}`);
      }
    }

    if (data.deletedAt) {
      const deletedAtResult = DateVO.tryCreate(data.deletedAt);
      if (deletedAtResult.isFailure) {
        throw new Error(`Invalid ${alias} deleted_at: ${deletedAtResult.error}`);
      }
    }
  }
}