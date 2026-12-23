/**
 * Validates and normalizes an Indian phone number (+91 followed by exactly 10 digits).
 * Accepts:
 *  - 10 digits: "9876543210"
 *  - +91 with 10 digits: "+91 98765 43210", "+91-9876543210", "+919876543210"
 *  - 91 prefix with 10 digits (12 digits total): "919876543210"
 */
export function validateIndianPhone(input, { required = true } = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) {
    if (!required) return { valid: true, digits: '', formatted: '' };
    return { valid: false, error: 'Phone number is required.' };
  }

  const compact = raw.replace(/[\s\-().]/g, '');

  if (compact.startsWith('+') && !compact.startsWith('+91')) {
    return {
      valid: false,
      error: 'Only Indian phone numbers (+91) with 10 digits are allowed.',
    };
  }

  let digits = compact;
  if (digits.startsWith('+91')) {
    digits = digits.slice(3);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }

  if (!/^\d{10}$/.test(digits)) {
    return {
      valid: false,
      error: 'Phone number must be exactly 10 digits (e.g. +91 98765 43210 or 9876543210).',
    };
  }

  return {
    valid: true,
    digits,
    formatted: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
  };
}

/**
 * Replaces dollar currency symbols ($) with the Indian rupee symbol (₹).
 */
export function toInrSymbol(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\$/g, '₹');
}
