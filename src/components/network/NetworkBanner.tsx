import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';

export function NetworkBanner() {
  const { isOffline, isChecking, checkConnection } = useNetwork();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();

  // bannerState: 'hidden' | 'offline' | 'restored'
  const [bannerState, setBannerState] = useState<'hidden' | 'offline' | 'restored'>('hidden');
  const translateY = useRef(new Animated.Value(-120)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const prevOfflineRef = useRef(isOffline);

  // Pulse animation while offline
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    if (bannerState === 'offline') {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => loop?.stop();
  }, [bannerState, pulseAnim]);

  // Handle transitions between offline, restored, and hidden
  useEffect(() => {
    const wasOffline = prevOfflineRef.current;
    prevOfflineRef.current = isOffline;

    if (isOffline) {
      setBannerState('offline');
      Animated.spring(translateY, {
        toValue: 0,
        tension: 80,
        friction: 10,
        useNativeDriver: true,
      }).start();
    } else if (wasOffline && !isOffline) {
      // Transition from offline to back online
      setBannerState('restored');
      const hideTimer = setTimeout(() => {
        Animated.timing(translateY, {
          toValue: -120,
          duration: 350,
          useNativeDriver: true,
        }).start(() => {
          setBannerState('hidden');
        });
      }, 2500);

      return () => clearTimeout(hideTimer);
    }
  }, [isOffline, translateY]);

  if (bannerState === 'hidden') {
    return null;
  }

  const isRestored = bannerState === 'restored';
  const topPadding = Math.max(insets.top, Platform.OS === 'android' ? 8 : 12);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          paddingTop: topPadding,
          transform: [{ translateY }],
        },
        isRestored ? styles.containerRestored : styles.containerOffline,
      ]}>
      <View style={styles.contentRow}>
        <Animated.View
          style={[
            styles.iconBadge,
            isRestored ? styles.iconBadgeRestored : styles.iconBadgeOffline,
            !isRestored && { transform: [{ scale: pulseAnim }] },
          ]}>
          <MaterialIcons
            name={isRestored ? 'check-circle' : 'wifi-off'}
            size={20}
            color="#FFFFFF"
          />
        </Animated.View>

        <View style={styles.textColumn}>
          <Text style={styles.titleText}>
            {isRestored
              ? t('back_online', 'Back Online')
              : t('no_internet_title', 'No Internet Connection')}
          </Text>
          <Text style={styles.subtitleText} numberOfLines={1}>
            {isRestored
              ? t('internet_connected', 'Internet Connected')
              : t('please_connect_internet', 'Please connect to the internet')}
          </Text>
        </View>

        {!isRestored && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry connection"
            disabled={isChecking}
            onPress={() => void checkConnection()}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryButtonPressed,
            ]}>
            {isChecking ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <MaterialIcons name="refresh" size={16} color="#FFFFFF" />
                <Text style={styles.retryButtonText}>{t('try_again', 'Retry')}</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999999,
    paddingHorizontal: 16,
    paddingBottom: 10,
    elevation: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  containerOffline: {
    backgroundColor: '#D32F2F',
    borderBottomWidth: 1,
    borderBottomColor: '#B71C1C',
  },
  containerRestored: {
    backgroundColor: '#16A34A',
    borderBottomWidth: 1,
    borderBottomColor: '#15803D',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBadgeOffline: {
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
  },
  iconBadgeRestored: {
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  textColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 18,
    letterSpacing: 0.2,
  },
  subtitleText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    lineHeight: 15,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  retryButtonPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    opacity: 0.85,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: 'Poppins_600SemiBold',
  },
});
