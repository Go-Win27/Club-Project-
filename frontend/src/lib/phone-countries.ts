export type PhoneCountry = {
  iso: string;
  name: string;
  dial: string;
  /** National significant number length (min, max). */
  lengths: [number, number];
  example: string;
};

/** Common campus markets first; full dial-code coverage for the picker. */
export const PHONE_COUNTRIES: PhoneCountry[] = [
  { iso: "IN", name: "India", dial: "91", lengths: [10, 10], example: "98765 43210" },
  { iso: "US", name: "United States", dial: "1", lengths: [10, 10], example: "202 555 0123" },
  { iso: "GB", name: "United Kingdom", dial: "44", lengths: [10, 10], example: "7911 123456" },
  { iso: "AE", name: "United Arab Emirates", dial: "971", lengths: [9, 9], example: "50 123 4567" },
  { iso: "SG", name: "Singapore", dial: "65", lengths: [8, 8], example: "8123 4567" },
  { iso: "AU", name: "Australia", dial: "61", lengths: [9, 9], example: "412 345 678" },
  { iso: "CA", name: "Canada", dial: "1", lengths: [10, 10], example: "416 555 0123" },
  { iso: "DE", name: "Germany", dial: "49", lengths: [10, 11], example: "1512 3456789" },
  { iso: "FR", name: "France", dial: "33", lengths: [9, 9], example: "6 12 34 56 78" },
  { iso: "NL", name: "Netherlands", dial: "31", lengths: [9, 9], example: "6 12345678" },
  { iso: "IE", name: "Ireland", dial: "353", lengths: [9, 9], example: "85 123 4567" },
  { iso: "NZ", name: "New Zealand", dial: "64", lengths: [8, 10], example: "21 123 4567" },
  { iso: "JP", name: "Japan", dial: "81", lengths: [10, 10], example: "90 1234 5678" },
  { iso: "KR", name: "South Korea", dial: "82", lengths: [9, 10], example: "10 1234 5678" },
  { iso: "CN", name: "China", dial: "86", lengths: [11, 11], example: "131 2345 6789" },
  { iso: "HK", name: "Hong Kong", dial: "852", lengths: [8, 8], example: "5123 4567" },
  { iso: "MY", name: "Malaysia", dial: "60", lengths: [9, 10], example: "12 345 6789" },
  { iso: "ID", name: "Indonesia", dial: "62", lengths: [9, 12], example: "812 3456 7890" },
  { iso: "PH", name: "Philippines", dial: "63", lengths: [10, 10], example: "917 123 4567" },
  { iso: "TH", name: "Thailand", dial: "66", lengths: [9, 9], example: "81 234 5678" },
  { iso: "VN", name: "Vietnam", dial: "84", lengths: [9, 10], example: "91 234 5678" },
  { iso: "BD", name: "Bangladesh", dial: "880", lengths: [10, 10], example: "1712 345678" },
  { iso: "PK", name: "Pakistan", dial: "92", lengths: [10, 10], example: "300 1234567" },
  { iso: "LK", name: "Sri Lanka", dial: "94", lengths: [9, 9], example: "71 234 5678" },
  { iso: "NP", name: "Nepal", dial: "977", lengths: [10, 10], example: "984 1234567" },
  { iso: "SA", name: "Saudi Arabia", dial: "966", lengths: [9, 9], example: "50 123 4567" },
  { iso: "QA", name: "Qatar", dial: "974", lengths: [8, 8], example: "3312 3456" },
  { iso: "KW", name: "Kuwait", dial: "965", lengths: [8, 8], example: "5001 2345" },
  { iso: "BH", name: "Bahrain", dial: "973", lengths: [8, 8], example: "3600 1234" },
  { iso: "OM", name: "Oman", dial: "968", lengths: [8, 8], example: "9212 3456" },
  { iso: "EG", name: "Egypt", dial: "20", lengths: [10, 10], example: "100 123 4567" },
  { iso: "ZA", name: "South Africa", dial: "27", lengths: [9, 9], example: "82 123 4567" },
  { iso: "NG", name: "Nigeria", dial: "234", lengths: [10, 10], example: "802 123 4567" },
  { iso: "KE", name: "Kenya", dial: "254", lengths: [9, 9], example: "712 345678" },
  { iso: "GH", name: "Ghana", dial: "233", lengths: [9, 9], example: "24 123 4567" },
  { iso: "BR", name: "Brazil", dial: "55", lengths: [10, 11], example: "11 91234 5678" },
  { iso: "MX", name: "Mexico", dial: "52", lengths: [10, 10], example: "55 1234 5678" },
  { iso: "AR", name: "Argentina", dial: "54", lengths: [10, 10], example: "11 2345 6789" },
  { iso: "ES", name: "Spain", dial: "34", lengths: [9, 9], example: "612 34 56 78" },
  { iso: "IT", name: "Italy", dial: "39", lengths: [9, 10], example: "312 345 6789" },
  { iso: "PT", name: "Portugal", dial: "351", lengths: [9, 9], example: "912 345 678" },
  { iso: "SE", name: "Sweden", dial: "46", lengths: [9, 9], example: "70 123 4567" },
  { iso: "NO", name: "Norway", dial: "47", lengths: [8, 8], example: "406 12 345" },
  { iso: "DK", name: "Denmark", dial: "45", lengths: [8, 8], example: "20 12 34 56" },
  { iso: "FI", name: "Finland", dial: "358", lengths: [9, 10], example: "41 234 5678" },
  { iso: "CH", name: "Switzerland", dial: "41", lengths: [9, 9], example: "78 123 45 67" },
  { iso: "AT", name: "Austria", dial: "43", lengths: [10, 11], example: "664 1234567" },
  { iso: "BE", name: "Belgium", dial: "32", lengths: [9, 9], example: "470 12 34 56" },
  { iso: "PL", name: "Poland", dial: "48", lengths: [9, 9], example: "512 345 678" },
  { iso: "TR", name: "Turkey", dial: "90", lengths: [10, 10], example: "501 234 5678" },
  { iso: "RU", name: "Russia", dial: "7", lengths: [10, 10], example: "912 345 67 89" },
  { iso: "UA", name: "Ukraine", dial: "380", lengths: [9, 9], example: "50 123 4567" },
  { iso: "IL", name: "Israel", dial: "972", lengths: [9, 9], example: "50 123 4567" },
];

const byIso = new Map(PHONE_COUNTRIES.map((c) => [c.iso, c]));

export function phoneCountryByIso(iso: string): PhoneCountry {
  return byIso.get(iso.toUpperCase()) ?? PHONE_COUNTRIES[0];
}

export function flagEmoji(iso: string): string {
  return iso
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 2)
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/** Strip leading trunk 0 and country dial if the visitor pasted an international number. */
export function normalizeNationalNumber(value: string, country: PhoneCountry): string {
  let digits = digitsOnly(value);
  if (digits.startsWith(country.dial) && digits.length > country.lengths[1]) {
    digits = digits.slice(country.dial.length);
  }
  if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
  return digits.slice(0, country.lengths[1]);
}

export function toE164(country: PhoneCountry, national: string): string {
  return `+${country.dial}${digitsOnly(national)}`;
}

export function validateNationalPhone(country: PhoneCountry, national: string): string | null {
  const digits = digitsOnly(national);
  if (!digits) return "Enter your phone number.";
  const [min, max] = country.lengths;
  if (digits.length < min || digits.length > max) {
    if (min === max) return `Enter a ${min}-digit ${country.name} mobile number.`;
    return `Enter a ${min}–${max} digit ${country.name} phone number.`;
  }
  return null;
}

/** IANA timezone → ISO country for visitor auto-select. */
const TIMEZONE_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Dubai": "AE",
  "Asia/Singapore": "SG",
  "Asia/Hong_Kong": "HK",
  "Asia/Shanghai": "CN",
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Jakarta": "ID",
  "Asia/Makassar": "ID",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Manila": "PH",
  "Asia/Bangkok": "TH",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Dhaka": "BD",
  "Asia/Karachi": "PK",
  "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP",
  "Asia/Riyadh": "SA",
  "Asia/Qatar": "QA",
  "Asia/Kuwait": "KW",
  "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM",
  "Asia/Jerusalem": "IL",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Africa/Accra": "GH",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Sao_Paulo": "BR",
  "America/Mexico_City": "MX",
  "America/Argentina/Buenos_Aires": "AR",
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Amsterdam": "NL",
  "Europe/Madrid": "ES",
  "Europe/Rome": "IT",
  "Europe/Lisbon": "PT",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Helsinki": "FI",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Brussels": "BE",
  "Europe/Warsaw": "PL",
  "Europe/Istanbul": "TR",
  "Europe/Moscow": "RU",
  "Europe/Kyiv": "UA",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Australia/Perth": "AU",
  "Pacific/Auckland": "NZ",
};

/**
 * Infer visitor country from browser timezone + locale region.
 * Prefer timezone (reflects where they are), then language region, else India.
 */
export function detectVisitorCountryIso(): string {
  if (typeof window === "undefined") return "IN";

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_COUNTRY[tz]) return TIMEZONE_COUNTRY[tz];
  } catch {
    /* ignore */
  }

  try {
    const locale = new Intl.Locale(navigator.language || "en-IN").maximize();
    const region = locale.region?.toUpperCase();
    if (region && byIso.has(region)) return region;
  } catch {
    /* ignore */
  }

  const langRegion = (navigator.language || "").split("-")[1]?.toUpperCase();
  if (langRegion && byIso.has(langRegion)) return langRegion;

  return "IN";
}
