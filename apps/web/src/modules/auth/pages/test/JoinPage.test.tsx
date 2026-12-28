import { useCallback, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Form, useAlert, useLoading, type FormProps } from '@fintech/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import JoinPage from '../JoinPage';
import { loginAction, registerAction } from '../../actions';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('@fintech/ui', () => ({
  Button: ({ children, onClick }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button onClick={onClick}>{children}</button>
  ),
  Form: jest.fn(() => null),
  Lang: ({ langKey }: { langKey: string }) => <span>{langKey}</span>,
  Text: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  useAlert: jest.fn(() => ({ showAlert: jest.fn() })),
  useLoading: jest.fn(() => ({ execute: jest.fn(), isLoading: false })),
}));

jest.mock('../../actions', () => ({
  loginAction: jest.fn(),
  registerAction: jest.fn(),
}));

function formProps(): FormProps {
  const props = jest.mocked(Form).mock.calls.at(-1)?.[0];
  if (!props) {
    throw new Error('Expected the auth form to be rendered.');
  }
  return props;
}

describe('JoinPage', () => {
  const push = jest.fn();
  const showAlert = jest.fn();
  const execute = jest.fn();
  let searchParams = new URLSearchParams();

  beforeEach(() => {
    searchParams = new URLSearchParams();
    execute.mockImplementation(async (callback: () => Promise<unknown>) => callback());
    jest.mocked(usePathname).mockReturnValue('/join');
    jest.mocked(useRouter).mockReturnValue({ push } as never);
    jest.mocked(useSearchParams).mockImplementation(() => searchParams as never);
    jest.mocked(useAlert).mockReturnValue({ showAlert } as never);
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
  });

  afterEach(() => jest.resetAllMocks());

  it('defaults to login and shows the login action result', async () => {
    jest.mocked(loginAction).mockResolvedValueOnce({
      status: 'error',
      message: 'Invalid credentials',
    });
    render(<JoinPage />);

    expect(screen.getByText('auth.login.title')).toBeTruthy();
    expect(formProps().fields).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'mode', value: 'login', hidden: true }),
    ]));
    await formProps().onSuccess?.({ email: 'user@example.com' });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(loginAction).toHaveBeenCalledWith({ email: 'user@example.com' });
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'Invalid credentials',
      position: 'top-right',
    });
  });

  it('switches between login and register modes and updates the URL', () => {
    render(<JoinPage />);

    fireEvent.click(screen.getByRole('button'));
    expect(push).toHaveBeenCalledWith('/join?mode=register');
    expect(screen.getByText('auth.register.title')).toBeTruthy();
    expect(formProps().fields).toHaveLength(7);

    fireEvent.click(screen.getByRole('button'));
    expect(push).toHaveBeenLastCalledWith('/join?mode=login');
    expect(screen.getByText('auth.login.title')).toBeTruthy();
  });

  it('registers successfully then switches to login and reports validation errors', async () => {
    searchParams = new URLSearchParams('mode=register&next=%2Fhome');
    jest.mocked(registerAction).mockResolvedValueOnce({
      status: 'success',
      message: 'Registration complete',
    });
    render(<JoinPage />);

    await act(async () => {
      await formProps().onSuccess?.({ name: 'New user' });
    });
    expect(execute).toHaveBeenCalledTimes(1);
    expect(registerAction).toHaveBeenCalledWith({ name: 'New user' });
    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'Registration complete',
      position: 'top-right',
    });
    expect(push).toHaveBeenCalledWith('/join?mode=login&next=%2Fhome');
    expect(formProps().fields).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'mode', value: 'login', hidden: true }),
    ]));

    formProps().onError?.({ isInvalid: true, fields: {} });
    expect(showAlert).toHaveBeenLastCalledWith({
      variant: 'error',
      message: 'auth.form.error',
      position: 'top-right',
    });
  });

  it('keeps the register mode when the registration fails', async () => {
    searchParams = new URLSearchParams('mode=register');
    jest.mocked(registerAction).mockResolvedValueOnce({
      status: 'error',
      message: 'Email already used',
    });
    render(<JoinPage />);

    await act(async () => {
      await formProps().onSuccess?.({ name: 'New user' });
    });

    expect(showAlert).toHaveBeenCalledWith({
      variant: 'error',
      message: 'Email already used',
      position: 'top-right',
    });
    expect(push).not.toHaveBeenCalled();
  });

  it('reports a successful login', async () => {
    jest.mocked(loginAction).mockResolvedValueOnce({
      status: 'success',
      message: 'Welcome',
    });
    render(<JoinPage />);

    await act(async () => {
      await formProps().onSuccess?.({ credential: 'user@example.com', password: 'secret' });
    });

    expect(showAlert).toHaveBeenCalledWith({
      variant: 'success',
      message: 'Welcome',
      position: 'top-right',
    });
  });

  it.each(['unknown', ''])('falls back to login for invalid mode %s', (mode) => {
    searchParams = new URLSearchParams(mode ? `mode=${mode}` : '');
    render(<JoinPage />);

    expect(screen.getByText('auth.login.title')).toBeTruthy();
  });

  it.each([
    ['', 'auth.login.submitting'],
    ['mode=register', 'auth.register.submitting'],
  ])('marks the submit button as loading without unmounting the form for %s', (query, expectedKey) => {
    searchParams = new URLSearchParams(query);
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    render(<JoinPage />);

    expect(formProps().actions?.submit).toEqual(expect.objectContaining({
      isLoading: true,
      loadingText: expectedKey,
    }));
    expect(screen.getByText(`auth.${query ? 'register' : 'login'}.title`)).toBeTruthy();
    expect(Form).toHaveBeenCalledTimes(1);
  });

  it('keeps the same initialValues reference while loading so the form does not reset', () => {
    const { rerender } = render(<JoinPage />);
    const before = formProps().initialValues;

    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    rerender(<JoinPage />);

    expect(formProps().initialValues).toBe(before);
  });

  it.each([
    ['', loginAction, 'auth.login.title'],
    ['mode=register', registerAction, 'auth.register.title'],
  ])('ignores a reentrant submit while a request is in flight for %s', async (query, action, titleKey) => {
    searchParams = new URLSearchParams(query);
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    render(<JoinPage />);

    await formProps().onSuccess?.({ credential: 'user@example.com' });

    expect(action).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
    expect(screen.getByText(titleKey)).toBeTruthy();
  });

  it('ignores a mode switch while a request is in flight', () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    render(<JoinPage />);

    fireEvent.click(screen.getByRole('button'));

    expect(push).not.toHaveBeenCalled();
    expect(screen.getByText('auth.login.title')).toBeTruthy();
  });

  it('keeps the form mounted and clears the submit loading state when the request finishes', () => {
    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: true } as never);
    const { rerender } = render(<JoinPage />);
    expect(formProps().actions?.submit).toEqual(expect.objectContaining({ isLoading: true }));

    jest.mocked(useLoading).mockReturnValue({ execute, isLoading: false } as never);
    rerender(<JoinPage />);

    expect(formProps().actions?.submit).toEqual(expect.objectContaining({
      isLoading: false,
      children: 'auth.login.submit',
    }));
    expect(screen.getByText('auth.login.title')).toBeTruthy();
  });

  it('toggles the submit loading state across the real execute lifecycle', async () => {
    let settleRequest: (value: { status: string, message: string }) => void = () => {};
    const request = new Promise<{ status: string, message: string }>((resolve) => {
      settleRequest = resolve;
    });
    jest.mocked(loginAction).mockReturnValueOnce(request);
    jest.mocked(useLoading).mockImplementation(() => {
      const [isLoading, setIsLoading] = useState(false);
      const runExecute = useCallback(async <T,>(callback: () => Promise<T>) => {
        setIsLoading(true);
        try {
          return await callback();
        } finally {
          setIsLoading(false);
        }
      }, []);
      return { execute: runExecute, isLoading } as never;
    });
    render(<JoinPage />);
    expect(formProps().actions?.submit).toEqual(expect.objectContaining({ isLoading: false }));

    let submission: Promise<unknown> = Promise.resolve();
    act(() => {
      submission = Promise.resolve(
        formProps().onSuccess?.({ credential: 'user@example.com' }),
      );
    });
    expect(formProps().actions?.submit).toEqual(expect.objectContaining({ isLoading: true }));

    await act(async () => {
      settleRequest({ status: 'success', message: 'Welcome' });
      await submission;
    });

    expect(formProps().actions?.submit).toEqual(expect.objectContaining({ isLoading: false }));
  });
});
