import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchNews, fetchTemplates, fetchVideoTemplates } from '@/api/pracharpost';
import { NEWS_ITEMS, type NewsItem } from '@/components/news-data';
import { templateItems, type TemplateItem } from '@/components/template-flow';
import { useNetwork } from '@/context/NetworkContext';

export function useBackendContent() {
  const { isOnline, isOffline } = useNetwork();
  const [templates, setTemplates] = useState<TemplateItem[]>(templateItems);
  const [news, setNews] = useState<NewsItem[]>(NEWS_ITEMS);
  const [videoTemplates, setVideoTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prevOfflineRef = useRef(isOffline);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextTemplates, nextNews, nextVideos] = await Promise.all([
        fetchTemplates(),
        fetchNews(),
        fetchVideoTemplates(),
      ]);
      if (nextTemplates.length) setTemplates(nextTemplates);
      if (nextNews.length) setNews(nextNews);
      if (nextVideos.length) setVideoTemplates(nextVideos);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Please connect to the internet to load templates and news.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // When connection transitions from offline to online, auto-refresh backend content!
  useEffect(() => {
    const wasOffline = prevOfflineRef.current;
    prevOfflineRef.current = isOffline;
    if (wasOffline && isOnline) {
      void refresh();
    }
  }, [isOffline, isOnline, refresh]);

  return { templates, news, videoTemplates, loading, error, refresh, isOffline };
}
