import { AuthUser, CreditsSummary, PaymentTransaction, PublicAuthConfig } from '../types';

const SESSION_TOKEN_KEY = 'openkra_session_token';

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getStoredSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchPublicAuthConfig(): Promise<PublicAuthConfig> {
  const res = await fetch('/api/auth/config');
  if (!res.ok) {
    throw new Error('Failed to load authentication & billing configuration.');
  }
  return res.json();
}

export async function fetchCurrentSession(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
  credits: CreditsSummary | null;
  transactions: PaymentTransaction[];
}> {
  const res = await fetch('/api/auth/me', {
    headers: {
      ...getAuthHeaders(),
    },
    credentials: 'include',
  });
  if (!res.ok) {
    return { authenticated: false, user: null, credits: null, transactions: [] };
  }
  return res.json();
}

export async function getAuth0AuthorizeUrl(promptLogin = false): Promise<{
  url?: string;
  redirectUri: string;
  error?: string;
  message?: string;
}> {
  const params = new URLSearchParams({
    origin: window.location.origin,
  });
  if (promptLogin) params.set('prompt', 'login');

  const res = await fetch(`/api/auth/url?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      redirectUri: data.redirectUri || `${window.location.origin}/auth/callback`,
      error: data.error || 'AUTH0_ERROR',
      message: data.message || 'Unable to generate Auth0 login URL.',
    };
  }
  return data;
}

export async function logoutSession(): Promise<void> {
  setStoredSessionToken(null);
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  }).catch(() => {});
}

export async function initializePaystackPayment(packs = 1): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
  amountKes: number;
  checksToCredit: number;
  packs: number;
}> {
  const res = await fetch('/api/payments/paystack/initialize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      packs,
      origin: window.location.origin,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.message || 'Failed to initialize Paystack checkout.');
    err.code = data.error;
    throw err;
  }
  return data;
}

export async function verifyPaystackPayment(reference: string): Promise<{
  ok: boolean;
  alreadyProcessed?: boolean;
  checksAdded?: number;
  transaction?: PaymentTransaction;
  credits?: CreditsSummary;
  message?: string;
}> {
  const res = await fetch('/api/payments/paystack/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({ reference }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.message || data.error || 'Payment verification failed.');
    err.code = data.error;
    throw err;
  }
  return data;
}

export async function fetchPaymentHistory(): Promise<{
  credits: CreditsSummary;
  transactions: PaymentTransaction[];
}> {
  const res = await fetch('/api/payments/history', {
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Failed to load payment history.');
  }
  return res.json();
}
