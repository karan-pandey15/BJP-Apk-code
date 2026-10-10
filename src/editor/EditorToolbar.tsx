import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BgRemovalOverlay } from '@/components/bg-removal-overlay';
import { showAppNotice } from '@/context/ErrorNoticeContext';
import { EDITOR_COLORS, EMOJIS, FONT_OPTIONS, STICKERS, TOOL_COLORS } from '@/editor/constants';
import { parseRemoveBgError, removeBackground } from '@/editor/removeBackground';
import { useEditor } from '@/editor/store';
import type { EditorTool, ImageLayer, TextLayer } from '@/editor/types';

const TOOLS: { id: EditorTool; label: string; icon: string }[] = [
  { id: 'bg', label: 'BG', icon: '▧' },
  { id: 'image', label: 'Image', icon: '▣' },
  { id: 'text', label: 'Text', icon: 'T' },
  { id: 'leader', label: 'Leader', icon: '♙' },
  { id: 'sticker', label: 'Sticker', icon: '☺' },
  { id: 'more', label: 'More', icon: '▦' },
];

type Props = {
  onOpenLeaders: () => void;
};

export function EditorToolbar({ onOpenLeaders }: Props) {
  const {
    tool,
    setTool,
    selected,
    updateLayer,
    addText,
    addSticker,
    addShape,
    addImageFromUri,
    setBackground,
    reorderSelected,
    toggleLock,
    toggleHide,
    deleteSelected,
    duplicateSelected,
    project,
    dispatch,
  } = useEditor();

  const textInputRef = useRef<TextInput>(null);
  const [fontOpen, setFontOpen] = useState(false);
  const [textDraft, setTextDraft] = useState('');
  const [removingBg, setRemovingBg] = useState(false);

  const activeText = useMemo(
    () => selected.find((layer): layer is TextLayer => layer.type === 'text'),
    [selected],
  );
  const activeImage = useMemo(
    () => selected.find((layer): layer is ImageLayer => layer.type === 'image'),
    [selected],
  );

  // Keep local draft in sync when a different text layer is selected
  useEffect(() => {
    setTextDraft(activeText?.text ?? '');
  }, [activeText?.id, activeText?.text]);

  // When a text layer is selected, show the text panel and focus the keyboard for typing.
  // When focus changes away from heading/body text, dismiss the keyboard properly.
  useEffect(() => {
    if (!activeText) {
      Keyboard.dismiss();
      return;
    }
    if (tool !== 'text') setTool('text');
    const timer = setTimeout(() => {
      textInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [activeText?.id, setTool, tool]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      allowsEditing: false,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const mime = (asset.mimeType || '').toLowerCase();
    const name = (asset.fileName || '').toLowerCase();
    const isSvg = mime.includes('svg') || name.endsWith('.svg');

    let uri = asset.uri;
    let width = asset.width || 1080;
    let height = asset.height || 1080;

    if (!isSvg) {
      setRemovingBg(true);
      try {
        const cutout = await removeBackground(asset.uri);
        uri = cutout.uri;
        width = cutout.width ?? width;
        height = cutout.height ?? height;
      } catch (error) {
        const parsed = parseRemoveBgError(error);
        showAppNotice({
          title: parsed.title,
          message: parsed.message,
          tip: parsed.tip,
          fallbackNote: parsed.fallbackNote,
          confirmText: 'Continue with Photo',
        });
      } finally {
        setRemovingBg(false);
      }
    }

    addImageFromUri(uri, width, height);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const selectTool = (next: EditorTool) => {
    void Haptics.selectionAsync();
    setTool(next);
    if (next === 'leader') onOpenLeaders();
    if (next === 'text' && !activeText) {
      addText();
      requestAnimationFrame(() => textInputRef.current?.focus());
    }
    if (next === 'text' && activeText) {
      requestAnimationFrame(() => textInputRef.current?.focus());
    }
  };

  const setTextCase = (mode: TextLayer['textCase']) => {
    if (!activeText) return;
    updateLayer(activeText.id, { textCase: mode });
  };

  const onChangeEditableText = (text: string) => {
    setTextDraft(text);
    if (activeText) {
      updateLayer(activeText.id, { text }, false);
    } else {
      addText(text);
    }
  };

  const showTextPanel = tool === 'text' || !!activeText;

  return (
    <>
      <View style={styles.wrap}>
      <View style={styles.toolRow}>
        {TOOLS.map((item) => (
          <Pressable key={item.id} onPress={() => selectTool(item.id)} style={styles.tool}>
            <View style={[styles.toolBox, tool === item.id && styles.toolActive]}>
              <Text style={styles.toolIcon}>{item.icon}</Text>
            </View>
            <Text style={styles.toolLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.divider} />

      {showTextPanel && (
        <>
          <TextInput
            ref={textInputRef}
            maxLength={200}
            multiline={false}
            onBlur={() => {
              if (activeText) updateLayer(activeText.id, { text: textDraft });
            }}
            onChangeText={onChangeEditableText}
            onFocus={() => {
              if (tool !== 'text') setTool('text');
            }}
            placeholder="Tap here to edit selected text"
            placeholderTextColor="#9CA3AF"
            style={styles.textInput}
            value={textDraft}
          />
          <Text style={styles.sectionHeading}>Colors</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorRow}>
            {TOOL_COLORS.map((color) => (
              <Pressable
                key={color}
                onPress={() => activeText && updateLayer(activeText.id, { color })}
                style={[
                  styles.color,
                  { backgroundColor: color },
                  activeText?.color === color && styles.colorSelected,
                ]}
              />
            ))}
          </ScrollView>
          <Text style={styles.sectionHeading}>Fonts</Text>
          <View style={styles.fontRow}>
            <Pressable onPress={() => setFontOpen((v) => !v)} style={styles.fontSelect}>
              <Text style={styles.fontSelectText}>
                {FONT_OPTIONS.find((f) => f.value === activeText?.fontFamily)?.label ?? 'Poppins'}⌄
              </Text>
            </Pressable>
            <Pressable onPress={() => setTextCase('capitalize')} style={styles.fontButton}>
              <Text style={styles.fontButtonText}>Aa</Text>
            </Pressable>
            <Pressable onPress={() => setTextCase('uppercase')} style={styles.fontButton}>
              <Text style={styles.fontButtonText}>AA</Text>
            </Pressable>
            <Pressable onPress={() => setTextCase('lowercase')} style={styles.fontButton}>
              <Text style={styles.fontButtonText}>aa</Text>
            </Pressable>
          </View>
          {fontOpen && (
            <View style={styles.fontMenu}>
              {FONT_OPTIONS.map((font) => (
                <Pressable
                  key={font.value}
                  onPress={() => {
                    if (activeText) updateLayer(activeText.id, { fontFamily: font.value });
                    setFontOpen(false);
                  }}
                  style={styles.fontMenuItem}>
                  <Text style={{ fontFamily: font.value, fontSize: 14 }}>{font.label}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.actionRow}>
            {(['left', 'center', 'right'] as const).map((align) => (
              <Pressable
                key={align}
                onPress={() => activeText && updateLayer(activeText.id, { align })}
                style={[styles.chip, activeText?.align === align && styles.chipActive]}>
                <Text style={styles.chipText}>{align[0].toUpperCase()}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() =>
                activeText &&
                updateLayer(activeText.id, { fontWeight: activeText.fontWeight === '700' ? '400' : '700' })
              }
              style={[styles.chip, activeText?.fontWeight === '700' && styles.chipActive]}>
              <Text style={styles.chipText}>B</Text>
            </Pressable>
            <Pressable
              onPress={() => activeText && updateLayer(activeText.id, { italic: !activeText.italic })}
              style={[styles.chip, activeText?.italic && styles.chipActive]}>
              <Text style={[styles.chipText, { fontStyle: 'italic' }]}>I</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                activeText && updateLayer(activeText.id, { underline: !activeText.underline })
              }
              style={[styles.chip, activeText?.underline && styles.chipActive]}>
              <Text style={styles.chipText}>U</Text>
            </Pressable>
          </View>
        </>
      )}

      {tool === 'bg' && (
        <>
          <Text style={styles.sectionHeading}>Background Colors</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorRow}>
            {TOOL_COLORS.map((color) => (
              <Pressable
                key={color}
                onPress={() => setBackground(color)}
                style={[
                  styles.color,
                  { backgroundColor: color },
                  project.backgroundColor === color && styles.colorSelected,
                ]}
              />
            ))}
          </ScrollView>
        </>
      )}

      {tool === 'image' && (
        <View style={styles.panel}>
          <Pressable onPress={pickImage} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Add Image</Text>
          </Pressable>
          {activeImage && (
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => updateLayer(activeImage.id, { flipH: !activeImage.flipH })}
                style={styles.chip}>
                <Text style={styles.chipText}>Flip H</Text>
              </Pressable>
              <Pressable
                onPress={() => updateLayer(activeImage.id, { flipV: !activeImage.flipV })}
                style={styles.chip}>
                <Text style={styles.chipText}>Flip V</Text>
              </Pressable>
              <Pressable
                onPress={() => updateLayer(activeImage.id, { keepAspect: !activeImage.keepAspect })}
                style={[styles.chip, activeImage.keepAspect && styles.chipActive]}>
                <Text style={styles.chipText}>Aspect</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  updateLayer(activeImage.id, { rotation: 0, scaleX: 1, scaleY: 1 })
                }
                style={styles.chip}>
                <Text style={styles.chipText}>Reset</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {tool === 'sticker' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stickerRow}>
          {[...STICKERS, ...EMOJIS.slice(0, 8)].map((item, index) => (
            <Pressable
              key={`${item}-${index}`}
              onPress={() => addSticker(item, EMOJIS.includes(item))}
              style={styles.stickerBtn}>
              <Text style={styles.stickerGlyph}>{item}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {tool === 'more' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.moreRow}>
          {(
            [
              ['Rect', () => addShape('rectangle')],
              ['Circle', () => addShape('circle')],
              ['Star', () => addShape('star')],
              ['△', () => addShape('triangle')],
              ['Front', () => reorderSelected('front')],
              ['Back', () => reorderSelected('back')],
              ['Lock', () => toggleLock()],
              ['Hide', () => toggleHide()],
              ['Copy', () => duplicateSelected()],
              ['Del', () => deleteSelected()],
              [
                'Grid',
                () =>
                  dispatch({
                    type: 'REPLACE',
                    project: { ...project, showGrid: !project.showGrid },
                  }),
              ],
            ] as const
          ).map(([label, action]) => (
            <Pressable key={label} onPress={action} style={styles.chip}>
              <Text style={styles.chipText}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {tool === 'leader' && (
        <Text style={styles.hint}>Pick a leader from the gallery — they appear as an editable layer.</Text>
      )}
      </View>
      <BgRemovalOverlay visible={removingBg} />
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    flex: 1,
  },
  toolRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  tool: { alignItems: 'center', width: 48 },
  toolBox: {
    width: 35,
    height: 35,
    borderRadius: 5,
    borderWidth: 0.2,
    borderColor: EDITOR_COLORS.border,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolActive: {
    borderColor: EDITOR_COLORS.orange,
    borderWidth: 1,
  },
  toolIcon: { fontSize: 18, fontWeight: '700', color: '#01111E', fontFamily: 'Inter_700Bold' },
  toolLabel: { marginTop: 5, fontSize: 10, color: '#01111E', fontFamily: 'Inter_700Bold' },
  divider: {
    height: 0.5,
    backgroundColor: EDITOR_COLORS.line,
    marginVertical: 8,
    marginHorizontal: 7,
  },
  textInput: {
    height: 30,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: EDITOR_COLORS.white,
    paddingHorizontal: 8,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    color: '#01111E',
    marginHorizontal: 16,
  },
  sectionHeading: {
    marginTop: 10,
    marginBottom: 6,
    marginHorizontal: 16,
    fontSize: 12,
    fontWeight: '700',
    color: '#01111E',
    fontFamily: 'Inter_700Bold',
  },
  colorRow: { flexGrow: 0, paddingHorizontal: 16 },
  color: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 5,
  },
  colorSelected: {
    borderWidth: 2,
    borderColor: EDITOR_COLORS.orange,
  },
  fontRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  fontSelect: {
    width: 135,
    height: 28,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: EDITOR_COLORS.white,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  fontSelectText: { fontSize: 10, color: '#01111E', fontFamily: 'Inter_700Bold' },
  fontButton: {
    width: 28,
    height: 28,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: EDITOR_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontButtonText: { fontSize: 10, fontWeight: '700', color: '#01111E', fontFamily: 'Inter_700Bold' },
  fontMenu: {
    marginTop: 8,
    marginHorizontal: 16,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: EDITOR_COLORS.white,
    overflow: 'hidden',
  },
  fontMenuItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: EDITOR_COLORS.line,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, paddingHorizontal: 16 },
  chip: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 5,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: EDITOR_COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { borderColor: EDITOR_COLORS.orange, backgroundColor: '#FFF4EB' },
  chipText: { fontSize: 11, fontWeight: '600', color: '#01111E' },
  panel: { gap: 10, paddingHorizontal: 16 },
  primaryBtn: {
    height: 36,
    borderRadius: 5,
    backgroundColor: EDITOR_COLORS.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFF', fontWeight: '700', fontFamily: 'Poppins_700Bold', fontSize: 13 },
  stickerRow: { gap: 8, paddingVertical: 4, paddingHorizontal: 16 },
  stickerBtn: {
    width: 44,
    height: 44,
    borderRadius: 5,
    backgroundColor: EDITOR_COLORS.white,
    borderWidth: 0.5,
    borderColor: EDITOR_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGlyph: { fontSize: 22 },
  moreRow: { gap: 8, paddingVertical: 4, paddingHorizontal: 16 },
  hint: { fontSize: 12, color: '#6B7280', fontFamily: 'Inter_400Regular', paddingHorizontal: 16 },
});
