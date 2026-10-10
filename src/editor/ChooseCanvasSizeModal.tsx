import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  CANVAS_SIZE_PRESETS,
  resolveCanvasSize,
  type CanvasSizeId,
  type CreateTemplateParams,
} from '@/editor/canvas-sizes';

const ORANGE = '#FF6B00';
const SAND = '#F5EFEA';
const INK = '#01111E';

type Props = {
  visible: boolean;
  initialSizeId?: CanvasSizeId;
  onCancel: () => void;
  onStart: (params: CreateTemplateParams) => void;
};

const QUICK_CUSTOM_PRESETS = [
  { label: '1:1 Square', w: 1080, h: 1080 },
  { label: '9:16 Story', w: 1080, h: 1920 },
  { label: '16:9 Banner', w: 1920, h: 1080 },
  { label: '4:5 Portrait', w: 1080, h: 1350 },
  { label: '1200×630 FB', w: 1200, h: 630 },
];

function getRatioInfo(widthNum: number, heightNum: number) {
  if (!widthNum || !heightNum) return { label: 'Custom', ratio: '1:1' };
  const r = widthNum / heightNum;
  if (Math.abs(r - 1) < 0.02) return { label: '1:1 Square', ratio: '1:1' };
  if (Math.abs(r - 9 / 16) < 0.02) return { label: '9:16 Story / Reel', ratio: '9:16' };
  if (Math.abs(r - 16 / 9) < 0.02) return { label: '16:9 Landscape', ratio: '16:9' };
  if (Math.abs(r - 4 / 5) < 0.02) return { label: '4:5 Portrait', ratio: '4:5' };
  if (Math.abs(r - 1200 / 630) < 0.04) return { label: '1.91:1 Feed', ratio: '1.91:1' };
  if (Math.abs(r - 820 / 312) < 0.05) return { label: '2.6:1 Cover', ratio: '2.6:1' };
  if (Math.abs(r - 4 / 1) < 0.05) return { label: '4:1 Banner', ratio: '4:1' };

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(Math.round(widthNum), Math.round(heightNum));
  const simW = Math.round(widthNum / divisor);
  const simH = Math.round(heightNum / divisor);
  if (simW <= 20 && simH <= 20) {
    return { label: `${simW}:${simH} Ratio`, ratio: `${simW}:${simH}` };
  }
  return { label: `${r.toFixed(2)}:1 Ratio`, ratio: `${r.toFixed(2)}:1` };
}

export function ChooseCanvasSizeModal({
  visible,
  initialSizeId = 'post',
  onCancel,
  onStart,
}: Props) {
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>(
    initialSizeId === 'custom' ? 'custom' : 'presets',
  );
  const [selectedId, setSelectedId] = useState<CanvasSizeId>(initialSizeId);
  const [customW, setCustomW] = useState('1080');
  const [customH, setCustomH] = useState('1080');
  const [focusedField, setFocusedField] = useState<'width' | 'height' | null>(null);

  const scrollViewRef = useRef<ScrollView>(null);
  const widthInputRef = useRef<TextInput>(null);
  const heightInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) return;
    const isCustom = initialSizeId === 'custom';
    setActiveTab(isCustom ? 'custom' : 'presets');
    setSelectedId(initialSizeId);

    const preset = CANVAS_SIZE_PRESETS.find((p) => p.id === initialSizeId);
    if (preset) {
      setCustomW(String(preset.width));
      setCustomH(String(preset.height));
    } else {
      setCustomW('1080');
      setCustomH('1080');
    }
    setFocusedField(null);
  }, [initialSizeId, visible]);

  const selectedPreset = useMemo(
    () => CANVAS_SIZE_PRESETS.find((p) => p.id === selectedId),
    [selectedId],
  );

  const numW = Number(customW);
  const numH = Number(customH);
  const isWValid = Number.isFinite(numW) && numW >= 100 && numW <= 4000;
  const isHValid = Number.isFinite(numH) && numH >= 100 && numH <= 4000;
  const isCustomValid = isWValid && isHValid;

  const ratioInfo = useMemo(() => getRatioInfo(numW, numH), [numW, numH]);

  const start = () => {
    if (activeTab === 'custom' || selectedId === 'custom') {
      if (!isCustomValid) return;
      onStart(resolveCanvasSize('custom', numW, numH));
      return;
    }
    onStart(resolveCanvasSize(selectedId));
  };

  const selectPreset = (id: CanvasSizeId) => {
    setSelectedId(id);
    const preset = CANVAS_SIZE_PRESETS.find((p) => p.id === id);
    if (preset) {
      setCustomW(String(preset.width));
      setCustomH(String(preset.height));
    }
  };

  const switchToCustom = () => {
    setActiveTab('custom');
    setSelectedId('custom');
    setTimeout(() => {
      widthInputRef.current?.focus();
    }, 150);
  };

  const onChangeWidth = (text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    setCustomW(clean);
  };

  const onChangeHeight = (text: string) => {
    const clean = text.replace(/[^0-9]/g, '');
    setCustomH(clean);
  };

  const swapDimensions = () => {
    if (!customW && !customH) return;
    const tempW = customW;
    setCustomW(customH || '1080');
    setCustomH(tempW || '1080');
  };

  const clearWidth = () => {
    setCustomW('');
    widthInputRef.current?.focus();
  };

  const clearHeight = () => {
    setCustomH('');
    heightInputRef.current?.focus();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={Keyboard.dismiss} />
        <View style={styles.sheet}>
          <ScrollView
            ref={scrollViewRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheetScrollContent}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.title}>Choose Canvas Size</Text>
                <Text style={styles.subtitle}>Pick a preset or enter custom dimensions.</Text>
              </View>
            </View>

            {/* Segmented Tabs */}
            <View style={styles.tabContainer}>
              <Pressable
                onPress={() => setActiveTab('presets')}
                style={[styles.tabButton, activeTab === 'presets' && styles.tabButtonActive]}>
                <Text style={[styles.tabText, activeTab === 'presets' && styles.tabTextActive]}>
                  Standard Presets
                </Text>
              </Pressable>
              <Pressable
                onPress={switchToCustom}
                style={[styles.tabButton, activeTab === 'custom' && styles.tabButtonActive]}>
                <Text style={[styles.tabText, activeTab === 'custom' && styles.tabTextActive]}>
                  Custom Dimensions
                </Text>
              </Pressable>
            </View>

            {/* PRESETS TAB CONTENT */}
            {activeTab === 'presets' && (
              <View style={styles.tabContent}>
                <View style={styles.grid}>
                  {CANVAS_SIZE_PRESETS.map((preset) => {
                    const active = selectedId === preset.id;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => selectPreset(preset.id)}
                        style={[styles.card, active && styles.cardActive]}>
                        <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
                          <View
                            style={[
                              styles.ratioBox,
                              {
                                aspectRatio: preset.width / preset.height,
                                maxWidth: 36,
                                maxHeight: 28,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.cardLabel} numberOfLines={1}>
                          {preset.label}
                        </Text>
                        <Text style={styles.cardDims}>
                          {preset.width}×{preset.height}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {selectedPreset && (
                  <View style={styles.presetMetaBadge}>
                    <Text style={styles.presetMetaText}>
                      {selectedPreset.name} · {selectedPreset.width}×{selectedPreset.height} px ({selectedPreset.ratio})
                    </Text>
                  </View>
                )}

                <Pressable onPress={switchToCustom} style={styles.customBannerBtn}>
                  <View style={styles.customBannerLeft}>
                    <Text style={styles.customBannerTitle}>Need custom size?</Text>
                    <Text style={styles.customBannerSub}>Enter exact width & height (100–4000 px)</Text>
                  </View>
                  <Text style={styles.customBannerArrow}>Configure →</Text>
                </Pressable>
              </View>
            )}

            {/* CUSTOM DIMENSIONS TAB CONTENT */}
            {activeTab === 'custom' && (
              <View style={styles.tabContent}>
                <Text style={styles.sectionHeader}>Enter Dimensions (100–4000 px)</Text>

                {/* Input Fields Row */}
                <View style={styles.customInputsRow}>
                  {/* Width Box */}
                  <View style={styles.dimField}>
                    <Text style={[styles.dimLabel, focusedField === 'width' && styles.dimLabelFocused]}>
                      Width (px)
                    </Text>
                    <View style={[styles.inputBox, focusedField === 'width' && styles.inputBoxFocused]}>
                      <TextInput
                        ref={widthInputRef}
                        keyboardType="number-pad"
                        value={customW}
                        onChangeText={onChangeWidth}
                        onFocus={() => {
                          setFocusedField('width');
                          setTimeout(() => {
                            scrollViewRef.current?.scrollToEnd({ animated: true });
                          }, 150);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="1080"
                        placeholderTextColor="#9CA3AF"
                        maxLength={4}
                        selectTextOnFocus
                        cursorColor={ORANGE}
                        selectionColor="rgba(255, 107, 0, 0.3)"
                        returnKeyType="next"
                        onSubmitEditing={() => heightInputRef.current?.focus()}
                        style={[
                          styles.dimTextInput,
                          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                        ]}
                      />
                      {customW.length > 0 && focusedField === 'width' && (
                        <Pressable onPress={clearWidth} hitSlop={8} style={styles.clearBtn}>
                          <Text style={styles.clearBtnText}>✕</Text>
                        </Pressable>
                      )}
                      <Text style={styles.unitText}>px</Text>
                    </View>
                  </View>

                  {/* Swap Button */}
                  <View style={styles.swapWrap}>
                    <Pressable
                      onPress={swapDimensions}
                      hitSlop={8}
                      style={({ pressed }) => [styles.swapBtn, pressed && styles.swapBtnPressed]}
                      accessibilityLabel="Swap width and height">
                      <Text style={styles.swapBtnText}>⇄</Text>
                    </Pressable>
                  </View>

                  {/* Height Box */}
                  <View style={styles.dimField}>
                    <Text style={[styles.dimLabel, focusedField === 'height' && styles.dimLabelFocused]}>
                      Height (px)
                    </Text>
                    <View style={[styles.inputBox, focusedField === 'height' && styles.inputBoxFocused]}>
                      <TextInput
                        ref={heightInputRef}
                        keyboardType="number-pad"
                        value={customH}
                        onChangeText={onChangeHeight}
                        onFocus={() => {
                          setFocusedField('height');
                          setTimeout(() => {
                            scrollViewRef.current?.scrollToEnd({ animated: true });
                          }, 150);
                        }}
                        onBlur={() => setFocusedField(null)}
                        placeholder="1080"
                        placeholderTextColor="#9CA3AF"
                        maxLength={4}
                        selectTextOnFocus
                        cursorColor={ORANGE}
                        selectionColor="rgba(255, 107, 0, 0.3)"
                        returnKeyType="done"
                        style={[
                          styles.dimTextInput,
                          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                        ]}
                      />
                      {customH.length > 0 && focusedField === 'height' && (
                        <Pressable onPress={clearHeight} hitSlop={8} style={styles.clearBtn}>
                          <Text style={styles.clearBtnText}>✕</Text>
                        </Pressable>
                      )}
                      <Text style={styles.unitText}>px</Text>
                    </View>
                  </View>
                </View>

                {/* Live Dimension Display Card */}
                <View style={[styles.livePreviewCard, !isCustomValid && styles.livePreviewCardError]}>
                  <View style={styles.livePreviewLeft}>
                    <View style={styles.liveThumbContainer}>
                      <View
                        style={[
                          styles.liveThumbBox,
                          {
                            aspectRatio:
                              isCustomValid && numW > 0 && numH > 0
                                ? Math.max(0.3, Math.min(3.5, numW / numH))
                                : 1,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.liveMeta}>
                      <Text style={styles.liveDimensionText}>
                        {customW || '0'} × {customH || '0'} px
                      </Text>
                      <Text
                        style={[
                          styles.liveRatioText,
                          !isCustomValid && styles.liveRatioTextError,
                        ]}>
                        {isCustomValid
                          ? `Canvas Ratio: ${ratioInfo.label}`
                          : 'Must be between 100 and 4000 px'}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      isCustomValid ? styles.statusPillValid : styles.statusPillError,
                    ]}>
                    <Text
                      style={[
                        styles.statusPillText,
                        isCustomValid ? styles.statusPillTextValid : styles.statusPillTextError,
                      ]}>
                      {isCustomValid ? '✓ Valid' : '⚠️ Invalid'}
                    </Text>
                  </View>
                </View>

                {/* Quick Aspect Ratio Chips */}
                <View style={styles.quickChipsSection}>
                  <Text style={styles.quickChipsTitle}>Quick Popular Sizes:</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickChipsScroll}>
                    {QUICK_CUSTOM_PRESETS.map((p) => {
                      const isCurrent = customW === String(p.w) && customH === String(p.h);
                      return (
                        <Pressable
                          key={p.label}
                          onPress={() => {
                            setCustomW(String(p.w));
                            setCustomH(String(p.h));
                          }}
                          style={[styles.quickChip, isCurrent && styles.quickChipActive]}>
                          <Text
                            style={[
                              styles.quickChipText,
                              isCurrent && styles.quickChipTextActive,
                            ]}>
                            {p.label}
                          </Text>
                          <Text
                            style={[
                              styles.quickChipDim,
                              isCurrent && styles.quickChipDimActive,
                            ]}>
                            {p.w}×{p.h}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            )}

            {/* Footer Action Buttons */}
            <View style={styles.footer}>
              <Pressable onPress={onCancel} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={start}
                disabled={activeTab === 'custom' && !isCustomValid}
                style={[
                  styles.startBtn,
                  activeTab === 'custom' && !isCustomValid && styles.startBtnDisabled,
                ]}>
                <Text style={styles.startText}>Start Designing</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(1, 17, 30, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    width: '100%',
    maxWidth: 440,
    maxHeight: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
    overflow: 'hidden',
  },
  sheetScrollContent: {
    padding: 20,
    paddingBottom: 24,
  },
  headerRow: {
    marginBottom: 14,
  },
  title: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    color: INK,
  },
  subtitle: {
    marginTop: 3,
    color: '#6B7280',
    fontSize: 13,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    color: '#6B7280',
  },
  tabTextActive: {
    color: ORANGE,
  },
  tabContent: {
    marginBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 8,
  },
  card: {
    width: '31%',
    flexGrow: 1,
    minWidth: 96,
    backgroundColor: SAND,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cardActive: {
    borderColor: ORANGE,
    backgroundColor: '#FFF7ED',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFE8D6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  iconWrapActive: {
    backgroundColor: ORANGE,
  },
  ratioBox: {
    width: 28,
    backgroundColor: '#FFF',
    borderWidth: 1.5,
    borderColor: ORANGE,
    borderRadius: 3,
  },
  cardLabel: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    color: INK,
    textAlign: 'center',
  },
  cardDims: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  presetMetaBadge: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  presetMetaText: {
    fontSize: 12,
    color: '#4B5563',
    fontFamily: 'Poppins_500Medium',
  },
  customBannerBtn: {
    marginTop: 12,
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FFD8B2',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customBannerLeft: {
    flex: 1,
  },
  customBannerTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    color: INK,
  },
  customBannerSub: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  customBannerArrow: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
    color: ORANGE,
    marginLeft: 8,
  },
  sectionHeader: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    color: '#4B5563',
    marginBottom: 10,
  },
  customInputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dimField: {
    flex: 1,
  },
  dimLabel: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 6,
  },
  dimLabelFocused: {
    color: ORANGE,
    fontFamily: 'Poppins_600SemiBold',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 52,
  },
  inputBoxFocused: {
    borderColor: ORANGE,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  dimTextInput: {
    flex: 1,
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 18,
    color: INK,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    paddingHorizontal: 0,
    includeFontPadding: false,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  clearBtnText: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: 'bold',
  },
  unitText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#9CA3AF',
  },
  swapWrap: {
    paddingTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFD8B2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapBtnPressed: {
    backgroundColor: '#FFE8D6',
    transform: [{ scale: 0.94 }],
  },
  swapBtnText: {
    fontSize: 18,
    color: ORANGE,
    fontWeight: 'bold',
  },
  livePreviewCard: {
    marginTop: 14,
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FFD8B2',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  livePreviewCardError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  livePreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  liveThumbContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  liveThumbBox: {
    width: 28,
    maxHeight: 28,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: '#FFE8D6',
  },
  liveMeta: {
    flex: 1,
  },
  liveDimensionText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    color: INK,
  },
  liveRatioText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  liveRatioTextError: {
    color: '#DC2626',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusPillValid: {
    backgroundColor: '#DCFCE7',
  },
  statusPillError: {
    backgroundColor: '#FEE2E2',
  },
  statusPillText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
  },
  statusPillTextValid: {
    color: '#16A34A',
  },
  statusPillTextError: {
    color: '#DC2626',
  },
  quickChipsSection: {
    marginTop: 14,
  },
  quickChipsTitle: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 8,
  },
  quickChipsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
  },
  quickChip: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  quickChipActive: {
    backgroundColor: '#FFF7ED',
    borderColor: ORANGE,
  },
  quickChipText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    color: '#4B5563',
  },
  quickChipTextActive: {
    color: ORANGE,
  },
  quickChipDim: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 1,
  },
  quickChipDimActive: {
    color: '#C2410C',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  cancelText: {
    fontFamily: 'Poppins_600SemiBold',
    color: '#4B5563',
    fontSize: 14,
  },
  startBtn: {
    flex: 1.2,
    borderRadius: 14,
    backgroundColor: ORANGE,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  startBtnDisabled: {
    backgroundColor: '#D1D5DB',
    shadowOpacity: 0,
    elevation: 0,
  },
  startText: {
    fontFamily: 'Poppins_700Bold',
    color: '#FFF',
    fontSize: 14,
  },
});
