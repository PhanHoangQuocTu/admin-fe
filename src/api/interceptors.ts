import axios, { type AxiosError, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { refreshSession } from '@/api/admin/auth-client';
import { HttpStatus } from '@/enums/enum';
import { useSessionStore } from '@/stores';
import type { IApiError } from '@/types/type';

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean; _sessionRevision?: number };

export const requestInterceptor = (config: RetriableConfig): InternalAxiosRequestConfig => {
  const { accessToken, sessionRevision } = useSessionStore.getState();
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
    config._sessionRevision = sessionRevision;
  }
  return config;
};

export const successInterceptor = (response: AxiosResponse): AxiosResponse => response;

/** Turn any axios failure into the `IApiError` shape the app relies on. */
export const normalizeApiError = (error: unknown): IApiError => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { meta?: { code?: number; message?: string }; message?: string; code?: string }
      | undefined;

    return {
      status: error.response?.status ?? 0,
      message: data?.meta?.message || data?.message || error.message,
      code: data?.code ?? data?.meta?.code ?? error.code,
      details: error.response?.data,
    };
  }

  return {
    status: 0,
    message: error instanceof Error ? error.message : 'Unknown error',
  };
};

export const createErrorInterceptor = (instance: AxiosInstance) => async (error: AxiosError) => {
  const original = error.config as RetriableConfig | undefined;
  const state = useSessionStore.getState();

  if (
    error.response?.status === HttpStatus.UNAUTHORIZED &&
    original &&
    !original._retry &&
    original._sessionRevision === state.sessionRevision &&
    state.accessToken &&
    !original.signal?.aborted
  ) {
    original._retry = true;
    const previousHeader = original.headers.get('Authorization');
    const token = previousHeader === `Bearer ${state.accessToken}` ? await refreshSession() : state.accessToken;

    if (token && useSessionStore.getState().sessionRevision === state.sessionRevision) {
      original.headers.set('Authorization', `Bearer ${token}`);
      return instance(original);
    }
  }

  return Promise.reject(normalizeApiError(error));
};

/** Wire auth + error handling into an axios instance. */
export const attachInterceptors = (instance: AxiosInstance) => {
  instance.interceptors.request.use(requestInterceptor);
  instance.interceptors.response.use(successInterceptor, createErrorInterceptor(instance));
};
