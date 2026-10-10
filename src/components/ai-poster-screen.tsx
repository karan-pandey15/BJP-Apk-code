/**
 * AI Generated Poster — generate via Lotus `/v1/ai/images/generate`
 * and save via the same POST /templates + normalizeTemplate path as Template Editor.
 */

import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  generateAiImage,
  saveAiPosterAsTemplate,
  type AiImageQuality,
  type GenerateAiImageResult,
} from '@/api/ai-images';
import { ScreenFrame } from '@/components/screen-frame';
import { BottomNav } from '@/components/template-flow';
import { useNetwork } from '@/context/NetworkContext';

const BG = '#F8F5FF';
const ORANGE = '#FF6B00';
const INK = '#0F172A';
const BORDER = '#E8E0F0';

const STYLES = [
  { id: 'political', label: 'Political', color: '#4676FF', hint: 'political campaign branding' },
  { id: 'festival', label: 'Festival', color: '#FF8A00', hint: 'festival celebration theme' },
  { id: 'scheme', label: 'Scheme', color: '#138808', hint: 'government scheme awareness' },
  { id: 'birthday', label: 'Birthday', color: '#E23CC4', hint: 'birthday wishes poster' },
  { id: 'event', label: 'Event', color: '#A83EEA', hint: 'political event announcement' },
  { id: 'abstract', label: 'Abstract', color: '#FF3746', hint: 'abstract modern design' },
] as const;

const EXAMPLE_PROMPTS = [
  'Jai Shri Ram festival poster with orange and saffron theme',
  'Narendra Modi birthday wishes with lotus flowers',
  'BJP election campaign poster with tricolor background',
  'Ayushman Bharat scheme awareness poster',
  'Diwali greetings with BJP branding',
];

const SIZE_PRESETS = [
  { id: 'square', label: '1:1', sub: 'Post', width: 1024, height: 1024 },
  { id: 'portrait', label: '4:5', sub: 'Portrait', width: 1080, height: 1350 },
  { id: 'story', label: '9:16', sub: 'Story', width: 1080, height: 1920 },
  { id: 'landscape', label: '16:9', sub: 'Wide', width: 1280, height: 720 },
] as const;

const QUALITY_OPTIONS: { id: AiImageQuality; label: string; hint: string }[] = [
  { id: 'medium', label: 'Medium', hint: 'Faster' },
  { id: 'high', label: 'High', hint: 'Balanced' },
  { id: 'hd', label: 'HD', hint: 'Best' },
];

const LOADER_STEPS = [
  'Understanding your prompt…',
  'Composing layout & colors…',
  'Rendering with Flux AI…',
  'Polishing final poster…',
];

export type AIGeneratedPosterScreenProps = {
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
  onProfile: () => void;
  onOpenTemplate?: (templateId: string) => void;
};

export function AIGeneratedPosterScreen({
  onBack,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
  onOpenTemplate,
}: AIGeneratedPosterScreenProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<(typeof STYLES)[number]['id']>('political');
  const [sizeId, setSizeId] = useState<(typeof SIZE_PRESETS)[number]['id']>('square');
  const [quality, setQuality] = useState<AiImageQuality>('high');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaderStep, setLoaderStep] = useState(0);
  const [result, setResult] = useState<GenerateAiImageResult | null>(null);
  const [error, setError] = useState('');
  const [templateName, setTemplateName] = useState('');
  const { isOffline, checkConnection } = useNetwork();

  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.7)).current;

  const sizePreset = useMemo(
    () => SIZE_PRESETS.find((s) => s.id === sizeId) || SIZE_PRESETS[0],
    [sizeId],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  useEffect(() => {
    if (!generating) {
      spin.setValue(0);
      pulse.setValue(0.7);
      return;
    }
    const rotate = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1800,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.7,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    rotate.start();
    breathe.start();
    return () => {
      rotate.stop();
      breathe.stop();
    };
  }, [generating, pulse, spin]);

  useEffect(() => {
    if (!generating) {
      setLoaderStep(0);
      return;
    }
    const timer = setInterval(() => {
      setLoaderStep((step) => (step + 1) % LOADER_STEPS.length);
    }, 1600);
    return () => clearInterval(timer);
  }, [generating]);

  const buildPrompt = () => {
    const style = STYLES.find((s) => s.id === selectedStyle);
    const base = prompt.trim();
    if (!style) return base;
    return `${base}. Style: ${style.label.toLowerCase()}, ${style.hint}, professional poster design.`;
  };

  const generate = async () => {
    if (!prompt.trim() || generating) return;
    if (isOffline) {
      const online = await checkConnection();
      if (!online) {
        Alert.alert('No Internet Connection', 'Please connect to the internet to generate AI posters.');
        return;
      }
    }
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const seeded = Math.floor(Math.random() * 1_000_000);
      const data = await generateAiImage({
        prompt: buildPrompt(),
        model: 'flux',
        width: sizePreset.width,
        height: sizePreset.height,
        seed: seeded,
        quality,
      });
      setResult(data);
      if (!templateName.trim()) {
        const short = prompt.trim().slice(0, 42);
        setTemplateName(short || 'AI Poster');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not generate poster.';
      setError(message);
      Alert.alert('Generation failed', message);
    } finally {
      setGenerating(false);
    }
  };

  const saveTemplate = async () => {
    if (!result?.imageUrl || saving) return;
    if (isOffline) {
      const online = await checkConnection();
      if (!online) {
        Alert.alert('No Internet Connection', 'Please connect to the internet to save templates.');
        return;
      }
    }
    const name = templateName.trim() || 'AI Poster';
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a template name before saving.');
      return;
    }
    setSaving(true);
    try {
      const style = STYLES.find((s) => s.id === selectedStyle);
      const saved = await saveAiPosterAsTemplate({
        name,
        category: style?.label || 'General',
        imageUrl: result.imageUrl,
        width: sizePreset.width,
        height: sizePreset.height,
        defaultText: prompt.trim(),
      });

      const templateId = String(saved._id || '');

      Alert.alert('Saved', 'AI poster saved as a template.', [
        { text: 'OK' },
        ...(templateId && onOpenTemplate
          ? [
              {
                text: 'Open editor',
                onPress: () => onOpenTemplate(templateId),
              },
            ]
          : [
              {
                text: 'View templates',
                onPress: onTemplates,
              },
            ]),
      ]);
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setSaving(false);
    }
  };

  const spinStyle = {
    transform: [
      {
        rotate: spin.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '360deg'],
        }),
      },
    ],
  };

  return (
    <ScreenFrame backgroundColor={BG}>
      <LinearGradient
        colors={['#FFF7ED', '#F3E8FF', '#FCFBFA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <Pressable hitSlop={10} onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <View style={styles.headerTitleRow}>
          <Text style={styles.headerTitle}>AI Generated</Text>
          <LinearGradient colors={['#FF6B00', '#A855F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>✦ AI</Text>
          </LinearGradient>
        </View>
        <Text style={styles.headerSub}>Poster</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.label}>Describe your poster</Text>
          <TextInput
            editable={!generating}
            multiline
            numberOfLines={4}
            onChangeText={setPrompt}
            placeholder="e.g. BJP Diwali poster with Modi ji, saffron and gold colors, lotus flowers..."
            placeholderTextColor="#94A3B8"
            style={styles.promptInput}
            value={prompt}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.examplesRow}>
            {EXAMPLE_PROMPTS.map((ex) => (
              <Pressable key={ex} onPress={() => setPrompt(ex)} style={styles.exampleChip}>
                <Text style={styles.exampleChipText} numberOfLines={1}>
                  {ex}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Style</Text>
          <View style={styles.styleGrid}>
            {STYLES.map((s) => {
              const active = selectedStyle === s.id;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => setSelectedStyle(s.id)}
                  style={[
                    styles.styleCard,
                    { borderColor: active ? s.color : BORDER },
                    active && { backgroundColor: `${s.color}18` },
                  ]}>
                  <View style={[styles.styleDot, { backgroundColor: s.color }]} />
                  <Text style={[styles.styleLabel, active && { color: s.color }]}>{s.label}</Text>
                  {active && <Text style={[styles.styleCheck, { color: s.color }]}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Size · Width × Height</Text>
          <View style={styles.sizeGrid}>
            {SIZE_PRESETS.map((preset) => {
              const active = sizeId === preset.id;
              return (
                <Pressable
                  key={preset.id}
                  disabled={generating}
                  onPress={() => setSizeId(preset.id)}
                  style={[styles.sizeCard, active && styles.sizeCardActive]}>
                  <View
                    style={[
                      styles.sizePreview,
                      {
                        aspectRatio: preset.width / preset.height,
                        borderColor: active ? ORANGE : '#CBD5E1',
                      },
                    ]}
                  />
                  <Text style={[styles.sizeLabel, active && styles.sizeLabelActive]}>{preset.label}</Text>
                  <Text style={styles.sizeSub}>
                    {preset.width}×{preset.height}
                  </Text>
                  <Text style={styles.sizeHint}>{preset.sub}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Quality</Text>
          <View style={styles.qualityRow}>
            {QUALITY_OPTIONS.map((option) => {
              const active = quality === option.id;
              return (
                <Pressable
                  key={option.id}
                  disabled={generating}
                  onPress={() => setQuality(option.id)}
                  style={[styles.qualityCard, active && styles.qualityCardActive]}>
                  <Text style={[styles.qualityLabel, active && styles.qualityLabelActive]}>
                    {option.label}
                  </Text>
                  <Text style={[styles.qualityHint, active && styles.qualityHintActive]}>
                    {option.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Preview</Text>
          <View style={[styles.previewBox, generating && styles.previewBoxGlow]}>
            {generating ? (
              <View style={styles.generatingState}>
                <View style={styles.loaderOrbitWrap}>
                  <Animated.View style={[styles.loaderRing, spinStyle]} />
                  <Animated.View style={{ transform: [{ scale: pulse }] }}>
                    <LinearGradient
                      colors={['#FF6B00', '#A855F7', '#EC4899']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.aiOrb}>
                      <Text style={styles.aiOrbIcon}>✦</Text>
                    </LinearGradient>
                  </Animated.View>
                </View>
                <Text style={styles.generatingText}>AI is creating your poster…</Text>
                <Text style={styles.generatingSub}>{LOADER_STEPS[loaderStep]}</Text>
                <Text style={styles.generatingMeta}>
                  {sizePreset.width}×{sizePreset.height} · {quality.toUpperCase()} · Flux
                </Text>
              </View>
            ) : result ? (
              <View style={styles.generatedState}>
                <ExpoImage
                  source={{ uri: result.imageUrl }}
                  style={[
                    styles.resultImage,
                    { aspectRatio: sizePreset.width / sizePreset.height },
                  ]}
                  contentFit="cover"
                  transition={200}
                />
                <View style={styles.resultMeta}>
                  <Text style={styles.resultReady}>✦ Poster ready</Text>
                  <Text style={styles.resultPrompt} numberOfLines={2}>
                    {prompt}
                  </Text>
                </View>
                <TextInput
                  value={templateName}
                  onChangeText={setTemplateName}
                  placeholder="Template name"
                  placeholderTextColor="#94A3B8"
                  style={styles.nameInput}
                />
                <View style={styles.generatedActions}>
                  <Pressable onPress={() => void generate()} style={styles.regenBtn}>
                    <Text style={styles.regenText}>↺ Regenerate</Text>
                  </Pressable>
                  <Pressable
                    disabled={saving}
                    onPress={() => void saveTemplate()}
                    style={[styles.downloadBtn, saving && styles.disabled]}>
                    {saving ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <Text style={styles.downloadBtnText}>Save template</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <LinearGradient
                  colors={['#FFE8D6', '#EDE9FE']}
                  style={styles.emptyIconWrap}>
                  <Text style={styles.emptyPreviewIcon}>✦</Text>
                </LinearGradient>
                <Text style={styles.emptyPreviewTitle}>Your AI poster will appear here</Text>
                <Text style={styles.emptyPreviewSub}>
                  Enter a prompt above and tap <Text style={{ color: ORANGE }}>Generate</Text>
                </Text>
                {!!error && <Text style={styles.errorText}>{error}</Text>}
              </View>
            )}
          </View>
        </View>

        <Pressable
          disabled={generating || !prompt.trim()}
          onPress={() => void generate()}
          style={({ pressed }) => [
            styles.generateBtn,
            (generating || !prompt.trim()) && styles.generateBtnDisabled,
            pressed && styles.pressed,
          ]}>
          <LinearGradient
            colors={generating || !prompt.trim() ? ['#FDBA74', '#FDBA74'] : ['#FF6B00', '#D946EF']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.generateGradient}>
            {generating ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={styles.generateBtnText}>✦ Generate AI Poster</Text>
            )}
          </LinearGradient>
        </Pressable>

        <View style={{ height: 88 }} />
      </ScrollView>

      <BottomNav
        active="create"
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
    color: INK,
    fontFamily: 'Inter_700Bold',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 42,
    gap: 8,
  },
  headerTitle: {
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 24,
  },
  headerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  headerBadgeText: {
    color: '#FFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    lineHeight: 12,
  },
  headerSub: {
    marginLeft: 42,
    color: '#64748B',
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 14,
    marginTop: 1,
  },
  scroll: { position: 'absolute', left: 0, top: 72, right: 0, bottom: 70 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 20 },
  section: { marginBottom: 18 },
  label: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    lineHeight: 16,
    color: INK,
    marginBottom: 8,
  },
  promptInput: {
    width: '100%',
    minHeight: 96,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: INK,
    backgroundColor: '#FFF',
    textAlignVertical: 'top',
  },
  examplesRow: { marginTop: 10 },
  exampleChip: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FDBA74',
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    maxWidth: 220,
  },
  exampleChipText: {
    color: ORANGE,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 14,
  },
  styleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  styleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: '#FFF',
  },
  styleDot: { width: 8, height: 8, borderRadius: 4 },
  styleLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 14,
    color: '#374151',
  },
  styleCheck: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  sizeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizeCard: {
    width: '48%',
    flexGrow: 1,
    minWidth: 140,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FFF',
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  sizeCardActive: {
    borderColor: ORANGE,
    backgroundColor: '#FFF7ED',
  },
  sizePreview: {
    width: 34,
    maxHeight: 34,
    borderWidth: 1.5,
    borderRadius: 4,
    backgroundColor: '#FFF',
    marginBottom: 8,
  },
  sizeLabel: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
    color: INK,
  },
  sizeLabelActive: { color: ORANGE },
  sizeSub: {
    marginTop: 2,
    fontSize: 11,
    color: '#64748B',
  },
  sizeHint: {
    marginTop: 2,
    fontSize: 10,
    color: '#94A3B8',
  },
  qualityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  qualityCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FFF',
    paddingVertical: 12,
    alignItems: 'center',
  },
  qualityCardActive: {
    borderColor: '#A855F7',
    backgroundColor: '#F5F3FF',
  },
  qualityLabel: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
    color: INK,
  },
  qualityLabelActive: { color: '#7C3AED' },
  qualityHint: {
    marginTop: 2,
    fontSize: 10,
    color: '#94A3B8',
  },
  qualityHintActive: { color: '#8B5CF6' },
  previewBox: {
    width: '100%',
    minHeight: 240,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: '#FFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBoxGlow: {
    borderColor: '#C4B5FD',
    shadowColor: '#A855F7',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  emptyPreview: { alignItems: 'center', padding: 28 },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyPreviewIcon: { fontSize: 28, color: ORANGE, lineHeight: 32 },
  emptyPreviewTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    lineHeight: 18,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptyPreviewSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: '#94A3B8',
    textAlign: 'center',
  },
  errorText: {
    marginTop: 10,
    color: '#DC2626',
    fontSize: 11,
    textAlign: 'center',
  },
  generatingState: { alignItems: 'center', padding: 28, gap: 8 },
  loaderOrbitWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  loaderRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: ORANGE,
    borderRightColor: '#A855F7',
  },
  aiOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiOrbIcon: {
    color: '#FFF',
    fontSize: 28,
    lineHeight: 32,
    fontFamily: 'Poppins_700Bold',
  },
  generatingText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 20,
    color: ORANGE,
    textAlign: 'center',
  },
  generatingSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: '#64748B',
    textAlign: 'center',
  },
  generatingMeta: {
    marginTop: 4,
    fontSize: 10,
    color: '#94A3B8',
  },
  generatedState: { width: '100%' },
  resultImage: {
    width: '100%',
    backgroundColor: '#F1F5F9',
  },
  resultMeta: {
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  resultReady: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
    color: ORANGE,
  },
  resultPrompt: {
    marginTop: 4,
    color: '#64748B',
    fontSize: 11,
    lineHeight: 15,
  },
  nameInput: {
    marginTop: 10,
    marginHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
    backgroundColor: '#FAFAFA',
    color: INK,
    fontSize: 13,
  },
  generatedActions: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    justifyContent: 'center',
  },
  regenBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  regenText: { color: ORANGE, fontFamily: 'Inter_700Bold', fontSize: 12 },
  downloadBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1.2,
  },
  downloadBtnText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 12 },
  disabled: { opacity: 0.55 },
  generateBtn: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
  },
  generateGradient: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateBtnDisabled: { opacity: 0.7 },
  generateBtnText: {
    color: '#FFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    lineHeight: 18,
  },
  pressed: { opacity: 0.86 },
});
