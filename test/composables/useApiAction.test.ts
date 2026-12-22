import { afterEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { markCancelled, useApiAction, useNuxtApp, useToast } from '#imports';
import { fetchError } from '../fetch';

/** A call that waits until the test settles it */
function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { call: () => promise, resolve, reject };
}

const invalid = () =>
  fetchError(422, {
    message: 'The name field is required.',
    errors: { name: ['The name field is required.'] },
  });

function toasts() {
  return useToast().toasts.value.map(({ color, label }) => ({ color, label }));
}

afterEach(() => useToast().hideToast());

describe('useApiAction', () => {
  it('is loading while the call runs, through a success', async () => {
    const { run, loading } = useApiAction();
    const save = pending<{ id: number }>();

    const result = run(save.call);
    expect(loading.value).toBe(true);

    save.resolve({ id: 1 });
    expect(await result).toEqual({ ok: true, data: { id: 1 } });
    expect(loading.value).toBe(false);
  });

  it('is loading while the call runs, through a failure, and gives the error', async () => {
    const { run, loading, errorData } = useApiAction();
    const save = pending<undefined>();
    const error = invalid();

    const result = run(save.call);
    expect(loading.value).toBe(true);

    save.reject(error);
    expect(await result).toEqual({ ok: false, error });
    expect(loading.value).toBe(false);
    expect(errorData.value).toEqual({
      message: 'The name field is required.',
      errors: { name: ['The name field is required.'] },
      language: 'en',
    });
  });

  it('shows nothing when the user cancelled a step of the call, and still undoes', async () => {
    const { run, errorData } = useApiAction();
    const error = fetchError(423, {
      message: 'Password confirmation required.',
    });
    markCancelled(error);
    const onError = vi.fn();

    const result = await run(() => Promise.reject(error), {
      errorToast: true,
      onError,
    });

    expect(result).toEqual({ ok: false, error });
    expect(onError).toHaveBeenCalledWith(error);
    expect(errorData.value).toBeUndefined();
    expect(toasts()).toEqual([]);
  });

  it('tells a success without a body (204) from a failure', async () => {
    const { run } = useApiAction();

    expect(await run(() => Promise.resolve(undefined))).toEqual({
      ok: true,
      data: undefined,
    });
  });

  it('clears the error when the next run starts', async () => {
    const { run, errorData } = useApiAction();
    await run(() => Promise.reject(invalid()));
    expect(errorData.value).toBeDefined();

    const retry = pending<undefined>();
    const result = run(retry.call);
    expect(errorData.value).toBeUndefined();

    retry.resolve(undefined);
    await result;
    expect(errorData.value).toBeUndefined();
  });

  it('shows a green toast after a success, with a text or one from the answer', async () => {
    const { run } = useApiAction();

    await run(() => Promise.resolve(), { success: 'Saved.' });
    expect(toasts()).toEqual([{ color: 'green', label: 'Saved.' }]);

    await run(() => Promise.resolve({ name: 'Ada' }), {
      success: (data) => `${data.name} was invited.`,
    });
    expect(toasts()).toEqual([{ color: 'green', label: 'Ada was invited.' }]);
  });

  it('hides its own toast when the next run starts, and leaves other toasts', async () => {
    const { createToast } = useToast();
    createToast({ label: 'Welcome back.' });
    const { run } = useApiAction();
    await run(() => Promise.resolve(), { success: 'Saved.' });

    const retry = pending<undefined>();
    const result = run(retry.call);
    expect(toasts()).toEqual([{ color: undefined, label: 'Welcome back.' }]);

    retry.resolve(undefined);
    await result;
  });

  it('shows no toast after a failure by default', async () => {
    const { run } = useApiAction();

    await run(() => Promise.reject(invalid()), { success: 'Saved.' });
    expect(toasts()).toEqual([]);
  });

  it("shows the API's first message in a red toast with errorToast", async () => {
    const { run } = useApiAction();

    await run(() => Promise.reject(invalid()), { errorToast: true });
    expect(toasts()).toEqual([
      { color: 'red', label: 'The name field is required.' },
    ]);
  });

  it('marks the toast with the language the API answered in', async () => {
    const { run } = useApiAction();
    const refused = fetchError(
      422,
      { message: 'De offerte is niet meer geldig.' },
      { 'Content-Language': 'nl' },
    );

    await run(() => Promise.reject(refused), { errorToast: true });
    expect(useToast().toasts.value[0]).toMatchObject({
      label: 'De offerte is niet meer geldig.',
      lang: 'nl',
    });
  });

  it('says something went wrong, or that the browser was offline, without a message', async () => {
    const { t } = useNuxtApp().$i18n;
    const { run } = useApiAction();

    await run(() => Promise.reject(fetchError(500, '<html>')), {
      errorToast: true,
    });
    expect(toasts()).toEqual([{ color: 'red', label: t('error.general') }]);

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await run(() => Promise.reject(new TypeError('Failed to fetch')), {
      errorToast: true,
    });
    vi.restoreAllMocks();
    expect(toasts()).toEqual([{ color: 'red', label: t('error.offline') }]);
  });

  it('rolls back after a failure', async () => {
    const { run, errorData } = useApiAction();
    const value = ref(false);
    const error = invalid();
    const onError = vi.fn(() => {
      value.value = true;
    });

    await run(() => Promise.reject(error), { onError });

    expect(onError).toHaveBeenCalledWith(error);
    expect(value.value).toBe(true);
    expect(errorData.value).toBeDefined();
  });

  it('does not roll back after a success', async () => {
    const onError = vi.fn();
    await useApiAction().run(() => Promise.resolve(), { onError });

    expect(onError).not.toHaveBeenCalled();
  });

  it('refuses a second run of the same action while the first runs', async () => {
    const { run, loading, errorData } = useApiAction();
    const first = pending<string>();
    const second = vi.fn(() => Promise.reject(invalid()));
    const onError = vi.fn();

    const result = run(first.call, { success: 'Saved.' });
    expect(await run(second, { onError, errorToast: true })).toEqual({
      ok: false,
    });
    expect(second).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(loading.value).toBe(true);
    expect(errorData.value).toBeUndefined();

    first.resolve('first');
    expect(await result).toEqual({ ok: true, data: 'first' });
    expect(toasts()).toEqual([{ color: 'green', label: 'Saved.' }]);

    const again = vi.fn(() => Promise.resolve('again'));
    expect(await run(again)).toEqual({ ok: true, data: 'again' });
  });

  it('runs different actions at the same time, each with its own state', async () => {
    const save = useApiAction();
    const toggle = useApiAction();
    const saving = pending<undefined>();
    const rollback = vi.fn();

    const saved = save.run(saving.call);
    const toggled = await toggle.run(() => Promise.reject(invalid()), {
      onError: rollback,
    });

    expect(toggled.ok).toBe(false);
    expect(rollback).toHaveBeenCalledOnce();
    expect(save.loading.value).toBe(true);
    expect(toggle.loading.value).toBe(false);
    expect(save.errorData.value).toBeUndefined();
    expect(toggle.errorData.value).toBeDefined();

    saving.resolve(undefined);
    expect((await saved).ok).toBe(true);
  });
});
