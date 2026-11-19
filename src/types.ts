export type TaxpayerType = 'KE' | 'NKE' | 'NKENR' | 'COMP';

export interface TaxpayerTypeOption {
  code: TaxpayerType;
  label: string;
  description: string;
}

export interface CreditsSummary {
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalRemaining: number;
  totalChecksUsed: number;
  freeAllowance: number;
  isGuest?: boolean;
}

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  isGuest?: boolean;
  isAdmin?: boolean;
}

export interface SiteLicenseRecord {
  licenseKey: string;
  reference: string;
  email: string;
  targetDomain: string;
  amountKes: number;
  createdAt: string;
}

export interface PaymentTransaction {
  reference: string;
  userSub: string;
  email: string;
  purchaseType: 'checks' | 'site_license';
  checksCount: number;
  amountKes: number;
  targetDomain?: string;
  licenseKey?: string;
  status: 'pending' | 'success' | 'failed';
  paystackStatus?: string;
  channel?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface AdminUserSummary {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  isGuest: boolean;
  freeChecksRemaining: number;
  paidChecksRemaining: number;
  totalChecksUsed: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewResponse {
  adminEmail: string;
  domain: string;
  runtime: string;
  setupStatus: {
    loginDomain: boolean;
    loginClientId: boolean;
    loginClientSecret: boolean;
    paystackSecretKey: boolean;
    paystackPublicKey: boolean;
    kraKeysSaved: boolean;
  };
  overview: {
    stats: {
      totalUsers: number;
      registeredUsers: number;
      guestPasses: number;
      totalOrders: number;
      paidOrders: number;
      pendingOrders: number;
      failedOrders: number;
      totalRevenueKes: number;
      totalChecksUsed: number;
      totalLicenses: number;
    };
    users: AdminUserSummary[];
    orders: PaymentTransaction[];
    licenses: SiteLicenseRecord[];
  };
}

export interface PublicAuthConfig {
  loginConfigured: boolean;
  loginDomain?: string | null;
  paystackConfigured: boolean;
  paystackPublicKey: string | null;
  callbackUrl?: string;
  paymentCallbackUrl?: string;
  githubRepoUrl?: string | null;
  setupStatus?: {
    loginDomain: boolean;
    loginClientId: boolean;
    loginClientSecret: boolean;
    paystackSecretKey: boolean;
    paystackPublicKey: boolean;
    kraKeysSaved: boolean;
  };
  pricing: {
    freeAllowance: number;
    pricePerCheckKes: number;
    siteLicensePriceKes: number;
    currency: string;
  };
}

export interface IdLookupResult {
  TaxpayerPIN: string;
  TaxpayerName: string;
  TaxpayerType: TaxpayerType;
  TaxpayerID: string;
  Status?: string;
  RegisteredDate?: string;
  StationName?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
  isSimulated?: boolean;
  _credits?: CreditsSummary;
  _sessionToken?: string;
}

export interface PinVerifyResult {
  KRAPIN: string;
  Name: string;
  StatusOfPIN: string;
  RegisteredDate?: string;
  Obligations?: string[];
  Station?: string;
  TaxpayerType?: string;
  ErrorCode?: string;
  Message?: string;
  isSimulated?: boolean;
  _credits?: CreditsSummary;
  _sessionToken?: string;
}

export interface StationLookupResult {
  kraPin: string;
  stationName: string;
  stationCode?: string;
  region?: string;
  county?: string;
  email?: string;
  phone?: string;
  status?: string;
  isSimulated?: boolean;
}

export interface BulkItemResult {
  id: string;
  taxpayerType: TaxpayerType;
  success: boolean;
  pin: string;
  name: string;
  station?: string;
  error?: string;
  timestamp: string;
}

export interface ActivityCheckLog {
  id: string;
  mode: 'id' | 'pin' | 'station' | 'bulk';
  input: string;
  taxpayerType?: TaxpayerType;
  success: boolean;
  resultTitle?: string;
  resultDetail?: string;
  timestamp: string;
}

export interface ApiSettings {
  mode: 'live' | 'sandbox';
  domain?: string;
  appUrl?: string;
  idConsumerKey: string;
  idConsumerSecret: string;
  pinConsumerKey: string;
  pinConsumerSecret: string;
  officeConsumerKey: string;
  officeConsumerSecret: string;
}
