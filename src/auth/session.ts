import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ApiAuthUser, ApiEntitlement, ApiLoginResponse, ApiMeResponse } from '@/api/types';
import type { ProfileData } from '@/components/account-flow';

const TOKEN_KEY = '@lotus/auth_token';
const USER_KEY = '@lotus/auth_user';
const SESSION_KEY = '@lotus/auth_session';

export type AuthSession = {
  token: string;
  user: ApiAuthUser;
  business?: unknown;
  subscription?: unknown;
  entitlement?: ApiEntitlement | null;
  isPro?: boolean;
};

export async function saveAuthSession(session: AuthSession): Promise<void> {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, session.token],
    [USER_KEY, JSON.stringify(session.user)],
    [SESSION_KEY, JSON.stringify(session)],
  ]);
}

export async function saveLoginResponse(response: ApiLoginResponse): Promise<AuthSession> {
  if (!response.user?._id || !response.user.phoneNumber) {
    throw new Error(response.message || 'Login response is missing user details.');
  }
  if (!response.token) {
    throw new Error(response.message || 'Login response is missing token.');
  }

  const session: AuthSession = {
    token: response.token,
    user: response.user,
    business: response.business ?? null,
    subscription: response.subscription ?? null,
    entitlement: response.entitlement ?? null,
    isPro: response.isPro ?? false,
  };
  await saveAuthSession(session);
  return session;
}

export async function mergeSessionUser(
  user: ApiAuthUser,
  extras?: Partial<Pick<AuthSession, 'business' | 'subscription' | 'entitlement' | 'isPro'>>,
): Promise<AuthSession | null> {
  const current = await getAuthSession();
  if (!current?.token) return null;
  const session: AuthSession = {
    ...current,
    user,
    business: extras?.business ?? current.business ?? null,
    subscription: extras?.subscription ?? current.subscription ?? null,
    entitlement: extras?.entitlement ?? current.entitlement ?? null,
    isPro: extras?.isPro ?? current.isPro ?? false,
  };
  await saveAuthSession(session);
  return session;
}

export async function saveMeResponse(response: ApiMeResponse): Promise<AuthSession | null> {
  if (!response.user?._id) return null;
  return mergeSessionUser(response.user, {
    business: response.business,
    subscription: response.subscription,
    entitlement: response.entitlement,
    isPro: response.isPro,
  });
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  if (raw) {
    try {
      const session = JSON.parse(raw) as AuthSession;
      if (session?.token && session?.user?._id && session?.user?.phoneNumber) {
        return session;
      }
    } catch {
      // fall through to legacy keys
    }
  }

  const [[, token], [, userRaw]] = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY]);
  if (!token || !userRaw) return null;
  try {
    const user = JSON.parse(userRaw) as ApiAuthUser;
    if (!user?._id || !user?.phoneNumber) return null;
    return { token, user };
  } catch {
    return null;
  }
}

export async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function clearAuthSession(): Promise<void> {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY, SESSION_KEY]);
}

/** Map API user → existing profile UI fields. Empty strings stay empty (no fake defaults). */
export function profileFromUser(user: ApiAuthUser): ProfileData {
  return {
    name: user.name ?? '',
    role: user.designation ?? '',
    mobile: user.phoneNumber ?? '',
    email: user.email ?? '',
    village: user.village ?? '',
    taluka: user.taluka ?? '',
    district: user.district ?? '',
    state: user.state ?? '',
  };
}

export function profileToUpdateBody(profile: ProfileData) {
  return {
    name: profile.name ?? '',
    email: profile.email ?? '',
    phoneNumber: (profile.mobile ?? '').replace(/\D/g, ''),
    designation: profile.role ?? '',
    village: profile.village ?? '',
    taluka: profile.taluka ?? '',
    district: profile.district ?? '',
    state: profile.state ?? '',
  };
}
