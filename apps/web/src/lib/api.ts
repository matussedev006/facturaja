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

const DEFAULT_API_BASE_URL = 'https://facturaja-app.onrender.com'

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path
  }

  const rawBaseUrl = (import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL).trim()
  const baseUrl = rawBaseUrl.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  return `${baseUrl}${normalizedPath}`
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

  const targetUrl = resolveApiUrl(path)

  const response = await fetch(targetUrl, {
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