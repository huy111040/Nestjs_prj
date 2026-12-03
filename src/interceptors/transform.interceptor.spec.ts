import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  const createContext = () =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
    }) as unknown as ExecutionContext;

  it('wraps regular responses in { success, message, data }', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);
    const next: CallHandler = { handle: () => of({ id: 1 }) };

    const result = await firstValueFrom(interceptor.intercept(createContext(), next));
    expect(result).toEqual({ success: true, message: 'OK', data: { id: 1 } });
  });

  it('passes through raw stream events when @SkipTransform() is set', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const interceptor = new TransformInterceptor(reflector);
    const rawEvent = { type: 'domain-event', data: { code: 'DN20261203001' } };
    const next: CallHandler = { handle: () => of(rawEvent) };

    const result = await firstValueFrom(interceptor.intercept(createContext(), next));
    expect(result).toBe(rawEvent);
  });
});

