/**
 * Generate AI Video — POST /genratevideo with prompt only.
 */

import * as FileSystem from 'expo-file-system/legacy';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { createElement, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { generateAiVideo, type GenerateAiVideoResult } from '@/api/ai-videos';
import { ScreenFrame } from '@/components/screen-frame';
import { BottomNav } from '@/components/template-flow';
import { useNetwork } from '@/context/NetworkContext';
import { saveVideoToLibrary } from '@/utils/save-video';

const BG = '#F8F5FF';
const ORANGE = '#FF6B00';
const INK = '#0F172A';
const BORDER = '#E8E0F0';

const EXAMPLE_PROMPTS = [
  'BJP Diwali celebration video with saffron theme and lotus flowers',
  'Narendra Modi speech highlight reel with tricolor background',
  'Jai Shri Ram festival greeting video with temple bells',
  'Ayushman Bharat scheme awareness short video',
  'Election campaign rally video with BJP branding',
];

const LOADER_STEPS = [
  'Understanding your prompt…',
  'Planning scenes & motion…',
  'Rendering AI video frames…',
  'Finalizing MP4 output…',
];

function WebVideoPreview({ uri }: { uri: string }) {
  return (
    <View style={styles.videoFrame}>
      {createElement('video', {
        key: uri,
        src: uri,
        controls: true,
        autoPlay: true,
        muted: false,
        loop: true,
        playsInline: true,
        style: {
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          backgroundColor: '#111',
          borderRadius: 12,
        },
      })}
    </View>
  );
}

function NativeVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <VideoView
      style={styles.videoFrame}
      player={player}
      contentFit="contain"
      nativeControls
    />
  );
}

function VideoPreview({ uri }: { uri: string }) {
  if (Platform.OS === 'web') {
    return <WebVideoPreview uri={uri} />;
  }
  return <NativeVideoPreview uri={uri} />;
}

export type AIGeneratedVideoScreenProps = {
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
  onProfile: () => void;
  onSubscription: () => void;
};

export function AIGeneratedVideoScreen({
  onBack,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
  onSubscription,
}: AIGeneratedVideoScreenProps) {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [loaderStep, setLoaderStep] = useState(0);
  const [result, setResult] = useState<GenerateAiVideoResult | null>(null);
  const [error, setError] = useState('');
  const { isOffline, checkConnection } = useNetwork();

  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.7)).current;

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
    }, 2000);
    return () => clearInterval(timer);
  }, [generating]);

  const generate = async () => {
    if (!prompt.trim() || generating) return;
    if (isOffline) {
      const online = await checkConnection();
      if (!online) {
        Alert.alert('No Internet Connection', 'Please connect to the internet to generate AI videos.');
        return;
      }
    }
    setGenerating(true);
    setError('');
    setResult(null);
    try {
      const data = await generateAiVideo(prompt);
      setResult(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not generate video.';
      setError(message);
      Alert.alert('Generation failed', message);
    } finally {
      setGenerating(false);
    }
  };

  const downloadVideo = async () => {
    if (!result?.videoUrl || downloading) return;
    if (isOffline) {
      const online = await checkConnection();
      if (!online) {
        Alert.alert('No Internet Connection', 'Please connect to the internet to download videos.');
        return;
      }
    }
    setDownloading(true);
    try {
      if (Platform.OS === 'web') {
        const anchor = document.createElement('a');
        anchor.href = result.videoUrl;
        anchor.download = result.fileName || 'ai-video.mp4';
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.click();
        Alert.alert('Download started', 'Your AI video download should begin shortly.');
        return;
      }

      const cacheDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!cacheDir) throw new Error('No writable directory available.');

      const fileName = result.fileName || `ai-video-${Date.now()}.mp4`;
      const localPath = `${cacheDir}${fileName}`;
      const downloaded = await FileSystem.downloadAsync(result.videoUrl, localPath);
      const saved = await saveVideoToLibrary(downloaded.uri, fileName);
      if (saved) {
        Alert.alert('Saved', 'Video saved to your gallery.');
      } else {
        Alert.alert('Permission needed', 'Allow photo library access to save the video.');
      }
    } catch (err) {
      Alert.alert('Download failed', err instanceof Error ? err.message : 'Could not save video.');
    } finally {
      setDownloading(false);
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
          <LinearGradient
            colors={['#FF6B00', '#A855F7']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>✦ AI</Text>
          </LinearGradient>
        </View>
        <Text style={styles.headerSub}>Video</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.label}>Describe your video</Text>
          <TextInput
            editable={!generating}
            multiline
            numberOfLines={4}
            onChangeText={setPrompt}
            placeholder="e.g. BJP Diwali video with Modi ji, saffron colors, lotus flowers and festive music..."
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
                      <Text style={styles.aiOrbIcon}>▶</Text>
                    </LinearGradient>
                  </Animated.View>
                </View>
                <Text style={styles.generatingText}>AI is creating your video…</Text>
                <Text style={styles.generatingSub}>{LOADER_STEPS[loaderStep]}</Text>
                <Text style={styles.generatingMeta}>MP4 · AI Video</Text>
              </View>
            ) : result ? (
              <View style={styles.generatedState}>
                <VideoPreview uri={result.videoUrl} />
                <View style={styles.resultMeta}>
                  <Text style={styles.resultReady}>▶ Video ready</Text>
                  <Text style={styles.resultPrompt} numberOfLines={2}>
                    {prompt}
                  </Text>
                  {!!result.fileSize && (
                    <Text style={styles.resultFileMeta}>
                      {(result.fileSize / (1024 * 1024)).toFixed(1)} MB · {result.contentType}
                    </Text>
                  )}
                </View>
                <View style={styles.generatedActions}>
                  <Pressable onPress={() => void generate()} style={styles.regenBtn}>
                    <Text style={styles.regenText}>↺ Regenerate</Text>
                  </Pressable>
                  <Pressable
                    disabled={downloading}
                    onPress={() => void downloadVideo()}
                    style={[styles.downloadBtn, downloading && styles.disabled]}>
                    {downloading ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <Text style={styles.downloadBtnText}>Download MP4</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.emptyPreview}>
                <LinearGradient colors={['#FFE8D6', '#EDE9FE']} style={styles.emptyIconWrap}>
                  <Text style={styles.emptyPreviewIcon}>▶</Text>
                </LinearGradient>
                <Text style={styles.emptyPreviewTitle}>Your AI video will appear here</Text>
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
          onPress={onSubscription}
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
              <Text style={styles.generateBtnText}>▶ Generate AI Video</Text>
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
  previewBox: {
    width: '100%',
    minHeight: 280,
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
  videoFrame: {
    width: '100%',
    aspectRatio: 9 / 16,
    maxHeight: 420,
    backgroundColor: '#111',
    borderRadius: 12,
    overflow: 'hidden',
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
  generatingState: { alignItems: 'center', padding: 28 },
  loaderOrbitWrap: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  loaderRing: {
    position: 'absolute',
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderTopColor: '#FF6B00',
    borderRightColor: '#A855F7',
    borderBottomColor: '#EC4899',
    borderLeftColor: 'rgba(148,163,184,0.35)',
  },
  aiOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiOrbIcon: { color: '#FFF', fontSize: 22, lineHeight: 24 },
  generatingText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    color: INK,
    textAlign: 'center',
  },
  generatingSub: {
    marginTop: 6,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  generatingMeta: {
    marginTop: 8,
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    color: '#94A3B8',
    textAlign: 'center',
  },
  generatedState: {
    width: '100%',
    padding: 12,
    gap: 12,
  },
  resultMeta: { gap: 4 },
  resultReady: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    color: '#7C3AED',
  },
  resultPrompt: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: '#64748B',
  },
  resultFileMeta: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    color: '#94A3B8',
  },
  generatedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  regenBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  regenText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    color: INK,
  },
  downloadBtn: {
    flex: 1.2,
    height: 42,
    borderRadius: 12,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBtnText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    color: '#FFF',
  },
  disabled: { opacity: 0.6 },
  generateBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 4,
  },
  generateBtnDisabled: { opacity: 0.75 },
  pressed: { opacity: 0.92 },
  generateGradient: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  generateBtnText: {
    color: '#FFF',
    fontFamily: 'Poppins_700Bold',
    fontSize: 15,
    lineHeight: 20,
  },
});
