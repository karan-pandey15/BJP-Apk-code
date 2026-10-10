import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import {
  Alert,
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { ScreenFrame } from '@/components/screen-frame';
import { BottomNav, type TemplateItem } from '@/components/template-flow';
import { normalizeLocalUri } from '@/utils/persist-captured-image';
import { saveImageToLibrary } from '@/utils/save-image';
import { saveVideoToLibrary } from '@/utils/save-video';

const W = 393;
const BG = '#FCFBFA';
const ORANGE = '#F58220';

export type LeaderItem = {
  id: string;
  name: string;
  role: string;
  group: 'Central Leaders' | 'State Leaders';
  image: ImageSourcePropType;
};

export type EditedPost = {
  id: string;
  title: string;
  uri: string;
  template: TemplateItem;
  /** Present when the download is an edited video */
  kind?: 'image' | 'video';
  overlayUri?: string;
  trimStart?: number;
  trimEnd?: number;
  duration?: number;
};

const leaders: LeaderItem[] = [
  { id: 'modi', name: 'Narendra Modiji', role: 'Prime Minister', group: 'Central Leaders', image: require('../../assets/images/editor/modi.png') },
  { id: 'nadda', name: 'J.P.Nadda', role: 'BJP National President', group: 'Central Leaders', image: require('../../assets/images/editor/nadda.png') },
  { id: 'patil', name: 'C.R.Patil', role: 'BJP Gujarat President', group: 'State Leaders', image: require('../../assets/images/editor/patil.png') },
  { id: 'bhupendra', name: 'Bhupendra Patel', role: 'CM - Gujarat', group: 'State Leaders', image: require('../../assets/images/editor/bhupendra.png') },
  { id: 'amit', name: 'Amit Shah', role: 'Union Home Minister', group: 'Central Leaders', image: require('../../assets/images/editor/amit-shah.png') },
  { id: 'nitin', name: 'Nitin Patel', role: 'Leader', group: 'State Leaders', image: require('../../assets/images/editor/nitin-patel.png') },
];

const defaultDownloads: EditedPost[] = [
  { id: 'default-event', title: 'Event Post-01', uri: '', template: { id: 'event', title: 'Event Post', detail: '', category: 'Event', image: require('../../assets/images/editor/download-event.png') } },
  { id: 'default-festival-2', title: 'Festival Post-02', uri: '', template: { id: 'festival-2', title: 'Festival Post', detail: '', category: 'Festival', image: require('../../assets/images/editor/download-festival-2.png') } },
  { id: 'default-scheme', title: 'Scheme Post-01', uri: '', template: { id: 'scheme', title: 'Scheme Post', detail: '', category: 'Scheme', image: require('../../assets/images/editor/download-scheme.png') } },
  { id: 'default-festival-1', title: 'Festival Post-01', uri: '', template: { id: 'festival-1', title: 'Festival Post', detail: '', category: 'Festival', image: require('../../assets/images/editor/download-festival-1.png') } },
];

function Canvas({ children }: React.PropsWithChildren) {
  return <ScreenFrame backgroundColor={BG}>{children}</ScreenFrame>;
}

function BackHeader({ title, onBack, search = false }: { title: string; onBack: () => void; search?: boolean }) {
  return (
    <>
      <Pressable hitSlop={10} onPress={onBack} style={styles.backButton}>
        <Text style={styles.backText}>‹</Text>
      </Pressable>
      <Text style={styles.screenTitle}>{title}</Text>
      {search && <Text style={styles.searchIcon}>⌕</Text>}
    </>
  );
}

export { CanvaPostEditorScreen as PostEditorScreen } from '@/editor/CanvaPostEditorScreen';
export { TemplateEditorScreen } from '@/editor/TemplateEditorScreen';
export { ChooseCanvasSizeModal } from '@/editor/ChooseCanvasSizeModal';
export type { CreateTemplateParams, CanvasSizeId } from '@/editor/canvas-sizes';
export { STORAGE_KEY as EDITOR_STORAGE_KEY, clearEditorDraft } from '@/editor/store';

export function LeaderGalleryScreen({
  selected,
  onBack,
  onSelect,
}: {
  selected: LeaderItem | null;
  onBack: () => void;
  onSelect: (leader: LeaderItem) => void;
}) {
  const [filter, setFilter] = useState<'All Leaders' | 'Central Leaders' | 'State Leaders'>('All Leaders');
  const visible = filter === 'All Leaders' ? leaders : leaders.filter((leader) => leader.group === filter);
  return (
    <Canvas>
      <BackHeader onBack={onBack} search title="Leader Gallery" />
      <View style={styles.leaderFilters}>
        {(['All Leaders', 'Central Leaders', 'State Leaders'] as const).map((item) => (
          <Pressable key={item} onPress={() => setFilter(item)} style={[styles.leaderFilter, filter === item && styles.leaderFilterActive]}>
            <Text style={[styles.leaderFilterText, filter === item && styles.leaderFilterTextActive]}>{item}</Text>
          </Pressable>
        ))}
        <Text style={styles.leaderFilterArrow}>›</Text>
      </View>
      <View style={styles.leaderGrid}>
        {visible.map((leader) => (
          <Pressable key={leader.id} onPress={() => onSelect(leader)} style={styles.leaderCard}>
            <View style={[styles.leaderImageBox, selected?.id === leader.id && styles.leaderSelected]}>
              <Image source={leader.image} style={styles.leaderImage} resizeMode="contain" />
            </View>
            <Text style={styles.leaderName}>{leader.name}</Text>
            <Text style={styles.leaderRole}>{leader.role}</Text>
          </Pressable>
        ))}
      </View>
    </Canvas>
  );
}

export function PreviewShareScreen({
  post,
  onBack,
  onDownloaded,
  onDownloads,
  onHome,
  onTemplates,
  onCreate,
  onProfile,
}: {
  post: EditedPost;
  onBack: () => void;
  onDownloaded: (post: EditedPost) => void;
  onDownloads: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onProfile: () => void;
}) {
  const [saveToGallery, setSaveToGallery] = useState(true);
  const imageSource = post.uri ? { uri: post.uri } : post.template.image;

  const download = async () => {
    try {
      if (saveToGallery) {
        if (!post.uri) {
          Alert.alert('Download failed', 'No file is available to save.');
          return;
        }
        const isVideo = post.kind === 'video';
        if (isVideo && (post.uri.startsWith('data:image') || /\.(png|jpe?g)$/i.test(post.uri))) {
          Alert.alert('Download failed', 'This video entry points to an image. Re-export the video.');
          return;
        }
        const saved = isVideo
          ? await saveVideoToLibrary(post.uri, `bjp-edited-video-${Date.now()}.mp4`)
          : await saveImageToLibrary(post.uri);
        if (!saved) {
          Alert.alert(
            'Gallery permission required',
            isVideo
              ? 'Allow video access in Settings so BJP Karyakarta can save videos to your gallery.'
              : 'Allow photo access in Settings so BJP Karyakarta can save posts to your gallery.',
          );
          return;
        }
      }
      onDownloaded(post);
      Alert.alert('Downloaded', post.kind === 'video' ? 'Your video was saved.' : 'Your post was saved to the gallery.');
      onDownloads();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The file could not be saved to your gallery.';
      Alert.alert('Download failed', message);
    }
  };

  const share = async (dialogTitle: string) => {
    try {
      if (!post.uri) {
        Alert.alert('Share failed', 'No file is available to share.');
        return;
      }
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing unavailable', 'Sharing is not supported on this device.');
        return;
      }
      const uri = normalizeLocalUri(post.uri);
      const isVideo = post.kind === 'video';
      await Sharing.shareAsync(uri, {
        dialogTitle,
        mimeType: isVideo ? 'video/mp4' : 'image/png',
        UTI: isVideo ? 'public.mpeg-4' : 'public.png',
      });
    } catch {
      Alert.alert('Share failed', 'The file could not be shared.');
    }
  };

  return (
    <Canvas>
      <BackHeader onBack={onBack} title="Preview" />
      <Text style={styles.zoomIcon}>⌗</Text>
      <Image source={imageSource} style={styles.previewPost} />
      <View style={styles.shareButtons}>
        <Pressable onPress={download} style={[styles.shareButton, { backgroundColor: ORANGE }]}><Text style={styles.shareButtonText}>⇩  Download</Text></Pressable>
        <Pressable onPress={() => share('Share via WhatsApp')} style={[styles.shareButton, styles.whatsapp]}><Text style={styles.shareButtonText}>◉  WhatsApp</Text></Pressable>
        <Pressable onPress={() => share('Share BJP Post')} style={[styles.shareButton, styles.shareDark]}><Text style={styles.shareButtonText}>●  Share</Text></Pressable>
      </View>
      <View style={styles.shareDivider} />
      <Text style={styles.saveGalleryLabel}>Save to Gallery</Text>
      <Switch
        onValueChange={setSaveToGallery}
        thumbColor="#FFFFFF"
        trackColor={{ false: '#E0E0E0', true: '#FF8426' }}
        value={saveToGallery}
        style={styles.gallerySwitch}
      />
      <BottomNav active="templates" onCreate={onCreate} onDownloads={onDownloads} onHome={onHome} onProfile={onProfile} onTemplates={onTemplates} />
    </Canvas>
  );
}

export function DownloadsScreen({
  downloads,
  onBack,
  onHome,
  onTemplates,
  onCreate,
  onProfile,
}: {
  downloads: EditedPost[];
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onProfile: () => void;
}) {
  const [tab, setTab] = useState<'Recent' | 'Saved' | 'Shared'>('Recent');
  const items = [...downloads, ...defaultDownloads];
  return (
    <Canvas>
      <BackHeader onBack={onBack} title="Downloads" />
      <View style={styles.downloadTabs}>
        {(['Recent', 'Saved', 'Shared'] as const).map((item) => (
          <Pressable key={item} onPress={() => setTab(item)} style={[styles.downloadTab, tab === item && styles.downloadTabActive]}>
            <Text style={[styles.downloadTabText, tab === item && styles.downloadTabTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.downloadList}>
        {items.map((item) => (
          <View key={item.id} style={styles.downloadItem}>
            <View style={styles.downloadThumbWrap}>
              <Image
                source={
                  item.kind === 'video'
                    ? item.overlayUri
                      ? { uri: item.overlayUri }
                      : item.template.image
                    : item.uri
                      ? { uri: item.uri }
                      : item.template.image
                }
                style={styles.downloadThumb}
              />
              {item.kind === 'video' && (
                <View style={styles.videoBadge}>
                  <Text style={styles.videoBadgeText}>▶ VIDEO</Text>
                </View>
              )}
            </View>
            <View style={styles.downloadCopy}>
              <Text style={styles.downloadTitle}>{item.title}</Text>
              <Text style={styles.downloadDate}>
                {item.kind === 'video' && item.trimEnd != null && item.trimStart != null
                  ? `Clip ${Math.max(0, item.trimEnd - item.trimStart).toFixed(1)}s · HD`
                  : '12 May 2026     9:30AM'}
              </Text>
            </View>
            <Text style={styles.downloadMore}>⋮</Text>
          </View>
        ))}
      </View>
      <BottomNav active="downloads" onCreate={onCreate} onDownloads={() => undefined} onHome={onHome} onProfile={onProfile} onTemplates={onTemplates} />
    </Canvas>
  );
}

const styles = StyleSheet.create({
  statusBar: { position: 'absolute', left: 15, right: 17, top: 17, flexDirection: 'row', justifyContent: 'space-between' },
  statusTime: { fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12 },
  statusIcons: { width: 42, height: 9.062 },
  backButton: { position: 'absolute', left: 30, top: 58, width: 30, height: 34, alignItems: 'center', justifyContent: 'center' },
  backText: { fontFamily: 'Inter_700Bold', fontSize: 30, lineHeight: 32 },
  screenTitle: { position: 'absolute', left: 70, top: 64, color: '#FF6F00', fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
  searchIcon: { position: 'absolute', right: 30, top: 58, fontSize: 30, lineHeight: 34 },
  editorMenu: { position: 'absolute', left: 30, top: 60, width: 20, height: 25, alignItems: 'center', justifyContent: 'center' },
  editorMenuText: { fontSize: 22, lineHeight: 24 },
  editorTitle: { position: 'absolute', left: 56, top: 64, color: '#FF6F00', fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
  editorPath: { position: 'absolute', left: 56, top: 88, color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 8, lineHeight: 12 },
  historyButtons: { position: 'absolute', right: 30, top: 64, flexDirection: 'row', gap: 14 },
  historyIcon: { fontSize: 16, lineHeight: 20 },
  saveIcon: { color: '#138808', fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 20 },
  downloadIcon: { width: 18, height: 18, resizeMode: 'contain' },
  composition: { position: 'absolute', left: 31, top: 126, width: 332, height: 326, borderRadius: 10, overflow: 'hidden' },
  compositionImage: { width: 332, height: 326, resizeMode: 'cover' },
  backgroundTint: { position: 'absolute', inset: 0 },
  compositionLeader: { position: 'absolute', right: 4, bottom: 0, width: 120, height: 145 },
  compositionText: { position: 'absolute', left: 20, right: 20, bottom: 35, fontFamily: 'Poppins_700Bold', textAlign: 'center', textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 },
  compositionSticker: { position: 'absolute', right: 18, top: 18, fontSize: 38 },
  toolRow: { position: 'absolute', left: 30, top: 472, width: 333, flexDirection: 'row', justifyContent: 'space-between' },
  tool: { width: 35, alignItems: 'center' },
  toolBox: { width: 35, height: 35, borderWidth: 0.2, borderColor: '#E0E0E0', borderRadius: 5, backgroundColor: '#F5F5F5', alignItems: 'center', justifyContent: 'center' },
  toolActive: { borderWidth: 1, borderColor: ORANGE },
  toolIcon: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  toolLabel: { marginTop: 5, fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12 },
  editorDivider: { position: 'absolute', left: 37, top: 539, width: 314, height: 0.5, backgroundColor: '#DED8E1' },
  editorTextInput: { position: 'absolute', left: 30, top: 548, width: 333, height: 30, borderWidth: 0.5, borderColor: '#6B7280', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 0, fontFamily: 'Inter_400Regular', fontSize: 12 },
  cropControls: { position: 'absolute', left: 30, top: 548, height: 30, flexDirection: 'row', alignItems: 'center', gap: 8 },
  controlHeading: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  smallControl: { width: 28, height: 24, borderWidth: 0.5, borderColor: '#6B7280', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  zoomValue: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  colorsHeading: { position: 'absolute', left: 30, top: 587, fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 18 },
  colorRow: { position: 'absolute', left: 30, top: 612, width: 333, flexDirection: 'row', alignItems: 'center', gap: 5 },
  color: { width: 30, height: 30, borderRadius: 15 },
  colorArrow: { marginLeft: 3, color: '#6B7280', fontSize: 22 },
  fontsHeading: { position: 'absolute', left: 30, top: 645, fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 18 },
  fontRow: { position: 'absolute', left: 30, top: 667, flexDirection: 'row', gap: 10 },
  fontSelect: { width: 135, height: 20, borderWidth: 0.5, borderColor: '#6B7280', borderRadius: 5, paddingHorizontal: 6, justifyContent: 'center' },
  fontSelectText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  fontButton: { width: 28, height: 20, borderWidth: 0.5, borderColor: '#6B7280', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  fontButtonText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  leaderFilters: { position: 'absolute', left: 30, top: 102, width: 333, flexDirection: 'row', gap: 16, alignItems: 'center' },
  leaderFilter: { width: 90, height: 20, borderWidth: 0.2, borderColor: '#6B7280', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  leaderFilterActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  leaderFilterText: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 12 },
  leaderFilterTextActive: { color: '#FFF', fontFamily: 'Inter_700Bold' },
  leaderFilterArrow: { fontSize: 18 },
  leaderGrid: { position: 'absolute', left: 30, top: 142, width: 334, flexDirection: 'row', flexWrap: 'wrap', columnGap: 30, rowGap: 27 },
  leaderCard: { width: 152, height: 181, alignItems: 'center' },
  leaderImageBox: { width: 152, height: 136, borderWidth: 0.5, borderColor: '#FFC107', borderRadius: 10, backgroundColor: '#F5F5F5', overflow: 'hidden' },
  leaderSelected: { borderWidth: 3, borderColor: ORANGE },
  leaderImage: { width: '100%', height: '100%' },
  leaderName: { marginTop: 7, fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 20 },
  leaderRole: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 12 },
  zoomIcon: { position: 'absolute', right: 30, top: 62, fontSize: 22 },
  previewPost: { position: 'absolute', left: 30, top: 118, width: 333, height: 333, borderRadius: 10, resizeMode: 'cover' },
  shareButtons: { position: 'absolute', left: 30, top: 475, flexDirection: 'row', gap: 15 },
  shareButton: { height: 36, minWidth: 91, borderRadius: 5, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  whatsapp: { minWidth: 114, backgroundColor: '#138808' },
  shareDark: { minWidth: 98, backgroundColor: '#01111E' },
  shareButtonText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 18 },
  shareDivider: { position: 'absolute', left: 40, top: 531, width: 314, height: 0.5, backgroundColor: '#DED8E1' },
  saveGalleryLabel: { position: 'absolute', left: 30, top: 551, fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 18 },
  gallerySwitch: { position: 'absolute', right: 30, top: 545, transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] },
  downloadTabs: { position: 'absolute', left: 37, top: 102, width: 320, flexDirection: 'row', justifyContent: 'space-between' },
  downloadTab: { width: 90, height: 20, borderWidth: 0.2, borderColor: '#6B7280', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  downloadTabActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  downloadTabText: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 10 },
  downloadTabTextActive: { color: '#FFF', fontFamily: 'Inter_700Bold' },
  downloadList: { position: 'absolute', left: 30, top: 137, width: 333 },
  downloadItem: { width: 333, height: 101, borderBottomWidth: 0.5, borderColor: '#DED8E1', flexDirection: 'row', alignItems: 'flex-start', paddingTop: 0 },
  downloadThumbWrap: { width: 61, height: 61, borderRadius: 5, overflow: 'hidden' },
  downloadThumb: { width: 61, height: 61, borderRadius: 5 },
  videoBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    paddingVertical: 2,
  },
  videoBadgeText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 7 },
  downloadCopy: { marginLeft: 10, marginTop: 13 },
  downloadTitle: { color: '#000', fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 20 },
  downloadDate: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 12, marginTop: 3 },
  downloadMore: { marginLeft: 'auto', marginTop: 17, fontFamily: 'Inter_700Bold', fontSize: 24 },
});
