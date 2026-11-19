import express from 'express';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  generateDeterministicTaxpayer,
  generateDeterministicPinVerification,
} from './src/utils/kraMockData';
import {
  PRICE_PER_CHECK_KES,
  FREE_CHECKS_ALLOWANCE,
  SITE_LICENSE_PRICE_KES,
  upsertAuth0User,
  ensureGuestUser,
  getUserBySub,
  getUserCreditsSummary,
  consumeCheckCredit,
  createPendingTransaction,
  getTransaction,
  markTransactionVerified,
  markTransactionFailed,
  getUserTransactions,
} from './server/store';
import {
  createSessionToken,
  extractSessionFromRequest,
  setSessionCookie,
  clearSessionCookie,
} from './server/auth';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Saved KRA gateway credentials (can be overridden via environment variables)
const DEFAULT_KEYS = {
  ID_KEY: process.env.KRA_ID_CONSUMER_KEY || 'coj6mZALLuwJXAHNcZ3nXKxCdymRndlMoQoxX7YmAJWDnZ5w',
  ID_SECRET: process.env.KRA_ID_CONSUMER_SECRET || 'cCjQ6zoDwQBjRMdQ1A3ZHq79HvCjDkULMsq40U3PfAUdHgEQfISAMIZqZTZPGodZ',
  PIN_KEY: process.env.KRA_PIN_CONSUMER_KEY || 'lCogU8wvW7EcjFdCTWt6xZGtLCZIpyi50fAIBIjUUZ9rwfBj',
  PIN_SECRET: process.env.KRA_PIN_CONSUMER_SECRET || 'gvXDXZJRKmNqWqrte4NrQAaG0ibxogvhoRTsHMv8CHrqShKbjKoWvz0VkxJ3nlwt',
  DOMAIN: process.env.APP_DOMAIN || 'krachecker.mwashcyber.co.ke',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
};

// In-memory OAuth state tracker (state -> { redirectUri, createdAt })
const oauthStateStore = new Map<string, { redirectUri: string; createdAt: number }>();

function cleanupExpiredOAuthStates() {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [key, val] of oauthStateStore.entries()) {
    if (val.createdAt < cutoff) {
      oauthStateStore.delete(key);
    }
  }
}

function getAuth0Config() {
  const domain = (process.env.AUTH0_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const clientId = process.env.AUTH0_CLIENT_ID || '';
  const clientSecret = process.env.AUTH0_CLIENT_SECRET || '';
  return {
    domain,
    clientId,
    clientSecret,
    configured: Boolean(domain && clientId && clientSecret),
  };
}

function getPaystackConfig() {
  const secretKey = process.env.PAYSTACK_SECRET_KEY || '';
  const publicKey = process.env.PAYSTACK_PUBLIC_KEY || '';
  return {
    secretKey,
    publicKey,
    configured: Boolean(secretKey),
  };
}

function resolveBaseOrigin(candidateOrigin?: unknown): string {
  if (typeof candidateOrigin === 'string' && candidateOrigin.startsWith('http')) {
    try {
      const parsed = new URL(candidateOrigin);
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.endsWith('.run.app') ||
        host === DEFAULT_KEYS.DOMAIN.toLowerCase() ||
        host.endsWith(`.${DEFAULT_KEYS.DOMAIN.toLowerCase()}`)
      ) {
        return parsed.origin;
      }
    } catch {
      // fall back to APP_URL
    }
  }
  return (process.env.APP_URL || DEFAULT_KEYS.APP_URL).replace(/\/+$/, '');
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

async function getKraAccessToken(consumerKey?: string, consumerSecret?: string): Promise<string | null> {
  const key = consumerKey || DEFAULT_KEYS.ID_KEY;
  const secret = consumerSecret || DEFAULT_KEYS.ID_SECRET;

  if (!key || !secret) {
    return null;
  }

  const cacheKey = `${key}:${secret}`;
  const now = Date.now();

  if (tokenCache[cacheKey] && tokenCache[cacheKey].expiresAt > now + 60000) {
    return tokenCache[cacheKey].token;
  }

  try {
    const authHeader = `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
    const tokenUrl = 'https://api.kra.go.ke/v1/token/generate?grant_type=client_credentials';

    const response = await fetch(tokenUrl, {
      method: 'GET',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    if (!response.ok) {
      console.warn(`[KRA Token] Failed to fetch token, status: ${response.status}`);
      return null;
    }

    const data: any = await response.json();
    if (data && data.access_token) {
      const expiresIn = parseInt(data.expires_in, 10) || 3599;
      tokenCache[cacheKey] = {
        token: data.access_token,
        expiresAt: now + expiresIn * 1000,
      };
      return data.access_token;
    }
  } catch (err: any) {
    console.warn('[KRA Token Error]', err.message);
  }

  return null;
}

function requireAuthenticatedUser(req: express.Request, res: express.Response) {
  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({
      error: 'AUTH_REQUIRED',
      message: 'Please sign in with Auth0 (10 free checks) or pay KSh 10 per check via Paystack.',
    });
    return null;
  }

  const user = getUserBySub(session.sub);
  if (!user) {
    res.status(401).json({
      error: 'AUTH_REQUIRED',
      message: 'Your session expired. Sign in with Auth0 or pay KSh 10 per check to continue.',
    });
    return null;
  }

  return user;
}

function requireCheckCredits(userSub: string, res: express.Response) {
  const user = getUserBySub(userSub);
  if (!user) {
    res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Please sign in with Auth0 or pay to check.' });
    return null;
  }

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
    domain: DEFAULT_KEYS.DOMAIN,
    version: '1.2.0',
  });
});

// Public configuration status (never exposes secrets)
app.get('/api/auth/config', (req, res) => {
  const auth0 = getAuth0Config();
  const paystack = getPaystackConfig();
  const appUrl = (process.env.APP_URL || DEFAULT_KEYS.APP_URL).replace(/\/+$/, '');

  res.json({
    auth0Configured: auth0.configured,
    auth0Domain: auth0.domain || null,
    paystackConfigured: paystack.configured,
    paystackPublicKey: paystack.publicKey || null,
    callbackUrl: `${appUrl}/auth/callback`,
    paymentCallbackUrl: `${appUrl}/payment/callback`,
    setupStatus: {
      auth0Domain: Boolean(auth0.domain),
      auth0ClientId: Boolean(auth0.clientId),
      auth0ClientSecret: Boolean(auth0.clientSecret),
      paystackSecretKey: Boolean(paystack.secretKey),
      paystackPublicKey: Boolean(paystack.publicKey),
      kraKeysSaved: Boolean(DEFAULT_KEYS.ID_KEY && DEFAULT_KEYS.PIN_KEY),
    },
    pricing: {
      freeAllowance: FREE_CHECKS_ALLOWANCE,
      pricePerCheckKes: PRICE_PER_CHECK_KES,
      siteLicensePriceKes: SITE_LICENSE_PRICE_KES,
      currency: 'KES',
    },
  });
});

// Construct Auth0 Authorization URL for Popup Login
app.get('/api/auth/url', (req, res) => {
  const auth0 = getAuth0Config();
  const baseOrigin = resolveBaseOrigin(req.query.origin);
  const redirectUri = `${baseOrigin}/auth/callback`;

  if (!auth0.configured) {
    return res.status(503).json({
      error: 'AUTH0_NOT_CONFIGURED',
      message:
        'Auth0 keys (AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET) are not set in environment variables yet.',
      redirectUri,
    });
  }

  cleanupExpiredOAuthStates();
  const state = crypto.randomBytes(24).toString('hex');
  oauthStateStore.set(state, { redirectUri, createdAt: Date.now() });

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

// Auth0 OAuth Callback
const handleAuth0Callback: express.RequestHandler = async (req, res) => {
  const { code, state, error, error_description } = req.query as Record<string, string | undefined>;

  const renderPopupError = (message: string) => {
    const safeMsg = escapeHtml(message);
    return res.status(400).send(`<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Auth0 Login Error - KRA PIN Checker</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 32px; background: #0f172a; color: #f8fafc; text-align: center;">
    <h2 style="color: #f87171;">Sign-in Failed</h2>
    <p style="color: #cbd5e1; max-width: 420px; margin: 12px auto;">${safeMsg}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(message)} }, '*');
        setTimeout(() => window.close(), 1800);
      }
    </script>
  </body>
</html>`);
  };

  if (error) {
    return renderPopupError(error_description || error || 'Authentication was cancelled.');
  }

  if (!code || !state) {
    return renderPopupError('Missing authorization code or state parameter.');
  }

  const savedState = oauthStateStore.get(state);
  oauthStateStore.delete(state);

  if (!savedState) {
    return renderPopupError('Invalid or expired authentication state. Please try signing in again.');
  }

  const auth0 = getAuth0Config();
  if (!auth0.configured) {
    return renderPopupError('Auth0 is not configured on the server.');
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
        redirect_uri: savedState.redirectUri,
      }),
    });

    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return renderPopupError(
        tokenData.error_description || tokenData.error || 'Failed to exchange authorization code with Auth0.'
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
      return renderPopupError('Could not retrieve user profile from Auth0.');
    }

    const email = profile.email || `${profile.sub.replace(/[^a-zA-Z0-9]/g, '_')}@auth0.user`;
    const user = upsertAuth0User({
      sub: profile.sub,
      email,
      name: profile.name || profile.nickname || email.split('@')[0],
      picture: profile.picture,
    });

    const sessionToken = createSessionToken(user.sub, user.email);
    setSessionCookie(res, sessionToken);

    const credits = getUserCreditsSummary(user);
    const payload = {
      type: 'OAUTH_AUTH_SUCCESS',
      token: sessionToken,
      user: {
        sub: user.sub,
        email: user.email,
        name: user.name,
        picture: user.picture,
        isGuest: false,
      },
      credits,
    };

    return res.send(`<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Signed In - KRA PIN Checker</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 32px; background: #0f172a; color: #f8fafc; text-align: center;">
    <h2 style="color: #34d399;">Authentication Successful</h2>
    <p style="color: #cbd5e1;">Signing you into KRA PIN Checker... This window will close automatically.</p>
    <script>
      (function () {
        var payload = ${JSON.stringify(payload)};
        if (window.opener) {
          window.opener.postMessage(payload, '*');
          window.close();
        } else {
          try {
            localStorage.setItem('kra_checker_session_token', payload.token);
          } catch (e) {}
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`);
  } catch (err: any) {
    console.error('[Auth0 Callback Error]', err);
    return renderPopupError(err.message || 'Unexpected error during Auth0 sign-in.');
  }
};

app.get(['/auth/callback', '/auth/callback/'], handleAuth0Callback);

// Current session (Auth0 user OR Paid Check Guest Pass)
app.get('/api/auth/me', (req, res) => {
  const session = extractSessionFromRequest(req);
  if (!session) {
    return res.json({ authenticated: false, user: null, credits: null, transactions: [] });
  }

  const user = getUserBySub(session.sub);
  if (!user) {
    return res.json({ authenticated: false, user: null, credits: null, transactions: [] });
  }

  return res.json({
    authenticated: true,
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
async function verifyPaystackReference(reference: string) {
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

  const result = markTransactionVerified(reference, {
    userSub: existingTx?.userSub || metadata.userSub,
    email: txData.customer?.email || existingTx?.email,
    purchaseType,
    amountKes: Number(txData.amount) / 100,
    checksCount,
    targetDomain: existingTx?.targetDomain || metadata.targetDomain,
    paystackStatus: txData.status,
    channel: txData.channel,
  });

  let issuedToken: string | undefined;
  if (result.user && result.user.isGuest) {
    issuedToken = createSessionToken(result.user.sub, result.user.email);
  }

  return {
    paid: true,
    alreadyProcessed: result.alreadyProcessed,
    transaction: result.transaction,
    user: result.user,
    credits: result.user ? getUserCreditsSummary(result.user) : null,
    license: result.license,
    guestToken: issuedToken,
  };
}

// Initialize Paystack checkout for Check Credits (KSh 10 per check; works for Auth0 users AND Guest Paid Check)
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
  let user = session ? getUserBySub(session.sub) : null;

  const guestEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!user) {
    if (!guestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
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

  const baseOrigin = resolveBaseOrigin(req.body?.origin);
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
        channels: ['mobile_money', 'card', 'bank'],
        metadata: {
          purchaseType: 'checks',
          userSub: user.sub,
          userName: user.name,
          isGuest: Boolean(user.isGuest),
          checksCount,
          product: `KRA PIN Checker — ${checksCount} Check(s)`,
        },
      }),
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
  const authedUser = session ? getUserBySub(session.sub) : null;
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
  const baseOrigin = resolveBaseOrigin(req.body?.origin);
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
        channels: ['mobile_money', 'card', 'bank'],
        metadata: {
          purchaseType: 'site_license',
          userSub: authedUser?.sub || `license:${email}`,
          targetDomain,
          product: 'KRA PIN Checker Commercial Clone License',
        },
      }),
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

// Paystack popup callback handler
const handlePaystackCallback: express.RequestHandler = async (req, res) => {
  const reference = (req.query.reference || req.query.trxref) as string | undefined;

  const renderPaymentHtml = (ok: boolean, message: string, payload: Record<string, any>) => {
    const safeMsg = escapeHtml(message);
    return res.status(ok ? 200 : 400).send(`<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Paystack Payment - KRA PIN Checker</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 32px; background: #0f172a; color: #f8fafc; text-align: center;">
    <h2 style="color: ${ok ? '#34d399' : '#f87171'};">${ok ? 'Payment Confirmed' : 'Payment Verification'}</h2>
    <p style="color: #cbd5e1; max-width: 420px; margin: 12px auto;">${safeMsg}</p>
    <script>
      (function () {
        var payload = ${JSON.stringify(payload)};
        if (window.opener) {
          window.opener.postMessage(payload, '*');
          ${ok ? 'window.close();' : ''}
        } else {
          setTimeout(function () { window.location.href = '/'; }, 2000);
        }
      })();
    </script>
  </body>
</html>`);
  };

  if (!reference) {
    return renderPaymentHtml(false, 'Missing Paystack transaction reference.', {
      type: 'PAYSTACK_PAYMENT_ERROR',
      error: 'Missing Paystack transaction reference.',
    });
  }

  try {
    const verification = await verifyPaystackReference(reference);
    if (!verification.paid) {
      return renderPaymentHtml(false, verification.gatewayResponse || 'Payment was not completed.', {
        type: 'PAYSTACK_PAYMENT_ERROR',
        reference,
        error: verification.gatewayResponse || 'Payment was not completed.',
      });
    }

    if (verification.guestToken) {
      setSessionCookie(res, verification.guestToken);
    }

    const isLicense = verification.transaction?.purchaseType === 'site_license';

    return renderPaymentHtml(
      true,
      isLicense
        ? `Commercial Clone License issued: ${verification.license?.licenseKey}`
        : `Credited +${verification.transaction?.checksCount || 1} check(s) to your account.`,
      {
        type: 'PAYSTACK_PAYMENT_SUCCESS',
        purchaseType: verification.transaction?.purchaseType || 'checks',
        reference,
        checksAdded: verification.transaction?.checksCount || 0,
        alreadyProcessed: verification.alreadyProcessed,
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
        transaction: verification.transaction,
      }
    );
  } catch (err: any) {
    return renderPaymentHtml(false, err.message || 'Unable to verify Paystack transaction.', {
      type: 'PAYSTACK_PAYMENT_ERROR',
      reference,
      error: err.message || 'Unable to verify Paystack transaction.',
    });
  }
};

app.get(['/payment/callback', '/payment/callback/'], handlePaystackCallback);

// Manual / polling verification endpoint from modal (works for Auth0, Guest Check, and License purchases)
app.post('/api/payments/paystack/verify', async (req, res) => {
  const { reference } = req.body || {};
  if (!reference || typeof reference !== 'string') {
    return res.status(400).json({ error: 'Transaction reference is required.' });
  }

  const cleanRef = reference.trim();
  const existingTx = getTransaction(cleanRef);
  const session = extractSessionFromRequest(req);

  if (existingTx && existingTx.userSub && !existingTx.userSub.startsWith('guest:') && !existingTx.userSub.startsWith('license:')) {
    if (!session || session.sub !== existingTx.userSub) {
      return res.status(403).json({ error: 'This transaction belongs to another user account.' });
    }
  }

  try {
    const verification = await verifyPaystackReference(cleanRef);
    if (!verification.paid) {
      return res.status(402).json({
        ok: false,
        status: verification.paystackStatus,
        message: verification.gatewayResponse || 'Payment has not succeeded yet.',
      });
    }

    if (verification.guestToken) {
      setSessionCookie(res, verification.guestToken);
    }

    return res.json({
      ok: true,
      alreadyProcessed: verification.alreadyProcessed,
      purchaseType: verification.transaction?.purchaseType || 'checks',
      checksAdded: verification.transaction?.checksCount || 0,
      transaction: verification.transaction,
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

// Helper to run ID-to-PIN lookup
async function performIdLookup(
  idNumber: string,
  taxpayerType: 'KE' | 'NKE' | 'NKENR' | 'COMP',
  mode: 'live' | 'sandbox',
  consumerKey?: string,
  consumerSecret?: string
) {
  if (mode === 'sandbox') {
    await new Promise((r) => setTimeout(r, 250));
    return generateDeterministicTaxpayer(idNumber, taxpayerType);
  }

  try {
    const token = await getKraAccessToken(consumerKey, consumerSecret);
    if (token) {
      const apiUrl = 'https://api.kra.go.ke/checker/v1/pin';
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          TaxpayerType: taxpayerType,
          TaxpayerID: idNumber,
        }),
      });

      if (response.ok) {
        const data: any = await response.json();
        if (data && !data.error) {
          return {
            TaxpayerPIN: data.TaxpayerPIN || data.taxpayerPin || data.taxpayer_pin || data.KRAPIN || data.pin || '',
            TaxpayerName: data.TaxpayerName || data.taxpayerName || data.taxpayer_name || data.Name || data.name || 'KENYA TAXPAYER',
            TaxpayerType: data.TaxpayerType || data.taxpayerType || taxpayerType,
            TaxpayerID: data.TaxpayerID || data.taxpayerId || idNumber,
            Status: data.Status || data.status || 'Active',
            RegisteredDate: data.RegisteredDate || data.registeredDate || data.registrationDate || '',
            StationName: data.StationName || data.stationName || data.Station || data.station || '',
            ErrorCode: data.ErrorCode,
            ErrorMessage: data.ErrorMessage,
            isSimulated: false,
          };
        }
      }
    }
  } catch (err: any) {
    console.warn('[KRA ID Lookup] Falling back to sandbox:', err.message);
  }

  return generateDeterministicTaxpayer(idNumber, taxpayerType);
}

// ID to PIN Lookup endpoint (Auth0 OR Guest Paid Check Metered)
app.post('/api/kra/id-lookup', async (req, res) => {
  const authedUser = requireAuthenticatedUser(req, res);
  if (!authedUser) return;

  const { idNumber, taxpayerType = 'KE', mode = 'live', consumerKey, consumerSecret } = req.body;

  if (!idNumber || typeof idNumber !== 'string' || !idNumber.trim()) {
    return res.status(400).json({ error: 'ID Number is required' });
  }

  if (!requireCheckCredits(authedUser.sub, res)) return;

  try {
    const result = await performIdLookup(
      idNumber.trim(),
      taxpayerType,
      mode === 'sandbox' ? 'sandbox' : 'live',
      consumerKey,
      consumerSecret
    );

    const deduction = consumeCheckCredit(authedUser.sub, 1);
    const updatedCredits = deduction.ok ? getUserCreditsSummary(deduction.user) : getUserCreditsSummary(authedUser);

    return res.json({
      ...result,
      _credits: updatedCredits,
    });
  } catch (err: any) {
    console.error('ID Lookup Error:', err.message);
    return res.status(500).json({ error: err.message || 'Error communicating with KRA server' });
  }
});

// PIN Verification endpoint (Auth0 OR Guest Paid Check Metered)
app.post('/api/kra/pin-verify', async (req, res) => {
  const authedUser = requireAuthenticatedUser(req, res);
  if (!authedUser) return;

  const { pin, mode = 'live', consumerKey, consumerSecret } = req.body;

  if (!pin || typeof pin !== 'string' || !pin.trim()) {
    return res.status(400).json({ error: 'KRA PIN is required' });
  }

  const cleanPin = pin.trim().toUpperCase();
  if (!/^[AP]\d{9}[A-Z]$/.test(cleanPin)) {
    return res.status(400).json({
      error: 'Invalid KRA PIN format. Expected format: A012345678Z or P051234567X',
    });
  }

  if (!requireCheckCredits(authedUser.sub, res)) return;

  try {
    let result: any = null;

    if (mode !== 'sandbox') {
      try {
        const token = await getKraAccessToken(
          consumerKey || DEFAULT_KEYS.PIN_KEY,
          consumerSecret || DEFAULT_KEYS.PIN_SECRET
        );
        if (token) {
          const apiUrl = 'https://api.kra.go.ke/checker/v1/pinbypin';
          const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ KRAPIN: cleanPin }),
          });
          if (response.ok) {
            const data: any = await response.json();
            if (data && !data.error) {
              result = {
                KRAPIN: data.KRAPIN || data.kraPin || data.pin || cleanPin,
                Name: data.Name || data.name || data.TaxpayerName || data.taxpayerName || 'TAXPAYER',
                StatusOfPIN: data.StatusOfPIN || data.statusOfPin || data.Status || data.status || 'Active',
                RegisteredDate: data.RegisteredDate || data.registeredDate || '',
                Obligations:
                  data.Obligations ||
                  data.obligations ||
                  (data.Obligation ? [data.Obligation] : ['Income Tax - Resident Individual']),
                Station: data.Station || data.station || data.StationName || data.stationName || '',
                TaxpayerType:
                  data.TaxpayerType ||
                  data.taxpayerType ||
                  (cleanPin.startsWith('P') ? 'Non-Individual / Company' : 'Individual Resident'),
                ErrorCode: data.ErrorCode,
                Message: data.Message,
                isSimulated: false,
              };
            }
          }
        }
      } catch (err: any) {
        console.warn('[KRA PIN Verify] Falling back to sandbox:', err.message);
      }
    } else {
      await new Promise((r) => setTimeout(r, 250));
    }

    if (!result) {
      result = generateDeterministicPinVerification(cleanPin);
    }

    const deduction = consumeCheckCredit(authedUser.sub, 1);
    const updatedCredits = deduction.ok ? getUserCreditsSummary(deduction.user) : getUserCreditsSummary(authedUser);

    return res.json({
      ...result,
      _credits: updatedCredits,
    });
  } catch (err: any) {
    console.error('PIN Verify Error:', err.message);
    return res.status(500).json({ error: err.message || 'Error communicating with KRA server' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KRA PIN Checker Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
