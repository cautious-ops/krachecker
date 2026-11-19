import { TaxpayerType, IdLookupResult, PinVerifyResult, ApiSettings, CreditsSummary } from '../types';
import { getAuthHeaders } from './authAndBilling';

const SETTINGS_KEY = 'kra_pin_checker_settings';

export class KraAuthRequiredError extends Error {
  code = 'AUTH_REQUIRED' as const;
  constructor(
    message = 'Please sign in with Auth0 (10 free checks) or pay KSh 10 per check via Paystack.'
  ) {
    super(message);
    this.name = 'KraAuthRequiredError';
  }
}

export class KraPaymentRequiredError extends Error {
  code = 'PAYMENT_REQUIRED' as const;
  credits?: CreditsSummary;
  constructor(
    message = 'All 10 free checks are used. Pay KSh 10 per check via Paystack to continue.',
    credits?: CreditsSummary
  ) {
    super(message);
    this.name = 'KraPaymentRequiredError';
    this.credits = credits;
  }
}

export const DEFAULT_API_SETTINGS: ApiSettings = {
  mode: 'live',
  domain: 'krachecker.mwashcyber.co.ke',
  appUrl: 'https://krachecker.mwashcyber.co.ke',
  idConsumerKey: 'coj6mZALLuwJXAHNcZ3nXKxCdymRndlMoQoxX7YmAJWDnZ5w',
  idConsumerSecret: 'cCjQ6zoDwQBjRMdQ1A3ZHq79HvCjDkULMsq40U3PfAUdHgEQfISAMIZqZTZPGodZ',
  pinConsumerKey: 'lCogU8wvW7EcjFdCTWt6xZGtLCZIpyi50fAIBIjUUZ9rwfBj',
  pinConsumerSecret: 'gvXDXZJRKmNqWqrte4NrQAaG0ibxogvhoRTsHMv8CHrqShKbjKoWvz0VkxJ3nlwt',
  officeConsumerKey: 'wGfmzC7zmNntk1aMZFaJ7oHsh76DIlRyKvRlwZKfS3202VZQ',
  officeConsumerSecret: 'A7WdLmgDOlxoenjYdIjUYjyFXxToBLjWXoyVQts6zlkGxiQoZ9GMWHIs9vpPt0Ga',
};

export function getStoredApiSettings(): ApiSettings {
  try {
    const data = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('openkra_api_settings');
    if (data) {
      const parsed = JSON.parse(data);
      return {
        ...DEFAULT_API_SETTINGS,
        ...parsed,
        idConsumerKey: parsed.idConsumerKey || DEFAULT_API_SETTINGS.idConsumerKey,
        idConsumerSecret: parsed.idConsumerSecret || DEFAULT_API_SETTINGS.idConsumerSecret,
        pinConsumerKey: parsed.pinConsumerKey || DEFAULT_API_SETTINGS.pinConsumerKey,
        pinConsumerSecret: parsed.pinConsumerSecret || DEFAULT_API_SETTINGS.pinConsumerSecret,
        officeConsumerKey: parsed.officeConsumerKey || DEFAULT_API_SETTINGS.officeConsumerKey,
        officeConsumerSecret: parsed.officeConsumerSecret || DEFAULT_API_SETTINGS.officeConsumerSecret,
        domain: parsed.domain || DEFAULT_API_SETTINGS.domain,
        appUrl: parsed.appUrl || DEFAULT_API_SETTINGS.appUrl,
      };
    }
  } catch (e) {
    console.error('Failed to load settings from localStorage', e);
  }
  return DEFAULT_API_SETTINGS;
}

export function saveApiSettings(settings: ApiSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings to localStorage', e);
  }
}

async function handleApiResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));

  if (response.status === 401 || data.error === 'AUTH_REQUIRED') {
    throw new KraAuthRequiredError(data.message);
  }

  if (response.status === 402 || data.error === 'PAYMENT_REQUIRED') {
    throw new KraPaymentRequiredError(data.message, data.credits);
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || `Server responded with status ${response.status}`);
  }

  if (data.error) {
    throw new Error(data.error);
  }

  return data as T;
}

export async function lookupIdToPin(
  idNumber: string,
  taxpayerType: TaxpayerType = 'KE',
  settings?: ApiSettings
): Promise<IdLookupResult> {
  const currentSettings = settings || getStoredApiSettings();

  const response = await fetch('/api/kra/id-lookup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      idNumber: idNumber.trim(),
      taxpayerType,
      mode: currentSettings.mode,
      consumerKey: currentSettings.idConsumerKey,
      consumerSecret: currentSettings.idConsumerSecret,
    }),
  });

  return handleApiResponse<IdLookupResult>(response);
}

export async function verifyKraPin(
  pin: string,
  settings?: ApiSettings
): Promise<PinVerifyResult> {
  const currentSettings = settings || getStoredApiSettings();
  const cleanPin = pin.trim().toUpperCase();

  const response = await fetch('/api/kra/pin-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify({
      pin: cleanPin,
      mode: currentSettings.mode,
      consumerKey: currentSettings.pinConsumerKey,
      consumerSecret: currentSettings.pinConsumerSecret,
    }),
  });

  return handleApiResponse<PinVerifyResult>(response);
}
