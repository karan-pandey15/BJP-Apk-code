import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { loginWithPhonePassword, mapLoginError } from '@/api/auth';
import type { ApiAuthUser } from '@/api/types';
import { getMobileValidationError, isValidIndianMobile } from '@/auth/phone';
import { saveLoginResponse } from '@/auth/session';
import { ScreenFrame } from '@/components/screen-frame';
import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';

const W = 393;
const ORANGE = '#F58220';
const BG = '#FCFBFA';
/** Backend password is exactly 4 digits (OTP-style). */
const OTP_LENGTH = 4;

function Canvas({
  children,
  backgroundColor = BG,
}: React.PropsWithChildren<{ backgroundColor?: string }>) {
  return <ScreenFrame backgroundColor={backgroundColor}>{children}</ScreenFrame>;
}

export function LoginScreen({
  onContinue,
}: {
  onContinue: (payload: { mobile: string }) => void;
}) {
  const { t } = useLanguage();
  const { isOffline, checkConnection } = useNetwork();
  const [mobile, setMobile] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [modalType, setModalType] = useState<'terms' | 'privacy' | null>(null);
  const isValid = isValidIndianMobile(mobile);

  const sendOtp = async () => {
    if (!isValid) {
      setError(t('invalid_mobile_number', 'Invalid Mobile Number'));
      return;
    }
    if (isOffline) {
      const onlineNow = await checkConnection();
      if (!onlineNow) {
        setError(t('please_connect_internet', 'Please connect to the internet'));
        return;
      }
    }
    if (sending) return;
    setError('');
    setSending(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 250));
      onContinue({ mobile });
    } finally {
      setSending(false);
    }
  };

  return (
    <Canvas backgroundColor="#FCFBFA">
      <Image
        source={require('../../assets/images/login-crowd-bg.png')}
        style={styles.loginBg}
        resizeMode="cover"
      />
      <View pointerEvents="none" style={styles.loginBgWash} />

      <Text style={styles.partyName}>Bhartiya Janta Party</Text>
      <Text style={styles.welcome}>{t('welcome_back', 'Welcome Back!')}</Text>
      <Text style={styles.loginSubtitle}>{t('login_subtitle', 'Login to continue')}</Text>

      <View style={styles.loginCard}>
        <Text style={styles.mobileHeading}>{t('enter_mobile', 'Enter Mobile Number')}</Text>
        <View style={styles.mobileRow}>
          <View style={styles.countryCode}>
            <Text style={styles.inputTextDark}>+91</Text>
          </View>
          <TextInput
            accessibilityLabel="Mobile number"
            keyboardType="number-pad"
            maxLength={10}
            onChangeText={(value) => {
              const cleaned = value.replace(/\D/g, '');
              setMobile(cleaned);
              if (cleaned.length === 10) {
                if (!isValidIndianMobile(cleaned)) {
                  setError(t('invalid_mobile_number', 'Invalid Mobile Number'));
                } else {
                  setError('');
                }
              } else {
                setError('');
              }
            }}
            placeholder="98765 46573"
            placeholderTextColor="#F5F5F5"
            style={styles.mobileInput}
            value={mobile}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={!isValid || sending}
          onPress={() => void sendOtp()}
          style={({ pressed }) => [
            styles.sendButton,
            (!isValid || sending) && styles.disabled,
            pressed && styles.pressed,
          ]}>
          {sending ? (
            <ActivityIndicator color="#F58220" />
          ) : (
            <Text style={styles.sendButtonText}>{t('send_otp', 'Send OTP')}</Text>
          )}
        </Pressable>
        {!!error && <Text style={styles.loginError}>{error}</Text>}
      </View>

      <View style={styles.orRow}>
        <View style={styles.divider} />
        <Text style={styles.orText}>Or</Text>
        <View style={styles.divider} />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => Alert.alert('Coming soon', 'Google sign-in will be available in a later update.')}
        style={({ pressed }) => [styles.googleButton, pressed && styles.pressed]}>
        <Image source={require('../../assets/images/google-raster.png')} style={styles.googleIcon} />
        <Text style={styles.googleText}>{t('continue_google', 'Continue with Google')}</Text>
      </Pressable>
      <View style={styles.terms}>
        <Text style={styles.termsText}>{t('agree_terms', 'By continuing you agree to our')}</Text>
        <Text style={styles.termsText}>
          <Text onPress={() => setModalType('terms')} style={styles.bold}>
            {t('setting_terms', 'Terms & conditions')}
          </Text>{' '}
          and{' '}
          <Text onPress={() => setModalType('privacy')} style={styles.bold}>
            {t('setting_privacy', 'Privacy Policy')}
          </Text>
        </Text>
      </View>
      <View style={styles.togetherRow}>
        <View style={styles.orangeLine} />
        <Text style={styles.togetherText}>Together for a Stronger India</Text>
        <View style={styles.orangeLine} />
      </View>

      <Modal
        animationType="slide"
        onRequestClose={() => setModalType(null)}
        transparent
        visible={modalType !== null}>
        <View style={styles.sheetOverlay}>
          <Pressable onPress={() => setModalType(null)} style={styles.sheetBackdrop} />
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {modalType === 'terms' ? t('setting_terms', 'Terms & Conditions') : t('setting_privacy', 'Privacy Policy')}
              </Text>
              <Pressable hitSlop={10} onPress={() => setModalType(null)} style={styles.sheetCloseButton}>
                <Text style={styles.sheetCloseText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false} style={styles.sheetScroll}>
              {modalType === 'terms' ? (
                <>
                  <Text style={styles.sectionHeading}>1. Acceptance of Terms</Text>
                  <Text style={styles.sectionBody}>
                    By accessing and using BJP Post Maker, you agree to be bound by these Terms &amp; Conditions and all applicable party guideline policies.
                  </Text>

                  <Text style={styles.sectionHeading}>2. Responsible Usage</Text>
                  <Text style={styles.sectionBody}>
                    You agree to use templates, banners, and AI features responsibly for political campaign awareness and party promotion. Do not upload unlawful or copyrighted material.
                  </Text>

                  <Text style={styles.sectionHeading}>3. Intellectual Property &amp; Content</Text>
                  <Text style={styles.sectionBody}>
                    All party logos, poster frames, and design templates provided in the app remain the property of BJP Post Maker and their respective owners. Content created by you is your responsibility.
                  </Text>

                  <Text style={styles.sectionHeading}>4. Account Security</Text>
                  <Text style={styles.sectionBody}>
                    You are responsible for keeping your phone number and OTP access secure. Do not share your login credentials with unauthorized individuals.
                  </Text>

                  <Text style={styles.sectionHeading}>5. Disclaimer &amp; Updates</Text>
                  <Text style={styles.sectionBody}>
                    Application features may be updated from time to time to enhance user experience. Continued use after changes constitutes acceptance of updated terms.
                  </Text>
                </>
              ) : (
                <>
                  <Text style={styles.sectionHeading}>1. Information We Collect</Text>
                  <Text style={styles.sectionBody}>
                    We collect your mobile number, full name, designation, location details (village, taluka, district, state), and profile avatar to customize political posters.
                  </Text>

                  <Text style={styles.sectionHeading}>2. How We Use Your Data</Text>
                  <Text style={styles.sectionBody}>
                    Your information is exclusively used to generate custom posters, manage your account session, and deliver campaign updates or notifications.
                  </Text>

                  <Text style={styles.sectionHeading}>3. Image Storage &amp; Control</Text>
                  <Text style={styles.sectionBody}>
                    Uploaded profile photos and customized posters remain under your personal control. Your images remain private and are shared only when you choose to share them.
                  </Text>

                  <Text style={styles.sectionHeading}>4. Data Security</Text>
                  <Text style={styles.sectionBody}>
                    We implement standard encryption and security measures to protect your stored profile data and login sessions against unauthorized access.
                  </Text>

                  <Text style={styles.sectionHeading}>5. Contact &amp; Data Support</Text>
                  <Text style={styles.sectionBody}>
                    If you have any questions regarding your data privacy or wish to request data updates, you can contact support via the settings area.
                  </Text>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Canvas>
  );
}

export function OtpScreen({
  mobile,
  onBack,
  onVerified,
}: {
  mobile: string;
  onBack: () => void;
  onVerified: (payload: { phoneNumber: string; user: ApiAuthUser; token: string }) => void;
}) {
  const { t } = useLanguage();
  const { isOffline, checkConnection } = useNetwork();
  const [digits, setDigits] = useState(Array.from({ length: OTP_LENGTH }, () => ''));
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(60);
  const [verifying, setVerifying] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const inputs = useRef<(TextInput | null)[]>([]);
  const shownMobile = mobile.length === 10 ? `${mobile.slice(0, 5)} ${mobile.slice(5)}` : mobile;

  useEffect(() => {
    if (seconds === 0) return;
    const timer = setTimeout(() => setSeconds((current) => current - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 2000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const updateDigit = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = Array.from({ length: OTP_LENGTH }, (_, i) => cleaned[i] ?? '');
      setDigits(next);
      setError('');
      const focusAt = Math.min(cleaned.length, OTP_LENGTH - 1);
      inputs.current[focusAt]?.focus();
      return;
    }
    const nextValue = cleaned.slice(-1);
    setDigits((current) => current.map((digit, digitIndex) => (digitIndex === index ? nextValue : digit)));
    setError('');
    if (nextValue && index < OTP_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const onKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const verifyOtp = async () => {
    const password = digits.join('');
    if (password.length !== OTP_LENGTH) {
      setError(`Enter the ${OTP_LENGTH}-digit OTP sent to your phone.`);
      return;
    }
    if (isOffline) {
      const onlineNow = await checkConnection();
      if (!onlineNow) {
        setError(t('please_connect_internet', 'Please connect to the internet'));
        return;
      }
    }
    setVerifying(true);
    setError('');
    try {
      const result = await loginWithPhonePassword({ phoneNumber: mobile, password });
      const session = await saveLoginResponse(result);
      onVerified({
        phoneNumber: session.user.phoneNumber || mobile,
        user: session.user,
        token: session.token,
      });
    } catch (err) {
      setError(mapLoginError(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = () => {
    if (isOffline) {
      setError(t('please_connect_internet', 'Please connect to the internet'));
      return;
    }
    // 1. Clear input digits
    setDigits(Array.from({ length: OTP_LENGTH }, () => ''));
    setSeconds(60);
    setError('');

    // 2. Focus first input
    setTimeout(() => {
      inputs.current[0]?.focus();
    }, 50);

    // 3. Show top-right green success toast
    setToastMessage(t('otp_sent_success', 'OTP sent successfully'));
  };

  return (
    <Canvas>
      {!!toastMessage && (
        <View pointerEvents="none" style={styles.toastContainer}>
          <View style={styles.toastCard}>
            <Text style={styles.toastCheckmark}>✓</Text>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}
      <Pressable accessibilityLabel="Back to login" hitSlop={12} onPress={onBack} style={styles.backButton}>
        <Image source={require('../../assets/images/back-chevron-raster.png')} style={styles.backIcon} />
      </Pressable>
      <Text style={styles.verifyTitle}>{t('verify_otp', 'Verify OTP')}</Text>
      <Text style={styles.otpSubtitle}>{t('enter_otp_sent', 'Enter the OTP Sent to')}</Text>
      <Text style={styles.phoneNumber}>+91 {shownMobile}</Text>
      <View style={styles.otpRow}>
        {digits.map((digit, index) => (
          <TextInput
            accessibilityLabel={`OTP digit ${index + 1}`}
            key={index}
            keyboardType="number-pad"
            maxLength={index === 0 ? OTP_LENGTH : 1}
            onChangeText={(value) => updateDigit(index, value)}
            onKeyPress={({ nativeEvent }) => onKeyPress(index, nativeEvent.key)}
            ref={(input) => {
              inputs.current[index] = input;
            }}
            selectTextOnFocus
            style={styles.otpInput}
            value={digit}
          />
        ))}
      </View>
      <Text style={styles.resendTimer}>
        {seconds > 0 ? `Resend OTP in 00:${String(seconds).padStart(2, '0')}` : 'You can resend OTP now'}
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={verifying}
        onPress={() => void verifyOtp()}
        style={({ pressed }) => [styles.verifyButton, verifying && styles.disabled, pressed && styles.pressed]}>
        {verifying ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.verifyButtonText}>{t('verify_otp', 'Verify & Continue')}</Text>
        )}
      </Pressable>
      {!!error && <Text style={styles.otpError}>{error}</Text>}
      <Pressable onPress={handleResendOtp} style={styles.resendBottomWrap}>
        <Text style={styles.resendBottom}>
          Didn’t receive OTP? <Text style={styles.bold}>{t('resend_otp', 'Resend OTP')}</Text>
        </Text>
      </Pressable>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  loginBg: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: 852,
    opacity: 0.2,
  },
  loginBgWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(252,251,250,0.35)',
  },
  partyName: {
    position: 'absolute',
    top: 72,
    width: W,
    color: '#FF6F00',
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
  },
  welcome: {
    position: 'absolute',
    top: 103,
    width: W,
    color: '#01111E',
    fontFamily: 'Poppins_700Bold',
    fontSize: 32,
    lineHeight: 40,
    textAlign: 'center',
  },
  loginSubtitle: {
    position: 'absolute',
    top: 148,
    width: W,
    color: '#000000',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  loginCard: {
    position: 'absolute',
    left: 30,
    top: 186,
    width: 333,
    height: 310,
    borderRadius: 20,
    backgroundColor: ORANGE,
    alignItems: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 2,
  },
  mobileHeading: {
    position: 'absolute',
    top: 67,
    color: '#FFFFFF',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 22,
    lineHeight: 30,
  },
  mobileRow: { position: 'absolute', left: 9, top: 117, width: 315, height: 45, flexDirection: 'row' },
  countryCode: {
    width: 45,
    height: 45,
    borderTopLeftRadius: 5,
    borderBottomLeftRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  inputTextDark: {
    color: '#000000',
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    lineHeight: 24,
  },
  mobileInput: {
    width: 270,
    height: 45,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5,
    paddingHorizontal: 25,
    paddingVertical: 0,
    color: '#F5F5F5',
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    lineHeight: 24,
  },
  sendButton: {
    position: 'absolute',
    left: 9,
    top: 190,
    width: 315,
    height: 40,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  sendButtonText: { color: '#000000', fontFamily: 'Poppins_500Medium', fontSize: 16, lineHeight: 24 },
  loginError: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 242,
    color: '#DC2626',
    backgroundColor: '#FEE2E2',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.55 },
  orRow: {
    position: 'absolute',
    left: 44,
    top: 520,
    width: 305,
    height: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  divider: { flex: 1, height: 1, backgroundColor: '#D9D9D9' },
  orText: { color: '#000000', fontFamily: 'Poppins_500Medium', fontSize: 16, lineHeight: 24 },
  googleButton: {
    position: 'absolute',
    left: 39,
    top: 565,
    width: 315,
    height: 45,
    borderWidth: 1,
    borderColor: '#6B7280',
    borderRadius: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 15,
    backgroundColor: '#FFFFFF',
  },
  googleIcon: { width: 30, height: 30 },
  googleText: { color: '#000000', fontFamily: 'Poppins_500Medium', fontSize: 16, lineHeight: 24 },
  terms: { position: 'absolute', left: 85, top: 680, width: 223, alignItems: 'center' },
  termsText: {
    color: '#000000',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  bold: { fontFamily: 'Inter_700Bold', color: '#FF6F00' },
  togetherRow: {
    position: 'absolute',
    left: 31,
    top: 797,
    width: 331,
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orangeLine: { flex: 1, height: 1, backgroundColor: '#FF6F00' },
  togetherText: { color: '#FF6F00', fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  backButton: {
    position: 'absolute',
    left: 30,
    top: 62,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { width: 11.25, height: 20 },
  verifyTitle: {
    position: 'absolute',
    top: 160,
    width: W,
    color: '#000000',
    fontFamily: 'Poppins_700Bold',
    fontSize: 32,
    lineHeight: 40,
    textAlign: 'center',
  },
  otpSubtitle: {
    position: 'absolute',
    top: 205,
    width: W,
    color: '#000000',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  phoneNumber: {
    position: 'absolute',
    top: 223,
    width: W,
    color: '#000000',
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  otpRow: {
    position: 'absolute',
    left: 58,
    top: 280,
    width: 277,
    height: 56,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  otpInput: {
    width: 56,
    height: 56,
    borderWidth: 1,
    borderColor: '#6B7280',
    borderRadius: 5,
    padding: 0,
    color: '#000000',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 22,
    lineHeight: 30,
    textAlign: 'center',
    backgroundColor: '#FFFFFF',
  },
  resendTimer: {
    position: 'absolute',
    top: 352,
    width: W,
    color: '#000000',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  verifyButton: {
    position: 'absolute',
    left: 40,
    top: 400,
    width: 315,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ORANGE,
  },
  verifyButtonText: { color: '#FFFFFF', fontFamily: 'Poppins_600SemiBold', fontSize: 16 },
  otpError: {
    position: 'absolute',
    top: 460,
    width: W,
    paddingHorizontal: 24,
    color: '#B42318',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  resendBottomWrap: { position: 'absolute', top: 500, width: W, alignItems: 'center' },
  resendBottom: {
    color: '#000000',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  resendDisabled: { opacity: 0.4 },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    minHeight: 380,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: 'Poppins_600SemiBold',
    color: '#01111E',
  },
  sheetCloseButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCloseText: {
    fontSize: 14,
    color: '#4B5563',
    fontWeight: '600',
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingBottom: 20,
  },
  sectionHeading: {
    fontSize: 14,
    fontFamily: 'Poppins_600SemiBold',
    color: '#FF6F00',
    marginTop: 12,
    marginBottom: 4,
  },
  sectionBody: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#374151',
    lineHeight: 20,
  },
  toastContainer: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 9999,
    elevation: 10,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
  toastCheckmark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  toastText: {
    color: '#FFFFFF',
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
});
