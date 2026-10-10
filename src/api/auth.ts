import { ApiError, apiRequest } from '@/api/client';
import type {
    ApiLoginResponse,
    ApiMeResponse,
    ApiUpdateProfileBody,
    ApiUpdateProfileResponse,
} from '@/api/types';
import { getAuthToken } from '@/auth/session';

export type LoginCredentials = {
  phoneNumber: string;
  password: string;
};

export async function loginWithPhonePassword(credentials: LoginCredentials): Promise<ApiLoginResponse> {
  const phoneNumber = credentials.phoneNumber.replace(/\D/g, '');
  const password = credentials.password.replace(/\D/g, '');

  if (phoneNumber.length !== 10) {
    throw new ApiError('Phone number must be exactly 10 digits', 400, null);
  }
  if (password.length !== 4) {
    throw new ApiError('Password must be exactly 4 digits (numbers only)', 400, null);
  }

  return apiRequest<ApiLoginResponse>('/user/login', {
    method: 'POST',
    body: { phoneNumber, password },
  });
}

export async function fetchCurrentUser(token?: string | null): Promise<ApiMeResponse> {
  const authToken = token ?? (await getAuthToken());
  if (!authToken) {
    throw new ApiError('Please login again.', 401, null);
  }
  return apiRequest<ApiMeResponse>('/user/me', {
    method: 'GET',
    token: authToken,
  });
}

export async function updateUserProfile(
  body: ApiUpdateProfileBody,
  token?: string | null,
): Promise<ApiUpdateProfileResponse> {
  const authToken = token ?? (await getAuthToken());
  if (!authToken) {
    throw new ApiError('Please login again.', 401, null);
  }

  const phoneNumber = body.phoneNumber.replace(/\D/g, '');
  return apiRequest<ApiUpdateProfileResponse>('/user/update', {
    method: 'PUT',
    token: authToken,
    body: {
      name: body.name.trim(),
      email: body.email.trim(),
      phoneNumber,
      designation: body.designation.trim(),
      village: body.village.trim(),
      taluka: body.taluka.trim(),
      district: body.district.trim(),
      state: body.state.trim(),
    },
  });
}

export function mapLoginError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0 || err.message.toLowerCase().includes('internet')) {
      return 'Please connect to the internet and try again.';
    }
    return err.message || 'Login failed. Please try again.';
  }
  if (
    err instanceof TypeError ||
    (err instanceof Error &&
      (err.message.includes('Network') || err.message.includes('fetch') || err.message.includes('Failed to fetch')))
  ) {
    return 'Please connect to the internet and try again.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Login failed. Please try again.';
}

export function mapProfileError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0 || err.message.toLowerCase().includes('internet')) {
      return 'Please connect to the internet and try again.';
    }
    return err.message || 'Could not update profile.';
  }
  if (
    err instanceof TypeError ||
    (err instanceof Error &&
      (err.message.includes('Network') || err.message.includes('fetch') || err.message.includes('Failed to fetch')))
  ) {
    return 'Please connect to the internet and try again.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Could not update profile.';
}
