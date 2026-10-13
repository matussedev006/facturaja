import { useSessionStore } from '@/stores/session'

export interface ApiErrorPayload {
  error: string
  details?: Array<{ path: string; message: string }>
}

export class ApiError extends Error {
  readonly status: number
  readonly details?: ApiErrorPayload['details']

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error)
    this.name = 'ApiError'
    this.status = status
    this.details = payload.details
  }
}

type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  authenticated?: boolean
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, authenticated = true, headers, ...requestOptions } = options
  const token = useSessionStore.getState().token
  const requestHeaders = new Headers(headers)

  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json')
  }
  if (authenticated && token) {
    requestHeaders.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(path, {
    ...requestOptions,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const contentType = response.headers.get('content-type')
  const payload: unknown = contentType?.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const errorPayload: ApiErrorPayload =
      typeof payload === 'object' && payload !== null && 'error' in payload
        ? {
            error: String(payload.error),
            details: 'details' in payload && Array.isArray(payload.details)
              ? payload.details as ApiErrorPayload['details']
              : undefined,
          }
        : { error: `Pedido falhou (${response.status}).` }
    throw new ApiError(response.status, errorPayload)
  }

  return payload as T
}
