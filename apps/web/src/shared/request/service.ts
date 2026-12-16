import { NextResponse } from 'next/server';
import { Result } from '@fintech/shared';

import { getServerSession } from '@/src/modules/auth/session';
import { ServiceValidationError } from '@/src/shared/services';
import { RequestError } from './error';

class RequestService {
  /**
   * Body/query inválido é erro do cliente, não do servidor: `RequestError` cobre o
   * JSON malformado e `ServiceValidationError` cobre o que os `toPersistApiData`
   * dos módulos validam. Sem a segunda, toda validação de módulo virava 500.
   */
  public requestValidationResponse(error: unknown): NextResponse | undefined {
    if (!(error instanceof RequestError) && !(error instanceof ServiceValidationError)) {
      return undefined;
    }
    return NextResponse.json({ message: error.message } ,{ status: 400 });
  }

  public getApiErrorStatusCode(result: Result<unknown>): number {
    if (!result.isFailure) {
      return 200;
    }

    const [error] = result.errors as unknown[];
    if (
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode >= 400 &&
      error.statusCode <= 599
    ) {
      return error.statusCode;
    }

    return 422;
  }

  public isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  public async readJsonObject(request: Pick<Request, 'json'>): Promise<Record<string, unknown>> {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new RequestError('Request body must contain valid JSON.');
    }

    if (!this.isRecord(body)) {
      throw new RequestError('Request body must be a JSON object.');
    }

    return body;
  }

  public async execute<T ,>(
    callback: (token: string) => Promise<Result<T>>,
    errorMessage: string = 'An error occurred while processing the request.'
  ): Promise<NextResponse> {
    const session = await getServerSession();

    if (!session.isAuthenticated || !session.token) {
      return NextResponse.json({ message: 'Unauthorized' } ,{ status: 401 });
    }

    try {
      const response = await callback(session.token);

      if (response.isFailure) {
        return NextResponse.json({ message: response.error } ,{ status: this.getApiErrorStatusCode(response) });
      }
      return NextResponse.json(response.instance);
    } catch (error) {
      const validationResponse = this.requestValidationResponse(error);

      if (validationResponse) {
        return validationResponse;
      }

      const message = error instanceof Error && error.message ?
        error.message :
        errorMessage;
      return NextResponse.json({ message } ,{ status: 500 });
    }
  }
}

export const requestService = new RequestService();