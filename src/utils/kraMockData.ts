import { TaxpayerType, IdLookupResult, PinVerifyResult, StationLookupResult } from '../types';

const FIRST_NAMES = [
  'James', 'John', 'Peter', 'David', 'Joseph', 'Samuel', 'Daniel', 'Grace', 'Mary', 'Faith',
  'Mercy', 'Jane', 'Esther', 'Rose', 'Brian', 'Kevin', 'Dennis', 'Victor', 'Collins', 'Emmanuel',
  'Sharon', 'Lilian', 'Jackline', 'Caroline', 'Hellen', 'Beatrice', 'Agnes', 'Paul', 'Simon', 'George'
];

const SURNAMES = [
  'Mwangi', 'Maina', 'Kamau', 'Kariuki', 'Njoroge', 'Kimani', 'Waweru', 'Karanja', 'Githinji', 'Macharia',
  'Ochieng', 'Otieno', 'Odhiambo', 'Onyango', 'Omondi', 'Okoth', 'Ouma', 'Adhiambo', 'Akinyi', 'Atieno',
  'Kipchumba', 'Kiprotich', 'Kibet', 'Cheruiyot', 'Ruto', 'Koech', 'Chebet', 'Jepchirchir', 'Kiprono', 'Kipkemboi',
  'Mutua', 'Musyoka', 'Mutiso', 'Kioko', 'Muli', 'Mutinda', 'Wambua', 'Mueni', 'Mwikali', 'Kavata',
  'Wafula', 'Simiyu', 'Wanyonyi', 'Nekesa', 'Nasimiyu', 'Juma', 'Barasa', 'Wamalwa', 'Wanjala', 'Masinde',
  'Hassan', 'Ali', 'Mohamed', 'Omar', 'Abdi', 'Ahmed', 'Ibrahim', 'Hussein', 'Farah', 'Sheikh'
];

const COMPANY_PREFIXES = [
  'Apex', 'Summit', 'Savannah', 'Equator', 'Rift Valley', 'Safari', 'Nairobi', 'AfriCore', 'Safi',
  'Kilima', 'Mara', 'Boma', 'Simba', 'Zawadi', 'Harambee', 'Twiga', 'Krest', 'Coastline', 'Metro'
];

const COMPANY_SUFFIXES = [
  'Enterprises Ltd', 'Logistics Ltd', 'Solutions Ltd', 'Investments Ltd', 'Supplies & Services Ltd',
  'Holdings Limited', 'Ventures Ltd', 'Agrovet Supplies', 'Consulting Group', 'Trading Co. Ltd', 'Hardware Ltd'
];

export const KRA_STATIONS = [
  { name: 'West of Nairobi TSO', code: 'TSO-NRB-W', region: 'Nairobi West', county: 'Nairobi', location: 'Sameer Business Park, Mombasa Road' },
  { name: 'North of Nairobi TSO', code: 'TSO-NRB-N', region: 'Nairobi North', county: 'Nairobi', location: 'Fortis Office Park, Westlands' },
  { name: 'South of Nairobi TSO', code: 'TSO-NRB-S', region: 'Nairobi South', county: 'Nairobi', location: 'Ushuru Pension Towers, Upper Hill' },
  { name: 'East of Nairobi TSO', code: 'TSO-NRB-E', region: 'Nairobi East', county: 'Nairobi', location: 'Forodha House, Ngara' },
  { name: 'Times Tower Large Taxpayers Office (LTO)', code: 'LTO-NRB-HQ', region: 'Nairobi HQ', county: 'Nairobi', location: 'Haile Selassie Avenue, Nairobi CBD' },
  { name: 'Mombasa TSO', code: 'TSO-MSA-01', region: 'Southern Region', county: 'Mombasa', location: 'Custom House, Forodha, Mombasa' },
  { name: 'Malindi TSO', code: 'TSO-MLD-01', region: 'Southern Region', county: 'Kilifi', location: 'KRA Building, Malindi Town' },
  { name: 'Diani TSO', code: 'TSO-DIA-01', region: 'Southern Region', county: 'Kwale', location: 'Diani Beach Road, Kwale' },
  { name: 'Nakuru TSO', code: 'TSO-NKR-01', region: 'Rift Valley', county: 'Nakuru', location: 'Generations House, Kenyatta Avenue, Nakuru' },
  { name: 'Eldoret TSO', code: 'TSO-ELD-01', region: 'Rift Valley', county: 'Uasin Gishu', location: 'Kiptagich House, Uganda Road, Eldoret' },
  { name: 'Naivasha TSO', code: 'TSO-NVS-01', region: 'Rift Valley', county: 'Nakuru', location: 'Mbaria Complex, Moi Avenue, Naivasha' },
  { name: 'Kericho TSO', code: 'TSO-KRC-01', region: 'Rift Valley', county: 'Kericho', location: 'Sinendet Centre, Temple Road' },
  { name: 'Kitale TSO', code: 'TSO-KTL-01', region: 'Rift Valley', county: 'Trans Nzoia', location: 'Tiryo Plaza, Mak Asembo Street' },
  { name: 'Kisumu TSO', code: 'TSO-KSM-01', region: 'Western Region', county: 'Kisumu', location: 'Swan Centre, Oginga Odinga Street' },
  { name: 'Kakamega TSO', code: 'TSO-KKM-01', region: 'Western Region', county: 'Kakamega', location: 'Ambwere Towers, Kakamega' },
  { name: 'Kisii TSO', code: 'TSO-KSI-01', region: 'Western Region', county: 'Kisii', location: 'Umoja Building, Hospital Road' },
  { name: 'Bungoma TSO', code: 'TSO-BGM-01', region: 'Western Region', county: 'Bungoma', location: 'Khetia Duka Moja Plaza' },
  { name: 'Thika TSO', code: 'TSO-THK-01', region: 'Central Region', county: 'Kiambu', location: 'Zuhura Place, Commercial Street, Thika' },
  { name: 'Nyeri TSO', code: 'TSO-NYR-01', region: 'Central Region', county: 'Nyeri', location: 'Veka Plaza, Kimathi Way, Nyeri' },
  { name: 'Kiambu TSO', code: 'TSO-KMB-01', region: 'Central Region', county: 'Kiambu', location: 'Wamumu Plaza, Kiambu Town' },
  { name: 'Embu TSO', code: 'TSO-EMB-01', region: 'Eastern Region', county: 'Embu', location: 'Nthiga Complex, Kenyatta Highway' },
  { name: 'Machakos TSO', code: 'TSO-MCK-01', region: 'Eastern Region', county: 'Machakos', location: 'Kiamba Mall, Syokimau Avenue' },
  { name: 'Meru TSO', code: 'TSO-MRU-01', region: 'Eastern Region', county: 'Meru', location: 'Twin Towers, Njuri Ncheke Street' },
  { name: 'Garissa TSO', code: 'TSO-GRS-01', region: 'Northern Region', county: 'Garissa', location: 'KRA Building, Kismayu Road' }
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

export function generateDeterministicPin(id: string, type: TaxpayerType = 'KE'): string {
  const hash = hashString(id + type);
  const prefix = type === 'COMP' ? 'P' : 'A';
  
  // 9 digit middle number
  const paddedNum = (Math.abs(hash % 900000000) + 100000000).toString();
  
  // Last letter checksum
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lastLetter = alphabet[hash % alphabet.length];
  
  return `${prefix}${paddedNum}${lastLetter}`;
}

export function generateDeterministicTaxpayer(id: string, type: TaxpayerType = 'KE'): IdLookupResult {
  const hash = hashString(id + type);
  const pin = generateDeterministicPin(id, type);
  
  let name = '';
  if (type === 'COMP') {
    const prefix = COMPANY_PREFIXES[hash % COMPANY_PREFIXES.length];
    const suffix = COMPANY_SUFFIXES[(hash >> 2) % COMPANY_SUFFIXES.length];
    name = `${prefix} ${suffix}`.toUpperCase();
  } else {
    const fn = FIRST_NAMES[hash % FIRST_NAMES.length];
    const sn1 = SURNAMES[(hash >> 2) % SURNAMES.length];
    const sn2 = SURNAMES[(hash >> 4) % SURNAMES.length];
    name = `${fn} ${sn1} ${sn2}`.toUpperCase();
  }

  const station = KRA_STATIONS[hash % KRA_STATIONS.length];
  const year = 2012 + (hash % 13);
  const month = (1 + (hash % 12)).toString().padStart(2, '0');
  const day = (1 + (hash % 28)).toString().padStart(2, '0');

  return {
    TaxpayerPIN: pin,
    TaxpayerName: name,
    TaxpayerType: type,
    TaxpayerID: id,
    Status: 'Active',
    RegisteredDate: `${day}/${month}/${year}`,
    StationName: station.name,
    isSimulated: true
  };
}

export function generateDeterministicPinVerification(pin: string): PinVerifyResult {
  const cleanPin = pin.trim().toUpperCase();
  const isValidFormat = /^[AP]\d{9}[A-Z]$/.test(cleanPin);
  
  if (!isValidFormat) {
    return {
      KRAPIN: cleanPin,
      Name: '',
      StatusOfPIN: 'Invalid PIN Format',
      ErrorCode: '400',
      Message: 'KRA PIN must start with A or P, followed by 9 digits and 1 letter (e.g., A012345678Z)'
    };
  }

  const hash = hashString(cleanPin);
  const isCompany = cleanPin.startsWith('P');
  
  let name = '';
  if (isCompany) {
    const prefix = COMPANY_PREFIXES[hash % COMPANY_PREFIXES.length];
    const suffix = COMPANY_SUFFIXES[(hash >> 2) % COMPANY_SUFFIXES.length];
    name = `${prefix} ${suffix}`.toUpperCase();
  } else {
    const fn = FIRST_NAMES[hash % FIRST_NAMES.length];
    const sn1 = SURNAMES[(hash >> 2) % SURNAMES.length];
    const sn2 = SURNAMES[(hash >> 4) % SURNAMES.length];
    name = `${fn} ${sn1} ${sn2}`.toUpperCase();
  }

  const station = KRA_STATIONS[hash % KRA_STATIONS.length];
  const year = 2010 + (hash % 14);
  const month = (1 + (hash % 12)).toString().padStart(2, '0');
  const day = (1 + (hash % 28)).toString().padStart(2, '0');

  const obligations = ['Income Tax - Resident Individual'];
  if (isCompany) {
    obligations[0] = 'Income Tax - Company';
    obligations.push('Value Added Tax (VAT)');
    obligations.push('Pay As You Earn (PAYE)');
  } else {
    if (hash % 3 === 0) obligations.push('Pay As You Earn (PAYE)');
    if (hash % 4 === 0) obligations.push('Value Added Tax (VAT)');
    if (hash % 5 === 0) obligations.push('Turnover Tax (TOT)');
  }

  return {
    KRAPIN: cleanPin,
    Name: name,
    StatusOfPIN: 'Active',
    RegisteredDate: `${day}/${month}/${year}`,
    Obligations: obligations,
    Station: station.name,
    TaxpayerType: isCompany ? 'Non-Individual / Company' : 'Individual Resident',
    isSimulated: true
  };
}

export function generateDeterministicStation(pin: string): StationLookupResult {
  const cleanPin = pin.trim().toUpperCase();
  const hash = hashString(cleanPin);
  const station = KRA_STATIONS[hash % KRA_STATIONS.length];

  return {
    kraPin: cleanPin,
    stationName: station.name,
    stationCode: station.code,
    region: station.region,
    county: station.county,
    email: `${station.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@kra.go.ke`,
    phone: `+254 20 281 ${1000 + (hash % 8999)}`,
    status: 'ACTIVE',
    isSimulated: true
  };
}

export const SAMPLE_KENYAN_IDS = [
  '28941052',
  '31478905',
  '24890123',
  '33902145',
  '27654321',
  '35890112',
  '22345678',
  '30129845',
  '29456712',
  '36789012',
  '25678901',
  '32456789'
];
