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
  upsertLoginUser,
  ensureGuestUser,
  hydrateUserFromSession,
  getUserCreditsSummary,
  consumeCheckCredit,
  createPendingTransaction,
  getTransaction,
  markTransactionVerified,
  markTransactionFailed,
  getUserTransactions,
  getAdminOverviewData,
} from './store';
import {
  createSessionToken,
  verifySessionToken,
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
  const raw = (process.env.KRA_API_BASE_URL || 'https://api.kra.go.ke').trim();
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProto.replace(/\/+$/, '');
}

function getKraCredentials(kind: 'id' | 'pin'): { key: string; secret: string; isCustomEnv: boolean } {
  if (kind === 'pin') {
    const envKey = (process.env.KRA_PIN_CONSUMER_KEY || '').trim();
    const envSecret = (process.env.KRA_PIN_CONSUMER_SECRET || '').trim();
    if (envKey && envSecret) {
      return { key: envKey, secret: envSecret, isCustomEnv: true };
    }
    return {
      key: DEFAULT_KEYS.PIN_KEY,
      secret: DEFAULT_KEYS.PIN_SECRET,
      isCustomEnv: false,
    };
  }
  const envKey = (process.env.KRA_ID_CONSUMER_KEY || '').trim();
  const envSecret = (process.env.KRA_ID_CONSUMER_SECRET || '').trim();
  if (envKey && envSecret) {
    return { key: envKey, secret: envSecret, isCustomEnv: true };
  }
  return {
    key: DEFAULT_KEYS.ID_KEY,
    secret: DEFAULT_KEYS.ID_SECRET,
    isCustomEnv: false,
  };
}

function getLoginConfig() {
  const rawDomain =
    process.env.LOGIN_DOMAIN ||
    process.env.AUTH0_DOMAIN ||
    process.env.VITE_AUTH0_DOMAIN ||
    process.env.NEXT_PUBLIC_AUTH0_DOMAIN ||
    '';
  const domain = rawDomain
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  const clientId = (
    process.env.LOGIN_CLIENT_ID ||
    process.env.AUTH0_CLIENT_ID ||
    process.env.VITE_AUTH0_CLIENT_ID ||
    process.env.NEXT_PUBLIC_AUTH0_CLIENT_ID ||
    ''
  ).trim();
  const clientSecret = (
    process.env.LOGIN_CLIENT_SECRET ||
    process.env.AUTH0_CLIENT_SECRET ||
    ''
  ).trim();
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

function normalizeHostDomain(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

function getAppDomain(): string {
  return normalizeHostDomain(process.env.APP_DOMAIN || DEFAULT_KEYS.DOMAIN) || DEFAULT_KEYS.DOMAIN;
}

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'martin.mbuco@gmail.com')
  .trim()
  .toLowerCase();

function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

const TRUSTED_EXACT_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  'krachecker.vercel.app',
  'krachecker.mwashcyber.co.ke',
  'mwashcyber.co.ke',
]);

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

  const appDomain = getAppDomain();

  const originCandidate =
    (typeof candidateOrigin === 'string' && candidateOrigin.startsWith('http') && candidateOrigin) ||
    (typeof req.headers.origin === 'string' && req.headers.origin.startsWith('http') && req.headers.origin) ||
    '';

  if (originCandidate) {
    try {
      const parsed = new URL(originCandidate);
      const host = parsed.hostname.toLowerCase();
      if (
        TRUSTED_EXACT_HOSTS.has(host) ||
        host.endsWith('.run.app') ||
        host.endsWith('.vercel.app') ||
        host.endsWith('.mwashcyber.co.ke') ||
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
    return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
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

async function fetchTokenForPair(
  baseUrl: string,
  key: string,
  secret: string,
  forceRefresh = false
): Promise<{ token: string | null; error?: string; status?: number }> {
  const cacheKey = `${baseUrl}:${key}:${secret}`;
  const now = Date.now();

  if (forceRefresh) {
    delete tokenCache[cacheKey];
  }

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
        'User-Agent': 'KRA-PIN-Checker/1.4',
      },
      signal: AbortSignal.timeout(5500),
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

async function getKraAccessToken(
  kind: 'id' | 'pin',
  forceRefresh = false,
  useDefaultFallbackOnly = false
): Promise<{ token: string | null; error?: string; status?: number; usedDefaultFallback?: boolean }> {
  const creds = getKraCredentials(kind);
  const baseUrl = getKraApiBaseUrl();
  const fallbackKey = kind === 'pin' ? DEFAULT_KEYS.PIN_KEY : DEFAULT_KEYS.ID_KEY;
  const fallbackSecret = kind === 'pin' ? DEFAULT_KEYS.PIN_SECRET : DEFAULT_KEYS.ID_SECRET;

  if (useDefaultFallbackOnly) {
    const fallback = await fetchTokenForPair(baseUrl, fallbackKey, fallbackSecret, forceRefresh);
    return { ...fallback, usedDefaultFallback: true };
  }

  if (!creds.key || !creds.secret) {
    return { token: null, error: 'KRA consumer key/secret not configured.' };
  }

  const primary = await fetchTokenForPair(baseUrl, creds.key, creds.secret, forceRefresh);
  if (primary.token || !creds.isCustomEnv) {
    return { ...primary, usedDefaultFallback: !creds.isCustomEnv };
  }

  // Fallback to saved gateway credentials if custom env credentials failed auth
  if (fallbackKey !== creds.key || fallbackSecret !== creds.secret) {
    const fallback = await fetchTokenForPair(baseUrl, fallbackKey, fallbackSecret, forceRefresh);
    if (fallback.token) return { ...fallback, usedDefaultFallback: true };
  }

  return primary;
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

// Public configuration status (never exposes secrets; setup diagnostics gated to admin)
app.get('/api/auth/config', (req, res) => {
  const loginCfg = getLoginConfig();
  const paystack = getPaystackConfig();
  const kraId = getKraCredentials('id');
  const kraPin = getKraCredentials('pin');
  const baseOrigin = resolveBaseOrigin(req, req.query.origin);
  const session = extractSessionFromRequest(req);
  const isAdmin = isAdminEmail(session?.email);

  res.json({
    loginConfigured: loginCfg.configured,
    loginDomain: isAdmin ? loginCfg.domain || null : null,
    paystackConfigured: paystack.configured,
    paystackPublicKey: paystack.publicKey || null,
    callbackUrl: isAdmin ? `${baseOrigin}/auth/callback` : '',
    paymentCallbackUrl: isAdmin ? `${baseOrigin}/payment/callback` : '',
    githubRepoUrl: (process.env.GITHUB_TEMPLATE_REPO || '').trim() || null,
    setupStatus: isAdmin
      ? {
          loginDomain: Boolean(loginCfg.domain),
          loginClientId: Boolean(loginCfg.clientId),
          loginClientSecret: Boolean(loginCfg.clientSecret),
          paystackSecretKey: Boolean(paystack.secretKey),
          paystackPublicKey: Boolean(paystack.publicKey),
          kraKeysSaved: Boolean(kraId.key && kraId.secret && kraPin.key && kraPin.secret),
        }
      : undefined,
    pricing: {
      freeAllowance: FREE_CHECKS_ALLOWANCE,
      pricePerCheckKes: PRICE_PER_CHECK_KES,
      siteLicensePriceKes: SITE_LICENSE_PRICE_KES,
      currency: 'KES',
    },
  });
});

// Construct OAuth Authorization URL for Login
app.get('/api/auth/url', (req, res) => {
  const loginCfg = getLoginConfig();
  const baseOrigin = resolveBaseOrigin(req, req.query.origin);
  const redirectUri = `${baseOrigin}/auth/callback`;

  if (!loginCfg.configured) {
    return res.status(503).json({
      error: 'LOGIN_NOT_CONFIGURED',
      message: 'Login service environment variables are not configured on the server yet.',
      redirectUri,
    });
  }

  const state = createOAuthStateToken(redirectUri);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: loginCfg.clientId,
    redirect_uri: redirectUri,
    scope: 'openid profile email',
    state,
  });

  if (req.query.prompt === 'login') {
    params.set('prompt', 'login');
  }

  const url = `https://${loginCfg.domain}/authorize?${params.toString()}`;
  return res.json({ url, redirectUri });
});

function renderBridgeCallbackHtml(options: {
  title: string;
  subtitle: string;
  isError?: boolean;
  payload: Record<string, any>;
  fallbackRedirectUrl: string;
}) {
  const safePayloadJson = JSON.stringify(options.payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  const safeRedirectJson = JSON.stringify(options.fallbackRedirectUrl).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(options.title)} — KRA PIN Checker</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
      .card { max-width: 380px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 24px; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
      .badge { width: 48px; height: 48px; border-radius: 12px; background: ${options.isError ? '#7f1d1d' : '#065f46'}; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; margin-bottom: 12px; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #cbd5e1; margin: 0 0 16px; line-height: 1.5; }
      a.btn { display: inline-block; padding: 11px 18px; border-radius: 10px; background: #F6821F; color: #fff; text-decoration: none; font-weight: 700; font-size: 13px; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="badge">${options.isError ? '!' : '✓'}</div>
      <h1>${escapeHtml(options.title)}</h1>
      <p>${escapeHtml(options.subtitle)}</p>
      <a class="btn" href="${escapeHtml(options.fallbackRedirectUrl)}">Return to KRA PIN Checker</a>
    </div>
    <script>
      (function() {
        var data = ${safePayloadJson};
        var redirectUrl = ${safeRedirectJson};
        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage(data, '*');
            setTimeout(function() { window.close(); }, 180);
            return;
          }
        } catch (e) {}
        window.location.replace(redirectUrl);
      })();
    </script>
  </body>
</html>`;
}

// OAuth Callback (Supports BOTH Popup/WebView postMessage AND top-level redirect)
const handleAuthCallback: express.RequestHandler = async (req, res) => {
  const { code, state, error, error_description } = req.query as Record<string, string | undefined>;

  const respondAuthError = (message: string) => {
    const html = renderBridgeCallbackHtml({
      title: 'Login Could Not Complete',
      subtitle: message,
      isError: true,
      payload: { type: 'KRA_AUTH_ERROR', error: message },
      fallbackRedirectUrl: `/?auth_error=${encodeURIComponent(message)}`,
    });
    return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  };

  if (error) {
    return respondAuthError(error_description || error || 'Login was cancelled.');
  }

  if (!code || !state) {
    return respondAuthError('Missing authorization code or state parameter.');
  }

  const verifiedState = verifyOAuthStateToken(state);
  if (!verifiedState) {
    return respondAuthError('Invalid or expired login state. Please try logging in again.');
  }

  const loginCfg = getLoginConfig();
  if (!loginCfg.configured) {
    return respondAuthError('Login service is not configured on the server.');
  }

  try {
    const tokenRes = await fetch(`https://${loginCfg.domain}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: loginCfg.clientId,
        client_secret: loginCfg.clientSecret,
        code,
        redirect_uri: verifiedState.redirectUri,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return respondAuthError(
        tokenData.error_description || tokenData.error || 'Failed to exchange authorization code.'
      );
    }

    let profile: Record<string, any> | null = null;

    try {
      const userInfoRes = await fetch(`https://${loginCfg.domain}/userinfo`, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
        signal: AbortSignal.timeout(10000),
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
      return respondAuthError('Could not retrieve user profile from login provider.');
    }

    const email = profile.email || `${profile.sub.replace(/[^a-zA-Z0-9]/g, '_')}@user.local`;
    const user = upsertLoginUser({
      sub: profile.sub,
      email,
      name: profile.name || profile.nickname || email.split('@')[0],
      picture: profile.picture,
    });

    const sessionToken = issueUserSessionToken(user);
    setSessionCookie(res, sessionToken);

    const safeUser = {
      sub: user.sub,
      email: user.email,
      name: user.name,
      picture: user.picture,
      isGuest: Boolean(user.isGuest),
      isAdmin: isAdminEmail(user.email),
    };

    const html = renderBridgeCallbackHtml({
      title: 'Login Successful',
      subtitle: 'Your account has been verified. Returning you to KRA PIN Checker...',
      payload: {
        type: 'KRA_AUTH_SUCCESS',
        token: sessionToken,
        user: safeUser,
        credits: getUserCreditsSummary(user),
      },
      fallbackRedirectUrl: `/?auth_status=success#auth_token=${encodeURIComponent(sessionToken)}`,
    });

    return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  } catch (err: any) {
    console.error('[Login Callback Error]', err);
    return respondAuthError(err.message || 'Unexpected error during login.');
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
      isAdmin: isAdminEmail(user.email),
    },
    credits: getUserCreditsSummary(user),
    transactions: getUserTransactions(user.sub),
  });
});

// Admin Overview (Strictly restricted to ADMIN_EMAIL: martin.mbuco@gmail.com)
app.get('/api/admin/overview', (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;

  if (!isAdminEmail(user.email)) {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Administrator access is restricted.',
    });
  }

  const loginCfg = getLoginConfig();
  const paystack = getPaystackConfig();
  const kraId = getKraCredentials('id');
  const kraPin = getKraCredentials('pin');

  return res.json({
    adminEmail: ADMIN_EMAIL,
    domain: getAppDomain(),
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node',
    setupStatus: {
      loginDomain: Boolean(loginCfg.domain),
      loginClientId: Boolean(loginCfg.clientId),
      loginClientSecret: Boolean(loginCfg.clientSecret),
      paystackSecretKey: Boolean(paystack.secretKey),
      paystackPublicKey: Boolean(paystack.publicKey),
      kraKeysSaved: Boolean(kraId.key && kraId.secret && kraPin.key && kraPin.secret),
    },
    overview: getAdminOverviewData(),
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

  // Stateless serverless recovery: if cold-started Vercel Lambda or cookie-less popup lacks local user record,
  // hydrate user state from signed Paystack metadata snapshot before applying purchased credits.
  if (typeof metadata.userSnapshot === 'string' && metadata.userSnapshot) {
    const snapSession = verifySessionToken(metadata.userSnapshot);
    if (snapSession) {
      hydrateUserFromSession(snapSession);
    }
  }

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
          userSnapshot: issueUserSessionToken(user),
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

// Paystack callback handler (Supports BOTH Popup/WebView postMessage AND top-level redirect)
const handlePaystackCallback: express.RequestHandler = async (req, res) => {
  const reference = (req.query.reference || req.query.trxref) as string | undefined;

  const respondPaymentError = (message: string, ref?: string) => {
    const params = new URLSearchParams({
      payment_status: 'error',
      payment_error: message,
    });
    if (ref) params.set('reference', ref);

    const html = renderBridgeCallbackHtml({
      title: 'Payment Not Completed',
      subtitle: message,
      isError: true,
      payload: { type: 'KRA_PAYMENT_ERROR', error: message, reference: ref },
      fallbackRedirectUrl: `/?${params.toString()}`,
    });
    return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  };

  if (!reference) {
    return respondPaymentError('Missing Paystack transaction reference.');
  }

  try {
    const session = extractSessionFromRequest(req);
    if (session) hydrateUserFromSession(session);

    const verification = await verifyPaystackReference(reference, session?.sub);
    if (!verification.paid) {
      return respondPaymentError(verification.gatewayResponse || 'Payment was not completed.', reference);
    }

    if (verification.sessionToken) {
      setSessionCookie(res, verification.sessionToken);
    }

    const purchaseType = verification.transaction?.purchaseType || 'checks';
    const checksAdded = verification.transaction?.checksCount || 0;
    const params = new URLSearchParams({
      payment_status: 'success',
      purchase_type: purchaseType,
      reference,
      checks_added: String(checksAdded),
    });
    if (verification.license?.licenseKey) {
      params.set('license_key', verification.license.licenseKey);
    }

    const hash = verification.sessionToken
      ? `#auth_token=${encodeURIComponent(verification.sessionToken)}`
      : '';

    const safeUser = verification.user
      ? {
          sub: verification.user.sub,
          email: verification.user.email,
          name: verification.user.name,
          picture: verification.user.picture,
          isGuest: Boolean(verification.user.isGuest),
          isAdmin: isAdminEmail(verification.user.email),
        }
      : null;

    const html = renderBridgeCallbackHtml({
      title: 'Payment Confirmed',
      subtitle:
        purchaseType === 'site_license'
          ? 'Your site clone license is ready!'
          : `+${checksAdded} check(s) credited to your account.`,
      payload: {
        type: 'KRA_PAYMENT_SUCCESS',
        purchaseType,
        checksAdded,
        reference,
        token: verification.sessionToken || null,
        user: safeUser,
        credits: verification.credits || null,
        license: verification.license || null,
      },
      fallbackRedirectUrl: `/?${params.toString()}${hash}`,
    });

    return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  } catch (err: any) {
    return respondPaymentError(err.message || 'Unable to verify Paystack transaction.', reference);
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
            isAdmin: isAdminEmail(verification.user.email),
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

async function callKraEndpointWithRetry(
  kind: 'id' | 'pin',
  pathSuffix: string,
  bodyPayload: Record<string, any>
): Promise<{ response: Response; rawText: string; data: any }> {
  const apiUrl = `${getKraApiBaseUrl()}${pathSuffix}`;
  let useDefaultFallback = false;

  for (let attempt = 0; attempt < 3; attempt++) {
    const tokenResult = await getKraAccessToken(kind, attempt > 0, useDefaultFallback);
    if (!tokenResult.token) {
      throw new Error(tokenResult.error || 'Failed to obtain KRA OAuth access token.');
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'KRA-PIN-Checker/1.4',
        Authorization: `Bearer ${tokenResult.token}`,
      },
      body: JSON.stringify(bodyPayload),
      signal: AbortSignal.timeout(7500),
    });

    if ((response.status === 401 || response.status === 403) && attempt < 2) {
      if (!tokenResult.usedDefaultFallback) {
        useDefaultFallback = true;
      }
      continue;
    }

    if (response.status >= 502 && response.status <= 504 && attempt === 0) {
      await new Promise((r) => setTimeout(r, 250));
      continue;
    }

    const rawText = await response.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(`KRA gateway returned non-JSON response (HTTP ${response.status}).`);
    }

    if (data?.fault?.faultstring && attempt < 2 && !tokenResult.usedDefaultFallback) {
      useDefaultFallback = true;
      continue;
    }

    return { response, rawText, data };
  }

  throw new Error('Failed to authenticate request with KRA gateway.');
}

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

  const { response, data } = await callKraEndpointWithRetry('id', '/checker/v1/pin', {
    TaxpayerType: taxpayerType,
    TaxpayerID: idNumber,
  });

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

  const { response, data } = await callKraEndpointWithRetry('pin', '/checker/v1/pinbypin', {
    KRAPIN: cleanPin,
  });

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
    const msg = err.message || 'Error communicating with KRA server';
    return res.status(502).json({ error: 'KRA_GATEWAY_ERROR', message: msg });
  }
});

// PIN Verification endpoint (Logged-in OR Guest Paid Check Metered)
app.post('/api/kra/pin-verify', async (req, res) => {
  const authedUser = requireAuthenticatedUser(req, res);
  if (!authedUser) return;

  const { pin, mode = 'live' } = req.body || {};

  if (!pin || typeof pin !== 'string' || !pin.trim()) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'KRA PIN is required' });
  }

  const cleanPin = pin.trim().toUpperCase();
  if (!/^[AP]\d{9}[A-Z]$/.test(cleanPin)) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Invalid KRA PIN format. Expected format: A012345678Z or P051234567X',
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
    const msg = err.message || 'Error communicating with KRA server';
    return res.status(502).json({ error: 'KRA_GATEWAY_ERROR', message: msg });
  }
});

// Return clean JSON 404 for unknown API endpoints instead of HTML
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: 'API endpoint not found.' });
});

// Global JSON error guard for Express routes (prevents HTML 500 crashes on Vercel)
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Server Error]', req.path, err);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({
    error: 'INTERNAL_ERROR',
    message: err?.message || 'Unexpected server error.',
  });
});

export default app;
