import {
  PhoneAuthProvider,
  signInWithCredential,
  signOut,
  type ApplicationVerifier,
} from '@firebase/auth';

import { getFirebaseAuth, isFirebaseConfigured } from '@/auth/firebase';

export function isValidIndianMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  if (digits.length !== 10) return false;
  if (!/^[6-9]/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  return true;
}

export function getMobileValidationError(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  if (!digits) return '';
  if (!isValidIndianMobile(digits)) return 'Invalid Mobile Number';
  return '';
}

export function toIndiaE164(mobile: string) {
  const digits = mobile.replace(/\D/g, '');
  if (isValidIndianMobile(digits)) return `+91${digits}`;
  throw new Error('Enter a valid 10-digit Indian mobile number');
}

export function mapAuthError(error: unknown) {
  const code =
    typeof error === 'object' && error && 'code' in error ? String((error as { code: string }).code) : '';
  const rawMessage = error instanceof Error ? error.message : '';
  const combined = `${code} ${rawMessage}`.toLowerCase();

  if (
    combined.includes('configuration-not-found') ||
    combined.includes('configuration_not_found')
  ) {
    return 'Firebase Authentication is not enabled for this project. In Firebase Console open Authentication → Get started, then enable Phone, and add localhost to Authentication → Settings → Authorized domains.';
  }
  if (combined.includes('api-key-not-valid') || combined.includes('api_key_invalid')) {
    return 'The Firebase API key is invalid. Copy the Web app key from Project settings → General.';
  }
  if (combined.includes('unauthorized-domain') || combined.includes('auth/unauthorized-domain')) {
    return 'This site is not an authorized domain. Add localhost and 127.0.0.1 under Authentication → Settings → Authorized domains.';
  }
  if (combined.includes('operation-not-allowed')) {
    return 'Firebase blocked this sign-in. Phone is enabled, but also check Authentication → Settings → SMS region policy (allow India / +91), add this site under Authorized domains (localhost and 127.0.0.1), then restart Expo.';
  }
  if (combined.includes('admin-restricted-operation')) {
    return 'Firebase blocked this number. Open Authentication → Settings → SMS region policy and allow IN (India).';
  }
  if (combined.includes('invalid-app-credential')) {
    return 'App verification failed. Reload the page, complete reCAPTCHA if it appears, and confirm localhost is in Authorized domains.';
  }

  switch (code) {
    case 'auth/invalid-phone-number':
      return 'Invalid mobile number.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/invalid-verification-code':
      return 'Incorrect OTP. Please try again.';
    case 'auth/code-expired':
    case 'auth/session-expired':
      return 'OTP expired. Please resend OTP.';
    case 'auth/missing-verification-id':
      return 'Please request a new OTP.';
    case 'auth/quota-exceeded':
      return 'SMS limit reached. Try again later.';
    case 'auth/captcha-check-failed':
      return 'Security check failed. Please try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection.';
    default:
      return error instanceof Error ? error.message : 'Could not complete verification.';
  }
}

export async function sendPhoneOtp(mobile: string, verifier: ApplicationVerifier) {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase keys are missing. Update your .env file and restart Expo.');
  }
  const auth = getFirebaseAuth();
  const provider = new PhoneAuthProvider(auth);
  return provider.verifyPhoneNumber(toIndiaE164(mobile), verifier);
}

export async function confirmPhoneOtp(verificationId: string, code: string) {
  const auth = getFirebaseAuth();
  const credential = PhoneAuthProvider.credential(verificationId, code);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

export async function signOutUser() {
  if (!isFirebaseConfigured()) return;
  await signOut(getFirebaseAuth());
}
