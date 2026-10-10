export type ApiTemplateImage = {
  image?: string;
  imageUrl?: string;
};

export type ApiTemplate = {
  _id: string;
  name?: string;
  title?: string | { text?: string };
  type?: string;
  category?: string;
  defaultText?: string;
  imageUrl?: string;
  images?: ApiTemplateImage[];
};

export type ApiTemplatesResponse = {
  templates?: ApiTemplate[];
};

export type ApiNews = {
  _id: string;
  newsHeading?: string;
  subHeading?: string;
  newsDescription?: string;
  image?: string;
  createdAt?: string;
  isActive?: boolean;
};

export type ApiNewsResponse = {
  news?: ApiNews[];
};

export type ApiVideoTemplate = {
  _id: string;
  name?: string;
  description?: string;
  thumbnailUrl?: string;
  category?: string;
  isActive?: boolean;
};

export type ApiVideoTemplatesResponse = {
  videoTemplates?: ApiVideoTemplate[];
};

export type ApiSettings = {
  marqueeText?: string[];
  privacyPolicy?: string;
  termsAndConditions?: string;
  aboutUs?: string;
  customerCareEmail?: string;
  inviteMessage?: string;
  storeLink?: string;
};

export type ApiBannersResponse = {
  banners?: unknown[];
};

export type ApiAuthUser = {
  _id: string;
  firebaseUid?: string;
  phoneNumber: string;
  name?: string;
  designation?: string;
  dob?: string;
  gender?: string;
  email?: string;
  city?: string;
  village?: string;
  taluka?: string;
  district?: string;
  state?: string;
  avatarUrl?: string;
  isProfileComplete?: boolean;
  role?: string;
  fcmToken?: string;
  authProvider?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ApiEntitlement = {
  premium?: boolean;
  status?: string;
  expiresAt?: string | null;
};

export type ApiLoginResponse = {
  success?: boolean;
  message?: string;
  token?: string;
  user: ApiAuthUser;
  business?: unknown;
  subscription?: unknown;
  entitlement?: ApiEntitlement | null;
  isPro?: boolean;
};

export type ApiMeResponse = {
  success?: boolean;
  message?: string;
  user: ApiAuthUser;
  business?: unknown;
  subscription?: unknown;
  entitlement?: ApiEntitlement | null;
  isPro?: boolean;
};

export type ApiUpdateProfileBody = {
  name: string;
  email: string;
  phoneNumber: string;
  designation: string;
  village: string;
  taluka: string;
  district: string;
  state: string;
};

export type ApiUpdateProfileResponse = {
  success?: boolean;
  message?: string;
  user: ApiAuthUser;
};
