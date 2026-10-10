import { useMemo, useState } from 'react';
import {
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenFrame } from '@/components/screen-frame';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  BottomNav,
  formatCategoryLabel,
  uniqueTemplateCategories,
  type TemplateCategory,
  type TemplateItem,
  templateItems,
} from '@/components/template-flow';

const W = 393;
const BG = '#FCFBFA';
const ORANGE = '#FF6F00';

function BrandLogo({ size = 36 }: { size?: number }) {
  return (
    <View style={[styles.brandLogoWrap, { width: size, height: size }]}>
      <Image
        source={require('../../assets/images/pracharpost-icon.png')}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
    </View>
  );
}

export function SearchTemplatesScreen({
  onBack,
  onDownloads,
  onHome,
  onTemplates,
  onCreate,
  onProfile,
  onPreview,
  templates = templateItems,
}: {
  onBack: () => void;
  onDownloads: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onPreview: (template: TemplateItem) => void;
  templates?: TemplateItem[];
}) {
  const { language, setLanguage, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TemplateCategory | 'All'>('All');
  const [languageOpen, setLanguageOpen] = useState(false);

  const typeFilters = useMemo(() => {
    const list = uniqueTemplateCategories(templates);
    return ['All', ...list] as (TemplateCategory | 'All')[];
  }, [templates]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((item) => {
      const matchCategory =
        type === 'All'
          ? true
          : (item.category ?? 'General').toLowerCase() === String(type).toLowerCase();
      const matchText =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q);
      return matchCategory && matchText;
    });
  }, [query, templates, type]);

  const leave = (action: () => void) => {
    Keyboard.dismiss();
    action();
  };

  return (
    <ScreenFrame backgroundColor={BG}>
      <Pressable
        accessibilityLabel="Go back"
        hitSlop={10}
        onPress={() => leave(onBack)}
        style={styles.backButton}>
        <Text style={styles.backGlyph}>‹</Text>
      </Pressable>

      <View style={styles.headerLogo} pointerEvents="none">
        <BrandLogo />
      </View>
      <Text style={styles.headerTitle}>BJP Karyakarta</Text>

      <View style={styles.headerIcons}>
        <Pressable
          accessibilityLabel="Choose language"
          hitSlop={8}
          onPress={() => setLanguageOpen((open) => !open)}
          style={styles.headerIconButton}>
          <Text style={styles.languageIcon}>◎</Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Open downloads"
          hitSlop={8}
          onPress={() => leave(onDownloads)}
          style={styles.headerIconButton}>
          <Text style={styles.downloadIcon}>♧</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>2</Text>
          </View>
        </Pressable>
      </View>

      {languageOpen && (
        <View style={styles.languageMenu}>
          {(['All', 'English', 'Hindi', 'Gujarati', 'Marathi'] as const).map((item, index) => (
            <Pressable
              key={item}
              onPress={() => {
                void setLanguage(item === 'All' ? 'English' : item);
                setLanguageOpen(false);
              }}
              style={styles.languageOption}>
              <Text style={styles.languageText}>
                {item}
              </Text>
              {index < 4 && <View style={styles.languageLine} />}
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.searchBox}>
        <Text style={styles.searchGlyph}>⌕</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          blurOnSubmit
          onChangeText={setQuery}
          onSubmitEditing={() => Keyboard.dismiss()}
          placeholder={t('home_search_placeholder', 'Search Festival, Birthday, Scheme, Leader...')}
          placeholderTextColor="#9CA3AF"
          returnKeyType="search"
          style={styles.searchInput}
          value={query}
        />
        {!!query && (
          <Pressable hitSlop={8} onPress={() => setQuery('')} style={styles.clearBtn}>
            <Text style={styles.clearText}>×</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.sectionLabel}>Template Types</Text>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.typeRow}
        contentContainerStyle={styles.typeRowContent}>
        {typeFilters.map((item) => (
          <Pressable
            key={item}
            onPress={() => setType(item)}
            style={[styles.typeChip, type === item && styles.typeChipActive]}>
            <Text style={[styles.typeChipText, type === item && styles.typeChipTextActive]}>
              {item === 'All' ? 'All' : formatCategoryLabel(item)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.resultLabel}>
        {results.length} template{results.length === 1 ? '' : 's'}
        {query.trim() ? ` for “${query.trim()}”` : ''}
      </Text>

      <ScrollView
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.resultsScroll}
        contentContainerStyle={styles.resultsContent}>
        <View style={styles.grid}>
          {results.map((template) => (
            <Pressable
              key={template.id}
              onPress={() => leave(() => onPreview(template))}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <Image source={template.image} style={styles.cardImage} />
              <Text numberOfLines={1} style={styles.cardTitle}>
                {template.title}
              </Text>
              <Text numberOfLines={1} style={styles.cardDetail}>
                {template.detail}
              </Text>
              <Text style={styles.cardCategory}>{template.category}</Text>
            </Pressable>
          ))}
        </View>
        {results.length === 0 && (
          <Text style={styles.emptyText}>No templates match your search.</Text>
        )}
      </ScrollView>

      <BottomNav
        active="templates"
        onCreate={() => leave(onCreate)}
        onDownloads={() => leave(onDownloads)}
        onHome={() => leave(onHome)}
        onProfile={() => leave(onProfile)}
        onTemplates={() => leave(onTemplates)}
      />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  brandLogoWrap: { alignItems: 'center', justifyContent: 'center' },
  backButton: {
    position: 'absolute',
    left: 8,
    top: 48,
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  backGlyph: { fontSize: 30, lineHeight: 32, color: '#01111E', fontFamily: 'Inter_700Bold' },
  headerLogo: { position: 'absolute', left: 42, top: 48, zIndex: 6 },
  headerTitle: {
    position: 'absolute',
    left: 86,
    top: 55,
    color: '#F58220',
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    zIndex: 6,
  },
  headerIcons: {
    position: 'absolute',
    right: 20,
    top: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 8,
  },
  headerIconButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  languageIcon: { fontSize: 24, lineHeight: 28, color: '#000' },
  downloadIcon: { fontSize: 25, lineHeight: 28, color: '#000' },
  badge: {
    position: 'absolute',
    right: -3,
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 6 },
  languageMenu: {
    position: 'absolute',
    right: 56,
    top: 82,
    width: 110,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    borderRadius: 10,
    backgroundColor: BG,
    zIndex: 20,
    elevation: 8,
  },
  languageOption: { minHeight: 24, justifyContent: 'center' },
  languageText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  languageLine: { height: 0.5, backgroundColor: '#D7D7D7', marginVertical: 1 },
  searchBox: {
    position: 'absolute',
    left: 30,
    top: 108,
    width: 333,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    zIndex: 5,
  },
  searchGlyph: { fontSize: 18, color: '#6B7280' },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#01111E',
    paddingVertical: 0,
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontSize: 14, color: '#6B7280', lineHeight: 16 },
  sectionLabel: {
    position: 'absolute',
    left: 30,
    top: 166,
    fontFamily: 'Poppins_700Bold',
    fontSize: 13,
    color: '#01111E',
  },
  typeRow: { position: 'absolute', left: 0, top: 192, height: 36, zIndex: 4 },
  typeRowContent: { paddingHorizontal: 30, gap: 8, alignItems: 'center' },
  typeChip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  typeChipText: { fontFamily: 'Inter_400Regular', fontSize: 11, color: '#6B7280' },
  typeChipTextActive: { fontFamily: 'Inter_700Bold', color: '#FFFFFF' },
  resultLabel: {
    position: 'absolute',
    left: 30,
    top: 236,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#6B7280',
  },
  resultsScroll: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 258,
    bottom: 70,
    zIndex: 3,
  },
  resultsContent: { paddingHorizontal: 30, paddingBottom: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  card: {
    width: 152,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFEFEF',
    overflow: 'hidden',
    paddingBottom: 10,
  },
  cardImage: { width: 152, height: 150, resizeMode: 'cover' },
  cardTitle: {
    marginTop: 8,
    marginHorizontal: 8,
    fontFamily: 'Poppins_700Bold',
    fontSize: 12,
    color: '#01111E',
  },
  cardDetail: {
    marginTop: 2,
    marginHorizontal: 8,
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    color: '#6B7280',
  },
  cardCategory: {
    marginTop: 6,
    marginHorizontal: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#FFF4EB',
    color: ORANGE,
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B7280',
  },
  pressed: { opacity: 0.85 },
});
