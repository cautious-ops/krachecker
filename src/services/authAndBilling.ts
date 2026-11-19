import {
  AdminOverviewResponse,
  AuthUser,
  CreditsSummary,
  PaymentTransaction,
  PublicAuthConfig,
  SiteLicenseRecord,
} from '../types';

const SESSION_TOKEN_KEY = 'kra_checker_session_token';

export function getStoredSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY) || localStorage.getItem('openkra_session_token');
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
      localStorage.removeItem('openkra_session_token');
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
  const params = new URLSearchParams({
    origin: window.location.origin,
  });
  const res = await fetch(`/api/auth/config?${params.toString()}`, {
    headers: {
      ...getAuthHeaders(),
    },
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Failed to load login & billing configuration.');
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
  const data = await res.json();
  if (data._sessionToken) {
    setStoredSessionToken(data._sessionToken);
  }
  return data;
}

export async function getLoginAuthorizeUrl(promptLogin = false): Promise<{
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
      error: data.error || 'LOGIN_ERROR',
      message: data.message || 'Unable to generate login URL.',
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

export async function initializePaystackPayment(
  checksCount = 1,
  guestEmail?: string
): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
  amountKes: number;
  checksCount: number;
  isGuest: boolean;
}> {
  const res = await fetch('/api/payments/paystack/initialize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      checksCount,
      email: guestEmail,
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

export async function initializeSiteLicensePayment(
  email: string,
  targetDomain: string
): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
  amountKes: number;
  targetDomain: string;
}> {
  const res = await fetch('/api/payments/paystack/initialize-license', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      email,
      targetDomain,
      origin: window.location.origin,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.message || 'Failed to initialize site license checkout.');
    err.code = data.error;
    throw err;
  }
  return data;
}

export async function verifyPaystackPayment(reference: string): Promise<{
  ok: boolean;
  alreadyProcessed?: boolean;
  purchaseType?: 'checks' | 'site_license';
  checksAdded?: number;
  transaction?: PaymentTransaction;
  _sessionToken?: string;
  guestToken?: string;
  user?: AuthUser | null;
  credits?: CreditsSummary | null;
  license?: SiteLicenseRecord;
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
  if (data._sessionToken) {
    setStoredSessionToken(data._sessionToken);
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

export async function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  const res = await fetch('/api/admin/overview', {
    headers: { ...getAuthHeaders() },
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Failed to load administrator dashboard.');
  }
  return data;
}
