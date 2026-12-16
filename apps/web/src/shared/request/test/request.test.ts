import { Result } from '@fintech/shared';

import { getServerSession } from '@/src/modules/auth/session';
import { ServiceValidationError } from '@/src/shared/services';
import { RequestError } from '../error';
import { requestService } from '../service';

jest.mock('next/server', () => ({
  NextResponse: {
    json: jest.fn((body: unknown, init?: { status?: number }) => ({
      body,
      status: init?.status ?? 200,
    })),
  },
}));

jest.mock('@/src/modules/auth/session', () => ({
  getServerSession: jest.fn(),
}));

type MockResponse = { body: unknown; status: number };

function responseData(response: unknown): MockResponse {
  return response as MockResponse;
}

function failureWithErrors(errors: unknown[], error = 'request failed'): Result<unknown> {
  return { isFailure: true, errors, error } as unknown as Result<unknown>;
}

describe('requestService', () => {
  beforeEach(() => {
    jest.mocked(getServerSession).mockResolvedValue({
      isAuthenticated: true,
      token: 'valid-token',
    } as never);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('requestValidationResponse', () => {
    it.each([
      new RequestError('invalid JSON'),
      new ServiceValidationError('invalid data'),
    ])('maps client validation errors to 400', (error) => {
      expect(responseData(requestService.requestValidationResponse(error))).toEqual({
        body: { message: error.message },
        status: 400,
      });
    });

    it('does not map unrelated errors', () => {
      expect(requestService.requestValidationResponse(new Error('unexpected'))).toBeUndefined();
    });
  });

  describe('getApiErrorStatusCode', () => {
    it('returns 200 for successful results', () => {
      expect(requestService.getApiErrorStatusCode(Result.ok({}))).toBe(200);
    });

    it.each([400, 503, 599])('preserves valid upstream status %s', (statusCode) => {
      expect(requestService.getApiErrorStatusCode(failureWithErrors([{ statusCode }]))).toBe(statusCode);
    });

    it.each([
      ['a string', '503'],
      ['below the valid range', 399],
      ['above the valid range', 600],
      ['a null value', null],
      ['an array', []],
      ['an object without statusCode', {}],
    ])('uses 422 when the upstream error is %s', (_case, error) => {
      expect(requestService.getApiErrorStatusCode(failureWithErrors([error]))).toBe(422);
    });
  });

  describe('isRecord', () => {
    it('accepts a plain object and rejects null, arrays, and primitives', () => {
      expect(requestService.isRecord({ value: 1 })).toBe(true);
      expect(requestService.isRecord(null)).toBe(false);
      expect(requestService.isRecord([])).toBe(false);
      expect(requestService.isRecord('value')).toBe(false);
    });
  });

  describe('readJsonObject', () => {
    it('returns a parsed JSON object', async () => {
      await expect(
        requestService.readJsonObject({ json: async () => ({ value: 'ok' }) }),
      ).resolves.toEqual({ value: 'ok' });
    });

    it('throws RequestError when JSON parsing fails', async () => {
      await expect(
        requestService.readJsonObject({ json: async () => { throw new SyntaxError('invalid'); } }),
      ).rejects.toThrow(new RequestError('Request body must contain valid JSON.'));
    });

    it.each([null, [], 'text', 1, false])('rejects a non-object JSON body: %p', async (body) => {
      await expect(
        requestService.readJsonObject({ json: async () => body }),
      ).rejects.toThrow(new RequestError('Request body must be a JSON object.'));
    });
  });

  describe('execute', () => {
    it.each([
      [{ isAuthenticated: false, token: 'valid-token' }],
      [{ isAuthenticated: true }],
    ])('returns 401 without a fully authenticated session', async (session) => {
      jest.mocked(getServerSession).mockResolvedValue(session as never);

      const response = responseData(await requestService.execute(jest.fn()));

      expect(response).toEqual({ body: { message: 'Unauthorized' }, status: 401 });
    });

    it('passes the session token to the callback and returns successful data', async () => {
      const callback = jest.fn().mockResolvedValue(Result.ok({ id: 'item-1' }));

      const response = responseData(await requestService.execute(callback));

      expect(callback).toHaveBeenCalledWith('valid-token');
      expect(response).toEqual({ body: { id: 'item-1' }, status: 200 });
    });

    it('returns a mapped status for failed results', async () => {
      const callback = jest.fn().mockResolvedValue(failureWithErrors([{ statusCode: 503 }], 'upstream error'));

      const response = responseData(await requestService.execute(callback));

      expect(response).toEqual({ body: { message: 'upstream error' }, status: 503 });
    });

    it.each([
      [new RequestError('invalid JSON'), 400, 'invalid JSON'],
      [new ServiceValidationError('invalid input'), 400, 'invalid input'],
      [new Error('unexpected failure'), 500, 'unexpected failure'],
      [new Error(''), 500, 'Fallback message'],
      ['not an Error instance', 500, 'Fallback message'],
    ])('maps thrown errors to the expected response', async (error, status, message) => {
      const response = responseData(
        await requestService.execute(
          async () => { throw error; },
          'Fallback message',
        ),
      );

      expect(response).toEqual({ body: { message }, status });
    });
  });
});
