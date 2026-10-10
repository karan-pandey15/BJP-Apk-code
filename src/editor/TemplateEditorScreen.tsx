import { Image as ExpoImage } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';

import { BgRemovalOverlay } from '@/components/bg-removal-overlay';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  blankFabricJSON,
  CANVAS_SIZES,
  createTemplate,
  fetchCategoriesList,
  fetchTemplateById,
  updateTemplate,
} from '@/api/templates-editor';
import {
  deleteTemplateMedia,
  listTemplateMedia,
  mediaItemId,
  mediaItemUrl,
} from '@/api/template-media';
import type { CreateTemplateParams } from '@/editor/canvas-sizes';
import { FabricWebView, type FabricBridgeState, type FabricWebViewHandle } from './fabric-editor/FabricWebView';
import { hasPendingBlobSources, normalizeTemplate } from './fabric-editor/normalize';
import { pickAndUploadTemplateImage } from './fabric-editor/pick-and-upload';
import {
  COLOR_PRESETS,
  SHAPE_KINDS,
  type FabricJSON,
  type ShapeKind,
  type TemplateDetail,
  type TemplateMediaItem,
  type TemplatePlatform,
  type TemplateSize,
} from './fabric-editor/types';

const ORANGE = '#FF6B00';
const SAND = '#F5EFEA';
const PANEL = '#FFFDF9';
const INK = '#01111E';

type TabKey = 'DESIGN' | 'LAYERS';

type Props = {
  /** Existing template Mongo id — omit for create mode */
  templateId?: string | null;
  /** Create-mode canvas (from Choose Canvas Size) */
  createParams?: CreateTemplateParams | null;
  /** @deprecated Prefer createParams */
  initialSize?: TemplateSize;
  onBack: () => void;
  onSaved?: (template: TemplateDetail) => void;
};

function mediaUrl(item: TemplateMediaItem) {
  return mediaItemUrl(item);
}

function mediaId(item: TemplateMediaItem) {
  return mediaItemId(item);
}

export function TemplateEditorScreen({
  templateId,
  createParams = null,
  initialSize = 'POST',
  onBack,
  onSaved,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const isCompact = screenWidth < 560;
  const fabricRef = useRef<FabricWebViewHandle>(null);
  const pendingExport = useRef(false);
  const exitAfterSave = useRef(false);
  const readyRef = useRef(false);
  const savedSnapshot = useRef({
    name: 'Untitled Template',
    category: 'General',
    categoryId: undefined as string | undefined,
    isHeroSection: false,
    scheduledDate: '',
  });

  const createSize = createParams?.size || initialSize;
  const createWidth = createParams?.width || CANVAS_SIZES[createSize].width;
  const createHeight = createParams?.height || CANVAS_SIZES[createSize].height;
  const createPlatform = (createParams?.platform || 'IG') as TemplatePlatform | 'LI';
  const createMeta = createParams?.meta || createSize;
  const createRatio = createParams?.ratio || CANVAS_SIZES[createSize].ratio;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingUploads, setPendingUploads] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgStatusText, setBgStatusText] = useState('AI is removing the background…');
  const [tab, setTab] = useState<TabKey>('DESIGN');
  const [name, setName] = useState('Untitled Template');
  const [size, setSize] = useState<TemplateSize>(createSize);
  const [platform, setPlatform] = useState<TemplatePlatform | 'LI'>(createPlatform);
  const [ratio, setRatio] = useState(createRatio);
  const [sizeMetaLabel, setSizeMetaLabel] = useState(createMeta);
  const [canvasWidth, setCanvasWidth] = useState(createWidth);
  const [canvasHeight, setCanvasHeight] = useState(createHeight);
  const [category, setCategory] = useState('General');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [categories, setCategories] = useState<{ name: string; _id?: string }[]>([]);
  const [isHeroSection, setIsHeroSection] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [currentId, setCurrentId] = useState<string | null>(templateId || null);
  const [media, setMedia] = useState<TemplateMediaItem[]>([]);
  const [mediaError, setMediaError] = useState('');
  const [bridge, setBridge] = useState<FabricBridgeState>({
    canUndo: false,
    canRedo: false,
    zoom: 100,
    layers: [],
    selection: { id: null, type: null, role: 'none' },
    dirty: false,
  });
  const [selectedShape, setSelectedShape] = useState<ShapeKind>('circle');
  const [fillColor, setFillColor] = useState('#FF6B00');
  const [strokeColor, setStrokeColor] = useState('#000000');
  const [solidFill, setSolidFill] = useState(true);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showMediaLibraryModal, setShowMediaLibraryModal] = useState(false);
  const [initialJSON, setInitialJSON] = useState<FabricJSON | null>(null);
  const [bootError, setBootError] = useState('');
  const [showDiscardModal, setShowDiscardModal] = useState(false);

  const refreshMedia = useCallback(async () => {
    try {
      setMediaError('');
      const items = await listTemplateMedia();
      const usable = items.filter((item) => {
        const url = mediaUrl(item);
        return !!url && /^https:\/\//i.test(url);
      });
      setMedia(usable);
      if (!usable.length) {
        setMediaError('No media found. Upload an image to get started.');
      }
    } catch (err) {
      setMedia([]);
      setMediaError(err instanceof Error ? err.message : 'Failed to load media library');
    }
  }, []);

  const boot = useCallback(async () => {
    setLoading(true);
    setBootError('');
    try {
      const cats = await fetchCategoriesList();
      setCategories(cats);
      await refreshMedia();

      if (templateId) {
        const detail = await fetchTemplateById(templateId);
        setCurrentId(detail._id);
        setName(detail.name || 'Untitled Template');
        const nextSize = (detail.size as TemplateSize) || 'POST';
        setSize(nextSize);
        setPlatform((detail.platform as TemplatePlatform | 'LI') || 'IG');
        setCategory(detail.category || 'General');
        setCategoryId(detail.categoryId);
        setIsHeroSection(!!detail.isHeroSection);
        setScheduledDate(detail.scheduledDate ? detail.scheduledDate.slice(0, 10) : '');
        const json = detail.fabricJSON || blankFabricJSON(nextSize);
        const w = Number(json.width || CANVAS_SIZES[nextSize].width);
        const h = Number(json.height || CANVAS_SIZES[nextSize].height);
        if (!json.background) json.background = detail.baseColor || '#ffffff';
        json.width = w;
        json.height = h;
        setCanvasWidth(w);
        setCanvasHeight(h);
        setRatio(detail.ratio || `${w}:${h}`);
        setSizeMetaLabel(`${String(detail.platform || nextSize).toUpperCase()}`);
        setInitialJSON(json);
        savedSnapshot.current = {
          name: detail.name || 'Untitled Template',
          category: detail.category || 'General',
          categoryId: detail.categoryId,
          isHeroSection: !!detail.isHeroSection,
          scheduledDate: detail.scheduledDate ? detail.scheduledDate.slice(0, 10) : '',
        };
      } else {
        setCurrentId(null);
        setName('Untitled Template');
        setSize(createSize);
        setPlatform(createPlatform);
        setRatio(createRatio);
        setSizeMetaLabel(createMeta);
        setCanvasWidth(createWidth);
        setCanvasHeight(createHeight);
        setInitialJSON(blankFabricJSON({ width: createWidth, height: createHeight }));
        savedSnapshot.current = {
          name: 'Untitled Template',
          category: 'General',
          categoryId: undefined,
          isHeroSection: false,
          scheduledDate: '',
        };
      }
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Failed to load template');
      setInitialJSON(blankFabricJSON({ width: createWidth, height: createHeight }));
    } finally {
      setLoading(false);
    }
  }, [
    createHeight,
    createMeta,
    createPlatform,
    createRatio,
    createSize,
    createWidth,
    refreshMedia,
    templateId,
  ]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const injectInitial = useCallback(() => {
    if (!readyRef.current || !initialJSON) return;
    setTimeout(() => {
      fabricRef.current?.init({
        width: initialJSON.width || canvasWidth,
        height: initialJSON.height || canvasHeight,
        background: String(initialJSON.background || '#ffffff'),
        fabricJSON: initialJSON,
      });
    }, 50);
  }, [canvasHeight, canvasWidth, initialJSON]);

  useEffect(() => {
    injectInitial();
  }, [injectInitial]);

  const onFabricReady = () => {
    readyRef.current = true;
    injectInitial();
  };

  const metaDirty =
    name.trim() !== savedSnapshot.current.name.trim() ||
    category !== savedSnapshot.current.category ||
    categoryId !== savedSnapshot.current.categoryId ||
    isHeroSection !== savedSnapshot.current.isHeroSection ||
    scheduledDate !== savedSnapshot.current.scheduledDate;

  const hasUnsavedChanges = bridge.dirty || metaDirty || pendingUploads > 0;

  const leave = useCallback(() => {
    if (hasUnsavedChanges) {
      setShowDiscardModal(true);
      return;
    }
    onBack();
  }, [hasUnsavedChanges, onBack]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  const discardAndExit = () => {
    setShowDiscardModal(false);
    exitAfterSave.current = false;
    onBack();
  };

  const pickAndUpload = async () => {
    if (pendingUploads > 0 || removingBg) {
      Alert.alert('Please wait', 'Another upload is still in progress.');
      return;
    }

    setPendingUploads((n) => n + 1);
    setUploadProgress(0);
    const statusTimer = setTimeout(
      () => setBgStatusText('Cleaning edges with AI…'),
      1200,
    );
    const statusTimer2 = setTimeout(
      () => setBgStatusText('Creating transparent PNG…'),
      2400,
    );
    try {
      const uploaded = await pickAndUploadTemplateImage({
        onProgress: setUploadProgress,
        onRemovingBackground: () => {
          setBgStatusText('AI is detecting the subject…');
          setRemovingBg(true);
        },
        onRemovingBackgroundEnd: () => {
          setRemovingBg(false);
          setBgStatusText('AI is removing the background…');
        },
      });
      if (!uploaded) return;

      const nextItem: TemplateMediaItem = {
        _id: uploaded._id || uploaded.public_id,
        public_id: uploaded.public_id,
        url: uploaded.url,
      };
      setMedia((current) => {
        const exists = current.some((item) => mediaUrl(item) === uploaded.url);
        return exists ? current : [nextItem, ...current];
      });
      setMediaError('');
      fabricRef.current?.addImage(uploaded.url);
      void refreshMedia();
    } catch (err) {
      Alert.alert('Upload failed', err instanceof Error ? err.message : 'Could not upload image');
    } finally {
      clearTimeout(statusTimer);
      clearTimeout(statusTimer2);
      setRemovingBg(false);
      setBgStatusText('AI is removing the background…');
      setPendingUploads((n) => Math.max(0, n - 1));
      setUploadProgress(0);
    }
  };

  const save = (andExit = false) => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Enter a template name before saving.');
      return;
    }
    if (pendingUploads > 0) {
      Alert.alert('Please wait', 'Media upload is still in progress.');
      return;
    }
    exitAfterSave.current = andExit;
    pendingExport.current = true;
    setSaving(true);
    setShowDiscardModal(false);
    fabricRef.current?.exportCanvas();
  };

  const onExported = async (payload: {
    fabricJSON: FabricJSON;
    thumbnail: string;
    width: number;
    height: number;
    background: string;
  }) => {
    if (!pendingExport.current) return;
    pendingExport.current = false;
    const shouldExit = exitAfterSave.current;
    exitAfterSave.current = false;
    try {
      if (hasPendingBlobSources(payload.fabricJSON)) {
        throw new Error('Wait for uploads to finish before saving. Local image URIs cannot be saved.');
      }
      const body = normalizeTemplate({
        name,
        type: 'CONTENT',
        category,
        categoryId,
        isHeroSection,
        scheduledDate: scheduledDate ? new Date(scheduledDate).toISOString() : null,
        baseColor: payload.background || '#ffffff',
        size,
        ratio,
        platform,
        fabricJSON: {
          ...payload.fabricJSON,
          width: payload.width || canvasWidth,
          height: payload.height || canvasHeight,
          background: payload.background,
        },
        thumbnail: payload.thumbnail,
      });

      const wasCreate = !currentId;
      const saved = currentId
        ? await updateTemplate(currentId, body)
        : await createTemplate(body);
      setCurrentId(saved._id);
      savedSnapshot.current = {
        name: body.name,
        category: body.category,
        categoryId: body.categoryId,
        isHeroSection: body.isHeroSection,
        scheduledDate: scheduledDate,
      };
      setBridge((prev) => ({ ...prev, dirty: false }));
      onSaved?.(saved);
      if (shouldExit) {
        onBack();
        return;
      }
      Alert.alert('Saved', wasCreate ? 'Template created.' : 'Template updated.');
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : 'Could not save template');
    } finally {
      setSaving(false);
    }
  };

  const selection = bridge.selection;
  const isText = !!selection.type && String(selection.type).toLowerCase().includes('text');
  const isShape = !!selection.type && !isText && selection.type !== 'image';
  const isImage = selection.type === 'image';
  const MEDIA_PREVIEW_COUNT = 9;
  const previewMedia = media.slice(0, MEDIA_PREVIEW_COUNT);
  const hasMoreMedia = media.length > MEDIA_PREVIEW_COUNT;

  const addMediaToCanvas = (url: string, closeModal = false) => {
    if (!url || !/^https?:\/\//i.test(url)) {
      Alert.alert('Invalid image', 'Only uploaded HTTPS images can be added to the canvas.');
      return;
    }
    fabricRef.current?.addImage(url);
    if (closeModal) setShowMediaLibraryModal(false);
  };

  const renderMediaCard = (item: TemplateMediaItem, opts?: { closeOnSelect?: boolean }) => {
    const url = mediaUrl(item);
    const id = mediaId(item);
    if (!url) return null;
    return (
      <View key={id || url} style={styles.mediaCard}>
        <Pressable
          onPress={() => addMediaToCanvas(url, !!opts?.closeOnSelect)}
          style={styles.mediaPress}>
          <ExpoImage
            source={{ uri: url }}
            style={styles.mediaThumb}
            contentFit="cover"
            transition={150}
          />
        </Pressable>
        {!!id && (
          <Pressable
            onPress={() => {
              Alert.alert('Delete media?', 'Remove from library', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    void deleteTemplateMedia(id).then(refreshMedia).catch((err) => {
                      Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error');
                    });
                  },
                },
              ]);
            }}
            style={styles.mediaDelete}>
            <Text style={styles.mediaDeleteText}>×</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Top bar - Responsive Header */}
      {isCompact ? (
        <View style={styles.compactHeader}>
          {/* Row 1: Back, Title Input, Save Button */}
          <View style={styles.topRow}>
            <Pressable onPress={leave} hitSlop={10} style={styles.iconBtn}>
              <Text style={styles.iconBtnText}>‹</Text>
            </Pressable>

            <View style={styles.nameInputContainer}>
              <TextInput
                value={name}
                onChangeText={setName}
                style={[
                  styles.nameInput,
                  Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                placeholder="Untitled Template"
                placeholderTextColor="#9CA3AF"
                maxLength={40}
              />
            </View>

            <Pressable
              disabled={saving || loading || pendingUploads > 0}
              onPress={() => save(false)}
              style={({ pressed }) => [
                styles.saveBtn,
                (saving || loading || pendingUploads > 0) && styles.disabled,
                pressed && styles.saveBtnPressed,
              ]}>
              {saving ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <View style={styles.saveBtnContent}>
                  <Text style={styles.saveText}>Save</Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* Row 2: Canvas Size Badge & Utility Controls */}
          <View style={styles.subBar}>
            <View style={styles.sizeBadge}>
              <Text style={styles.sizeBadgeText} numberOfLines={1}>
                {sizeMetaLabel} • {canvasWidth}×{canvasHeight}
              </Text>
            </View>

            <View style={styles.subBarTools}>
              <View style={styles.toolBtnGroup}>
                <Pressable
                  disabled={!bridge.canUndo}
                  onPress={() => fabricRef.current?.undo()}
                  style={[styles.toolBtn, !bridge.canUndo && styles.disabled]}>
                  <Text style={styles.toolBtnText}>↶</Text>
                </Pressable>
                <Pressable
                  disabled={!bridge.canRedo}
                  onPress={() => fabricRef.current?.redo()}
                  style={[styles.toolBtn, !bridge.canRedo && styles.disabled]}>
                  <Text style={styles.toolBtnText}>↷</Text>
                </Pressable>
              </View>

              <View style={styles.zoomGroup}>
                <Pressable
                  onPress={() => fabricRef.current?.setZoom(Math.max(20, bridge.zoom - 10))}
                  style={styles.toolBtn}>
                  <Text style={styles.toolBtnText}>−</Text>
                </Pressable>
                <Text style={styles.zoomText}>{bridge.zoom}%</Text>
                <Pressable
                  onPress={() => fabricRef.current?.setZoom(Math.min(250, bridge.zoom + 10))}
                  style={styles.toolBtn}>
                  <Text style={styles.toolBtnText}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.wideTopBar}>
          <Pressable onPress={leave} hitSlop={10} style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>‹</Text>
          </Pressable>
          <View style={styles.nameInputContainer}>
            <TextInput
              value={name}
              onChangeText={setName}
              style={[
                styles.nameInput,
                Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
              ]}
              placeholder="Untitled Template"
              placeholderTextColor="#9CA3AF"
              maxLength={40}
            />
          </View>
          <View style={styles.sizeBadge}>
            <Text style={styles.sizeBadgeText} numberOfLines={1}>
              {sizeMetaLabel} • {canvasWidth}×{canvasHeight}
            </Text>
          </View>
          <View style={styles.toolBtnGroup}>
            <Pressable
              disabled={!bridge.canUndo}
              onPress={() => fabricRef.current?.undo()}
              style={[styles.toolBtn, !bridge.canUndo && styles.disabled]}>
              <Text style={styles.toolBtnText}>↶</Text>
            </Pressable>
            <Pressable
              disabled={!bridge.canRedo}
              onPress={() => fabricRef.current?.redo()}
              style={[styles.toolBtn, !bridge.canRedo && styles.disabled]}>
              <Text style={styles.toolBtnText}>↷</Text>
            </Pressable>
          </View>
          <View style={styles.zoomGroup}>
            <Pressable
              onPress={() => fabricRef.current?.setZoom(Math.max(20, bridge.zoom - 10))}
              style={styles.toolBtn}>
              <Text style={styles.toolBtnText}>−</Text>
            </Pressable>
            <Text style={styles.zoomText}>{bridge.zoom}%</Text>
            <Pressable
              onPress={() => fabricRef.current?.setZoom(Math.min(250, bridge.zoom + 10))}
              style={styles.toolBtn}>
              <Text style={styles.toolBtnText}>+</Text>
            </Pressable>
          </View>
          <Pressable
            disabled={saving || loading || pendingUploads > 0}
            onPress={() => save(false)}
            style={({ pressed }) => [
              styles.saveBtn,
              (saving || loading || pendingUploads > 0) && styles.disabled,
              pressed && styles.saveBtnPressed,
            ]}>
            {saving ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <View style={styles.saveBtnContent}>
                <Text style={styles.saveText}>Save</Text>
              </View>
            )}
          </Pressable>
        </View>
      )}

      {/* Canvas */}
      <View style={styles.canvasArea}>
        {loading ? (
          <ActivityIndicator color={ORANGE} size="large" />
        ) : (
          <FabricWebView
            ref={fabricRef}
            onReady={onFabricReady}
            onState={setBridge}
            onExported={(payload) => void onExported(payload)}
            onError={(message) => Alert.alert('Editor', message)}
          />
        )}
        {!!bootError && <Text style={styles.bootError}>{bootError}</Text>}
      </View>

      {/* Selection toolbar */}
      {selection.id ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selBar} contentContainerStyle={styles.selBarContent}>
          {isText && (
            <>
              {COLOR_PRESETS.slice(0, 6).map((c) => (
                <Pressable key={c} onPress={() => fabricRef.current?.updateSelected({ fill: c })} style={[styles.swatch, { backgroundColor: c }]} />
              ))}
              <Pressable onPress={() => fabricRef.current?.updateSelected({ fontBold: selection.fontWeight === 'bold' ? false : true })} style={styles.selChip}>
                <Text style={styles.selChipText}>B</Text>
              </Pressable>
              <Pressable onPress={() => fabricRef.current?.updateSelected({ fontItalic: selection.fontStyle === 'italic' ? false : true })} style={styles.selChip}>
                <Text style={[styles.selChipText, { fontStyle: 'italic' }]}>I</Text>
              </Pressable>
              {(['left', 'center', 'right'] as const).map((align) => (
                <Pressable key={align} onPress={() => fabricRef.current?.updateSelected({ textAlign: align })} style={styles.selChip}>
                  <Text style={styles.selChipText}>{align[0].toUpperCase()}</Text>
                </Pressable>
              ))}
              <Pressable onPress={() => fabricRef.current?.updateSelected({ fontSize: Math.max(12, (selection.fontSize || 32) - 2) })} style={styles.selChip}>
                <Text style={styles.selChipText}>A−</Text>
              </Pressable>
              <Pressable onPress={() => fabricRef.current?.updateSelected({ fontSize: Math.min(200, (selection.fontSize || 32) + 2) })} style={styles.selChip}>
                <Text style={styles.selChipText}>A+</Text>
              </Pressable>
            </>
          )}
          {(isShape || isImage) && (
            <>
              {COLOR_PRESETS.slice(0, 6).map((c) => (
                <Pressable
                  key={c}
                  onPress={() => fabricRef.current?.updateSelected(isImage ? { opacity: selection.opacity } : { fill: c })}
                  style={[styles.swatch, { backgroundColor: c }]}
                />
              ))}
              {isShape &&
                COLOR_PRESETS.slice(0, 4).map((c) => (
                  <Pressable key={`s-${c}`} onPress={() => fabricRef.current?.updateSelected({ stroke: c })} style={[styles.swatchOutline, { borderColor: c }]} />
                ))}
            </>
          )}
          {(['none', 'title', 'subtitle', 'background'] as const).map((role) => (
            <Pressable key={role} onPress={() => fabricRef.current?.updateSelected({ role })} style={[styles.selChip, selection.role === role && styles.selChipActive]}>
              <Text style={[styles.selChipText, selection.role === role && styles.selChipTextActive]}>{role}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => fabricRef.current?.bring('forward')} style={styles.selChip}><Text style={styles.selChipText}>↑</Text></Pressable>
          <Pressable onPress={() => fabricRef.current?.bring('backward')} style={styles.selChip}><Text style={styles.selChipText}>↓</Text></Pressable>
          <Pressable onPress={() => fabricRef.current?.deleteLayer(selection.id || undefined)} style={[styles.selChip, styles.dangerChip]}>
            <Text style={[styles.selChipText, { color: '#B91C1C' }]}>Delete</Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {/* Bottom panel */}
      <View style={[styles.panel, { paddingBottom: Math.max(10, insets.bottom) }]}>
        <View style={styles.tabs}>
          {(['DESIGN', 'LAYERS'] as TabKey[]).map((key) => (
            <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabActive]}>
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{key}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'DESIGN' ? (
          <ScrollView style={styles.panelScroll} contentContainerStyle={styles.panelContent}>
            <Text style={styles.sectionTitle}>Upload Media</Text>
            <Pressable
              onPress={() => void pickAndUpload()}
              disabled={pendingUploads > 0 || removingBg}
              style={[styles.uploadBox, (pendingUploads > 0 || removingBg) && styles.disabled]}>
              {pendingUploads > 0 ? (
                <View style={styles.uploadProgressWrap}>
                  <ActivityIndicator color={ORANGE} />
                  <Text style={styles.uploadTitle}>Uploading… {uploadProgress}%</Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
                  </View>
                </View>
              ) : (
                <>
                  <Text style={styles.uploadTitle}>PNG / JPG / SVG</Text>
                  <Text style={styles.uploadHint}>Tap to upload to library</Text>
                </>
              )}
            </Pressable>

            <Text style={styles.sectionTitle}>Typography</Text>
            <View style={styles.row}>
              <Pressable
                style={styles.actionCard}
                onPress={() =>
                  fabricRef.current?.addText({
                    text: 'Heading',
                    fontSize: 64,
                    fontWeight: 'bold',
                    fill: '#111111',
                    name: 'Heading',
                  })
                }>
                <Text style={styles.actionCardTitle}>Add Heading</Text>
              </Pressable>
              <Pressable
                style={styles.actionCard}
                onPress={() =>
                  fabricRef.current?.addText({
                    text: 'Body text',
                    fontSize: 32,
                    fontWeight: 'normal',
                    fill: '#333333',
                    name: 'Body',
                  })
                }>
                <Text style={styles.actionCardTitle}>Add Body</Text>
              </Pressable>
            </View>

            <Text style={styles.sectionTitle}>Shapes</Text>
            <View style={styles.shapeGrid}>
              {SHAPE_KINDS.map((kind) => (
                <Pressable
                  key={kind}
                  onPress={() => setSelectedShape(kind)}
                  style={[styles.shapeChip, selectedShape === kind && styles.shapeChipActive]}>
                  <Text style={[styles.shapeChipText, selectedShape === kind && styles.shapeChipTextActive]}>
                    {kind}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.subLabel}>Fill</Text>
            <View style={styles.swatchRow}>
              {COLOR_PRESETS.map((c) => (
                <Pressable key={`f-${c}`} onPress={() => setFillColor(c)} style={[styles.swatch, { backgroundColor: c }, fillColor === c && styles.swatchSelected]} />
              ))}
            </View>
            <Text style={styles.subLabel}>Outline</Text>
            <View style={styles.swatchRow}>
              {COLOR_PRESETS.map((c) => (
                <Pressable key={`o-${c}`} onPress={() => setStrokeColor(c)} style={[styles.swatchOutline, { borderColor: c }, strokeColor === c && styles.swatchSelected]} />
              ))}
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.subLabel}>Solid fill</Text>
              <Switch value={solidFill} onValueChange={setSolidFill} trackColor={{ true: ORANGE }} />
            </View>
            <Pressable
              style={styles.primaryBtn}
              onPress={() =>
                fabricRef.current?.addShape({
                  kind: selectedShape,
                  fill: fillColor,
                  stroke: strokeColor,
                  strokeWidth: 3,
                  solidFill,
                })
              }>
              <Text style={styles.primaryBtnText}>Add to canvas</Text>
            </Pressable>

            <Text style={styles.sectionTitle}>Project details</Text>
            <Pressable style={styles.selectBox} onPress={() => setShowCategoryPicker(true)}>
              <Text style={styles.selectLabel}>Category</Text>
              <Text style={styles.selectValue}>{category}</Text>
            </Pressable>
            <Text style={styles.subLabel}>Schedule date (YYYY-MM-DD)</Text>
            <TextInput
              value={scheduledDate}
              onChangeText={setScheduledDate}
              placeholder="2026-08-26"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
            />
            <View style={styles.rowBetween}>
              <Text style={styles.subLabel}>Hero section</Text>
              <Switch value={isHeroSection} onValueChange={setIsHeroSection} trackColor={{ true: ORANGE }} />
            </View>

            <View style={[styles.rowBetween, styles.mediaLibraryHeader]}>
              <Text style={styles.sectionTitle}>Media library</Text>
              <Pressable onPress={() => void refreshMedia()}>
                <Text style={styles.link}>Refresh</Text>
              </Pressable>
            </View>
            <View style={styles.mediaGrid}>
              {previewMedia.map((item) => renderMediaCard(item))}
              {media.length === 0 && (
                <Text style={styles.emptyHint}>{mediaError || 'No uploaded media yet.'}</Text>
              )}
            </View>
            {hasMoreMedia && (
              <Pressable onPress={() => setShowMediaLibraryModal(true)} style={styles.seeAllBtn}>
                <Text style={styles.seeAllBtnText}>See all ({media.length})</Text>
              </Pressable>
            )}
            {media.length > 0 && media.length <= MEDIA_PREVIEW_COUNT && (
              <Text style={styles.seeAllHint}>Tap an image to add it to the canvas</Text>
            )}
          </ScrollView>
        ) : (
          <ScrollView style={styles.panelScroll} contentContainerStyle={styles.panelContent}>
            {bridge.layers.map((layer, index) => (
              <Pressable
                key={layer.id}
                onPress={() => fabricRef.current?.selectLayer(layer.id)}
                style={[styles.layerRow, selection.id === layer.id && styles.layerRowActive]}>
                <View style={styles.layerThumbWrap}>
                  {layer.thumb ? (
                    <ExpoImage source={{ uri: layer.thumb }} style={styles.layerThumb} contentFit="cover" />
                  ) : (
                    <Text style={styles.layerThumbFallback}>{layer.type?.[0]?.toUpperCase() || 'L'}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.layerName}>{layer.name}</Text>
                  <Text style={styles.layerMeta}>{layer.type} · {layer.role}</Text>
                </View>
                <Pressable onPress={() => fabricRef.current?.setVisible(layer.id, !layer.visible)} style={styles.layerIcon}>
                  <Text>{layer.visible ? '👁' : '🚫'}</Text>
                </Pressable>
                <Pressable onPress={() => fabricRef.current?.setLocked(layer.id, !layer.locked)} style={styles.layerIcon}>
                  <Text>{layer.locked ? '🔒' : '🔓'}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const ids = bridge.layers.map((l) => l.id);
                    if (index === 0) return;
                    const next = [...ids];
                    const tmp = next[index - 1];
                    next[index - 1] = next[index];
                    next[index] = tmp;
                    fabricRef.current?.reorderLayers(next);
                  }}
                  style={styles.layerIcon}>
                  <Text>↑</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const ids = bridge.layers.map((l) => l.id);
                    if (index >= ids.length - 1) return;
                    const next = [...ids];
                    const tmp = next[index + 1];
                    next[index + 1] = next[index];
                    next[index] = tmp;
                    fabricRef.current?.reorderLayers(next);
                  }}
                  style={styles.layerIcon}>
                  <Text>↓</Text>
                </Pressable>
                <Pressable onPress={() => fabricRef.current?.deleteLayer(layer.id)} style={styles.layerIcon}>
                  <Text style={{ color: '#B91C1C' }}>×</Text>
                </Pressable>
              </Pressable>
            ))}
            {bridge.layers.length === 0 && <Text style={styles.emptyHint}>No layers yet. Add media, text, or shapes.</Text>}
          </ScrollView>
        )}
      </View>

      <Modal visible={showCategoryPicker} transparent animationType="fade" onRequestClose={() => setShowCategoryPicker(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCategoryPicker(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Select category</Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {(categories.length ? categories : [{ name: 'General' }]).map((item) => (
                <Pressable
                  key={item._id || item.name}
                  onPress={() => {
                    setCategory(item.name);
                    setCategoryId(item._id);
                    setShowCategoryPicker(false);
                  }}
                  style={styles.modalRow}>
                  <Text style={styles.modalRowText}>{item.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={showMediaLibraryModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowMediaLibraryModal(false)}>
        <View style={styles.mediaModalBackdrop}>
          <View style={[styles.mediaModalSheet, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
            <View style={styles.mediaModalHeader}>
              <Text style={styles.mediaModalTitle}>Media library</Text>
              <View style={styles.mediaModalHeaderActions}>
                <Pressable onPress={() => void refreshMedia()}>
                  <Text style={styles.link}>Refresh</Text>
                </Pressable>
                <Pressable onPress={() => setShowMediaLibraryModal(false)} style={styles.mediaModalClose}>
                  <Text style={styles.mediaModalCloseText}>Close</Text>
                </Pressable>
              </View>
            </View>
            <Text style={styles.seeAllHint}>Tap an image to add it to the canvas</Text>
            <ScrollView contentContainerStyle={styles.mediaModalGrid} showsVerticalScrollIndicator={false}>
              {media.map((item) => renderMediaCard(item, { closeOnSelect: true }))}
              {media.length === 0 && (
                <Text style={styles.emptyHint}>{mediaError || 'No uploaded media yet.'}</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showDiscardModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDiscardModal(false)}>
        <View style={styles.discardBackdrop}>
          <View style={styles.discardCard}>
            <Text style={styles.discardTitle}>Discard changes?</Text>
            <Text style={styles.discardBody}>
              You have unsaved edits on this template. If you exit now, those changes will be lost.
            </Text>
            {pendingUploads > 0 && (
              <Text style={styles.discardWarn}>
                An image upload is still in progress. Wait for it to finish before saving.
              </Text>
            )}
            <View style={styles.discardActions}>
              <Pressable
                onPress={() => setShowDiscardModal(false)}
                style={styles.discardCancelBtn}>
                <Text style={styles.discardCancelText}>Keep editing</Text>
              </Pressable>
              <Pressable onPress={discardAndExit} style={styles.discardExitBtn}>
                <Text style={styles.discardExitText}>Exit</Text>
              </Pressable>
              <Pressable
                disabled={saving || pendingUploads > 0}
                onPress={() => save(true)}
                style={[
                  styles.discardSaveBtn,
                  (saving || pendingUploads > 0) && styles.disabled,
                ]}>
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.discardSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BgRemovalOverlay progressLabel={bgStatusText} visible={removingBg} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SAND },
  compactHeader: {
    backgroundColor: PANEL,
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD6',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subBarTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wideTopBar: {
    minHeight: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: PANEL,
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD6',
  },
  topBar: {
    minHeight: 52,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PANEL,
    borderBottomWidth: 1,
    borderBottomColor: '#E8DFD6',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  iconBtnText: {
    fontSize: 26,
    color: INK,
    lineHeight: 28,
    marginTop: -2,
  },
  nameInputContainer: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
  },
  nameInput: {
    flex: 1,
    height: 38,
    paddingHorizontal: 10,
    paddingVertical: Platform.OS === 'ios' ? 8 : 0,
    color: INK,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  sizeBadge: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 180,
  },
  sizeBadgeText: {
    color: '#6B7280',
    fontSize: 11,
    fontFamily: 'Poppins_500Medium',
  },
  sizeLabel: { color: '#6B7280', fontSize: 10, maxWidth: 88 },
  toolBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  toolBtnText: { color: INK, fontSize: 15, fontWeight: '700' },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 2,
    paddingVertical: 1,
  },
  zoomText: {
    width: 38,
    textAlign: 'center',
    fontSize: 11,
    color: '#4B5563',
    fontFamily: 'Poppins_600SemiBold',
  },
  saveBtn: {
    minWidth: 70,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  saveBtnPressed: {
    backgroundColor: '#E05E00',
    transform: [{ scale: 0.97 }],
  },
  saveBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 13 },
  disabled: { opacity: 0.45 },
  canvasArea: { flex: 1, backgroundColor: '#E8E0D8' },
  bootError: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 8,
    color: '#B91C1C',
    textAlign: 'center',
    fontSize: 12,
  },
  selBar: { maxHeight: 48, backgroundColor: PANEL, borderTopWidth: 1, borderColor: '#E8DFD6' },
  selBarContent: { paddingHorizontal: 8, alignItems: 'center', gap: 6 },
  selChip: {
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  selChipText: { fontSize: 11, color: INK, fontWeight: '700' },
  selChipTextActive: { color: '#FFF' },
  dangerChip: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#D1D5DB' },
  swatchOutline: { width: 22, height: 22, borderRadius: 11, borderWidth: 3, backgroundColor: '#FFF' },
  swatchSelected: { borderColor: ORANGE, borderWidth: 2 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  panel: {
    height: 300,
    backgroundColor: PANEL,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderColor: '#E8DFD6',
  },
  tabs: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  tab: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
  },
  tabActive: { backgroundColor: ORANGE },
  tabText: { color: '#6B7280', fontFamily: 'Poppins_600SemiBold', fontSize: 12 },
  tabTextActive: { color: '#FFF' },
  panelScroll: { flex: 1 },
  panelContent: { padding: 12, paddingBottom: 28, gap: 8 },
  sectionTitle: { marginTop: 6, color: INK, fontFamily: 'Poppins_700Bold', fontSize: 13 },
  subLabel: { color: '#6B7280', fontSize: 12, marginTop: 4 },
  uploadBox: {
    height: 88,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 16,
  },
  uploadTitle: { color: ORANGE, fontFamily: 'Poppins_700Bold', fontSize: 13 },
  uploadHint: { color: '#9A3412', fontSize: 11, marginTop: 2 },
  uploadProgressWrap: { width: '100%', alignItems: 'center', gap: 8 },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    backgroundColor: '#FED7AA',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: ORANGE,
    borderRadius: 999,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 8 },
  link: { color: ORANGE, fontFamily: 'Poppins_600SemiBold', fontSize: 12 },
  mediaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mediaCard: { width: '31%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: '#EEE' },
  mediaLibraryHeader: { marginTop: 14 },
  seeAllBtn: {
    marginTop: 10,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ORANGE,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seeAllBtnText: {
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
  },
  seeAllHint: {
    marginTop: 8,
    color: '#9CA3AF',
    fontSize: 11,
    textAlign: 'center',
  },
  mediaModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(1,17,30,0.45)',
    justifyContent: 'flex-end',
  },
  mediaModalSheet: {
    maxHeight: '82%',
    backgroundColor: PANEL,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  mediaModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  mediaModalTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    color: INK,
  },
  mediaModalHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  mediaModalClose: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EEE',
  },
  mediaModalCloseText: {
    color: INK,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  mediaModalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    paddingBottom: 20,
  },
  mediaPress: { width: '100%', height: '100%' },
  mediaThumb: { width: '100%', height: '100%' },
  mediaDelete: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaDeleteText: { color: '#FFF', fontSize: 14, lineHeight: 16 },
  actionCard: {
    flex: 1,
    height: 54,
    borderRadius: 10,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardTitle: { color: INK, fontFamily: 'Poppins_600SemiBold', fontSize: 12 },
  shapeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  shapeChip: {
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shapeChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  shapeChipText: { fontSize: 11, color: INK, textTransform: 'capitalize' },
  shapeChipTextActive: { color: '#FFF', fontWeight: '700' },
  primaryBtn: {
    height: 42,
    borderRadius: 10,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 13 },
  selectBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectLabel: { color: '#9CA3AF', fontSize: 11 },
  selectValue: { color: INK, fontFamily: 'Poppins_600SemiBold', fontSize: 13, marginTop: 2 },
  input: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
    paddingHorizontal: 12,
    color: INK,
  },
  layerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#EEE',
    marginBottom: 6,
  },
  layerRowActive: { borderColor: ORANGE, backgroundColor: '#FFF7ED' },
  layerThumbWrap: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  layerThumb: { width: 36, height: 36 },
  layerThumbFallback: { color: '#6B7280', fontWeight: '700' },
  layerName: { color: INK, fontFamily: 'Poppins_600SemiBold', fontSize: 12 },
  layerMeta: { color: '#9CA3AF', fontSize: 10 },
  layerIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  emptyHint: { color: '#9CA3AF', fontSize: 12, marginTop: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 14 },
  modalRow: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E5E7EB' },
  modalRowText: { color: INK, fontSize: 14 },
  discardBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(1,17,30,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  discardCard: {
    backgroundColor: '#FFF',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
  },
  discardTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    color: INK,
  },
  discardBody: {
    marginTop: 8,
    color: '#4B5563',
    fontSize: 14,
    lineHeight: 20,
  },
  discardWarn: {
    marginTop: 10,
    color: '#B45309',
    fontSize: 12,
    lineHeight: 18,
  },
  discardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  discardCancelBtn: {
    flex: 1.2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardCancelText: {
    fontFamily: 'Poppins_600SemiBold',
    color: '#4B5563',
    fontSize: 13,
  },
  discardExitBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardExitText: {
    fontFamily: 'Poppins_700Bold',
    color: '#B91C1C',
    fontSize: 13,
  },
  discardSaveBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: ORANGE,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardSaveText: {
    fontFamily: 'Poppins_700Bold',
    color: '#FFF',
    fontSize: 13,
  },
});
