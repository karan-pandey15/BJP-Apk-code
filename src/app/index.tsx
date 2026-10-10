import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Animated,
    BackHandler,
    Image,
    Keyboard,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { fetchCurrentUser } from '@/api/auth';
import { useBackendContent } from '@/api/use-backend-content';
import { clearAuthSession, getAuthSession, profileFromUser, saveMeResponse } from '@/auth/session';
import {
    CreatePostScreen,
    type ProfileData,
    ProfileScreen,
    SettingsScreen,
} from '@/components/account-flow';
import { AIGeneratedPosterScreen } from '@/components/ai-poster-screen';
import { AIGeneratedVideoScreen } from '@/components/ai-video-screen';
import {
    DownloadsScreen,
    type EditedPost,
    LeaderGalleryScreen,
    type LeaderItem,
    PostEditorScreen,
    PreviewShareScreen,
    TemplateEditorScreen,
} from '@/components/editor-flow';
import { HomeScreen as FigmaHomeScreen } from '@/components/home-screen';
import { LoginScreen as PhoneLoginScreen, OtpScreen as PhoneOtpScreen } from '@/components/login-flow';
import { type NewsItem } from '@/components/news-data';
import { NewsDetailScreen, NewsListScreen } from '@/components/news-detail-screen';
import { ScreenFrame } from '@/components/screen-frame';
import { SearchTemplatesScreen } from '@/components/search-templates-screen';
import { SubscriptionScreen } from '@/components/subscription-screen';
import {
    CategoriesScreen,
    type TemplateCategory,
    type TemplateItem,
    TemplatePreviewScreen,
    TemplatesScreen,
} from '@/components/template-flow';
import { VideoEditingScreen } from '@/components/video-editing-screen';
import { VideoEditorScreen } from '@/components/video-editor-screen';
import type { CreateTemplateParams } from '@/editor/canvas-sizes';
import { clearEditorDraft } from '@/editor/store';

const W = 393;
const H = 852;
const BG = '#FCFBFA';
type Screen =
  | 'splash-one'
  | 'splash-two'
  | 'login'
  | 'otp'
  | 'home'
  | 'news-detail'
  | 'news-list'
  | 'search'
  | 'categories'
  | 'templates'
  | 'template-preview'
  | 'template-editor'
  | 'post-editor'
  | 'leader-gallery'
  | 'preview-share'
  | 'downloads'
  | 'profile'
  | 'create-post'
  | 'settings'
  | 'subscription'
  | 'video-editing'
  | 'video-editor'
  | 'ai-poster'
  | 'ai-video';

function Canvas({
  children,
  backgroundColor = BG,
}: React.PropsWithChildren<{ backgroundColor?: string }>) {
  return <ScreenFrame backgroundColor={backgroundColor}>{children}</ScreenFrame>;
}

function FirstSplash() {
  const [rotation] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(rotation, { toValue: 1, duration: 900, useNativeDriver: true }),
    );
    animation.start();
    return () => animation.stop();
  }, [rotation]);

  // Figma Splash Screen 1:2 — fill gradient #FF8D28 → #ECA90A
  return (
    <Canvas backgroundColor="#FF8D28">
      <LinearGradient
        colors={['#FF8D28', '#ECA90A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* App Brand Logo */}
      <View style={styles.splashLogoContainer}>
        <Image
          source={require('../../assets/images/pracharpost-icon.png')}
          style={styles.splashLogo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.splashTitle}>BJP Karyakarta</Text>

      {/* Crowd silhouette — Figma 9:43 at y 654 */}
      <Image
        source={require('../../assets/images/crowd-silhouette.png')}
        style={styles.crowd}
        resizeMode="cover"
      />

      <Animated.Image
        source={require('../../assets/images/spinner-raster.png')}
        style={[
          styles.spinner,
          {
            transform: [
              {
                rotate: rotation.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                }),
              },
            ],
          },
        ]}
      />
      <Text style={styles.loading}>Loading...</Text>
    </Canvas>
  );
}

function SecondSplash() {
  // BJP GIF animation splash screen
  return (
    <Canvas backgroundColor="#FCFBFA">
      <View style={styles.mapViewport}>
        <Image
          source={require('../../assets/images/bjp-gif.gif')}
          style={styles.bjpGif}
          resizeMode="contain"
        />
      </View>
    </Canvas>
  );
}


export default function HomeScreen() {
  const [screen, setScreen] = useState<Screen>('splash-one');
  const [mobile, setMobile] = useState('');
  const [authReady, setAuthReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [category, setCategory] = useState<TemplateCategory | 'All'>('All');
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateItem | null>(null);
  const [createParams, setCreateParams] = useState<CreateTemplateParams | null>(null);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [selectedLeader, setSelectedLeader] = useState<LeaderItem | null>(null);
  const [editedPost, setEditedPost] = useState<EditedPost | null>(null);
  const [downloads, setDownloads] = useState<EditedPost[]>([]);
  const { templates, news, videoTemplates, refresh, loading: contentLoading } = useBackendContent();
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const navigationHistory = useRef<Screen[]>([]);
  const editorLeaveGuard = useRef<((proceed: () => void) => boolean) | null>(null);
  const [profile, setProfile] = useState<ProfileData>({
    name: '',
    role: '',
    mobile: '',
    village: '',
    taluka: '',
    district: '',
    state: '',
    email: '',
  });

  const navigate = useCallback(
    (nextScreen: Screen) => {
      if (nextScreen === screen) return;
      navigationHistory.current.push(screen);
      setScreen(nextScreen);
    },
    [screen],
  );

  const goBack = useCallback(() => {
    const previousScreen = navigationHistory.current.pop();
    if (!previousScreen) return false;
    setScreen(previousScreen);
    return true;
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (typeof Keyboard.isVisible === 'function' && Keyboard.isVisible()) {
        Keyboard.dismiss();
        return true;
      }
      if (screen === 'post-editor' && editorLeaveGuard.current) {
        return editorLeaveGuard.current(() => {
          goBack();
        });
      }
      return goBack();
    });
    return () => subscription.remove();
  }, [goBack, screen]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const session = await getAuthSession();
        if (cancelled) return;
        if (!session) {
          setIsLoggedIn(false);
          return;
        }

        setIsLoggedIn(true);
        setMobile(session.user.phoneNumber);
        setProfile(profileFromUser(session.user));

        try {
          const me = await fetchCurrentUser(session.token);
          if (cancelled || !me.user) return;
          await saveMeResponse(me);
          setMobile(me.user.phoneNumber);
          setProfile(profileFromUser(me.user));
        } catch {
          // Keep session profile if /user/me is temporarily unavailable.
        }
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (screen !== 'splash-one') return;
    const timer = setTimeout(() => setScreen('splash-two'), 2000);
    return () => clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'splash-two' || !authReady) return;
    const timer = setTimeout(() => setScreen(isLoggedIn ? 'home' : 'login'), 2200);
    return () => clearTimeout(timer);
  }, [authReady, isLoggedIn, screen]);

  useEffect(() => {
    if (!news.length) return;
    setSelectedNews((current) => {
      if (!current) return news[0];
      return news.find((item) => item.id === current.id) ?? news[0];
    });
  }, [news]);

  if (screen === 'splash-one') return <FirstSplash />;
  if (screen === 'splash-two') return <SecondSplash />;
  if (screen === 'home') {
    return (
      <FigmaHomeScreen
        news={news}
        templates={templates}
        onRefresh={refresh}
        refreshing={contentLoading}
        onOpenAIPoster={() => navigate('ai-poster')}
        onOpenAIVideo={() => navigate('ai-video')}
        onOpenCategories={() => navigate('categories')}
        onOpenCreate={() => navigate('create-post')}
        onOpenDownloads={() => navigate('downloads')}
        onOpenNews={(item) => {
          setSelectedNews(item);
          navigate('news-detail');
        }}
        onOpenNewsList={() => navigate('news-list')}
        onOpenProfile={() => navigate('profile')}
        onOpenSearch={() => navigate('search')}
        onOpenVideoEditing={() => navigate('video-editing')}
        onOpenTemplates={(nextCategory) => {
          if ((nextCategory as string) === 'video') {
            navigate('video-editing');
            return;
          }
          setCategory(nextCategory);
          navigate('templates');
        }}
      />
    );
  }
  if (screen === 'news-list') {
    return (
      <NewsListScreen
        news={news}
        onBack={goBack}
        onOpenNews={(item) => {
          setSelectedNews(item);
          navigate('news-detail');
        }}
      />
    );
  }
  if (screen === 'news-detail' && selectedNews) {
    return (
      <NewsDetailScreen
        news={selectedNews}
        allNews={news}
        onBack={goBack}
        onOpenNews={(item) => {
          setSelectedNews(item);
          setScreen('news-detail');
        }}
      />
    );
  }
  if (screen === 'search') {
    return (
      <SearchTemplatesScreen
        templates={templates}
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onPreview={(template) => {
          setSelectedTemplate(template);
          navigate('template-preview');
        }}
        onProfile={() => navigate('profile')}
        onTemplates={() => {
          setCategory('All');
          navigate('templates');
        }}
      />
    );
  }
  if (screen === 'categories') {
    return (
      <CategoriesScreen
        templates={templates}
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onSelect={(nextCategory) => {
          if (nextCategory === 'ai') {
            navigate('ai-poster');
            return;
          }
          if (nextCategory === 'video') {
            navigate('video-editing');
            return;
          }
          setCategory(nextCategory);
          navigate('templates');
        }}
        onProfile={() => navigate('profile')}
        onTemplates={() => {
          setCategory('All');
          navigate('templates');
        }}
      />
    );
  }
  if (screen === 'templates') {
    return (
      <TemplatesScreen
        templates={templates}
        initialCategory={category}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onOpenCategories={() => navigate('categories')}
        onPreview={(template) => {
          setSelectedTemplate(template);
          navigate('template-preview');
        }}
        onProfile={() => navigate('profile')}
      />
    );
  }
  if (screen === 'template-preview' && selectedTemplate) {
    return (
      <TemplatePreviewScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onTemplates={() => navigate('templates')}
        onProfile={() => navigate('profile')}
        onUseTemplate={(template) => {
          setSelectedTemplate(template);
          setCreateParams(null);
          setSelectedLeader(null);
          navigate('template-editor');
        }}
        template={selectedTemplate}
      />
    );
  }
  if (screen === 'template-editor' && (selectedTemplate || createParams)) {
    return (
      <TemplateEditorScreen
        templateId={createParams ? null : selectedTemplate?.id}
        createParams={createParams}
        onBack={() => {
          setCreateParams(null);
          goBack();
        }}
        onSaved={(saved) => {
          // After first create, keep editing the same document (like web replace to /edit/:id)
          if (saved?._id) {
            setCreateParams(null);
            const remote =
              (typeof saved.thumbnail === 'string' && saved.thumbnail.startsWith('http') && saved.thumbnail) ||
              (typeof saved.imageUrl === 'string' && saved.imageUrl.startsWith('http') && saved.imageUrl) ||
              '';
            const thumb = remote
              ? { uri: remote }
              : (require('../../assets/images/editor/editor-template.png') as number);
            setSelectedTemplate({
              id: saved._id,
              title: saved.name || 'Untitled Template',
              detail: saved.category || 'General',
              category: saved.category || 'General',
              image: thumb,
              previewImage: thumb,
            });
          }
        }}
      />
    );
  }
  if (screen === 'post-editor' && selectedTemplate) {
    return (
      <PostEditorScreen
        initialLeader={selectedLeader}
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloaded={(post) =>
          setDownloads((items) =>
            items.some((item) => item.id === post.id) ? items : [post, ...items],
          )
        }
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onOpenLeaders={() => navigate('leader-gallery')}
        onProfile={() => navigate('profile')}
        onRegisterLeaveGuard={(guard) => {
          editorLeaveGuard.current = guard;
        }}
        onSave={(post) => {
          setEditedPost(post);
          navigate('preview-share');
        }}
        onTemplates={() => navigate('templates')}
        template={selectedTemplate}
      />
    );
  }
  if (screen === 'leader-gallery') {
    return (
      <LeaderGalleryScreen
        onBack={goBack}
        onSelect={(leader) => {
          setSelectedLeader(leader);
          goBack();
        }}
        selected={selectedLeader}
      />
    );
  }
  if (screen === 'preview-share' && editedPost) {
    return (
      <PreviewShareScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloaded={(post) =>
          setDownloads((items) =>
            items.some((item) => item.id === post.id) ? items : [post, ...items],
          )
        }
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
        post={editedPost}
      />
    );
  }
  if (screen === 'downloads') {
    return (
      <DownloadsScreen
        downloads={downloads}
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'profile') {
    return (
      <ProfileScreen
        onChange={setProfile}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onSettings={() => navigate('settings')}
        onTemplates={() => navigate('templates')}
        profile={profile}
      />
    );
  }
  if (screen === 'create-post') {
    return (
      <CreatePostScreen
        onBack={goBack}
        onStartDesigning={(params) => {
          void clearEditorDraft();
          setCreateParams(params);
          setSelectedTemplate(null);
          setSelectedLeader(null);
          navigate('template-editor');
        }}
        onCreateTemplate={(template) => {
          // "Video Editing" option → go to dedicated video editing screen
          if (template.title === 'Video Editing') {
            navigate('video-editing');
            return;
          }
          void clearEditorDraft();
          setSelectedTemplate(template);
          setSelectedLeader(null);
          navigate('post-editor');
        }}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'video-editing') {
    return (
      <VideoEditingScreen
        initialVideoUri={videoUri}
        videoTemplates={videoTemplates.length ? videoTemplates : undefined}
        onAI={() => navigate('ai-poster')}
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onEditVideo={({ videoUri: uri, template }) => {
          void clearEditorDraft();
          setSelectedLeader(null);
          setVideoUri(uri);
          setSelectedTemplate(template);
          navigate('video-editor');
        }}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'video-editor' && selectedTemplate && videoUri) {
    return (
      <VideoEditorScreen
        initialLeader={selectedLeader}
        onBack={goBack}
        onChangeVideo={() => navigate('video-editing')}
        onCreate={() => navigate('create-post')}
        onDownloaded={(video) =>
          setDownloads((items) =>
            items.some((item) => item.id === video.id) ? items : [video, ...items],
          )
        }
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onOpenLeaders={() => navigate('leader-gallery')}
        onProfile={() => navigate('profile')}
        onSave={(video) => {
          setEditedPost(video);
          setDownloads((items) =>
            items.some((item) => item.id === video.id) ? items : [video, ...items],
          );
          navigate('downloads');
        }}
        onTemplates={() => navigate('templates')}
        template={selectedTemplate}
        videoUri={videoUri}
      />
    );
  }
  if (screen === 'ai-video') {
    return (
      <AIGeneratedVideoScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onSubscription={() => navigate('subscription')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'ai-poster') {
    return (
      <AIGeneratedPosterScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
        onOpenTemplate={(templateId) => {
          setCreateParams(null);
          setSelectedTemplate({
            id: templateId,
            title: 'AI Poster',
            detail: 'AI Generated',
            category: 'General',
            image: require('../../assets/images/editor/editor-template.png'),
            previewImage: require('../../assets/images/editor/editor-template.png'),
          });
          navigate('template-editor');
        }}
      />
    );
  }
  if (screen === 'settings') {
    return (
      <SettingsScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onLogout={() => {
          void clearAuthSession();
          setIsLoggedIn(false);
          setMobile('');
          navigationHistory.current = [];
          setScreen('login');
        }}
        onProfile={() => navigate('profile')}
        onSubscription={() => navigate('subscription')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'subscription') {
    return (
      <SubscriptionScreen
        onBack={goBack}
        onCreate={() => navigate('create-post')}
        onDownloads={() => navigate('downloads')}
        onHome={() => navigate('home')}
        onProfile={() => navigate('profile')}
        onTemplates={() => navigate('templates')}
      />
    );
  }
  if (screen === 'otp') {
    return (
      <PhoneOtpScreen
        mobile={mobile}
        onBack={goBack}
        onVerified={({ user }) => {
          setIsLoggedIn(true);
          setProfile(profileFromUser(user));
          navigationHistory.current = [];
          setScreen('home');
          void (async () => {
            try {
              const me = await fetchCurrentUser();
              if (!me.user) return;
              await saveMeResponse(me);
              setMobile(me.user.phoneNumber);
              setProfile(profileFromUser(me.user));
            } catch {
              // Login user payload is enough to continue.
            }
          })();
        }}
      />
    );
  }
  return (
    <PhoneLoginScreen
      onContinue={({ mobile: nextMobile }) => {
        setMobile(nextMobile);
        navigate('otp');
      }}
    />
  );
}

const styles = StyleSheet.create({
  splashLogoContainer: {
    position: 'absolute',
    left: (W - 170) / 2,
    top: 260,
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 10,
  },
  splashLogo: {
    width: 170,
    height: 170,
  },
  splashTitle: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 455,
    color: '#FCFBFA',
    fontFamily: 'Poppins_700Bold',
    fontSize: 28,
    lineHeight: 36,
    textAlign: 'center',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  crowd: {
    position: 'absolute',
    left: 2,
    top: 654,
    width: 389.52,
    height: 198,
  },
  // Figma loading icon 12:146 — 64×64 at (163, 687)
  spinner: {
    position: 'absolute',
    left: 163,
    top: 687,
    width: 64,
    height: 64,
  },
  loading: {
    position: 'absolute',
    left: 169,
    top: 752,
    width: 56,
    color: '#FFFFFF',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  mapViewport: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
    overflow: 'hidden',
    backgroundColor: '#FCFBFA',
  },
  // Figma 2:2 — India Map 1 at left -140, size 1011×852 (full map visible, no crop)
  indiaMap: {
    position: 'absolute',
    left: -140,
    top: 0,
    width: 1011,
    height: 852,
  },
  // BJP GIF centered and responsive
  bjpGif: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
  },
});
