import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  FlatList,
  Image,
  Keyboard,
  type KeyboardEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type ListRenderItemInfo,
} from 'react-native';

import { NEWS_ITEMS, type NewsItem } from '@/components/news-data';
import {
  BottomNav,
  buildCategoryCards,
  type TemplateCategory,
  type TemplateItem,
} from '@/components/template-flow';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNetwork } from '@/context/NetworkContext';
import { useLanguage } from '@/i18n/LanguageContext';
import type { TranslationKey } from '@/i18n/translations';

const W = 393;
const PAGE_HEIGHT = 2520;
const ORANGE = '#FF6F00';
const BRAND_ORANGE = '#F58220';
const BG = '#FCFBFA';
const NEWS_CARD_WIDTH = 333;
const NEWS_GAP = 12;
const TICKER_SEGMENT_WIDTH = 118;

const quickActions = [
  { label: 'Create Post', icon: '✎', color: '#4676FF', bg: '#E7EDFF' },
  { label: 'Birthday Post', icon: '♨', color: '#FF5880', bg: '#FFE5EC' },
  { label: 'Event Post', icon: '▦', color: '#A83EEA', bg: '#F1E3FF' },
  { label: 'Generate AI\nVideo', icon: '▷', color: '#FF8A00', bg: '#FFF0D9' },
  { label: 'Edit\nVideo', icon: '▶', color: '#E23CC4', bg: '#FBE2F7' },
  { label: 'Create Post\nWith AI', icon: '✦', color: '#55565A', bg: '#ECECEE' },
];

const categoriesFallback = [
  {
    label: 'AI Images',
    image: require('../../assets/images/home/political.png'),
    kind: 'image' as const,
  },
  {
    label: 'AI Videos',
    image: require('../../assets/images/home/festival.png'),
    kind: 'video' as const,
  },
  {
    label: 'Political Posts',
    image: require('../../assets/images/home/political.png'),
    kind: 'image' as const,
  },
  {
    label: 'Festival Posts',
    image: require('../../assets/images/home/festival.png'),
    kind: 'image' as const,
  },
  {
    label: 'Scheme Posts',
    image: require('../../assets/images/home/scheme.png'),
    kind: 'image' as const,
  },
  {
    label: 'All Templates',
    image: require('../../assets/images/home/all-templates.png'),
    kind: 'image' as const,
  },
];

const schemes = [
  { label: 'PM Awas Yojna', image: require('../../assets/images/home/pm-awas.png') },
  { label: 'Ayushman Bharat', image: require('../../assets/images/home/ayushman.png') },
  { label: 'PM Kisan', image: require('../../assets/images/home/pm-kisan.png') },
  { label: 'Jal Jeevan Mission', image: require('../../assets/images/home/jal-jeevan.png') },
  { label: 'Ujjwala Yojana', image: require('../../assets/images/home/ujjwala.png') },
  { label: 'Swachh Bharat', image: require('../../assets/images/home/swachh-bharat.png') },
];

const TESTIMONIALS = [
  {
    id: '1',
    name: 'Bhupendra Singh',
    role: 'BJP Karyakarta | Surat, Gujarat',
    quote:
      'This application has completely transformed the way I create social media posts. Earlier, designing festival greetings, birthday wishes, campaign creatives, and government scheme posts used to take a lot of time. With this app, I can create professional-looking posts in just a few minutes.',
  },
  {
    id: '2',
    name: 'Hardik Patel',
    role: 'BJP Karyakarta | Gandhinagar, Gujarat',
    quote:
      'Creating campaign posts used to take hours. Now I pick a template, add my photo and text, and share on WhatsApp in minutes. My team uses this every day for events and festivals.',
  },
  {
    id: '3',
    name: 'Priya Sharma',
    role: 'BJP Karyakarta | Jaipur, Rajasthan',
    quote:
      'The Gujarati and Hindi fonts make our posts look authentic. Leaders, stickers, and HD download quality are excellent. Highly recommended for every karyakarta.',
  },
  {
    id: '4',
    name: 'Ramesh Yadav',
    role: 'BJP Karyakarta | Lucknow, UP',
    quote:
      'From birthday wishes to government scheme posts, everything is ready. Editing is simple even for first-time users. Our karyakartas create posts without any designer help.',
  },
] as const;

const TESTIMONIAL_CARD_WIDTH = 333;
const TESTIMONIAL_GAP = 12;
const TESTIMONIAL_ITEM_WIDTH = TESTIMONIAL_CARD_WIDTH + TESTIMONIAL_GAP;

const benefits = [
  ['◇', 'Easy To Use', 'Simple & Fast'],
  ['♙', 'Professional', 'HD Templates'],
  ['▣', 'Photo Upload', 'Add Your Photo'],
  ['文', 'Language', 'Multiple Language'],
  ['⇩', 'Quick Download', 'High Quality'],
  ['⌯', 'One Click Share', 'All Social Media'],
];

function BrandLogo({ small = false, size: customSize }: { small?: boolean; size?: number }) {
  const size = customSize ?? (small ? 36 : 48);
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

function SectionTitle({
  title,
  top,
  seeAll = true,
  onSeeAll,
}: {
  title: string;
  top: number;
  seeAll?: boolean;
  onSeeAll?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <Text style={[styles.sectionTitle, { top }]}>{title}</Text>
      {seeAll && (
        <Pressable hitSlop={10} onPress={onSeeAll} style={[styles.seeAllButton, { top: top + 1 }]}>
          <Text style={styles.seeAll}>{t('see_all', 'See All')}</Text>
        </Pressable>
      )}
    </>
  );
}

function HomeHeader({
  onSearch,
  onDownloads,
}: {
  onSearch: () => void;
  onDownloads: () => void;
}) {
  const [languageOpen, setLanguageOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, 14);

  return (
    <>
      <View style={[styles.headerBar, { top: topInset }]}>
        <View style={styles.headerBrand}>
          <BrandLogo small />
          <Text style={styles.headerTitle}>BJP Karyakarta</Text>
        </View>
        <View style={styles.headerIcons}>
          <Pressable
            accessibilityLabel="Search templates"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onSearch}
            style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
            <Text style={styles.headerIcon}>⌕</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Choose language"
            accessibilityRole="button"
            accessibilityState={{ expanded: languageOpen }}
            hitSlop={8}
            onPress={() => setLanguageOpen((open) => !open)}
            style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
            <Image
              source={require('../../assets/images/profile/language.png')}
              style={styles.headerAssetIcon}
            />
          </Pressable>
          <Pressable
            accessibilityLabel="Open downloads"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onDownloads}
            style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}>
            <Image
              source={require('../../assets/images/profile/notification.png')}
              style={styles.headerAssetIcon}
            />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>2</Text>
            </View>
          </Pressable>
        </View>
      </View>
      {languageOpen && (
        <View style={[styles.languageMenu, { top: topInset + 52 }]}>
          {(['All', 'English', 'Hindi', 'Gujarati', 'Marathi'] as const).map((item, index) => (
            <Pressable
              key={item}
              onPress={() => {
                void setLanguage(item === 'All' ? 'English' : item);
                setLanguageOpen(false);
              }}
              style={styles.languageOption}>
              <Text style={[styles.languageText, (language === item || (item === 'All' && language === 'English')) && styles.languageTextActive]}>
                {item}
              </Text>
              {index < 4 && <View style={styles.languageLine} />}
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

const HERO_BANNERS = [
  {
    id: '1',
    image: require('../../assets/images/home/banner-1.png'),
    action: 'create' as const,
  },
  {
    id: '2',
    image: require('../../assets/images/home/banner-2.png'),
    action: 'templates' as const,
  },
  {
    id: '3',
    image: require('../../assets/images/home/banner-3.png'),
    action: 'create' as const,
  },
  {
    id: '4',
    image: require('../../assets/images/home/banner-4.png'),
    action: 'templates' as const,
  },
];

const HERO_WIDTH = W;
const HERO_AUTO_MS = 3500;

function Hero({
  onOpenCreate,
  onOpenTemplates,
}: {
  onOpenCreate: () => void;
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
}) {
  const listRef = useRef<FlatList<(typeof HERO_BANNERS)[number]>>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const draggingRef = useRef(false);
  const jumpLockRef = useRef(false);

  // Infinite data: [lastClone, ...real, firstClone]
  const loopData = useRef([
    HERO_BANNERS[HERO_BANNERS.length - 1],
    ...HERO_BANNERS,
    HERO_BANNERS[0],
  ]).current;

  const realIndex = (loopIndex: number) => {
    if (loopIndex <= 0) return HERO_BANNERS.length - 1;
    if (loopIndex >= HERO_BANNERS.length + 1) return 0;
    return loopIndex - 1;
  };

  const goToLoopIndex = useCallback((loopIndex: number, animated: boolean) => {
    listRef.current?.scrollToOffset({
      offset: loopIndex * HERO_WIDTH,
      animated,
    });
  }, []);

  // Start on first real slide (loop index 1)
  useEffect(() => {
    const timer = setTimeout(() => {
      goToLoopIndex(1, false);
      indexRef.current = 1;
      setIndex(0);
    }, 50);
    return () => clearTimeout(timer);
  }, [goToLoopIndex]);

  // Auto-scroll
  useEffect(() => {
    const timer = setInterval(() => {
      if (draggingRef.current || jumpLockRef.current) return;
      const next = indexRef.current + 1;
      goToLoopIndex(next, true);
    }, HERO_AUTO_MS);
    return () => clearInterval(timer);
  }, [goToLoopIndex]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    let loopIndex = Math.round(offsetX / HERO_WIDTH);
    loopIndex = Math.max(0, Math.min(loopIndex, loopData.length - 1));

    // Seamless wrap without user noticing
    if (loopIndex === 0) {
      jumpLockRef.current = true;
      goToLoopIndex(HERO_BANNERS.length, false);
      loopIndex = HERO_BANNERS.length;
      setTimeout(() => {
        jumpLockRef.current = false;
      }, 40);
    } else if (loopIndex === HERO_BANNERS.length + 1) {
      jumpLockRef.current = true;
      goToLoopIndex(1, false);
      loopIndex = 1;
      setTimeout(() => {
        jumpLockRef.current = false;
      }, 40);
    }

    indexRef.current = loopIndex;
    setIndex(realIndex(loopIndex));
  };

  const onBannerPress = (action: 'create' | 'templates') => {
    if (action === 'create') onOpenCreate();
    else onOpenTemplates('All');
  };

  return (
    <>
      <View style={styles.hero}>
        <FlatList
          ref={listRef}
          data={loopData}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          bounces={false}
          keyExtractor={(item, i) => `${item.id}-${i}`}
          getItemLayout={(_, i) => ({
            length: HERO_WIDTH,
            offset: HERO_WIDTH * i,
            index: i,
          })}
          onScrollBeginDrag={() => {
            draggingRef.current = true;
          }}
          onScrollEndDrag={() => {
            draggingRef.current = false;
          }}
          onMomentumScrollEnd={handleScrollEnd}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onBannerPress(item.action)}
              style={styles.heroSlide}>
              <Image
                source={item.image}
                style={styles.heroBannerImage}
                resizeMode="contain"
              />
            </Pressable>
          )}
        />
      </View>
      <View style={styles.dots}>
        {HERO_BANNERS.map((banner, i) => (
          <Pressable
            key={banner.id}
            hitSlop={6}
            onPress={() => {
              const loopIndex = i + 1;
              goToLoopIndex(loopIndex, true);
              indexRef.current = loopIndex;
              setIndex(i);
            }}>
            <Image
              source={
                i === index
                  ? require('../../assets/images/home/lotus-dot-active.png')
                  : require('../../assets/images/home/lotus-dot.png')
              }
              style={styles.lotusDot}
            />
          </Pressable>
        ))}
      </View>
    </>
  );
}

function LatestNews({
  news,
  onOpenNews,
  onSeeAll,
}: {
  news: NewsItem[];
  onOpenNews: (item: NewsItem) => void;
  onSeeAll?: () => void;
}) {
  const listRef = useRef<FlatList<NewsItem>>(null);
  const [index, setIndex] = useState(0);
  const itemWidth = NEWS_CARD_WIDTH + NEWS_GAP;
  const lastIndex = Math.max(0, news.length - 1);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(lastIndex, next));
    listRef.current?.scrollToOffset({ offset: clamped * itemWidth, animated: true });
    setIndex(clamped);
  };

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / itemWidth);
    setIndex(Math.max(0, Math.min(lastIndex, next)));
  };

  const renderItem = ({ item }: ListRenderItemInfo<NewsItem>) => (
    <Pressable
      onPress={() => onOpenNews(item)}
      style={({ pressed }) => [styles.newsCard, pressed && styles.pressed]}>
      <Image source={item.image} style={styles.newsImage} />
      <LinearGradient
        colors={['rgba(196,196,196,0)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.995)']}
        locations={[0.4789, 0.78, 0.9955]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.newsGradient}
      />
      <View style={styles.newsFooter}>
        <View style={styles.newsCopy}>
          <Text numberOfLines={2} style={styles.newsTitle}>
            {item.title}
          </Text>
          <Text style={styles.newsDate}>{item.date}</Text>
        </View>
        <Pressable
          onPress={() => onOpenNews(item)}
          style={({ pressed }) => [styles.viewMoreBtn, pressed && styles.pressed]}>
          <Text style={styles.viewMoreText}>{t('view_more', 'View More >>')}</Text>
        </Pressable>
      </View>
    </Pressable>
  );

  const { t } = useLanguage();

  return (
    <>
      <SectionTitle onSeeAll={onSeeAll} title={t('home_latest_news', 'Latest News & Updates')} top={287} />
      <Pressable
        accessibilityLabel="Previous news"
        disabled={index === 0}
        hitSlop={8}
        onPress={() => goTo(index - 1)}
        style={[styles.newsArrowBtn, styles.newsArrowLeft, index === 0 && styles.arrowDisabled]}>
        <Image source={require('../../assets/images/home/chevron-news.png')} style={styles.newsArrowIcon} />
      </Pressable>
      <Pressable
        accessibilityLabel="Next news"
        disabled={index === lastIndex}
        hitSlop={8}
        onPress={() => goTo(index + 1)}
        style={[
          styles.newsArrowBtn,
          styles.newsArrowRight,
          index === lastIndex && styles.arrowDisabled,
        ]}>
        <Image
          source={require('../../assets/images/home/chevron-news.png')}
          style={[styles.newsArrowIcon, styles.newsArrowIconRight]}
        />
      </Pressable>
      <FlatList
        ref={listRef}
        data={news}
        decelerationRate="fast"
        getItemLayout={(_, i) => ({ length: itemWidth, offset: itemWidth * i, index: i })}
        horizontal
        keyExtractor={(item) => item.id}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        snapToAlignment="start"
        snapToInterval={itemWidth}
        style={styles.newsList}
        contentContainerStyle={styles.newsListContent}
      />
    </>
  );
}

function PartyTicker() {
  const translateX = useRef(new Animated.Value(0)).current;
  const segments = Array.from({ length: 8 }, (_, index) => index);

  useEffect(() => {
    translateX.setValue(0);
    const animation = Animated.loop(
      Animated.timing(translateX, {
        toValue: -TICKER_SEGMENT_WIDTH * 4,
        duration: 12000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [translateX]);

  const renderSegment = (keyPrefix: string) =>
    segments.map((item) => (
      <View key={`${keyPrefix}-${item}`} style={styles.tickerItem}>
        <Image
          source={require('../../assets/images/home/ticker-lotus.png')}
          style={styles.tickerIcon}
        />
        <Text style={styles.tickerLabel}>Bhartiya Janta Party</Text>
      </View>
    ));

  return (
    <View style={styles.ticker}>
      <LinearGradient
        colors={['#FF8D28', '#ECA90A']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View style={[styles.tickerTrack, { transform: [{ translateX }] }]}>
        {renderSegment('a')}
        {renderSegment('b')}
      </Animated.View>
    </View>
  );
}

function SearchAndFilters({
  onOpenSearch,
  onOpenTemplates,
}: {
  onOpenSearch: () => void;
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
}) {
  const { t } = useLanguage();
  const filters: { labelKey: TranslationKey; defaultLabel: string; category: TemplateCategory | 'All' }[] = [
    { labelKey: 'all', defaultLabel: 'All', category: 'All' },
    { labelKey: 'birthday', defaultLabel: 'Birthday', category: 'birthday' },
    { labelKey: 'festival', defaultLabel: 'Festival', category: 'festival' },
    { labelKey: 'general', defaultLabel: 'General', category: 'General' },
    { labelKey: 'scheme', defaultLabel: 'Scheme', category: 'Government Scheme' },
    { labelKey: 'invitation', defaultLabel: 'Invitation', category: 'Invitation' },
  ];
  return (
    <>
      <Pressable onPress={onOpenSearch} style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>
        <Text style={styles.searchPlaceholder}>{t('home_search_placeholder', 'Search Festival, Birthday, Scheme, Leader..')}</Text>
      </Pressable>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroll}
        contentContainerStyle={styles.chips}>
        {filters.map((filter, index) => (
          <Pressable
            key={filter.category}
            onPress={() => onOpenTemplates(filter.category)}
            style={[styles.chip, index === 0 && styles.activeChip]}>
            <Text style={[styles.chipText, index === 0 && styles.activeChipText]}>{t(filter.labelKey, filter.defaultLabel)}</Text>
          </Pressable>
        ))}
        <Text style={styles.chevron}>›</Text>
      </ScrollView>
    </>
  );
}

function QuickActions({
  onOpenCategories,
  onOpenCreate,
  onOpenAIPoster,
  onOpenAIVideo,
  onOpenVideoEditing,
  onOpenTemplates,
}: {
  onOpenCategories: () => void;
  onOpenCreate: () => void;
  onOpenAIPoster: () => void;
  onOpenAIVideo: () => void;
  onOpenVideoEditing: () => void;
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
}) {
  const { t } = useLanguage();
  const quickActionsList: { labelKey: TranslationKey; defaultLabel: string; icon: string; color: string; bg: string; rawLabel: string }[] = [
    { labelKey: 'create_post', defaultLabel: 'Create Post', icon: '✎', color: '#4676FF', bg: '#E7EDFF', rawLabel: 'Create Post' },
    { labelKey: 'birthday_post', defaultLabel: 'Birthday Post', icon: '♨', color: '#FF5880', bg: '#FFE5EC', rawLabel: 'Birthday Post' },
    { labelKey: 'event_post', defaultLabel: 'Event Post', icon: '▦', color: '#A83EEA', bg: '#F1E3FF', rawLabel: 'Event Post' },
    { labelKey: 'generate_ai_video', defaultLabel: 'Generate AI\nVideo', icon: '▷', color: '#FF8A00', bg: '#FFF0D9', rawLabel: 'Generate AI\nVideo' },
    { labelKey: 'edit_video', defaultLabel: 'Edit\nVideo', icon: '▶', color: '#E23CC4', bg: '#FBE2F7', rawLabel: 'Edit\nVideo' },
    { labelKey: 'create_post_with_ai', defaultLabel: 'Create Post\nWith AI', icon: '✦', color: '#55565A', bg: '#ECECEE', rawLabel: 'Create Post\nWith AI' },
  ];

  const actionCategory = (label: string): TemplateCategory | 'All' => {
    if (label.includes('Festival')) return 'festival';
    if (label.includes('Event')) return 'Invitation';
    if (label.includes('Birthday')) return 'birthday';
    return 'All';
  };

  return (
    <>
      <SectionTitle onSeeAll={onOpenCategories} title={t('quick_actions', 'Quick Actions')} top={639} />
      <View style={styles.quickGrid}>
        {quickActionsList.map((action) => (
          <Pressable
            key={action.rawLabel}
            onPress={() => {
              if (action.rawLabel === 'Create Post') {
                onOpenCreate();
              } else if (action.rawLabel === 'Create Post\nWith AI') {
                onOpenAIPoster();
              } else if (action.rawLabel === 'Generate AI\nVideo') {
                onOpenAIVideo();
              } else if (action.rawLabel === 'Edit\nVideo') {
                onOpenVideoEditing();
              } else {
                onOpenTemplates(actionCategory(action.rawLabel));
              }
            }}
            style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}>
            <View style={[styles.quickCircle, { backgroundColor: action.bg }]}>
              <Text style={[styles.quickIcon, { color: action.color }]}>{action.icon}</Text>
            </View>
            <Text style={styles.quickLabel}>{t(action.labelKey, action.defaultLabel)}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Categories({
  templates,
  onOpenCategories,
  onOpenTemplates,
}: {
  templates: TemplateItem[];
  onOpenCategories: () => void;
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
}) {
  const { t } = useLanguage();
  const getCategoryLabel = (label: string) => {
    switch (label) {
      case 'AI Images':
        return t('ai_images', 'AI Images');
      case 'AI Videos':
        return t('ai_videos', 'AI Videos');
      case 'Political Posts':
        return t('political_posts', 'Political Posts');
      case 'Festival Posts':
        return t('festival_posts', 'Festival Posts');
      case 'Scheme Posts':
        return t('scheme_posts', 'Scheme Posts');
      case 'All Templates':
        return t('all_templates', 'All Templates');
      default:
        return label;
    }
  };

  const cards =
    templates.length > 0
      ? [
          ...buildCategoryCards(templates).slice(0, 5),
          {
            category: 'All' as const,
            title: t('all_templates', 'All Templates'),
            image: templates[0]?.image ?? require('../../assets/images/home/all-templates.png'),
            kind: 'image' as const,
          },
        ]
      : categoriesFallback.map((item) => ({
          category: (item.label === 'All Templates' ? 'All' : item.label) as TemplateCategory | 'All',
          title: getCategoryLabel(item.label),
          image: item.image,
          kind: item.kind,
        }));

  return (
    <>
      <SectionTitle onSeeAll={onOpenCategories} title={t('categories', 'Categories')} top={899} />
      <View style={styles.categoryGrid}>
        {cards.map((category) => (
          <Pressable
            key={`${category.category}-${category.title}`}
            onPress={() => {
              if (category.title === 'AI Videos' || category.title === t('ai_videos', 'AI Videos')) {
                onOpenTemplates('video' as TemplateCategory | 'All');
                return;
              }
              onOpenTemplates(category.category === 'All' ? 'All' : (category.category as TemplateCategory));
            }}
            style={({ pressed }) => [styles.categoryItem, pressed && styles.pressed]}>
            <View style={styles.categoryImageWrap}>
              <Image source={category.image} style={styles.categoryImage} />
              {category.kind === 'video' && (
                <View style={styles.videoOverlay}>
                  <View style={styles.videoPlay}>
                    <Text style={styles.videoPlayIcon}>▶</Text>
                  </View>
                </View>
              )}
            </View>
            <Text style={styles.categoryLabel}>{category.title}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function GovernmentSchemes({
  onOpenTemplates,
}: {
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      <SectionTitle title={t('government_schemes', 'Government Schemes')} top={1509} />
      <View style={styles.schemeGrid}>
        {schemes.map((scheme) => (
          <Pressable
            key={scheme.label}
            onPress={() => onOpenTemplates('Government Scheme')}
            style={({ pressed }) => [styles.schemeItem, pressed && styles.pressed]}>
            <View style={styles.schemeLogoBox}>
              <Image source={scheme.image} style={styles.schemeLogo} resizeMode="contain" />
            </View>
            <Text style={styles.schemeLabel}>{scheme.label}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function WhyChoose() {
  const { t } = useLanguage();
  const benefitsList = [
    ['◇', t('easy_to_use', 'Easy To Use'), t('simple_fast', 'Simple & Fast')],
    ['♙', t('professional', 'Professional'), t('hd_templates', 'HD Templates')],
    ['▣', t('photo_upload', 'Photo Upload'), t('add_your_photo', 'Add Your Photo')],
    ['文', t('setting_language', 'Language'), t('multiple_language', 'Multiple Language')],
    ['⇩', t('quick_download', 'Quick Download'), t('high_quality', 'High Quality')],
    ['⌯', t('one_click_share', 'One Click Share'), t('all_social_media', 'All Social Media')],
  ];

  return (
    <>
      <SectionTitle title={t('why_choose_title', 'Why Choose Our App')} top={1768} seeAll={false} />
      <View style={styles.benefitRow}>
        {benefitsList.map(([icon, title, subtitle]) => (
          <View key={title} style={styles.benefitCard}>
            <Text style={styles.benefitIcon}>{icon}</Text>
            <Text style={styles.benefitTitle}>{title}</Text>
            <Text style={styles.benefitSubtitle}>{subtitle}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

function Statistics() {
  const { t } = useLanguage();
  const data = [
    ['1000+', t('stat_templates', 'Templates')],
    ['50K+', t('stat_happy_users', 'Happy Users')],
    ['500+', t('stat_daily_posts', 'Daily Posts')],
    ['100+', t('stat_festivals_covered', 'Festivals Covered')],
  ];
  return (
    <LinearGradient colors={['#FF8D28', '#ECA90A']} style={styles.statistics}>
      {data.map(([value, label]) => (
        <View key={label} style={styles.stat}>
          <Text style={styles.statValue}>{value}</Text>
          <Text style={styles.statLabel}>{label}</Text>
        </View>
      ))}
    </LinearGradient>
  );
}

function AppFeatures() {
  return (
    <View style={styles.featuresBanner}>
      <Image
        source={require('../../assets/images/home/app-features-banner.png')}
        style={styles.featuresBannerImage}
        resizeMode="cover"
      />
    </View>
  );
}

const TESTIMONIAL_AUTO_MS = 4500;
const TESTIMONIAL_AVATAR = 53;
const TESTIMONIAL_CARD_HEIGHT = 117;

function Testimonial() {
  const { t } = useLanguage();
  const listRef = useRef<FlatList<(typeof TESTIMONIALS)[number]>>(null);
  const [index, setIndex] = useState(0);
  const indexRef = useRef(1);
  const draggingRef = useRef(false);
  const jumpLockRef = useRef(false);
  const itemWidth = TESTIMONIAL_ITEM_WIDTH;

  const loopData = useRef([
    TESTIMONIALS[TESTIMONIALS.length - 1],
    ...TESTIMONIALS,
    TESTIMONIALS[0],
  ]).current;

  const realIndex = (loopIndex: number) => {
    if (loopIndex <= 0) return TESTIMONIALS.length - 1;
    if (loopIndex >= TESTIMONIALS.length + 1) return 0;
    return loopIndex - 1;
  };

  const goToLoopIndex = useCallback(
    (loopIndex: number, animated: boolean) => {
      listRef.current?.scrollToOffset({ offset: loopIndex * itemWidth, animated });
    },
    [itemWidth],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      goToLoopIndex(1, false);
      indexRef.current = 1;
      setIndex(0);
    }, 50);
    return () => clearTimeout(timer);
  }, [goToLoopIndex]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (draggingRef.current || jumpLockRef.current) return;
      goToLoopIndex(indexRef.current + 1, true);
    }, TESTIMONIAL_AUTO_MS);
    return () => clearTimeout(timer);
  }, [goToLoopIndex]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    let loopIndex = Math.round(event.nativeEvent.contentOffset.x / itemWidth);
    if (loopIndex <= 0) {
      jumpLockRef.current = true;
      goToLoopIndex(TESTIMONIALS.length, false);
      loopIndex = TESTIMONIALS.length;
      requestAnimationFrame(() => {
        jumpLockRef.current = false;
      });
    } else if (loopIndex >= TESTIMONIALS.length + 1) {
      jumpLockRef.current = true;
      goToLoopIndex(1, false);
      loopIndex = 1;
      requestAnimationFrame(() => {
        jumpLockRef.current = false;
      });
    }
    indexRef.current = loopIndex;
    setIndex(realIndex(loopIndex));
  };

  const goToReal = (nextReal: number) => {
    const clamped = Math.max(0, Math.min(TESTIMONIALS.length - 1, nextReal));
    const loopIndex = clamped + 1;
    indexRef.current = loopIndex;
    setIndex(clamped);
    goToLoopIndex(loopIndex, true);
  };

  const renderItem = ({ item }: ListRenderItemInfo<(typeof TESTIMONIALS)[number]>) => (
    <View style={styles.testimonialSlide}>
      <View style={styles.testimonialAvatar}>
        <View style={styles.testimonialAvatarOuter} />
        <LinearGradient
          colors={['#FF8D28', '#ECA90A']}
          end={{ x: 1, y: 0 }}
          start={{ x: 0, y: 0 }}
          style={styles.testimonialAvatarInner}>
          <View style={styles.testimonialAvatarHead} />
          <View style={styles.testimonialAvatarBody} />
        </LinearGradient>
      </View>

      <View style={styles.testimonialCard}>
        <Image
          source={require('../../assets/images/home/testimonial-card.png')}
          style={styles.testimonialCardBg}
          resizeMode="stretch"
        />
        <Text style={styles.testimonialName}>{item.name}</Text>
        <Text style={styles.testimonialRole}>{item.role}</Text>
        <View style={styles.starsRow}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Text key={i} style={styles.starGlyph}>
              ★
            </Text>
          ))}
        </View>
        <Text numberOfLines={5} style={styles.quote}>
          “{item.quote}”
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.testimonialSection}>
      <Text style={styles.testimonialHeading}>{t('testimonials', 'Testimonials')}</Text>

      <Pressable
        accessibilityLabel="Previous testimonial"
        hitSlop={8}
        onPress={() => goToReal(index - 1 < 0 ? TESTIMONIALS.length - 1 : index - 1)}
        style={[styles.testimonialArrowBtn, styles.testimonialArrowLeft]}>
        <Text style={styles.testimonialArrowGlyph}>‹</Text>
      </Pressable>

      <Pressable
        accessibilityLabel="Next testimonial"
        hitSlop={8}
        onPress={() => goToReal((index + 1) % TESTIMONIALS.length)}
        style={[styles.testimonialArrowBtn, styles.testimonialArrowRight]}>
        <Text style={styles.testimonialArrowGlyph}>›</Text>
      </Pressable>

      <FlatList
        ref={listRef}
        data={loopData}
        decelerationRate="fast"
        getItemLayout={(_, i) => ({
          length: itemWidth,
          offset: itemWidth * i,
          index: i,
        })}
        horizontal
        keyExtractor={(item, i) => `${item.id}-${i}`}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollBeginDrag={() => {
          draggingRef.current = true;
        }}
        onScrollEndDrag={() => {
          draggingRef.current = false;
        }}
        pagingEnabled={false}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        snapToInterval={itemWidth}
        snapToAlignment="start"
        style={styles.testimonialList}
        contentContainerStyle={styles.testimonialListContent}
      />

      <View style={styles.testimonialDots}>
        {TESTIMONIALS.map((item, i) => (
          <Pressable
            key={item.id}
            hitSlop={6}
            onPress={() => goToReal(i)}
            style={[styles.testimonialDot, i === index && styles.testimonialDotActive]}
          />
        ))}
      </View>
    </View>
  );
}

function Newsletter({
  onFocusInput,
  onBlurInput,
}: {
  onFocusInput?: () => void;
  onBlurInput?: () => void;
}) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  const handleSubscribe = () => {
    const trimmed = email.trim();
    if (!trimmed) {
      Alert.alert(
        t('error', 'Error'),
        'Please enter your email address to subscribe.',
      );
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      Alert.alert(
        t('error', 'Error'),
        'Please enter a valid email address.',
      );
      return;
    }
    Keyboard.dismiss();
    setIsSubscribed(true);
    Alert.alert(
      t('success', 'Success'),
      'Thank you for subscribing to BJP Karyakarta newsletter! You will receive weekly templates and updates directly in your inbox.',
    );
    setEmail('');
  };

  return (
    <View style={styles.newsletter}>
      <View pointerEvents="none" style={styles.newsletterSpots}>
        <View style={styles.newsletterSpotOrange} />
        <View style={styles.newsletterSpotYellow} />
      </View>
      <Image
        source={require('../../assets/images/home/mailbox.png')}
        style={styles.mailbox}
      />
      <Text style={styles.newsletterHeading}>
        {t('newsletter_heading', 'Stay updated with Latest Templates & Campaigns')}
      </Text>
      <Text style={styles.newsletterText}>
        {t(
          'newsletter_text',
          'Subscribe to our newsletter and get new templates, festival designs, and important updates directly in your inbox.',
        )}
      </Text>
      <View style={styles.emailBox}>
        <Text style={styles.emailIcon}>✉</Text>
        <TextInput
          accessibilityLabel="Email address"
          value={email}
          onChangeText={setEmail}
          onFocus={onFocusInput}
          onBlur={onBlurInput}
          placeholder="Enter your email address"
          placeholderTextColor="#9CA3AF"
          style={styles.emailInput}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleSubscribe}
        />
        <Pressable
          accessibilityRole="button"
          onPress={handleSubscribe}
          style={({ pressed }) => [
            styles.subscribeButton,
            pressed && styles.subscribeButtonPressed,
          ]}>
          <Text style={styles.subscribeText}>
            {isSubscribed ? '✓ Subscribed' : t('subscribe_now', '➤ Subscribe Now')}
          </Text>
        </Pressable>
      </View>
      <Text style={styles.newsletterChecks}>
        {t('newsletter_checks', '✓ New Templates Weekly     ✓ Festival Updates     ✓ Campaign Alerts')}
      </Text>
      <Image
        source={require('../../assets/images/home/lotus-watermark.png')}
        style={styles.newsletterLotusRight}
      />
      <Image
        source={require('../../assets/images/home/lotus-watermark.png')}
        style={styles.newsletterLotusLeft}
      />
    </View>
  );
}

export function HomeScreen({
  news = NEWS_ITEMS,
  templates = [],
  onRefresh,
  refreshing,
  onOpenCategories,
  onOpenCreate,
  onOpenAIPoster,
  onOpenAIVideo,
  onOpenVideoEditing,
  onOpenTemplates,
  onOpenSearch,
  onOpenDownloads,
  onOpenNews,
  onOpenNewsList,
  onOpenProfile,
}: {
  news?: NewsItem[];
  templates?: TemplateItem[];
  onRefresh?: () => Promise<void> | void;
  refreshing?: boolean;
  onOpenCategories: () => void;
  onOpenCreate: () => void;
  onOpenAIPoster: () => void;
  onOpenAIVideo: () => void;
  onOpenVideoEditing: () => void;
  onOpenTemplates: (category: TemplateCategory | 'All') => void;
  onOpenSearch: () => void;
  onOpenDownloads: () => void;
  onOpenNews: (item: NewsItem) => void;
  onOpenNewsList?: () => void;
  onOpenProfile: () => void;
}) {
  const { width } = useWindowDimensions();
  const scale = width <= 600 ? width / W : 1;
  const insets = useSafeAreaInsets();
  const navScreenHeight = 59 + insets.bottom;
  const { isChecking, checkConnection } = useNetwork();

  const scrollViewRef = useRef<ScrollView>(null);
  const emailInputFocusedRef = useRef(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e: KeyboardEvent) => {
      const height = e.endCoordinates.height;
      setKeyboardHeight(height);
      setKeyboardVisible(true);
      if (emailInputFocusedRef.current) {
        setTimeout(() => {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        }, 120);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      setKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleFocusNewsletter = useCallback(() => {
    emailInputFocusedRef.current = true;
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 120);
  }, []);

  const handleBlurNewsletter = useCallback(() => {
    emailInputFocusedRef.current = false;
  }, []);

  const handleRefresh = async () => {
    await checkConnection();
    if (onRefresh) {
      await onRefresh();
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.root}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: keyboardVisible
              ? keyboardHeight + 80
              : navScreenHeight + 8,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={Boolean(refreshing || isChecking)}
            onRefresh={handleRefresh}
            colors={['#F58220']}
            tintColor="#F58220"
          />
        }>
        <View style={{ width: W * scale, height: PAGE_HEIGHT * scale }}>
          <View style={[styles.page, { top: 0, transform: [{ scale }], transformOrigin: 'top left' }]}>
            <HomeHeader onDownloads={onOpenDownloads} onSearch={onOpenSearch} />
            <Hero onOpenCreate={onOpenCreate} onOpenTemplates={onOpenTemplates} />
            <LatestNews
              news={news}
              onOpenNews={onOpenNews}
              onSeeAll={() => {
                if (onOpenNewsList) onOpenNewsList();
                else if (news[0]) onOpenNews(news[0]);
              }}
            />
            <PartyTicker />
            <SearchAndFilters onOpenSearch={onOpenSearch} onOpenTemplates={onOpenTemplates} />
            <QuickActions
              onOpenAIPoster={onOpenAIPoster}
              onOpenAIVideo={onOpenAIVideo}
              onOpenCategories={onOpenCategories}
              onOpenCreate={onOpenCreate}
              onOpenVideoEditing={onOpenVideoEditing}
              onOpenTemplates={onOpenTemplates}
            />
            <Categories
              templates={templates}
              onOpenCategories={onOpenCategories}
              onOpenTemplates={onOpenTemplates}
            />
            <GovernmentSchemes onOpenTemplates={onOpenTemplates} />
            <WhyChoose />
            <Statistics />
            <AppFeatures />
            <Testimonial />
            <Newsletter
              onFocusInput={handleFocusNewsletter}
              onBlurInput={handleBlurNewsletter}
            />
          </View>
        </View>
      </ScrollView>

      {!keyboardVisible && (
        <View
          pointerEvents="box-none"
          style={[styles.bottomNavHost, { height: navScreenHeight, paddingBottom: insets.bottom }]}>
          <View style={styles.bottomNavInner}>
            <BottomNav
              active="home"
              safeArea={false}
              onCreate={onOpenCreate}
              onDownloads={onOpenDownloads}
              onHome={() => undefined}
              onProfile={onOpenProfile}
              onTemplates={() => onOpenTemplates('All')}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  scrollContent: { alignItems: 'center' },
  page: { width: W, height: PAGE_HEIGHT, backgroundColor: BG, position: 'relative', overflow: 'hidden' },
  statusBar: { position: 'absolute', top: 17, left: 16, right: 17, flexDirection: 'row', justifyContent: 'space-between', zIndex: 5 },
  statusTime: { fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12 },
  statusIcons: { width: 42, height: 9.062 },
  brandLogoWrap: { alignItems: 'center', justifyContent: 'center' },
  headerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 28,
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 6,
  },
  headerBrand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    paddingRight: 8,
  },
  headerTitle: {
    color: '#F58220',
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 22,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: {
    fontSize: 20,
    lineHeight: 22,
    color: '#01111E',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  headerAssetIcon: { width: 20, height: 20, resizeMode: 'contain' },
  badge: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 8, lineHeight: 10 },
  languageMenu: {
    position: 'absolute',
    right: 54,
    top: 82,
    width: 83,
    paddingHorizontal: 7,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    borderRadius: 8,
    backgroundColor: '#FFF',
    zIndex: 20,
    elevation: 8,
  },
  languageOption: { minHeight: 24, justifyContent: 'center' },
  languageText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, color: '#01111E' },
  languageTextActive: { fontFamily: 'Inter_700Bold', color: ORANGE },
  languageLine: { height: 0.5, backgroundColor: '#D7D7D7', marginVertical: 1 },
  hero: {
    position: 'absolute',
    left: 0,
    top: 88,
    width: 393,
    height: 154,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFF4EB',
  },
  heroSlide: {
    width: HERO_WIDTH,
    height: 154,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF4EB',
    overflow: 'hidden',
  },
  heroBannerImage: {
    width: '100%',
    height: '100%',
  },
  dots: { position: 'absolute', left: 170, top: 262, flexDirection: 'row', alignItems: 'center', gap: 5 },
  lotusDot: { width: 10, height: 10, resizeMode: 'contain' },
  newsList: {
    position: 'absolute',
    left: 0,
    top: 313,
    width: W,
    height: 190,
    zIndex: 3,
  },
  newsListContent: { paddingHorizontal: 30 },
  newsCard: {
    width: NEWS_CARD_WIDTH,
    height: 189,
    marginRight: NEWS_GAP,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#111',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  newsImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  newsGradient: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 10 },
  newsFooter: {
    position: 'absolute',
    left: 6,
    right: 6,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  newsCopy: { flex: 1, maxWidth: 184 },
  newsTitle: {
    color: '#FCFBFA',
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 16,
  },
  newsDate: { marginTop: 5, color: '#FCFBFA', fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 12 },
  viewMoreBtn: {
    width: 38,
    height: 15,
    borderRadius: 2,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewMoreText: { color: '#FCFBFA', fontFamily: 'Inter_700Bold', fontSize: 5, lineHeight: 8 },
  newsArrowBtn: {
    position: 'absolute',
    top: 393,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  newsArrowLeft: { left: 9 },
  newsArrowRight: { right: 5 },
  newsArrowIcon: { width: 8, height: 14, resizeMode: 'contain', tintColor: '#9CA3AF' },
  newsArrowIconRight: { transform: [{ scaleX: -1 }] },
  ticker: {
    position: 'absolute',
    left: 0,
    top: 523,
    width: W,
    height: 21,
    overflow: 'hidden',
    justifyContent: 'center',
    zIndex: 3,
  },
  tickerTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 21,
    paddingLeft: 8,
  },
  tickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 5,
    height: 15,
  },
  tickerIcon: { width: 15, height: 15, resizeMode: 'contain' },
  tickerLabel: {
    marginLeft: 5,
    color: '#000000',
    fontFamily: 'Inter_700Bold',
    fontSize: 8,
    lineHeight: 12,
  },
  searchBox: { position: 'absolute', left: 30, top: 564, width: 333, height: 25, borderRadius: 5, borderWidth: 1, borderColor: '#E0E0E0', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6, backgroundColor: '#FFF', zIndex: 2 },
  searchIcon: { fontSize: 14, color: '#6B7280' },
  searchPlaceholder: { fontFamily: 'Inter_400Regular', fontSize: 8, color: '#6B7280' },
  chipsScroll: { position: 'absolute', left: 30, top: 599, width: 333, height: 24, zIndex: 2 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8 },
  chip: { height: 20, minWidth: 48, borderRadius: 5, borderWidth: 0.5, borderColor: '#6B7280', paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF' },
  activeChip: { minWidth: 33, backgroundColor: ORANGE, borderColor: ORANGE },
  chipText: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 8 },
  activeChipText: { color: '#FFF', fontFamily: 'Inter_700Bold' },
  chevron: { fontSize: 18, lineHeight: 20 },
  sectionTitle: {
    position: 'absolute',
    left: 30,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 16,
    zIndex: 2,
  },
  seeAllButton: {
    position: 'absolute',
    right: 20,
    height: 28,
    alignItems: 'flex-end',
    justifyContent: 'center',
    zIndex: 2,
  },
  seeAll: {
    color: '#374151',
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    lineHeight: 14,
  },
  quickGrid: { position: 'absolute', left: 30, top: 665, width: 333, flexDirection: 'row', flexWrap: 'wrap', gap: 24, zIndex: 2 },
  quickCard: { width: 95, height: 95, borderRadius: 10, borderWidth: 1, borderColor: '#E0E0E0', backgroundColor: '#FFF', alignItems: 'center', paddingTop: 17, shadowColor: '#000', shadowOffset: { width: 2, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3 },
  quickCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  quickIcon: { fontSize: 21, fontFamily: 'Inter_700Bold' },
  quickLabel: { marginTop: 8, fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12, textAlign: 'center' },
  pressed: { opacity: 0.72 },
  categoryGrid: {
    position: 'absolute',
    left: 30,
    top: 925,
    width: 333,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 18,
    zIndex: 2,
  },
  categoryItem: { width: 156, alignItems: 'center' },
  categoryImageWrap: {
    width: 156,
    height: 156,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#EEE',
  },
  categoryImage: { width: 156, height: 156, resizeMode: 'cover' },
  videoOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  videoPlay: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlayIcon: { color: ORANGE, fontSize: 14, marginLeft: 2 },
  categoryLabel: { marginTop: 7, fontFamily: 'Inter_700Bold', fontSize: 10, lineHeight: 12, textAlign: 'center', color: '#01111E' },
  schemeGrid: {
    position: 'absolute',
    left: 30,
    top: 1545,
    width: 333,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 28,
    zIndex: 2,
  },
  schemeItem: { width: 92, alignItems: 'center' },
  schemeLogoBox: {
    width: 92,
    height: 64,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    borderRadius: 5,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  schemeLogo: { width: 40, height: 40 },
  schemeLabel: { marginTop: 5, fontFamily: 'Inter_700Bold', fontSize: 8, lineHeight: 12, textAlign: 'center' },
  benefitRow: { position: 'absolute', left: 30, top: 1794, width: 333, flexDirection: 'row', gap: 7, zIndex: 2 },
  benefitCard: { width: 50, height: 50, borderWidth: 0.3, borderColor: ORANGE, borderRadius: 5, backgroundColor: '#FFF4EB', alignItems: 'center', paddingTop: 4 },
  benefitIcon: { color: ORANGE, fontSize: 17, lineHeight: 19 },
  benefitTitle: { fontFamily: 'Inter_700Bold', fontSize: 5, lineHeight: 8, textAlign: 'center' },
  benefitSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 5, lineHeight: 8, color: '#6B7280', textAlign: 'center' },
  statistics: { position: 'absolute', left: 30, top: 1864, width: 333, height: 60, borderRadius: 10, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  stat: { alignItems: 'center' },
  statValue: { color: BG, fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 18 },
  statLabel: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 8, lineHeight: 12 },
  featuresBanner: {
    position: 'absolute',
    left: 0,
    top: 1944,
    width: 393,
    height: 152,
    overflow: 'hidden',
    zIndex: 2,
    backgroundColor: '#FF8D28',
  },
  featuresBannerImage: {
    width: 393,
    height: 152,
  },
  testimonialSection: {
    position: 'absolute',
    left: 0,
    top: 2116,
    width: W,
    height: 185,
    zIndex: 2,
  },
  testimonialHeading: {
    position: 'absolute',
    left: 29,
    top: 0,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 16,
  },
  testimonialList: {
    position: 'absolute',
    left: 0,
    top: 18,
    width: W,
    height: TESTIMONIAL_AVATAR / 2 + TESTIMONIAL_CARD_HEIGHT + 8,
  },
  testimonialListContent: {
    paddingHorizontal: 29,
  },
  testimonialSlide: {
    width: TESTIMONIAL_CARD_WIDTH,
    height: TESTIMONIAL_AVATAR / 2 + TESTIMONIAL_CARD_HEIGHT,
    marginRight: TESTIMONIAL_GAP,
    position: 'relative',
  },
  testimonialCard: {
    position: 'absolute',
    left: 0,
    top: TESTIMONIAL_AVATAR / 2,
    width: TESTIMONIAL_CARD_WIDTH,
    height: TESTIMONIAL_CARD_HEIGHT,
  },
  testimonialCardBg: {
    position: 'absolute',
    left: -8,
    top: -8,
    width: TESTIMONIAL_CARD_WIDTH + 20,
    height: TESTIMONIAL_CARD_HEIGHT + 20,
  },
  testimonialAvatar: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: TESTIMONIAL_AVATAR,
    height: TESTIMONIAL_AVATAR,
    zIndex: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testimonialAvatarOuter: {
    position: 'absolute',
    width: TESTIMONIAL_AVATAR,
    height: TESTIMONIAL_AVATAR,
    borderRadius: TESTIMONIAL_AVATAR / 2,
    borderWidth: 1.5,
    borderColor: BRAND_ORANGE,
    backgroundColor: 'transparent',
  },
  testimonialAvatarInner: {
    width: 48.76,
    height: 48.76,
    borderRadius: 24.38,
    borderWidth: 1,
    borderColor: '#FCFBFA',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  testimonialAvatarHead: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FCFBFA',
    marginBottom: 2,
  },
  testimonialAvatarBody: {
    width: 16,
    height: 10,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: '#FCFBFA',
  },
  testimonialName: {
    position: 'absolute',
    left: 87,
    top: 10,
    color: BRAND_ORANGE,
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    lineHeight: 12,
  },
  testimonialRole: {
    position: 'absolute',
    left: 87,
    top: 23,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 8,
    lineHeight: 10,
  },
  starsRow: {
    position: 'absolute',
    left: 87,
    top: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  starGlyph: {
    color: '#FFC107',
    fontSize: 10,
    lineHeight: 12,
    width: 10,
    textAlign: 'center',
  },
  quote: {
    position: 'absolute',
    left: 45,
    top: 48,
    width: 243,
    color: '#374151',
    fontFamily: 'Inter_400Regular',
    fontSize: 8,
    lineHeight: 12,
  },
  testimonialArrowBtn: {
    position: 'absolute',
    top: 78,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 4,
  },
  testimonialArrowLeft: { left: 2 },
  testimonialArrowRight: { right: 2 },
  arrowDisabled: { opacity: 0.35 },
  testimonialArrowGlyph: {
    fontSize: 22,
    lineHeight: 24,
    color: '#6B7280',
    fontFamily: 'Inter_700Bold',
    marginTop: -1,
  },
  testimonialDots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  testimonialDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },
  testimonialDotActive: {
    width: 16,
    height: 6,
    borderRadius: 3,
    backgroundColor: ORANGE,
  },
  newsletter: {
    position: 'absolute',
    left: 0,
    top: 2303,
    width: 393,
    height: 195,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 130, 32, 0.3)',
    backgroundColor: 'rgba(255, 209, 93, 0.2)',
    overflow: 'hidden',
    zIndex: 2,
  },
  newsletterSpots: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  newsletterSpotOrange: {
    position: 'absolute',
    right: -40,
    top: -50,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(245, 130, 32, 0.22)',
  },
  newsletterSpotYellow: {
    position: 'absolute',
    left: -30,
    bottom: -60,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 209, 93, 0.28)',
  },
  mailbox: { position: 'absolute', left: 18, top: 20, width: 44, height: 40, resizeMode: 'contain' },
  newsletterHeading: {
    position: 'absolute',
    left: 72,
    top: 14,
    right: 18,
    fontFamily: 'Poppins_700Bold',
    fontSize: 12,
    lineHeight: 17,
    color: '#1F2937',
  },
  newsletterText: {
    position: 'absolute',
    left: 72,
    top: 36,
    right: 18,
    fontFamily: 'Inter_400Regular',
    fontSize: 9.5,
    lineHeight: 14,
    color: '#4B5563',
  },
  emailBox: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 82,
    height: 44,
    borderWidth: 1,
    borderColor: '#F58220',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    shadowColor: '#F58220',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  emailIcon: {
    fontSize: 16,
    color: '#F58220',
    marginRight: 6,
  },
  emailInput: {
    flex: 1,
    height: 44,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#111827',
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
  subscribeButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#F58220',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribeButtonPressed: {
    backgroundColor: '#EA580C',
    opacity: 0.9,
  },
  subscribeText: {
    color: '#FFF',
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 12,
  },
  newsletterChecks: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 138,
    fontFamily: 'Inter_500Medium',
    fontSize: 9.5,
    lineHeight: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  newsletterLotusRight: { position: 'absolute', right: 0, top: 2, width: 67, height: 75, opacity: 0.22, resizeMode: 'contain' },
  newsletterLotusLeft: { position: 'absolute', left: 6, top: 72, width: 50, height: 56, opacity: 0.3, resizeMode: 'contain' },
  bottomNavHost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    backgroundColor: BG,
    overflow: 'visible',
    zIndex: 100,
  },
  bottomNavInner: {
    width: W,
    height: 59,
    position: 'relative',
  },
});
