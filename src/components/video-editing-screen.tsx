/**
 * Video Editing Screen — pick a video, then tap Edit or a template to open the Canva editor.
 */

import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { createElement, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { DESIGN_W, ScreenFrame } from '@/components/screen-frame';
import { BottomNav, type TemplateItem } from '@/components/template-flow';

const W = DESIGN_W;
const BG = '#FCFBFA';
const ORANGE = '#FF6F00';
const BORDER = '#DED8E1';

const VIDEO_TEMPLATES: TemplateItem[] = [
  {
    id: 'vt-01',
    title: 'Video Template 1',
    detail: 'Political video frame',
    category: 'Political',
    image: require('../../assets/images/templates/festival-1.png'),
  },
  {
    id: 'vt-02',
    title: 'Video Template 2',
    detail: 'Festival video frame',
    category: 'Festival',
    image: require('../../assets/images/templates/festival-2.png'),
  },
  {
    id: 'vt-03',
    title: 'Video Template 3',
    detail: 'Birthday video frame',
    category: 'Political',
    image: require('../../assets/images/templates/birthday-1.png'),
  },
  {
    id: 'vt-04',
    title: 'Video Template 4',
    detail: 'Event video frame',
    category: 'Event',
    image: require('../../assets/images/templates/event-1.png'),
  },
];

function WebVideoPreview({ uri }: { uri: string }) {
  return (
    <View style={styles.videoPreview}>
      {createElement('video', {
        src: uri,
        controls: true,
        autoPlay: true,
        muted: true,
        loop: true,
        playsInline: true,
        style: {
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          backgroundColor: '#111',
        },
      })}
    </View>
  );
}

function NativeVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <VideoView
      style={styles.videoPreview}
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

export type VideoEditingScreenProps = {
  initialVideoUri?: string | null;
  onBack: () => void;
  onAI: () => void;
  onEditVideo: (payload: { videoUri: string; template: TemplateItem }) => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
  onProfile: () => void;
  videoTemplates?: TemplateItem[];
};

export function VideoEditingScreen({
  initialVideoUri = null,
  videoTemplates = VIDEO_TEMPLATES,
  onBack,
  onAI,
  onEditVideo,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
}: VideoEditingScreenProps) {
  const [videoUri, setVideoUri] = useState<string | null>(initialVideoUri);

  useEffect(() => {
    setVideoUri(initialVideoUri ?? null);
  }, [initialVideoUri]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const pickVideo = useCallback(async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission required', 'Allow access to your gallery to upload a video.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsEditing: false,
      quality: 1,
      videoMaxDuration: 120,
    });

    if (result.canceled || !result.assets[0]) return;
    setVideoUri(result.assets[0].uri);
  }, []);

  const openEditor = useCallback(
    (template: TemplateItem) => {
      if (!videoUri) {
        Alert.alert('Upload a video first', 'Tap the box above to choose a video, then select a template or tap Edit Video.');
        return;
      }
      onEditVideo({ videoUri, template });
    },
    [onEditVideo, videoUri],
  );

  const editWithDefaultTemplate = useCallback(() => {
    openEditor(VIDEO_TEMPLATES[0]);
  }, [openEditor]);

  return (
    <ScreenFrame backgroundColor={BG}>
      <View style={styles.header}>
        <Pressable hitSlop={10} onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Video Editing</Text>
        <Pressable onPress={onAI} style={styles.aiChip}>
          <Text style={styles.aiChipText}>✦ AI</Text>
        </Pressable>
        <View style={styles.dlIcon}>
          <Text style={styles.dlIconText}>⇩</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {videoUri ? (
          <View style={styles.uploadBox}>
            <View style={styles.videoFrame}>
              <View style={styles.checkerboard} />
              <VideoPreview uri={videoUri} />
            </View>
          </View>
        ) : (
          <Pressable onPress={pickVideo} style={styles.uploadBox}>
            <View style={styles.uploadPlaceholder}>
              <View style={styles.uploadIconBox}>
                <Text style={styles.uploadArrow}>↑</Text>
                <View style={styles.uploadBar} />
              </View>
              <Text style={styles.uploadLabel}>Upload Video</Text>
              <Text style={styles.uploadSub}>Videos only · any size · no crop</Text>
            </View>
            <View style={styles.uploadDlCorner} pointerEvents="none">
              <Text style={styles.uploadDlText}>⤓</Text>
            </View>
          </Pressable>
        )}

        {!!videoUri && (
          <View style={styles.actionRow}>
            <Pressable onPress={pickVideo} style={styles.changeVideoBtn}>
              <Text style={styles.changeVideoText}>Change Video</Text>
            </Pressable>
            <Pressable onPress={editWithDefaultTemplate} style={styles.editVideoBtn}>
              <Text style={styles.editVideoText}>Edit Video →</Text>
            </Pressable>
          </View>
        )}

        {!!videoUri && (
          <Text style={styles.hint}>
            Video ready. Tap Edit Video or choose a template below to open the editor (text, images, clip).
          </Text>
        )}

        <Text style={styles.templatesHeading}>Templates</Text>
        <View style={styles.templateGrid}>
          {videoTemplates.map((tmpl) => (
            <Pressable
              key={tmpl.id}
              onPress={() => openEditor(tmpl)}
              style={({ pressed }) => [styles.templateCard, pressed && styles.pressed]}>
              <Image source={tmpl.image} style={styles.templateImg} resizeMode="cover" />
              <View style={styles.playOverlay}>
                <Text style={styles.playIcon}>▶</Text>
              </View>
              <Text style={styles.templateName} numberOfLines={1}>
                {tmpl.title}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ height: 80 }} />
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
    top: 56,
    right: 0,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 10,
    backgroundColor: BG,
  },
  backBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 28,
    lineHeight: 30,
    color: '#01111E',
    fontFamily: 'Inter_700Bold',
  },
  headerTitle: {
    flex: 1,
    marginLeft: 10,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 24,
  },
  aiChip: {
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  aiChipText: {
    color: '#FFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    lineHeight: 14,
  },
  dlIcon: {
    width: 26,
    height: 26,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlIconText: {
    fontSize: 14,
    color: '#01111E',
    lineHeight: 16,
  },
  scroll: { position: 'absolute', left: 0, top: 106, right: 0, bottom: 70 },
  scrollContent: { paddingHorizontal: 30, paddingBottom: 20 },
  uploadBox: {
    width: '100%',
    height: 331,
    borderRadius: 5,
    borderWidth: 0.2,
    borderColor: '#6B7280',
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 10,
  },
  videoFrame: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  checkerboard: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#111',
  },
  videoPreview: {
    width: '100%',
    height: '100%',
  },
  uploadPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  uploadIconBox: {
    width: 35,
    height: 35,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadArrow: {
    color: ORANGE,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    lineHeight: 20,
    marginBottom: 2,
  },
  uploadBar: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    right: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: ORANGE,
  },
  uploadLabel: {
    color: '#000',
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 12,
    marginTop: 8,
  },
  uploadSub: {
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 8,
    lineHeight: 12,
  },
  uploadDlCorner: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadDlText: { fontSize: 16, color: '#000', lineHeight: 18 },
  actionRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  changeVideoBtn: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeVideoText: {
    color: ORANGE,
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    lineHeight: 12,
  },
  editVideoBtn: {
    paddingHorizontal: 16,
    height: 32,
    borderRadius: 16,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editVideoText: {
    color: '#FFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    lineHeight: 12,
  },
  hint: {
    marginTop: 10,
    textAlign: 'center',
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 14,
  },
  templatesHeading: {
    marginTop: 22,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 24,
  },
  templateGrid: {
    marginTop: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  templateCard: {
    width: (W - 60 - 14) / 2,
    height: (W - 60 - 14) / 2 + 22,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
    backgroundColor: '#EEE',
  },
  templateImg: { width: '100%', height: (W - 60 - 14) / 2 },
  playOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: (W - 60 - 14) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  playIcon: { color: '#FFF', fontSize: 28, lineHeight: 30 },
  templateName: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    color: '#01111E',
  },
  pressed: { opacity: 0.72 },
});
