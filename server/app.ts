import express from 'express';
import crypto from 'crypto';
import dotenv from 'dotenv';
import {
  generateDeterministicTaxpayer,
  generateDeterministicPinVerification,
} from '../src/utils/kraMockData';
import {
  PRICE_PER_CHECK_KES,
  FREE_CHECKS_ALLOWANCE,
  SITE_LICENSE_PRICE_KES,
  UserRecord,
  upsertAuth0User,
  ensureGuestUser,
  hydrateUserFromSession,
  getUserCreditsSummary,
  consumeCheckCredit,
  createPendingTransaction,
  getTransaction,
  markTransactionVerified,
  markTransactionFailed,
  getUserTransactions,
} from './store';
import {
  createSessionToken,
  createOAuthStateToken,
  verifyOAuthStateToken,
  extractSessionFromRequest,
  setSessionCookie,
  clearSessionCookie,
} from './auth';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Saved fallback KRA gateway credentials (Vercel / server env vars ALWAYS take priority)
const DEFAULT_KEYS = {
  ID_KEY: 'coj6mZALLuwJXAHNcZ3nXKxCdymRndlMoQoxX7YmAJWDnZ5w',
  ID_SECRET: 'cCjQ6zoDwQBjRMdQ1A3ZHq79HvCjDkULMsq40U3PfAUdHgEQfISAMIZqZTZPGodZ',
  PIN_KEY: 'lCogU8wvW7EcjFdCTWt6xZGtLCZIpyi50fAIBIjUUZ9rwfBj',
  PIN_SECRET: 'gvXDXZJRKmNqWqrte4NrQAaG0ibxogvhoRTsHMv8CHrqShKbjKoWvz0VkxJ3nlwt',
  DOMAIN: 'krachecker.mwashcyber.co.ke',
  APP_URL: 'http://localhost:3000',
};

function getKraApiBaseUrl(): string {
  return (process.env.KRA_API_BASE_URL || 'https://api.kra.go.ke').replace(/\/+$/, '');
}

function getKraCredentials(kind: 'id' | 'pin'): { key: string; secret: string } {
  if (kind === 'pin') {
    return {
      key: (process.env.KRA_PIN_CONSUMER_KEY || DEFAULT_KEYS.PIN_KEY).trim(),
      secret: (process.env.KRA_PIN_CONSUMER_SECRET || DEFAULT_KEYS.PIN_SECRET).trim(),
    };
  }
  return {
    key: (process.env.KRA_ID_CONSUMER_KEY || DEFAULT_KEYS.ID_KEY).trim(),
    secret: (process.env.KRA_ID_CONSUMER_SECRET || DEFAULT_KEYS.ID_SECRET).trim(),
  };
}

function getAuth0Config() {
  const rawDomain =
    process.env.AUTH0_DOMAIN ||
    process.env.VITE_AUTH0_DOMAIN ||
    process.env.NEXT_PUBLIC_AUTH0_DOMAIN ||
    '';
  const domain = rawDomain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const clientId = (
    process.env.AUTH0_CLIENT_ID ||
    process.env.VITE_AUTH0_CLIENT_ID ||
    process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID ||
    ''
  ).trim();
  const clientSecret = (process.env.AUTH0_CLIENT_SECRET || '').trim();
  return {
    domain,
    clientId,
    clientSecret,
    configured: Boolean(domain && clientId && clientSecret),
  };
}

function getPaystackConfig() {
  const secretKey = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  const publicKey = (
    process.env.PAYSTACK_PUBLIC_KEY ||
    process.env.VITE_PAYSTACK_PUBLIC_KEY ||
    process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ||
    ''
  ).trim();
  return {
    secretKey,
    publicKey,
    configured: Boolean(secretKey),
  };
}

function getAppDomain(): string {
  return (process.env.APP_DOMAIN || DEFAULT_KEYS.DOMAIN).trim();
}

function resolveBaseOrigin(req: express.Request, candidateOrigin?: unknown): string {
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const reqHost = forwardedHost || req.headers.host || '';
  const reqHostNoPort = reqHost.split(':')[0].toLowerCase();
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = protoHeader || (reqHostNoPort === 'localhost' || reqHostNoPort === '127.0.0.1' ? 'http' : 'https');

  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  let configuredAppHost = '';
  if (configuredAppUrl) {
    try {
      configuredAppHost = new URL(configuredAppUrl).hostname.toLowerCase();
    } catch {
      // ignore invalid APP_URL
    }
  }

  const appDomain = getAppDomain().toLowerCase();

  if (typeof candidateOrigin === 'string' && candidateOrigin.startsWith('http')) {
    try {
      const parsed = new URL(candidateOrigin);
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.endsWith('.run.app') ||
        host.endsWith('.vercel.app') ||
        host === appDomain ||
        host.endsWith(`.${appDomain}`) ||
        (reqHostNoPort && host === reqHostNoPort) ||
        (configuredAppHost && host === configuredAppHost)
      ) {
        return parsed.origin;
      }
    } catch {
      // fall through
    }
  }

  if (reqHost) {
    return `${proto}://${reqHost}`;
  }

  if (configuredAppUrl) {
    return configuredAppUrl;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '')}`;
  }

  return DEFAULT_KEYS.APP_URL;
}

function issueUserSessionToken(user: UserRecord): string {
  return createSessionToken({
    sub: user.sub,
    email: user.email,
    name: user.name,
    picture: user.picture,
    isGuest: Boolean(user.isGuest),
    freeChecksRemaining: user.freeChecksRemaining,
    paidChecksRemaining: user.paidChecksRemaining,
    totalChecksUsed: user.totalChecksUsed,
    creditedRefs: user.creditedRefs,
    updatedAt: user.updatedAt,
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeJwtPayload(jwt: string): Record<string, any> | null {
  try {
    const parts = jwt.split('.');
    if (parts.length < 2) return null;
    const padded = parts[1] + '='.repeat((4 - (parts[1].length % 4)) % 4);
    const json = Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Memory token cache for KRA OAuth
const tokenCache: Record<string, { token: string; expiresAt: number }> = {};

async function getKraAccessToken(
  kind: 'id' | 'pin'
): Promise<{ token: string | null; error?: string; status?: number }> {
  const { key, secret } = getKraCredentials(kind);
  const baseUrl = getKraApiBaseUrl();

  if (!key || !secret) {
    return { token: null, error: 'KRA consumer key/secret not configured.' };
  }

  const cacheKey = `${baseUrl}:${key}:${secret}`;
  const now = Date.now();

  if (tokenCache[cacheKey] && tokenCache[cacheKey].expiresAt > now + 60000) {
    return { token: tokenCache[cacheKey].token };
  }

  try {
    const authHeader = `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
    const tokenUrl = `${baseUrl}/v1/token/generate?grant_type=client_credentials`;

    const response = await fetch(tokenUrl, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });

    const rawText = await response.text();
    let data: any = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { raw: rawText.slice(0, 200) };
    }

    if (!response.ok) {
      const detail =
        data.error_description ||
        data.errorMessage ||
        data.ErrorMessage ||
        data.error ||
        data.message ||
        data.raw ||
        `HTTP ${response.status}`;
      console.warn(`[KRA Token] Failed (${response.status}): ${detail}`);
      return {
        token: null,
        status: response.status,
        error: `KRA OAuth rejected credentials (HTTP ${response.status}): ${detail}`,
      };
    }

    if (data && data.access_token) {
      const expiresIn = parseInt(data.expires_in, 10) || 3599;
      tokenCache[cacheKey] = {
        token: data.access_token,
        expiresAt: now + expiresIn * 1000,
      };
      return { token: data.access_token };
    }

    return {
      token: null,
      error: 'KRA OAuth response did not include an access_token.',
    };
  } catch (err: any) {
    console.warn('[KRA Token Error]', err.message);
    return {
      token: null,
      error: `Unable to reach KRA OAuth server: ${err.message || 'Network timeout'}`,
    };
  }
}

function requireAuthenticatedUser(req: express.Request, res: express.Response): UserRecord | null {
  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({
      error: 'AUTH_REQUIRED',
      message: 'Please login (10 free checks) or pay KSh 10 per check via Paystack.',
    });
    return null;
  }

  return hydrateUserFromSession(session);
}

function requireCheckCredits(user: UserRecord, res: express.Response): UserRecord | null {
  const summary = getUserCreditsSummary(user);
  if (summary.totalRemaining < 1) {
    res.status(402).json({
      error: 'PAYMENT_REQUIRED',
      message: user.isGuest
        ? `Your paid check pass is used up. Pay KSh ${PRICE_PER_CHECK_KES} per check via Paystack to continue.`
        : `All ${FREE_CHECKS_ALLOWANCE} free checks are used. Purchase extra checks at KSh ${PRICE_PER_CHECK_KES} per check via Paystack.`,
      credits: summary,
    });
    return null;
  }

  return user;
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'KRA PIN Checker Gateway',
    domain: getAppDomain(),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node',
    version: '1.3.0',
  });
});

// Public configuration status (never exposes secrets)
app.get('/api/auth/config', (req, res) => {
  const auth0 = getAuth0Config();
  const paystack = getPaystackConfig();
  const kraId = getKraCredentials('id');
  const kraPin = getKraCredentials('pin');
  const baseOrigin = resolveBaseOrigin(req, req.query.origin);

  res.json({
    auth0Configured: auth0.configured,
    auth0Domain: auth0.domain || null,
    paystackConfigured: paystack.configured,
    paystackPublicKey: paystack.publicKey || null,
    callbackUrl: `${baseOrigin}/auth/callback`,
    paymentCallbackUrl: `${baseOrigin}/payment/callback`,
    setupStatus: {
      auth0Domain: Boolean(auth0.domain),
      auth0ClientId: Boolean(auth0.clientId),
      auth0ClientSecret: Boolean(auth0.clientSecret),
      paystackSecretKey: Boolean(paystack.secretKey),
      paystackPublicKey: Boolean(paystack.publicKey),
      kraKeysSaved: Boolean(kraId.key && kraId.secret && kraPin.key && kraPin.secret),
    },
    pricing: {
      freeAllowance: FREE_CHECKS_ALLOWANCE,
      pricePerCheckKes: PRICE_PER_CHECK_KES,
      siteLicensePriceKes: SITE_LICENSE_PRICE_KES,
      currency: 'KES',
    },
  });
});

// Construct OAuth Authorization URL for Popup Login
app.get('/api/auth/url', (req, res) => {
  const auth0 = getAuth0Config();
  const baseOrigin = resolveBaseOrigin(req, req.query.origin);
  const redirectUri = `${baseOrigin}/auth/callback`;

  if (!auth0.configured) {
    return res.status(503).json({
      error: 'LOGIN_NOT_CONFIGURED',
      message:
        'Login service environment variables (AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET) are not configured on the server yet.',
      redirectUri,
    });
  }

  const state = createOAuthStateToken(redirectUri);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: auth0.clientId,
    redirect_uri: redirectUri,
    scope: 'openid profile email',
    state,
  });

  if (req.query.prompt === 'login') {
    params.set('prompt', 'login');
  }

  const url = `https://${auth0.domain}/authorize?${params.toString()}`;
  return res.json({ url, redirectUri });
});

// OAuth Callback
const handleAuthCallback: express.RequestHandler = async (req, res) => {
  const { code, state, error, error_description } = req.query as Record<string, string | undefined>;

  const redirectWithAuthError = (message: string) => {
    return res.redirect(`/?auth_error=${encodeURIComponent(message)}`);
  };

  if (error) {
    return redirectWithAuthError(error_description || error || 'Login was cancelled.');
  }

  if (!code || !state) {
    return redirectWithAuthError('Missing authorization code or state parameter.');
  }

  const verifiedState = verifyOAuthStateToken(state);
  if (!verifiedState) {
    return redirectWithAuthError('Invalid or expired login state. Please try logging in again.');
  }

  const auth0 = getAuth0Config();
  if (!auth0.configured) {
    return redirectWithAuthError('Login service is not configured on the server.');
  }

  try {
    const tokenRes = await fetch(`https://${auth0.domain}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: auth0.clientId,
        client_secret: auth0.clientSecret,
        code,
        redirect_uri: verifiedState.redirectUri,
      }),
    });

    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return redirectWithAuthError(
        tokenData.error_description || tokenData.error || 'Failed to exchange authorization code.'
      );
    }

    let profile: Record<string, any> | null = null;

    try {
      const userInfoRes = await fetch(`https://${auth0.domain}/userinfo`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userInfoRes.ok) {
        profile = (await userInfoRes.json()) as Record<string, any>;
      }
    } catch {
      // Fallback to id_token payload
    }

    if (!profile && tokenData.id_token) {
      profile = decodeJwtPayload(tokenData.id_token);
    }

    if (!profile || !profile.sub) {
      return redirectWithAuthError('Could not retrieve user profile from login provider.');
    }

    const email = profile.email || `${profile.sub.replace(/[^a-zA-Z0-9]/g, '_')}@user.local`;
    const user = upsertAuth0User({
      sub: profile.sub,
      email,
      name: profile.name || profile.nickname || email.split('@')[0],
      picture: profile.picture,
    });

    const sessionToken = issueUserSessionToken(user);
    setSessionCookie(res, sessionToken);

    return res.redirect(`/?auth_status=success#auth_token=${encodeURIComponent(sessionToken)}`);
  } catch (err: any) {
    console.error('[Login Callback Error]', err);
    return redirectWithAuthError(err.message || 'Unexpected error during login.');
  }
};

app.get(['/auth/callback', '/auth/callback/'], handleAuthCallback);

// Current session (Logged-in user OR Paid Check Guest Pass)
app.get('/api/auth/me', (req, res) => {
  const session = extractSessionFromRequest(req);
  if (!session) {
    return res.json({ authenticated: false, user: null, credits: null, transactions: [] });
  }

  const user = hydrateUserFromSession(session);
  const refreshedToken = issueUserSessionToken(user);
  setSessionCookie(res, refreshedToken);

  return res.json({
    authenticated: true,
    _sessionToken: refreshedToken,
    user: {
      sub: user.sub,
      email: user.email,
      name: user.name,
      picture: user.picture,
      isGuest: Boolean(user.isGuest),
    },
    credits: getUserCreditsSummary(user),
    transactions: getUserTransactions(user.sub),
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// Shared Paystack Verification helper
async function verifyPaystackReference(reference: string, sessionUserSub?: string) {
  const paystack = getPaystackConfig();
  if (!paystack.configured) {
    throw new Error('PAYSTACK_NOT_CONFIGURED');
  }

  const verifyRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${paystack.secretKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    }
  );

  const json: any = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !json.status || !json.data) {
    throw new Error(json.message || 'Unable to verify Paystack transaction.');
  }

  const txData = json.data;
  if (txData.status !== 'success') {
    markTransactionFailed(reference, txData.status);
    return {
      paid: false,
      paystackStatus: txData.status,
      gatewayResponse: txData.gateway_response || `Payment status: ${txData.status}`,
    };
  }

  const existingTx = getTransaction(reference);
  const metadata = txData.metadata || {};
  const purchaseType: 'checks' | 'site_license' =
    existingTx?.purchaseType || metadata.purchaseType || 'checks';

  const checksCount =
    purchaseType === 'checks'
      ? existingTx?.checksCount || Number(metadata.checksCount || 1)
      : 0;

  const expectedAmountKes =
    existingTx?.amountKes ||
    (purchaseType === 'site_license' ? SITE_LICENSE_PRICE_KES : checksCount * PRICE_PER_CHECK_KES);

  if (txData.currency && txData.currency !== 'KES') {
    throw new Error(`Invalid currency ${txData.currency}. Expected KES.`);
  }

  if (Number(txData.amount) < expectedAmountKes * 100) {
    throw new Error('Paid amount is less than the required KES total.');
  }

  const resolvedUserSub = existingTx?.userSub || metadata.userSub || sessionUserSub;

  const result = markTransactionVerified(reference, {
    userSub: resolvedUserSub,
    email: txData.customer?.email || existingTx?.email,
    purchaseType,
    amountKes: Number(txData.amount) / 100,
    checksCount,
    targetDomain: existingTx?.targetDomain || metadata.targetDomain,
    paystackStatus: txData.status,
    channel: txData.channel,
  });

  let issuedToken: string | undefined;
  if (result.user) {
    issuedToken = issueUserSessionToken(result.user);
  }

  return {
    paid: true,
    alreadyProcessed: result.alreadyProcessed,
    transaction: result.transaction,
    user: result.user,
    credits: result.user ? getUserCreditsSummary(result.user) : null,
    license: result.license,
    sessionToken: issuedToken,
    guestToken: result.user?.isGuest ? issuedToken : undefined,
  };
}

// Initialize Paystack checkout for Check Credits (KSh 10 per check; works for logged-in users AND Guest Paid Check)
app.post('/api/payments/paystack/initialize', async (req, res) => {
  const paystack = getPaystackConfig();
  if (!paystack.configured) {
    return res.status(503).json({
      error: 'PAYSTACK_NOT_CONFIGURED',
      message:
        'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured in server environment variables.',
    });
  }

  const session = extractSessionFromRequest(req);
  let user = session ? hydrateUserFromSession(session) : null;

  const defaultGuestEmail = (process.env.DEFAULT_GUEST_EMAIL || 'mwashcyber@gmail.com').trim();
  const rawGuestEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const guestEmail = rawGuestEmail || defaultGuestEmail;
  if (!user) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
      return res.status(400).json({
        error: 'EMAIL_REQUIRED',
        message: 'Enter a valid email address for your Paystack receipt to pay KSh 10 per check.',
      });
    }
    const guestSub = `guest:${crypto.randomBytes(8).toString('hex')}`;
    user = ensureGuestUser(guestSub, guestEmail);
  }

  const requestedChecks = parseInt(String(req.body?.checksCount ?? 1), 10);
  const checksCount =
    Number.isFinite(requestedChecks) && requestedChecks >= 1 && requestedChecks <= 200
      ? requestedChecks
      : 1;
  const amountKes = checksCount * PRICE_PER_CHECK_KES;
  const amountSubunits = amountKes * 100;

  const baseOrigin = resolveBaseOrigin(req, req.body?.origin);
  const callbackUrl = `${baseOrigin}/payment/callback`;
  const reference = `KPC-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  try {
    const initRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystack.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: user.email,
        amount: amountSubunits,
        currency: 'KES',
        reference,
        callback_url: callbackUrl,
        metadata: {
          purchaseType: 'checks',
          userSub: user.sub,
          userName: user.name,
          isGuest: Boolean(user.isGuest),
          checksCount,
          product: `KRA PIN Checker — ${checksCount} Check(s)`,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    const initJson: any = await initRes.json().catch(() => ({}));
    if (!initRes.ok || !initJson.status || !initJson.data?.authorization_url) {
      return res.status(502).json({
        error: 'PAYSTACK_INIT_FAILED',
        message: initJson.message || 'Failed to initialize Paystack checkout.',
      });
    }

    createPendingTransaction({
      reference,
      userSub: user.sub,
      email: user.email,
      purchaseType: 'checks',
      checksCount,
      amountKes,
    });

    return res.json({
      authorization_url: initJson.data.authorization_url,
      access_code: initJson.data.access_code,
      reference,
      amountKes,
      checksCount,
      isGuest: Boolean(user.isGuest),
    });
  } catch (err: any) {
    console.error('[Paystack Init Error]', err);
    return res.status(500).json({
      error: 'PAYSTACK_ERROR',
      message: err.message || 'Error communicating with Paystack gateway.',
    });
  }
});

// Initialize Paystack checkout for Commercial Site Clone License
app.post('/api/payments/paystack/initialize-license', async (req, res) => {
  const paystack = getPaystackConfig();
  if (!paystack.configured) {
    return res.status(503).json({
      error: 'PAYSTACK_NOT_CONFIGURED',
      message:
        'Paystack secret key (PAYSTACK_SECRET_KEY) is not configured in server environment variables.',
    });
  }

  const session = extractSessionFromRequest(req);
  const authedUser = session ? hydrateUserFromSession(session) : null;
  const email = (typeof req.body?.email === 'string' && req.body.email.trim()) || authedUser?.email || '';
  const targetDomain = (typeof req.body?.targetDomain === 'string' && req.body.targetDomain.trim()) || 'custom-domain';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      error: 'EMAIL_REQUIRED',
      message: 'Please enter a valid email address to receive your site clone license.',
    });
  }

  const amountKes = SITE_LICENSE_PRICE_KES;
  const amountSubunits = amountKes * 100;
  const baseOrigin = resolveBaseOrigin(req, req.body?.origin);
  const callbackUrl = `${baseOrigin}/payment/callback`;
  const reference = `KPCLIC-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  try {
    const initRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystack.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount: amountSubunits,
        currency: 'KES',
        reference,
        callback_url: callbackUrl,
        metadata: {
          purchaseType: 'site_license',
          userSub: authedUser?.sub || `license:${email}`,
          targetDomain,
          product: 'KRA PIN Checker Commercial Clone License',
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    const initJson: any = await initRes.json().catch(() => ({}));
    if (!initRes.ok || !initJson.status || !initJson.data?.authorization_url) {
      return res.status(502).json({
        error: 'PAYSTACK_INIT_FAILED',
        message: initJson.message || 'Failed to initialize Paystack checkout.',
      });
    }

    createPendingTransaction({
      reference,
      userSub: authedUser?.sub || `license:${email}`,
      email,
      purchaseType: 'site_license',
      checksCount: 0,
      amountKes,
      targetDomain,
    });

    return res.json({
      authorization_url: initJson.data.authorization_url,
      access_code: initJson.data.access_code,
      reference,
      amountKes,
      targetDomain,
    });
  } catch (err: any) {
    console.error('[Paystack License Init Error]', err);
    return res.status(500).json({
      error: 'PAYSTACK_ERROR',
      message: err.message || 'Error communicating with Paystack gateway.',
    });
  }
});

// Paystack same-page redirect callback handler
const handlePaystackCallback: express.RequestHandler = async (req, res) => {
  const reference = (req.query.reference || req.query.trxref) as string | undefined;

  const redirectPaymentError = (message: string, ref?: string) => {
    const params = new URLSearchParams({
      payment_status: 'error',
      payment_error: message,
    });
    if (ref) params.set('reference', ref);
    return res.redirect(`/?${params.toString()}`);
  };

  if (!reference) {
    return redirectPaymentError('Missing Paystack transaction reference.');
  }

  try {
    const session = extractSessionFromRequest(req);
    if (session) hydrateUserFromSession(session);

    const verification = await verifyPaystackReference(reference, session?.sub);
    if (!verification.paid) {
      return redirectPaymentError(verification.gatewayResponse || 'Payment was not completed.', reference);
    }

    if (verification.sessionToken) {
      setSessionCookie(res, verification.sessionToken);
    }

    const purchaseType = verification.transaction?.purchaseType || 'checks';
    const params = new URLSearchParams({
      payment_status: 'success',
      purchase_type: purchaseType,
      reference,
      checks_added: String(verification.transaction?.checksCount || 0),
    });
    if (verification.license?.licenseKey) {
      params.set('license_key', verification.license.licenseKey);
    }

    const hash = verification.sessionToken
      ? `#auth_token=${encodeURIComponent(verification.sessionToken)}`
      : '';

    return res.redirect(`/?${params.toString()}${hash}`);
  } catch (err: any) {
    return redirectPaymentError(err.message || 'Unable to verify Paystack transaction.', reference);
  }
};

app.get(['/payment/callback', '/payment/callback/'], handlePaystackCallback);

// Manual / polling verification endpoint from modal
app.post('/api/payments/paystack/verify', async (req, res) => {
  const { reference } = req.body || {};
  if (!reference || typeof reference !== 'string') {
    return res.status(400).json({ error: 'Transaction reference is required.' });
  }

  const cleanRef = reference.trim();
  const existingTx = getTransaction(cleanRef);
  const session = extractSessionFromRequest(req);
  if (session) hydrateUserFromSession(session);

  if (existingTx && existingTx.userSub && !existingTx.userSub.startsWith('guest:') && !existingTx.userSub.startsWith('license:')) {
    if (!session || session.sub !== existingTx.userSub) {
      return res.status(403).json({ error: 'This transaction belongs to another user account.' });
    }
  }

  try {
    const verification = await verifyPaystackReference(cleanRef, session?.sub);
    if (!verification.paid) {
      return res.status(402).json({
        ok: false,
        status: verification.paystackStatus,
        message: verification.gatewayResponse || 'Payment has not succeeded yet.',
      });
    }

    if (verification.sessionToken) {
      setSessionCookie(res, verification.sessionToken);
    }

    return res.json({
      ok: true,
      alreadyProcessed: verification.alreadyProcessed,
      purchaseType: verification.transaction?.purchaseType || 'checks',
      checksAdded: verification.transaction?.checksCount || 0,
      transaction: verification.transaction,
      _sessionToken: verification.sessionToken,
      guestToken: verification.guestToken,
      user: verification.user
        ? {
            sub: verification.user.sub,
            email: verification.user.email,
            name: verification.user.name,
            picture: verification.user.picture,
            isGuest: Boolean(verification.user.isGuest),
          }
        : null,
      credits: verification.credits,
      license: verification.license,
    });
  } catch (err: any) {
    if (err.message === 'PAYSTACK_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'PAYSTACK_NOT_CONFIGURED',
        message: 'Paystack secret key is not configured on the server.',
      });
    }
    return res.status(500).json({
      error: 'PAYSTACK_VERIFY_FAILED',
      message: err.message || 'Failed to verify payment with Paystack.',
    });
  }
});

app.get('/api/payments/history', (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;
  return res.json({
    credits: getUserCreditsSummary(user),
    transactions: getUserTransactions(user.sub),
  });
});

// Live KRA ID-to-PIN lookup (never silently falls back to mock data when mode === 'live')
async function performIdLookup(
  idNumber: string,
  taxpayerType: 'KE' | 'NKE' | 'NKENR' | 'COMP',
  mode: 'live' | 'sandbox'
) {
  if (mode === 'sandbox') {
    await new Promise((r) => setTimeout(r, 250));
    return generateDeterministicTaxpayer(idNumber, taxpayerType);
  }

  const tokenResult = await getKraAccessToken('id');
  if (!tokenResult.token) {
    throw new Error(tokenResult.error || 'Failed to obtain KRA OAuth access token.');
  }

  const apiUrl = `${getKraApiBaseUrl()}/checker/v1/pin`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${tokenResult.token}`,
    },
    body: JSON.stringify({
      TaxpayerType: taxpayerType,
      TaxpayerID: idNumber,
    }),
    signal: AbortSignal.timeout(20000),
  });

  const rawText = await response.text();
  let data: any = null;
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(`KRA gateway returned non-JSON response (HTTP ${response.status}).`);
  }

  if (data?.fault?.faultstring) {
    throw new Error(`KRA gateway error: ${data.fault.faultstring}`);
  }

  // Gateway auth/server errors should NOT consume a check credit
  if (response.status === 401 || response.status === 403 || response.status >= 500) {
    const errDetail = data.ErrorMessage || data.errorMessage || data.message || data.error || `HTTP ${response.status}`;
    throw new Error(`KRA API gateway error (${response.status}): ${errDetail}`);
  }

  const payload = data?.data || data?.response || data || {};
  const errorCode = payload.ErrorCode || payload.errorCode || data?.ErrorCode;
  const errorMessage = payload.ErrorMessage || payload.errorMessage || data?.ErrorMessage || (!response.ok ? payload.message || data?.message : undefined);
  const pin =
    payload.TaxpayerPIN ||
    payload.taxpayerPin ||
    payload.taxpayer_pin ||
    payload.KRAPIN ||
    payload.kraPin ||
    payload.PIN ||
    payload.pin ||
    '';

  if (!response.ok && !errorCode && !errorMessage && !pin) {
    throw new Error(`KRA API returned HTTP ${response.status}.`);
  }

  return {
    TaxpayerPIN: pin,
    TaxpayerName:
      payload.TaxpayerName ||
      payload.taxpayerName ||
      payload.taxpayer_name ||
      payload.Name ||
      payload.name ||
      (pin ? 'KENYA TAXPAYER' : ''),
    TaxpayerType: payload.TaxpayerType || payload.taxpayerType || taxpayerType,
    TaxpayerID: payload.TaxpayerID || payload.taxpayerId || idNumber,
    Status: payload.Status || payload.status || (pin ? 'Active' : undefined),
    RegisteredDate: payload.RegisteredDate || payload.registeredDate || payload.registrationDate || '',
    StationName: payload.StationName || payload.stationName || payload.Station || payload.station || '',
    ErrorCode: errorCode,
    ErrorMessage: errorMessage,
    isSimulated: false,
  };
}

// Live KRA PIN verification (never silently falls back to mock data when mode === 'live')
async function performPinVerify(cleanPin: string, mode: 'live' | 'sandbox') {
  if (mode === 'sandbox') {
    await new Promise((r) => setTimeout(r, 250));
    return generateDeterministicPinVerification(cleanPin);
  }

  const tokenResult = await getKraAccessToken('pin');
  if (!tokenResult.token) {
    throw new Error(tokenResult.error || 'Failed to obtain KRA OAuth access token.');
  }

  const apiUrl = `${getKraApiBaseUrl()}/checker/v1/pinbypin`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${tokenResult.token}`,
    },
    body: JSON.stringify({ KRAPIN: cleanPin }),
    signal: AbortSignal.timeout(20000),
  });

  const rawText = await response.text();
  let data: any = null;
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(`KRA gateway returned non-JSON response (HTTP ${response.status}).`);
  }

  if (data?.fault?.faultstring) {
    throw new Error(`KRA gateway error: ${data.fault.faultstring}`);
  }

  if (response.status === 401 || response.status === 403 || response.status >= 500) {
    const errDetail = data.ErrorMessage || data.errorMessage || data.Message || data.message || data.error || `HTTP ${response.status}`;
    throw new Error(`KRA API gateway error (${response.status}): ${errDetail}`);
  }

  const payload = data?.data || data?.response || data || {};
  const rawObligations = payload.Obligations || payload.obligations || payload.Obligation;
  let obligations: string[] | undefined;
  if (Array.isArray(rawObligations)) {
    obligations = rawObligations
      .map((item: any) =>
        typeof item === 'string'
          ? item
          : item?.obligationName || item?.ObligationName || item?.name || item?.Name || ''
      )
      .filter(Boolean);
  } else if (typeof rawObligations === 'string' && rawObligations.trim()) {
    obligations = [rawObligations.trim()];
  }

  const errorCode = payload.ErrorCode || payload.errorCode || data?.ErrorCode;
  const message =
    payload.Message ||
    payload.message ||
    payload.ErrorMessage ||
    payload.errorMessage ||
    data?.ErrorMessage;

  if (!response.ok && !errorCode && !message) {
    throw new Error(`KRA API returned HTTP ${response.status}.`);
  }

  return {
    KRAPIN: payload.KRAPIN || payload.kraPin || payload.TaxpayerPIN || payload.pin || cleanPin,
    Name: payload.Name || payload.name || payload.TaxpayerName || payload.taxpayerName || 'TAXPAYER',
    StatusOfPIN:
      payload.StatusOfPIN ||
      payload.statusOfPin ||
      payload.Status ||
      payload.status ||
      (errorCode ? 'Invalid' : 'Active'),
    RegisteredDate: payload.RegisteredDate || payload.registeredDate || '',
    Obligations: obligations && obligations.length > 0 ? obligations : ['Income Tax - Resident Individual'],
    Station: payload.Station || payload.station || payload.StationName || payload.stationName || '',
    TaxpayerType:
      payload.TaxpayerType ||
      payload.taxpayerType ||
      (cleanPin.startsWith('P') ? 'Non-Individual / Company' : 'Individual Resident'),
    ErrorCode: errorCode,
    Message: message,
    isSimulated: false,
  };
}

// ID to PIN Lookup endpoint (Logged-in OR Guest Paid Check Metered)
app.post('/api/kra/id-lookup', async (req, res) => {
  const authedUser = requireAuthenticatedUser(req, res);
  if (!authedUser) return;

  const { idNumber, taxpayerType = 'KE', mode = 'live' } = req.body || {};

  if (!idNumber || typeof idNumber !== 'string' || !idNumber.trim()) {
    return res.status(400).json({ error: 'ID Number is required' });
  }

  if (!requireCheckCredits(authedUser, res)) return;

  try {
    const result = await performIdLookup(
      idNumber.trim(),
      taxpayerType,
      mode === 'sandbox' ? 'sandbox' : 'live'
    );

    const deduction = consumeCheckCredit(authedUser.sub, 1);
    const updatedUser = deduction.ok ? deduction.user : authedUser;
    const updatedCredits = getUserCreditsSummary(updatedUser);
    const refreshedToken = issueUserSessionToken(updatedUser);
    setSessionCookie(res, refreshedToken);

    return res.json({
      ...result,
      _credits: updatedCredits,
      _sessionToken: refreshedToken,
    });
  } catch (err: any) {
    console.error('ID Lookup Error:', err.message);
    return res.status(502).json({ error: err.message || 'Error communicating with KRA server' });
  }
});

// PIN Verification endpoint (Logged-in OR Guest Paid Check Metered)
app.post('/api/kra/pin-verify', async (req, res) => {
  const authedUser = requireAuthenticatedUser(req, res);
  if (!authedUser) return;

  const { pin, mode = 'live' } = req.body || {};

  if (!pin || typeof pin !== 'string' || !pin.trim()) {
    return res.status(400).json({ error: 'KRA PIN is required' });
  }

  const cleanPin = pin.trim().toUpperCase();
  if (!/^[AP]\d{9}[A-Z]$/.test(cleanPin)) {
    return res.status(400).json({
      error: 'Invalid KRA PIN format. Expected format: A012345678Z or P051234567X',
    });
  }

  if (!requireCheckCredits(authedUser, res)) return;

  try {
    const result = await performPinVerify(cleanPin, mode === 'sandbox' ? 'sandbox' : 'live');

    const deduction = consumeCheckCredit(authedUser.sub, 1);
    const updatedUser = deduction.ok ? deduction.user : authedUser;
    const updatedCredits = getUserCreditsSummary(updatedUser);
    const refreshedToken = issueUserSessionToken(updatedUser);
    setSessionCookie(res, refreshedToken);

    return res.json({
      ...result,
      _credits: updatedCredits,
      _sessionToken: refreshedToken,
    });
  } catch (err: any) {
    console.error('PIN Verify Error:', err.message);
    return res.status(502).json({ error: err.message || 'Error communicating with KRA server' });
  }
});

export default app;
