import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Image,
  ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { DESIGN_W, ScreenFrame, useDesignBottomInset } from '@/components/screen-frame';
import { useLanguage } from '@/i18n/LanguageContext';

const W = DESIGN_W;
const BG = '#FCFBFA';
const ORANGE = '#FF6F00';

/** Dynamic category string from the API (e.g. General, festival, birthday). */
export type TemplateCategory = string;

export type CategorySelection = TemplateCategory | 'All' | 'ai' | 'video';

export type TemplateItem = {
  id: string;
  title: string;
  detail: string;
  category: TemplateCategory;
  image: ImageSourcePropType;
  previewImage?: ImageSourcePropType;
};

export type CategoryCardItem = {
  category: CategorySelection;
  title: string;
  image: ImageSourcePropType;
  kind?: 'image' | 'video';
  count?: number;
};

export const templateItems: TemplateItem[] = [
  {
    id: 'birthday-01',
    title: 'Birthday Post',
    detail: 'Birthday Wishes - 01',
    category: 'birthday',
    image: require('../../assets/images/templates/birthday-1.png'),
    previewImage: require('../../assets/images/templates/preview-birthday.png'),
  },
  {
    id: 'festival-01',
    title: 'Festival Post',
    detail: 'Festival Wishes - 01',
    category: 'festival',
    image: require('../../assets/images/templates/festival-1.png'),
  },
  {
    id: 'scheme-01',
    title: 'Scheme Post',
    detail: 'Government Scheme - 01',
    category: 'Government Scheme',
    image: require('../../assets/images/templates/scheme-1.png'),
  },
  {
    id: 'birthday-02',
    title: 'Birthday Post',
    detail: 'Birthday Wishes - 02',
    category: 'birthday',
    image: require('../../assets/images/templates/birthday-2.png'),
  },
  {
    id: 'festival-02',
    title: 'Festival Post',
    detail: 'Festival Wishes - 02',
    category: 'festival',
    image: require('../../assets/images/templates/festival-2.png'),
  },
  {
    id: 'event-01',
    title: 'Event Post',
    detail: 'Political Event - 01',
    category: 'Invitation',
    image: require('../../assets/images/templates/event-1.png'),
  },
];

export function formatCategoryLabel(category: string) {
  const trimmed = category.trim();
  if (!trimmed) return 'General';
  return trimmed
    .split(/[\s_-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** One representative card per unique API category (first template image). */
export function buildCategoryCards(templates: TemplateItem[]): CategoryCardItem[] {
  const seen = new Map<string, CategoryCardItem>();
  for (const template of templates) {
    const key = template.category || 'General';
    const existing = seen.get(key);
    if (existing) {
      existing.count = (existing.count ?? 1) + 1;
      continue;
    }
    seen.set(key, {
      category: key,
      title: formatCategoryLabel(key),
      image: template.image,
      kind: 'image',
      count: 1,
    });
  }
  return Array.from(seen.values());
}

export function uniqueTemplateCategories(templates: TemplateItem[]): TemplateCategory[] {
  const set = new Set<string>();
  for (const template of templates) {
    if (template.category) set.add(template.category);
  }
  return Array.from(set);
}

function ScreenCanvas({ children }: React.PropsWithChildren) {
  return <ScreenFrame backgroundColor={BG}>{children}</ScreenFrame>;
}

function Header({
  title,
  subtitle,
  onBack,
  menu = false,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  menu?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={[styles.headerBar, subtitle ? styles.headerBarTall : null]}>
      <Pressable
        accessibilityLabel={onBack ? 'Go back' : 'Open menu'}
        hitSlop={10}
        onPress={onBack}
        style={styles.headerButton}>
        <Text style={styles.headerButtonText}>{menu ? '☰' : '‹'}</Text>
      </Pressable>
      <View style={styles.headerTextWrap}>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : <View style={styles.headerRightSpacer} />}
    </View>
  );
}

export function BottomNav({
  active,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
  safeArea = true,
}: {
  active: 'home' | 'templates' | 'create' | 'downloads' | 'profile';
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads?: () => void;
  onProfile?: () => void;
  /** When false, skip design-canvas safe-area padding (use when the host is not ScreenFrame). */
  safeArea?: boolean;
}) {
  const { t } = useLanguage();
  const designInset = useDesignBottomInset();
  const bottomInset = safeArea ? designInset : 0;
  const items = [
    { key: 'home', icon: '⌂', label: t('nav_home', 'Home'), onPress: onHome },
    { key: 'templates', icon: '▣', label: t('nav_templates', 'Templates'), onPress: onTemplates },
    { key: 'downloads', icon: '⇩', label: t('nav_download', 'Downloads'), onPress: onDownloads },
    { key: 'profile', icon: '♙', label: t('nav_profile', 'Profile'), onPress: onProfile },
  ];
  return (
    <View
      style={[styles.bottomBar, { height: 59 + bottomInset, paddingBottom: bottomInset }]}
      pointerEvents="box-none">
      <View style={styles.bottomItems}>
        {items.slice(0, 2).map((item) => (
          <Pressable key={item.key} onPress={item.onPress} style={styles.navItem}>
            <Text style={[styles.navIcon, active === item.key && styles.navActive]}>{item.icon}</Text>
            <Text style={[styles.navLabel, active === item.key && styles.navActive]}>{item.label}</Text>
          </Pressable>
        ))}
        <View style={{ width: 68 }} />
        {items.slice(2).map((item) => (
          <Pressable key={item.key} onPress={item.onPress} style={styles.navItem}>
            <Text style={[styles.navIcon, active === item.key && styles.navActive]}>{item.icon}</Text>
            <Text style={[styles.navLabel, active === item.key && styles.navActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityLabel="Create" onPress={onCreate} style={styles.createNav}>
        <Text style={styles.createPlus}>＋</Text>
      </Pressable>
      <Text style={[styles.createLabel, active === 'create' && styles.navActive]}>{t('nav_create', 'Create')}</Text>
    </View>
  );
}

function CategoryGrid({
  cards,
  onSelect,
}: {
  cards: CategoryCardItem[];
  onSelect: (category: CategorySelection) => void;
}) {
  return (
    <View style={styles.categoryGrid}>
      {cards.map((card) => (
        <Pressable
          accessibilityRole="button"
          key={`${card.category}-${card.title}`}
          onPress={() => onSelect(card.category)}
          style={({ pressed }) => [styles.categoryItem, pressed && styles.pressed]}>
          <View style={styles.categoryImageWrap}>
            <Image source={card.image} style={styles.categoryImage} />
            {card.kind === 'video' && (
              <View style={styles.videoOverlay}>
                <View style={styles.videoPlay}>
                  <Text style={styles.videoPlayIcon}>▶</Text>
                </View>
              </View>
            )}
          </View>
          <Text style={styles.categoryLabel}>{card.title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function CategoriesScreen({
  templates = templateItems,
  onBack,
  onHome,
  onTemplates,
  onDownloads,
  onCreate,
  onProfile,
  onSelect,
}: {
  templates?: TemplateItem[];
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onDownloads: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onSelect: (category: CategorySelection) => void;
}) {
  const cards = useMemo(() => {
    const fromApi = buildCategoryCards(templates);
    const allImage =
      templates[0]?.image ?? require('../../assets/images/home/all-templates.png');
    return [
      ...fromApi,
      {
        category: 'All' as const,
        title: 'All Templates',
        image: allImage,
        kind: 'image' as const,
        count: templates.length,
      },
    ];
  }, [templates]);

  return (
    <ScreenCanvas>
      <Header
        title="Categories"
        onBack={onBack}
      />
      <ScrollView
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryScrollContent}
        showsVerticalScrollIndicator={false}>
        <CategoryGrid cards={cards} onSelect={onSelect} />
      </ScrollView>
      <BottomNav
        active="home"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={onTemplates}
      />
    </ScreenCanvas>
  );
}

export function TemplatesScreen({
  initialCategory,
  templates = templateItems,
  onHome,
  onOpenCategories,
  onDownloads,
  onCreate,
  onProfile,
  onPreview,
}: {
  initialCategory: TemplateCategory | 'All';
  templates?: TemplateItem[];
  onHome: () => void;
  onOpenCategories: () => void;
  onDownloads: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onPreview: (template: TemplateItem) => void;
}) {
  const [category, setCategory] = useState(initialCategory);
  const filters = useMemo<(TemplateCategory | 'All')[]>(
    () => ['All', ...uniqueTemplateCategories(templates)],
    [templates],
  );

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const shown =
    category === 'All'
      ? templates
      : templates.filter((template) => template.category === category);

  return (
    <ScreenCanvas>
      <Header
        title="Templates"
        menu
        onBack={onHome}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}>
        {filters.map((filter) => (
          <Pressable
            key={filter}
            onPress={() => setCategory(filter)}
            style={[styles.filterChip, category === filter && styles.filterChipActive]}>
            <Text style={[styles.filterChipText, category === filter && styles.filterChipTextActive]}>
              {filter === 'All' ? 'All' : formatCategoryLabel(filter)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView
        style={styles.templateScroll}
        contentContainerStyle={styles.templateGrid}
        showsVerticalScrollIndicator={false}>
        {shown.map((template) => (
          <Pressable
            accessibilityRole="button"
            key={template.id}
            onPress={() => onPreview(template)}
            style={({ pressed }) => [styles.templateCard, pressed && styles.pressed]}>
            <Image source={template.image} style={styles.templateImage} />
            <Text numberOfLines={2} style={styles.templateTitle}>
              {template.title}
            </Text>
          </Pressable>
        ))}
        {shown.length === 0 && <Text style={styles.emptyInline}>No templates found.</Text>}
      </ScrollView>
      <BottomNav
        active="templates"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={() => undefined}
      />
    </ScreenCanvas>
  );
}

export function TemplatePreviewScreen({
  template,
  onBack,
  onHome,
  onTemplates,
  onDownloads,
  onCreate,
  onProfile,
  onUseTemplate,
}: {
  template: TemplateItem;
  onBack: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onDownloads: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onUseTemplate: (template: TemplateItem) => void;
}) {
  return (
    <ScreenCanvas>
      <Header title="Templates" subtitle={`Templates / ${template.title}`} menu onBack={onBack} />
      <Image source={template.previewImage ?? template.image} style={styles.previewImage} />
      <View style={styles.previewDivider} />
      <Text style={styles.detailLabel}>Template Details</Text>
      <Text style={styles.detailValue}>{template.detail || template.title}</Text>
      <Text style={styles.categoryDetailLabel}>Category</Text>
      <Text style={styles.categoryDetailValue}>{formatCategoryLabel(template.category)}</Text>
      <Pressable
        onPress={() => onUseTemplate(template)}
        style={({ pressed }) => [styles.useButton, pressed && styles.pressed]}>
        <Text style={styles.useButtonText}>Use This Template</Text>
      </Pressable>
      <BottomNav
        active="templates"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={onTemplates}
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 12,
    height: 48,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  headerBarTall: {
    height: 56,
    alignItems: 'flex-start',
    paddingTop: 6,
  },
  headerButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: {
    color: '#01111E',
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    lineHeight: 28,
  },
  headerTextWrap: {
    flex: 1,
    marginLeft: 4,
    justifyContent: 'center',
  },
  headerTitle: {
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 24,
  },
  headerSubtitle: {
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 14,
    marginTop: 1,
  },
  headerRight: {
    minWidth: 72,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  headerRightSpacer: {
    width: 36,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  headerActionIcon: {
    fontSize: 22,
    lineHeight: 26,
    color: '#01111E',
  },
  headerFilterIcon: {
    transform: [{ rotate: '90deg' }],
    fontSize: 20,
  },
  searchHeader: { position: 'absolute', right: 31, top: 56, fontSize: 30, lineHeight: 34 },
  categoryScroll: { position: 'absolute', left: 0, top: 68, right: 0, bottom: 70 },
  categoryScrollContent: { paddingHorizontal: 30, paddingBottom: 24 },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 18,
  },
  categoryItem: { width: 156, alignItems: 'center' },
  categoryImageWrap: {
    width: 156,
    height: 156,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EEE',
  },
  categoryImage: { width: 156, height: 156, resizeMode: 'cover' },
  categoryLabel: {
    marginTop: 8,
    color: '#01111E',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  videoOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  videoPlay: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlayIcon: { color: '#01111E', fontSize: 16, marginLeft: 2 },
  pressed: { opacity: 0.72 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 59,
    borderTopWidth: 1,
    borderColor: '#E0E0E0',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: BG,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 12,
    zIndex: 100,
  },
  bottomItems: { height: 59, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  navItem: { width: 58, alignItems: 'center', justifyContent: 'center' },
  navIcon: { color: '#000', fontSize: 24, lineHeight: 26 },
  navLabel: { color: '#000', fontFamily: 'Inter_700Bold', fontSize: 8, lineHeight: 12 },
  navActive: { color: '#F58220' },
  createNav: {
    position: 'absolute',
    left: 169,
    top: -16,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FF8D17',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
    zIndex: 101,
  },
  createPlus: { color: '#FFF', fontFamily: 'Inter_400Regular', fontSize: 35, lineHeight: 39 },
  createLabel: {
    position: 'absolute',
    left: 175,
    top: 39,
    width: 38,
    color: '#000',
    fontFamily: 'Inter_700Bold',
    fontSize: 8,
    textAlign: 'center',
  },
  templatesSearch: { position: 'absolute', left: 301, top: 58, fontSize: 29, lineHeight: 32 },
  templatesFilter: {
    position: 'absolute',
    right: 30,
    top: 59,
    fontSize: 25,
    lineHeight: 28,
    transform: [{ rotate: '90deg' }],
  },
  filterScroll: { position: 'absolute', left: 0, top: 64, height: 36 },
  filterRow: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  filterChip: {
    minWidth: 48,
    height: 28,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    borderRadius: 5,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  filterChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  filterChipText: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 14 },
  filterChipTextActive: { color: '#FFF', fontFamily: 'Inter_700Bold' },
  templateScroll: { position: 'absolute', left: 0, top: 108, right: 0, bottom: 70 },
  templateGrid: {
    paddingHorizontal: 30,
    paddingBottom: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 22,
  },
  templateCard: { width: 152, alignItems: 'center' },
  templateImage: { width: 152, height: 152, borderRadius: 10, resizeMode: 'cover' },
  templateTitle: {
    marginTop: 6,
    width: 152,
    color: '#000',
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  emptyInline: {
    width: '100%',
    marginTop: 40,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    textAlign: 'center',
  },
  previewImage: {
    position: 'absolute',
    left: 31,
    top: 76,
    width: 332,
    height: 326,
    borderRadius: 10,
    resizeMode: 'cover',
  },
  previewDivider: {
    position: 'absolute',
    left: 39,
    top: 427,
    width: 314,
    height: 0.5,
    backgroundColor: '#DED8E1',
  },
  detailLabel: {
    position: 'absolute',
    left: 30,
    top: 452,
    color: '#F58220',
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    lineHeight: 18,
  },
  detailValue: {
    position: 'absolute',
    left: 30,
    top: 475,
    right: 30,
    color: '#000',
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  categoryDetailLabel: {
    position: 'absolute',
    left: 30,
    top: 511,
    color: '#F58220',
    fontFamily: 'Inter_700Bold',
    fontSize: 12,
    lineHeight: 18,
  },
  categoryDetailValue: {
    position: 'absolute',
    left: 30,
    top: 534,
    color: '#000',
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  useButton: {
    position: 'absolute',
    left: 39,
    top: 574,
    width: 315,
    height: 40,
    borderRadius: 5,
    backgroundColor: '#F58220',
    alignItems: 'center',
    justifyContent: 'center',
  },
  useButtonText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
});
