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
}

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

export interface PaymentTransaction {
  reference: string;
  userSub: string;
  email: string;
  packs: number;
  amountKes: number;
  checksToCredit: number;
  status: 'pending' | 'success' | 'failed';
  paystackStatus?: string;
  channel?: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface PublicAuthConfig {
  auth0Configured: boolean;
  auth0Domain: string | null;
  paystackConfigured: boolean;
  paystackPublicKey: string | null;
  callbackUrl: string;
  paymentCallbackUrl: string;
  pricing: {
    freeAllowance: number;
    pricePerPackKes: number;
    checksPerPack: number;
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
  resolvedPin?: string;
  _credits?: CreditsSummary;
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
