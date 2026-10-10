import { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

type Props = {
  visible: boolean;
  progressLabel?: string;
};

export function BgRemovalOverlay({
  visible,
  progressLabel = 'AI is removing the background…',
}: Props) {
  const spin = useSharedValue(0);
  const pulse = useSharedValue(0);
  const scan = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    spin.value = 0;
    spin.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1, false);
    pulse.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }), -1, true);
    scan.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [pulse, scan, spin, visible]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.value, [0, 1], [0.92, 1.08]) }],
    opacity: interpolate(pulse.value, [0, 1], [0.55, 1]),
  }));

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(scan.value, [0, 1], [-48, 48]) }],
    opacity: 0.85,
  }));

  return (
    <Modal animationType="fade" transparent visible={visible}>
      <View style={styles.backdrop}>
        <LinearGradient colors={['rgba(1,17,30,0.88)', 'rgba(245,130,32,0.82)']} style={styles.card}>
          <View style={styles.stage}>
            <Animated.View style={[styles.glow, glowStyle]} />
            <Animated.View style={[styles.ring, ringStyle]} />
            <View style={styles.core}>
              <Text style={styles.aiBadge}>AI</Text>
              <Animated.View style={[styles.scanLine, scanStyle]} />
            </View>
          </View>

          <Text style={styles.title}>Removing Background</Text>
          <Text style={styles.subtitle}>{progressLabel}</Text>
          <View style={styles.pills}>
            <Text style={styles.pill}>✦ Detect subject</Text>
            <Text style={styles.pill}>✦ Clean edges</Text>
            <Text style={styles.pill}>✦ Transparent PNG</Text>
          </View>
          <Text style={styles.hint}>Please wait — this usually takes a few seconds</Text>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(1, 17, 30, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
    overflow: 'hidden',
  },
  stage: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  glow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  ring: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderTopColor: '#FFC107',
    borderRightColor: '#F58220',
    borderBottomColor: '#138808',
    borderLeftColor: 'rgba(255,255,255,0.25)',
  },
  core: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  aiBadge: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
    color: '#F58220',
  },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: '#138808',
    shadowColor: '#138808',
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  title: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 6,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  pills: {
    marginTop: 16,
    gap: 6,
    alignItems: 'center',
  },
  pill: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  hint: {
    marginTop: 16,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
});
