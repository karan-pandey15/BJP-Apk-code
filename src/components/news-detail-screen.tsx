import { Image as ExpoImage } from 'expo-image';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchNewsById } from '@/api/pracharpost';
import type { NewsItem } from '@/components/news-data';

const ORANGE = '#FF6F00';
const BG = '#FCFBFA';
const INK = '#01111E';

export function NewsDetailScreen({
  news,
  allNews,
  onBack,
  onOpenNews,
}: {
  news: NewsItem;
  allNews?: NewsItem[];
  onBack: () => void;
  onOpenNews: (item: NewsItem) => void;
}) {
  const insets = useSafeAreaInsets();
  const [article, setArticle] = useState<NewsItem>(news);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setArticle(news);
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const fresh = await fetchNewsById(news.id);
        if (!cancelled) setArticle(fresh);
      } catch {
        // Keep list payload if detail fetch fails.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [news.id, news]);

  const related = (allNews ?? []).filter((item) => item.id !== article.id).slice(0, 4);

  return (
    <View style={[styles.root, { paddingTop: Math.max(8, insets.top) }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Go back"
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.screenTitle}>Latest News</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <ExpoImage
            source={article.image}
            style={styles.heroImage}
            contentFit="cover"
            transition={180}
          />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{article.badge || 'Latest News'}</Text>
          </View>
          {!!article.source && <Text style={styles.source}>{article.source}</Text>}
        </View>

        {loading ? (
          <ActivityIndicator color={ORANGE} style={{ marginTop: 20 }} />
        ) : null}

        <Text style={styles.title}>{article.title}</Text>
        <Text style={styles.date}>{article.date}</Text>
        {!!article.summary && <Text style={styles.summary}>{article.summary}</Text>}

        {article.body.map((paragraph, index) => (
          <Text key={`${article.id}-p-${index}`} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}

        {related.length > 0 && (
          <>
            <Text style={styles.relatedHeading}>More News</Text>
            {related.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => onOpenNews(item)}
                style={({ pressed }) => [styles.relatedCard, pressed && styles.pressed]}>
                <ExpoImage source={item.image} style={styles.relatedImage} contentFit="cover" />
                <View style={styles.relatedCopy}>
                  <Text numberOfLines={2} style={styles.relatedTitle}>
                    {item.title}
                  </Text>
                  <Text style={styles.relatedDate}>{item.date}</Text>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

export function NewsListScreen({
  news,
  onBack,
  onOpenNews,
}: {
  news: NewsItem[];
  onBack: () => void;
  onOpenNews: (item: NewsItem) => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: Math.max(8, insets.top) }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Go back"
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <Text style={styles.backChevron}>‹</Text>
        </Pressable>
        <Text style={styles.screenTitle}>Latest News</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {news.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => onOpenNews(item)}
            style={({ pressed }) => [styles.listCard, pressed && styles.pressed]}>
            <ExpoImage source={item.image} style={styles.listImage} contentFit="cover" />
            <View style={styles.listCopy}>
              <Text numberOfLines={3} style={styles.listTitle}>
                {item.title}
              </Text>
              <Text style={styles.listDate}>{item.date}</Text>
              {!!item.summary && (
                <Text numberOfLines={2} style={styles.listSummary}>
                  {item.summary}
                </Text>
              )}
            </View>
          </Pressable>
        ))}
        {news.length === 0 && <Text style={styles.empty}>No news available.</Text>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: {
    height: 52,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backChevron: {
    fontSize: 32,
    lineHeight: 34,
    color: INK,
    fontFamily: 'Inter_700Bold',
  },
  screenTitle: {
    flex: 1,
    textAlign: 'center',
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 24,
  },
  headerSpacer: { width: 40 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  heroCard: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  heroImage: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    left: 10,
    top: 10,
    backgroundColor: '#FFD15D',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: INK, fontFamily: 'Inter_700Bold', fontSize: 9, lineHeight: 12 },
  source: {
    position: 'absolute',
    right: 12,
    top: 12,
    color: '#FFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  title: {
    marginTop: 16,
    color: INK,
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    lineHeight: 28,
  },
  date: {
    marginTop: 6,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  summary: {
    marginTop: 12,
    color: '#374151',
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    lineHeight: 21,
  },
  paragraph: {
    marginTop: 12,
    color: '#4B5563',
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 22,
  },
  relatedHeading: {
    marginTop: 28,
    marginBottom: 12,
    color: ORANGE,
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    lineHeight: 22,
  },
  relatedCard: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFF',
  },
  relatedImage: { width: 84, height: 84, borderRadius: 10 },
  relatedCopy: { flex: 1, justifyContent: 'center' },
  relatedTitle: {
    color: INK,
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    lineHeight: 18,
  },
  relatedDate: {
    marginTop: 6,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 14,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 12,
  },
  listCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  listImage: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: '#EEE',
  },
  listCopy: { flex: 1, justifyContent: 'center' },
  listTitle: {
    color: INK,
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  listDate: {
    marginTop: 4,
    color: '#6B7280',
    fontSize: 11,
  },
  listSummary: {
    marginTop: 4,
    color: '#4B5563',
    fontSize: 12,
    lineHeight: 16,
  },
  empty: {
    marginTop: 40,
    textAlign: 'center',
    color: '#6B7280',
  },
  pressed: { opacity: 0.75 },
});
