import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenFrame } from '@/components/screen-frame';
import { BottomNav } from '@/components/template-flow';
import { useLanguage } from '@/i18n/LanguageContext';

const BG = '#FCFBFA';
const ORANGE = '#F58220';
const INK = '#111827';
const MUTED = '#6B7280';
const ERROR_RED = '#DC2626';

export type SubscriptionPlanId = 
  | 'intro_7_days' 
  | 'creator_monthly' 
  | 'video_pack_10'
  | 'video_single'
  | 'video_pack_25'
  | 'premium_video';

type Plan = {
  id: SubscriptionPlanId;
  badge: string;
  price: string;
  priceSuffix: string;
  title: string;
  features: string[];
  cta: string;
  footnotes: string[];
  highlighted?: boolean;
};

const PLANS: Plan[] = [
  {
    id: 'intro_7_days',
    badge: '7-DAY INTRO OFFER',
    price: '₹1',
    priceSuffix: 'for 7 days',
    title: 'Try Everything',
    features: [
      '20 selected templates',
      '7-day introductory access',
      'Limited AI image generation',
      'Basic editing tools',
      'AI video preview',
      'Watermarked video previews',
    ],
    cta: 'Start for ₹1',
    footnotes: [
      'Then ₹499/month',
      'Auto-renews after 7 days unless cancelled.',
    ],
  },

  {
    id: 'creator_monthly',
    badge: 'BEST VALUE',
    price: '₹499',
    priceSuffix: '/month',
    title: 'Creator',
    features: [
      'Full template library',
      '500+ templates',
      'AI image generation',
      'Up to 100 AI image generations/month',
      'AI image editing',
      'Premium templates',
      'Higher export quality',
      'No template watermark',
      'Unlimited normal template editing',
      'Limited AI video previews',
      'Priority processing',
    ],
    cta: 'Start Creating',
    footnotes: [
      '₹499/month',
      'Auto-renews until cancelled',
    ],
    highlighted: true,
  },

  {
    id: 'video_single',
    badge: 'AI VIDEO',
    price: '₹149',
    priceSuffix: 'for 1 video',
    title: 'AI Video',
    features: [
      '1 AI video generation',
      '1 video credit',
      '5-second video',
      '720p video output',
      'AI-powered creation',
      '9:16, 1:1 and 16:9 formats',
      'No monthly commitment',
      'HD video download',
    ],
    cta: 'Get 1 Video',
    footnotes: [
      'One-time purchase',
    ],
  },

  {
    id: 'video_pack_10',
    badge: 'VIDEO PACK',
    price: '₹999',
    priceSuffix: 'for 10 videos',
    title: 'AI Video Pack',
    features: [
      '10 AI video generations',
      '10 video credits',
      '5-second video generation',
      '720p video output',
      'AI-powered creation',
      '9:16, 1:1 and 16:9 formats',
      'No monthly commitment',
      'Use whenever needed',
    ],
    cta: 'Get 10 Videos',
    footnotes: [
      'One-time purchase',
      'Approximately ₹100/video',
    ],
    highlighted: true,
  },

  {
    id: 'video_pack_25',
    badge: 'PRO VIDEO PACK',
    price: '₹1,999',
    priceSuffix: 'for 25 videos',
    title: 'AI Video Pro Pack',
    features: [
      '25 AI video generations',
      '25 video credits',
      '5-second video generation',
      '720p video output',
      'AI-powered creation',
      '9:16, 1:1 and 16:9 formats',
      'No monthly commitment',
      'Use whenever needed',
    ],
    cta: 'Get 25 Videos',
    footnotes: [
      'One-time purchase',
      '₹1,999 total',
    ],
  },

 
];

function PlanCard({
  plan,
  onPress,
}: {
  plan: Plan;
  onPress: (id: SubscriptionPlanId) => void;
}) {
  return (
    <View style={[styles.card, plan.highlighted && styles.cardHighlighted]}>
      {plan.highlighted && <View pointerEvents="none" style={styles.cardGlow} />}
      <View style={[styles.badge, plan.highlighted && styles.badgeHighlighted]}>
        <Text style={[styles.badgeText, plan.highlighted && styles.badgeTextHighlighted]}>
          {plan.badge}
        </Text>
      </View>

      <Text style={styles.planTitle}>{plan.title}</Text>

      <View style={styles.priceRow}>
        <Text style={[styles.price, plan.highlighted && styles.priceHighlighted]}>{plan.price}</Text>
        <Text style={styles.priceSuffix}>{plan.priceSuffix}</Text>
      </View>

      {plan.id === 'intro_7_days' && (
        <View style={styles.renewalBox}>
          <Text style={styles.renewalPrice}>Then ₹499/month</Text>
          <Text style={styles.renewalNote}>Auto-renews after 7 days unless cancelled.</Text>
        </View>
      )}

      <View style={styles.featureList}>
        {plan.features.map((feature) => (
          <View key={feature} style={styles.featureRow}>
            <Text style={[styles.check, plan.highlighted && styles.checkHighlighted]}>✓</Text>
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => onPress(plan.id)}
        style={({ pressed }) => [
          styles.cta,
          plan.highlighted && styles.ctaHighlighted,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.ctaText, plan.highlighted && styles.ctaTextHighlighted]}>
          {plan.cta}
        </Text>
      </Pressable>

      {plan.id !== 'intro_7_days' &&
        plan.footnotes.map((line) => (
          <Text
            key={line}
            style={[
              styles.footnote,
              plan.id === 'video_pack_10' && styles.footnoteStrong,
            ]}>
            {line}
          </Text>
        ))}
    </View>
  );
}

export function SubscriptionScreen({
  onBack,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
}: {
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
  onProfile: () => void;
}) {
  const { t } = useLanguage();
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const handlePurchase = (planId: SubscriptionPlanId) => {
    setSelectedPlan(planId);
    setPaymentError(null);

    // Simulate Razorpay or In-App Purchase integration call
    setTimeout(() => {
      // Alert user about test mode or payment trigger
      Alert.alert(
        'Subscription',
        `Initiating payment for ${planId}. Live billing will be active in the production release.`,
      );
    }, 200);
  };

  return (
    <ScreenFrame backgroundColor={BG}>
      <View style={styles.header}>
        <Pressable accessibilityLabel="Go back" hitSlop={10} onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {t('subscription_title', 'Choose Your Plan')}
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        <Text style={styles.subtitle}>
          {t('unlimited_access', 'Unlock more templates, AI tools and video creation.')}
        </Text>

        {!!paymentError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{paymentError}</Text>
            {selectedPlan ? (
              <Text style={styles.errorPlanHint}>Plan: {selectedPlan}</Text>
            ) : null}
          </View>
        )}

        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} onPress={handlePurchase} />
        ))}

        <Text style={styles.legalNote}>Subscriptions automatically renew unless cancelled.</Text>
        <View style={styles.legalRow}>
          <Pressable onPress={() => undefined} hitSlop={6}>
            <Text style={styles.legalLink}>{t('setting_terms', 'Terms of Service')}</Text>
          </Pressable>
          <Text style={styles.legalDot}>·</Text>
          <Pressable onPress={() => undefined} hitSlop={6}>
            <Text style={styles.legalLink}>{t('setting_privacy', 'Privacy Policy')}</Text>
          </Pressable>
          <Text style={styles.legalDot}>·</Text>
          <Pressable onPress={() => handlePurchase('creator_monthly')} hitSlop={6}>
            <Text style={styles.legalLink}>Restore Purchases</Text>
          </Pressable>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      <BottomNav
        active="profile"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={onTemplates}
      />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    left: 0,
    top: 12,
    right: 0,
    height: 52,
    paddingHorizontal: 16,
    justifyContent: 'center',
    zIndex: 10,
  },
  backBtn: {
    position: 'absolute',
    left: 12,
    top: 8,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  backIcon: {
    fontSize: 28,
    lineHeight: 30,
    color: ORANGE,
    fontFamily: 'Inter_700Bold',
  },
  headerTitle: {
    textAlign: 'center',
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 24,
    paddingHorizontal: 44,
  },
  scroll: {
    flex: 1,
    marginTop: 64,
    marginBottom: 70,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  subtitle: {
    color: MUTED,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 14,
    paddingHorizontal: 8,
  },
  errorBanner: {
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  errorText: {
    color: ERROR_RED,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  errorPlanHint: {
    marginTop: 2,
    color: ERROR_RED,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
    opacity: 0.85,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
    overflow: 'hidden',
  },
  cardHighlighted: {
    borderColor: ORANGE,
    borderWidth: 2,
    backgroundColor: '#FFF8F1',
    shadowColor: ORANGE,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  cardGlow: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(245, 130, 32, 0.12)',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  badgeHighlighted: {
    backgroundColor: ORANGE,
  },
  badgeText: {
    color: INK,
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  badgeTextHighlighted: {
    color: '#FFFFFF',
  },
  planTitle: {
    color: INK,
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 10,
  },
  price: {
    color: INK,
    fontFamily: 'Poppins_700Bold',
    fontSize: 32,
    lineHeight: 38,
  },
  priceHighlighted: {
    color: ORANGE,
  },
  priceSuffix: {
    color: MUTED,
    fontFamily: 'Poppins_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  renewalBox: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  renewalPrice: {
    color: INK,
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
    lineHeight: 20,
  },
  renewalNote: {
    marginTop: 2,
    color: MUTED,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
  },
  featureList: {
    gap: 8,
    marginBottom: 14,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  check: {
    color: '#16A34A',
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    lineHeight: 18,
    width: 14,
  },
  checkHighlighted: {
    color: ORANGE,
  },
  featureText: {
    flex: 1,
    color: INK,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  cta: {
    height: 46,
    borderRadius: 12,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaHighlighted: {
    backgroundColor: ORANGE,
  },
  ctaText: {
    color: '#FFFFFF',
    fontFamily: 'Poppins_700Bold',
    fontSize: 15,
  },
  ctaTextHighlighted: {
    color: '#FFFFFF',
  },
  footnote: {
    marginTop: 10,
    color: MUTED,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
  footnoteStrong: {
    color: INK,
    fontFamily: 'Inter_700Bold',
  },
  legalNote: {
    marginTop: 8,
    color: MUTED,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
  legalRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  legalLink: {
    color: ORANGE,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    lineHeight: 15,
    textDecorationLine: 'underline',
  },
  legalDot: {
    color: MUTED,
    fontSize: 11,
  },
  pressed: {
    opacity: 0.85,
  },
});
