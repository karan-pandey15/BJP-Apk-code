import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';

export type NoInternetViewProps = {
  title?: string;
  message?: string;
  onRetry?: () => void | Promise<void>;
  compact?: boolean;
};

export function NoInternetView({
  title,
  message,
  onRetry,
  compact = false,
}: NoInternetViewProps) {
  const { isChecking, checkConnection } = useNetwork();
  const { t } = useLanguage();

  const handleRetry = async () => {
    const isOnlineNow = await checkConnection();
    if (onRetry) {
      await onRetry();
    }
  };

  const displayTitle = title ?? t('no_internet_title', 'No Internet Connection');
  const displayMessage =
    message ??
    t(
      'check_network_instructions',
      'Please check your Wi-Fi or mobile data connection and try again.',
    );

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactIconWrap}>
          <MaterialIcons name="wifi-off" size={24} color="#D32F2F" />
        </View>
        <View style={styles.compactTextWrap}>
          <Text style={styles.compactTitle}>{displayTitle}</Text>
          <Text style={styles.compactSubtitle} numberOfLines={2}>
            {displayMessage}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={isChecking}
          onPress={() => void handleRetry()}
          style={({ pressed }) => [
            styles.compactRetryBtn,
            pressed && styles.pressed,
            isChecking && styles.disabled,
          ]}>
          {isChecking ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.compactRetryText}>{t('try_again', 'Retry')}</Text>
          )}
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.fullContainer}>
      <View style={styles.iconCircleOuter}>
        <View style={styles.iconCircleInner}>
          <MaterialIcons name="wifi-off" size={48} color="#D32F2F" />
        </View>
      </View>

      <Text style={styles.fullTitle}>{displayTitle}</Text>
      <Text style={styles.fullSubtitle}>{displayMessage}</Text>

      <View style={styles.tipsCard}>
        <View style={styles.tipRow}>
          <MaterialIcons name="network-check" size={18} color="#FF6F00" />
          <Text style={styles.tipText}>
            {t('turn_on_mobile_data', 'Turn on Wi-Fi or Mobile Data')}
          </Text>
        </View>
        <View style={styles.tipDivider} />
        <View style={styles.tipRow}>
          <MaterialIcons name="airplanemode-inactive" size={18} color="#FF6F00" />
          <Text style={styles.tipText}>
            {t('turn_off_airplane_mode', 'Turn off Airplane Mode')}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={isChecking}
        onPress={() => void handleRetry()}
        style={({ pressed }) => [
          styles.fullRetryButton,
          pressed && styles.pressed,
          isChecking && styles.disabled,
        ]}>
        {isChecking ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.fullRetryText}>{t('loading', 'Checking connection...')}</Text>
          </View>
        ) : (
          <View style={styles.loadingRow}>
            <MaterialIcons name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.fullRetryText}>{t('try_again', 'Try Again')}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 340,
  },
  iconCircleOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircleInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FECACA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullTitle: {
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  fullSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
    marginBottom: 20,
  },
  tipsCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 24,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  tipText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    color: '#4B5563',
  },
  tipDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 6,
  },
  fullRetryButton: {
    backgroundColor: '#F58220',
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 24,
    shadowColor: '#F58220',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullRetryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.65,
  },

  // Compact layout for inside cards or banners
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginHorizontal: 16,
    marginVertical: 10,
    gap: 10,
  },
  compactIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactTextWrap: {
    flex: 1,
  },
  compactTitle: {
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    color: '#991B1B',
  },
  compactSubtitle: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    color: '#B91C1C',
  },
  compactRetryBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  compactRetryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Poppins_600SemiBold',
  },
});
