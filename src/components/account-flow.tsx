import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  ImageSourcePropType,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { fetchCurrentUser, mapProfileError, updateUserProfile } from '@/api/auth';
import { profileFromUser, profileToUpdateBody, saveMeResponse, mergeSessionUser } from '@/auth/session';
import { BgRemovalOverlay } from '@/components/bg-removal-overlay';
import { ScreenFrame } from '@/components/screen-frame';
import { BottomNav, type TemplateItem } from '@/components/template-flow';
import {
  createOptionToSizeId,
  type CreateTemplateParams,
} from '@/editor/canvas-sizes';
import { ChooseCanvasSizeModal } from '@/editor/ChooseCanvasSizeModal';
import { showAppNotice } from '@/context/ErrorNoticeContext';
import { parseRemoveBgError, removeBackground } from '@/editor/removeBackground';
import { useLanguage } from '@/i18n/LanguageContext';
import type { SupportedLanguage } from '@/i18n/translations';

const W = 393;
const BG = '#FCFBFA';
const ORANGE = '#F58220';

export type ProfileData = {
  name: string;
  role: string;
  mobile: string;
  village: string;
  taluka: string;
  district: string;
  state: string;
  email?: string;
};

function Canvas({ children, backgroundColor = BG }: React.PropsWithChildren<{ backgroundColor?: string }>) {
  return <ScreenFrame backgroundColor={backgroundColor}>{children}</ScreenFrame>;
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.headerBar}>
      <Pressable accessibilityLabel="Go back" hitSlop={10} onPress={onBack} style={styles.backButton}>
        <Text style={styles.backIcon}>‹</Text>
      </Pressable>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const profileRows: { key: keyof ProfileData; label: string }[] = [
  { key: 'mobile', label: 'Mobile Number' },
  { key: 'email', label: 'Email' },
  { key: 'village', label: 'Village' },
  { key: 'taluka', label: 'Taluka' },
  { key: 'district', label: 'District' },
  { key: 'state', label: 'State' },
];

export function ProfileScreen({
  profile,
  onChange,
  onSettings,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
}: {
  profile: ProfileData;
  onChange: (profile: ProfileData) => void;
  onSettings: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
}) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const me = await fetchCurrentUser();
        if (cancelled || !me.user) return;
        await saveMeResponse(me);
        const next = profileFromUser(me.user);
        onChange(next);
        setDraft(next);
      } catch {
        // Keep whatever profile we already have from login/session.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onChange]);

  const saveProfile = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const result = await updateUserProfile(profileToUpdateBody(draft));
      if (!result.user) {
        throw new Error(result.message || 'Profile update failed.');
      }
      await mergeSessionUser(result.user);
      const next = profileFromUser(result.user);
      onChange(next);
      setDraft(next);
      setEditing(false);
      Alert.alert('Profile updated', result.message || 'Your profile information has been saved.');
    } catch (err) {
      Alert.alert('Update failed', mapProfileError(err));
    } finally {
      setSaving(false);
    }
  };

  const getProfileLabel = (key: keyof ProfileData) => {
    switch (key) {
      case 'mobile':
        return t('mobile_number', 'Mobile Number');
      case 'email':
        return t('email_address', 'Email Address');
      case 'village':
        return t('village', 'Village');
      case 'taluka':
        return t('taluka', 'Taluka');
      case 'district':
        return t('district', 'District');
      case 'state':
        return t('state', 'State');
      default:
        return key;
    }
  };

  return (
    <Canvas backgroundColor={ORANGE}>
      <View style={styles.profileHero}>
        <Image source={require('../../assets/images/profile/profile-photo.png')} style={styles.profilePhoto} />
        <View style={styles.profileHeading}>
          {editing ? (
            <TextInput onChangeText={(name) => setDraft((value) => ({ ...value, name }))} style={styles.profileNameInput} value={draft.name} />
          ) : (
            <Text style={styles.profileName}>{profile.name}</Text>
          )}
          {editing ? (
            <TextInput
              onChangeText={(role) => setDraft((value) => ({ ...value, role }))}
              style={styles.profileRoleInput}
              value={draft.role}
            />
          ) : (
            <Text style={styles.profileRole}>{profile.role}</Text>
          )}
        </View>
        <Pressable accessibilityLabel="Open settings" hitSlop={12} onPress={onSettings} style={styles.settingsButton}>
          <Image source={require('../../assets/images/profile/settings.png')} style={styles.settingsIcon} />
        </Pressable>
      </View>
      <View style={styles.profilePanel}>
        {loading ? (
          <ActivityIndicator color={ORANGE} style={styles.profileLoader} />
        ) : (
          <View style={styles.profileRows}>
            {profileRows.map(({ key }) => (
              <View key={key} style={styles.profileRow}>
                <Text style={styles.profileRowLabel}>{getProfileLabel(key)}</Text>
                {editing ? (
                  <TextInput
                    onChangeText={(text) => setDraft((value) => ({ ...value, [key]: text }))}
                    style={styles.profileRowInput}
                    value={String(draft[key] ?? '')}
                  />
                ) : (
                  <Text style={styles.profileRowValue}>{profile[key] ?? ''}</Text>
                )}
              </View>
            ))}
          </View>
        )}
        <Pressable
          disabled={loading || saving}
          onPress={editing ? () => void saveProfile() : () => setEditing(true)}
          style={({ pressed }) => [
            styles.editProfileButton,
            (loading || saving) && styles.pressed,
            pressed && styles.pressed,
          ]}>
          {saving ? (
            <ActivityIndicator color={ORANGE} />
          ) : (
            <Text style={styles.editProfileText}>{editing ? t('save_profile', 'Save Profile') : t('profile_title', 'Edit Profile')}</Text>
          )}
        </Pressable>
      </View>
      <BottomNav
        active="profile"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={() => undefined}
        onTemplates={onTemplates}
      />
    </Canvas>
  );
}

type CreateOption = {
  key: string;
  label: string;
  color: string;
  icon: ImageSourcePropType;
};

const createOptions: CreateOption[] = [
  { key: 'custom', label: 'Custom size', color: '#FF7F1F', icon: require('../../assets/images/profile/custom-size.png') },
  { key: 'upload', label: 'Upload Photo', color: '#01111E', icon: require('../../assets/images/profile/upload.png') },
  { key: 'facebook', label: 'Facebook Post', color: '#138808', icon: require('../../assets/images/profile/facebook.png') },
  { key: 'instagram', label: 'Instagram Post', color: '#FFC107', icon: require('../../assets/images/profile/instagram.png') },
  { key: 'video', label: 'Video Editing', color: '#FF3746', icon: require('../../assets/images/profile/video.png') },
];

export function CreatePostScreen({
  onBack,
  onCreateTemplate,
  onStartDesigning,
  onHome,
  onTemplates,
  onDownloads,
  onProfile,
}: {
  onBack: () => void;
  onCreateTemplate: (template: TemplateItem) => void;
  /** Opens Fabric Template Editor create flow (blank canvas). */
  onStartDesigning: (params: CreateTemplateParams) => void;
  onHome: () => void;
  onTemplates: () => void;
  onDownloads: () => void;
  onProfile: () => void;
}) {
  const [selected, setSelected] = useState<CreateOption>(createOptions[0]);
  const [photoUri, setPhotoUri] = useState('');
  const [originalUri, setOriginalUri] = useState('');
  const [bgRemoved, setBgRemoved] = useState(false);
  const [removingBg, setRemovingBg] = useState(false);
  const [statusText, setStatusText] = useState('AI is removing the background…');
  const [query, setQuery] = useState('');
  const [sizeModalVisible, setSizeModalVisible] = useState(false);

  const runBackgroundRemoval = async (uri: string) => {
    setRemovingBg(true);
    setStatusText('AI is detecting the subject…');
    const statusTimer = setTimeout(() => setStatusText('Cleaning edges with AI…'), 1200);
    const statusTimer2 = setTimeout(() => setStatusText('Creating transparent PNG…'), 2400);
    try {
      const result = await removeBackground(uri);
      setPhotoUri(result.uri);
      setBgRemoved(true);
    } catch (error) {
      const parsed = parseRemoveBgError(error);
      showAppNotice({
        title: parsed.title,
        message: parsed.message,
        tip: parsed.tip,
        fallbackNote: parsed.fallbackNote,
        confirmText: 'Continue with Photo',
      });
      setPhotoUri(uri);
      setBgRemoved(false);
    } finally {
      clearTimeout(statusTimer);
      clearTimeout(statusTimer2);
      setRemovingBg(false);
      setStatusText('AI is removing the background…');
    }
  };

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo permission required', 'Allow photo access to upload an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      // Keep full photo — never crop on pick
      allowsEditing: false,
      quality: 1,
      exif: false,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setSelected(createOptions.find((item) => item.key === 'upload') ?? createOptions[0]);
    setOriginalUri(asset.uri);
    setPhotoUri(asset.uri);
    setBgRemoved(false);
    await runBackgroundRemoval(asset.uri);
  };

  const selectOption = async (option: CreateOption) => {
    setSelected(option);
    if (option.key === 'upload') await pickPhoto();
  };

  const createPost = () => {
    if (selected.key === 'video') {
      onCreateTemplate({
        id: `video-${Date.now()}`,
        title: 'Video Editing',
        detail: query || 'Create a Video Editing',
        category: 'Special',
        image: require('../../assets/images/profile/video.png'),
        previewImage: require('../../assets/images/profile/video.png'),
      });
      return;
    }

    if (selected.key === 'upload') {
      if (!photoUri) {
        Alert.alert('Upload a photo', 'Please select a photo before creating the post.');
        return;
      }
      if (removingBg) {
        Alert.alert('Please wait', 'Background removal is still in progress.');
        return;
      }
      const source = { uri: photoUri };
      onCreateTemplate({
        id: `custom-${Date.now()}`,
        title: selected.label,
        detail: query || `Create a ${selected.label}`,
        category: 'Special',
        image: source,
        previewImage: source,
      });
      return;
    }

    // Custom / Facebook / Instagram → Lotus Template Editor (blank canvas)
    setSizeModalVisible(true);
  };

  return (
    <Canvas>
      <Header onBack={onBack} title="Create Post" />
      <Text style={styles.getStarted}>Get Started</Text>
      <View style={styles.createOptions}>
        {createOptions.map((option) => (
          <Pressable key={option.key} onPress={() => selectOption(option)} style={styles.createOption}>
            <View style={[styles.createOptionCircle, { backgroundColor: option.color }, selected.key === option.key && styles.optionSelected]}>
              <Image source={option.icon} style={styles.createOptionIcon} resizeMode="contain" />
            </View>
            <Text style={styles.createOptionLabel}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        disabled={removingBg}
        onPress={selected.key === 'upload' ? pickPhoto : undefined}
        style={styles.postCanvas}>
        {photoUri ? (
          <View style={styles.photoFrame}>
            <View style={styles.checkerboard} />
            <Image source={{ uri: photoUri }} style={styles.uploadedPhoto} resizeMode="contain" />
            {bgRemoved && (
              <View style={styles.bgRemovedBadge}>
                <Text style={styles.bgRemovedBadgeText}>AI BG Removed</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptyCanvas}>
            <Image source={selected.icon} style={styles.emptyCanvasIcon} resizeMode="contain" />
            <Text style={styles.emptyCanvasTitle}>{selected.label}</Text>
            <Text style={styles.emptyCanvasHelp}>
              {selected.key === 'upload'
                ? 'Tap to choose a photo — any size, no crop. AI removes the background.'
                : 'Your new design will open in the editor'}
            </Text>
          </View>
        )}
      </Pressable>
      {!!photoUri && !removingBg && (
        <View style={styles.photoActions}>
          <Pressable
            onPress={() => {
              if (originalUri) void runBackgroundRemoval(originalUri);
            }}
            style={styles.secondaryAction}>
            <Text style={styles.secondaryActionText}>{bgRemoved ? 'Re-run AI BG Remove' : 'Remove BG with AI'}</Text>
          </Pressable>
          <Pressable onPress={pickPhoto} style={styles.secondaryAction}>
            <Text style={styles.secondaryActionText}>Change Photo</Text>
          </Pressable>
        </View>
      )}
      <Pressable
        disabled={removingBg}
        onPress={createPost}
        style={({ pressed }) => [styles.createPostButton, pressed && styles.pressed, removingBg && styles.disabledButton]}>
        <Text style={styles.createPostButtonText}>Create Post</Text>
      </Pressable>
      <ChooseCanvasSizeModal
        visible={sizeModalVisible}
        initialSizeId={createOptionToSizeId(selected.key)}
        onCancel={() => setSizeModalVisible(false)}
        onStart={(params) => {
          setSizeModalVisible(false);
          onStartDesigning(params);
        }}
      />
      <BottomNav
        active="create"
        onCreate={() => undefined}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={onTemplates}
      />
      <BgRemovalOverlay progressLabel={statusText} visible={removingBg} />
    </Canvas>
  );
}

type SettingKey = 'language' | 'notification' | 'privacy' | 'terms' | 'rate';

const settingRows: {
  key: SettingKey | 'subscription' | 'logout';
  label: string;
  icon: ImageSourcePropType;
}[] = [
  { key: 'language', label: 'Language', icon: require('../../assets/images/profile/language.png') },
  { key: 'notification', label: 'Notification', icon: require('../../assets/images/profile/notification.png') },
  { key: 'privacy', label: 'Privacy Policy', icon: require('../../assets/images/profile/privacy.png') },
  { key: 'terms', label: 'Terms & Conditions', icon: require('../../assets/images/profile/terms.png') },
  { key: 'rate', label: 'Rate Us', icon: require('../../assets/images/profile/rate.png') },
  { key: 'subscription', label: 'Subscription', icon: require('../../assets/images/profile/rate.png') },
  { key: 'logout', label: 'Logout', icon: require('../../assets/images/profile/logout.png') },
];

function SettingsDetail({
  detail,
  onBack,
}: {
  detail: SettingKey;
  onBack: () => void;
}) {
  const { language, setLanguage, t } = useLanguage();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [campaignEnabled, setCampaignEnabled] = useState(true);
  const [rating, setRating] = useState(0);

  const titleKeyMap: Record<SettingKey, any> = {
    language: 'setting_language',
    notification: 'setting_notification',
    privacy: 'setting_privacy',
    terms: 'setting_terms',
    rate: 'setting_rate',
  };
  const title = t(titleKeyMap[detail], 'Settings');

  return (
    <>
      <Header onBack={onBack} title={title} />
      {detail === 'language' && (
        <View style={styles.detailContent}>
          {(['English', 'Hindi', 'Gujarati', 'Marathi'] as const).map((item) => (
            <Pressable key={item} onPress={() => void setLanguage(item)} style={styles.detailRow}>
              <Text style={styles.detailRowText}>{item}</Text>
              <Text style={styles.radio}>{language === item ? '●' : '○'}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {detail === 'notification' && (
        <View style={styles.detailContent}>
          <View style={styles.detailRow}>
            <View>
              <Text style={styles.detailRowText}>{t('push_notifications', 'Push Notifications')}</Text>
              <Text style={styles.detailHint}>{t('push_notifications_desc', 'Template and app updates')}</Text>
            </View>
            <Switch onValueChange={setPushEnabled} value={pushEnabled} />
          </View>
          <View style={styles.detailRow}>
            <View>
              <Text style={styles.detailRowText}>{t('campaign_alerts', 'Campaign Alerts')}</Text>
              <Text style={styles.detailHint}>{t('campaign_alerts_desc', 'Political campaign reminders')}</Text>
            </View>
            <Switch onValueChange={setCampaignEnabled} value={campaignEnabled} />
          </View>
        </View>
      )}
      {(detail === 'privacy' || detail === 'terms') && (
        <ScrollView style={styles.policyScroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.policyHeading}>{title}</Text>
          <Text style={styles.policyText}>
            {detail === 'privacy'
              ? 'We respect your privacy. Profile information and created posts are used only to provide the BJP Post Maker features. Your images remain under your control and are shared only when you choose to share them.'
              : 'By using BJP Post Maker, you agree to use templates and generated posts responsibly. Do not upload unlawful content or misuse third-party images. You remain responsible for posts you create and share.'}
          </Text>
          <Text style={styles.policyHeading}>Your choices</Text>
          <Text style={styles.policyText}>
            You can manage notifications, language, downloaded content and account information from this Settings area.
          </Text>
        </ScrollView>
      )}
      {detail === 'rate' && (
        <View style={styles.ratingBox}>
          <Text style={styles.ratingTitle}>{t('rate_title', 'Enjoying BJP Post Maker?')}</Text>
          <Text style={styles.ratingSubtitle}>{t('rate_subtitle', 'Tap a star to rate your experience.')}</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable key={star} onPress={() => setRating(star)}>
                <Text style={[styles.ratingStar, star <= rating && styles.ratingStarActive]}>★</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            disabled={!rating}
            onPress={() => Alert.alert('Thank you!', `You rated the app ${rating} stars.`)}
            style={[styles.settingAction, styles.ratingSubmitButton, !rating && styles.disabledAction]}>
            <Text style={styles.settingActionText}>{t('rate_submit', 'Submit Rating')}</Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

export function SettingsScreen({
  onBack,
  onLogout,
  onHome,
  onTemplates,
  onCreate,
  onDownloads,
  onProfile,
  onSubscription,
}: {
  onBack: () => void;
  onLogout: () => void;
  onHome: () => void;
  onTemplates: () => void;
  onCreate: () => void;
  onDownloads: () => void;
  onProfile: () => void;
  onSubscription: () => void;
}) {
  const { language, t } = useLanguage();
  const [detail, setDetail] = useState<SettingKey | null>(null);
  const [showLogout, setShowLogout] = useState(false);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!detail) return false;
      setDetail(null);
      return true;
    });
    return () => subscription.remove();
  }, [detail]);

  const getRowLabel = (key: SettingKey | 'subscription' | 'logout') => {
    switch (key) {
      case 'language':
        return t('setting_language', 'Language');
      case 'notification':
        return t('setting_notification', 'Notification');
      case 'privacy':
        return t('setting_privacy', 'Privacy Policy');
      case 'terms':
        return t('setting_terms', 'Terms & Conditions');
      case 'rate':
        return t('setting_rate', 'Rate Us');
      case 'subscription':
        return t('setting_subscription', 'Subscription');
      case 'logout':
        return t('setting_logout', 'Logout');
    }
  };

  return (
    <Canvas>
      {detail ? (
        <SettingsDetail detail={detail} onBack={() => setDetail(null)} />
      ) : (
        <>
          <Header onBack={onBack} title={t('settings_title', 'Settings')} />
          <View style={styles.settingsList}>
            {settingRows.map((row) => (
              <Pressable
                key={row.key}
                onPress={() => {
                  if (row.key === 'logout') {
                    setShowLogout(true);
                  } else if (row.key === 'subscription') {
                    onSubscription();
                  } else {
                    setDetail(row.key);
                  }
                }}
                style={styles.settingsRow}>
                <View style={styles.settingsRowIconWrap}>
                  <Image source={row.icon} style={styles.settingsRowIcon} resizeMode="contain" />
                </View>
                <Text style={[styles.settingsRowText, row.key === 'logout' && styles.logoutText]}>
                  {getRowLabel(row.key)}
                </Text>
                {row.key === 'language' && <Text style={styles.languageValue}>{language}</Text>}
                {row.key !== 'logout' && <Text style={styles.settingsChevron}>›</Text>}
              </Pressable>
            ))}
          </View>
        </>
      )}
      <BottomNav
        active="profile"
        onCreate={onCreate}
        onDownloads={onDownloads}
        onHome={onHome}
        onProfile={onProfile}
        onTemplates={onTemplates}
      />
      <Modal
        animationType="fade"
        onRequestClose={() => setShowLogout(false)}
        transparent
        visible={showLogout}>
        <View style={styles.modalOverlay}>
          <View style={styles.logoutModal}>
            <View style={styles.logoutModalIcon}>
              <Text style={styles.logoutModalIconText}>↪</Text>
            </View>
            <Text style={styles.logoutModalTitle}>{t('setting_logout', 'Logout')}</Text>
            <Text style={styles.logoutModalMessage}>
              {t('logout_confirm', 'Are you sure you want to logout from BJP Post Maker?')}
            </Text>
            <View style={styles.logoutModalActions}>
              <Pressable onPress={() => setShowLogout(false)} style={styles.cancelLogoutButton}>
                <Text style={styles.cancelLogoutIcon}>×</Text>
                <Text style={styles.cancelLogoutText}>{t('cancel', 'Cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowLogout(false);
                  onLogout();
                }}
                style={styles.confirmLogoutButton}>
                <Text style={styles.confirmLogoutIcon}>✓</Text>
                <Text style={styles.confirmLogoutText}>{t('ok', 'OK')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Canvas>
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
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: { color: '#01111E', fontFamily: 'Inter_700Bold', fontSize: 28, lineHeight: 32 },
  headerTitle: {
    flex: 1,
    marginLeft: 4,
    color: '#FF6F00',
    fontFamily: 'Poppins_700Bold',
    fontSize: 18,
    lineHeight: 24,
  },
  profileHero: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 108,
    backgroundColor: ORANGE,
    paddingHorizontal: 20,
    paddingTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
  },
  profilePhoto: { width: 56, height: 56, borderRadius: 28 },
  profileHeading: { flex: 1, marginLeft: 14, marginRight: 8 },
  profileName: { color: BG, fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
  profileNameInput: { height: 25, color: BG, borderBottomWidth: 1, borderColor: BG, fontFamily: 'Poppins_700Bold', fontSize: 16, paddingVertical: 0 },
  profileRole: { color: BG, fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20 },
  profileRoleInput: {
    height: 22,
    color: BG,
    borderBottomWidth: 1,
    borderColor: BG,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    paddingVertical: 0,
    marginTop: 2,
  },
  profileLoader: { marginTop: 48 },
  settingsButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: { width: 22, height: 22, tintColor: BG },
  profilePanel: {
    position: 'absolute',
    left: 0,
    top: 100,
    width: W,
    bottom: 70,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: BG,
    paddingTop: 28,
  },
  profileRows: { marginHorizontal: 30, borderTopWidth: 0.5, borderColor: '#DED8E1' },
  profileRow: { height: 48, borderBottomWidth: 0.5, borderColor: '#DED8E1', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  profileRowLabel: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18 },
  profileRowValue: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'right' },
  profileRowInput: { width: 170, height: 32, borderBottomWidth: 0.5, borderColor: '#6B7280', paddingVertical: 0, fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'right' },
  editProfileButton: { height: 40, marginHorizontal: 39, marginTop: 28, borderWidth: 1, borderColor: '#6B7280', borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  editProfileText: { color: '#6B7280', fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
  pressed: { opacity: 0.72 },
  createSearch: {
    position: 'absolute',
    left: 20,
    top: 68,
    right: 20,
    height: 40,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
  },
  createSearchIcon: { color: '#6B7280', fontSize: 16 },
  createSearchInput: {
    flex: 1,
    height: 40,
    paddingVertical: 0,
    paddingHorizontal: 8,
    color: '#000',
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  getStarted: {
    position: 'absolute',
    left: 20,
    top: 120,
    color: '#FF6F00',
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    lineHeight: 20,
  },
  createOptions: {
    position: 'absolute',
    left: 16,
    top: 150,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  createOption: { width: 64, alignItems: 'center' },
  createOptionCircle: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  optionSelected: { borderWidth: 3, borderColor: '#FF6F00' },
  createOptionIcon: { width: 36, height: 36 },
  createOptionLabel: {
    width: 68,
    marginTop: 6,
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    lineHeight: 12,
    textAlign: 'center',
  },
  postCanvas: {
    position: 'absolute',
    left: 20,
    top: 250,
    right: 20,
    height: 300,
    borderWidth: 0.5,
    borderColor: '#6B7280',
    backgroundColor: '#F5F5F5',
    overflow: 'hidden',
    borderRadius: 12,
  },
  photoFrame: { flex: 1, width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  checkerboard: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#E8E8E8',
  },
  uploadedPhoto: { width: '100%', height: '100%' },
  bgRemovedBadge: {
    position: 'absolute',
    right: 8,
    top: 8,
    backgroundColor: '#138808',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  bgRemovedBadgeText: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 9 },
  photoActions: {
    position: 'absolute',
    left: 20,
    top: 560,
    right: 20,
    flexDirection: 'row',
    gap: 8,
  },
  secondaryAction: {
    flex: 1,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: ORANGE,
    backgroundColor: '#FFF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: { color: ORANGE, fontFamily: 'Inter_700Bold', fontSize: 10 },
  emptyCanvas: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  emptyCanvasIcon: { width: 65, height: 65, opacity: 0.42 },
  emptyCanvasTitle: { marginTop: 12, fontFamily: 'Poppins_700Bold', fontSize: 16 },
  emptyCanvasHelp: { marginTop: 5, color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'center' },
  createPostButton: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 600,
    height: 44,
    borderRadius: 10,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: { opacity: 0.55 },
  createPostButtonText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 16, lineHeight: 24 },
  settingsList: { position: 'absolute', left: 20, top: 68, right: 20 },
  settingsRow: {
    height: 50,
    borderBottomWidth: 0.5,
    borderColor: '#DED8E1',
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingsRowIconWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsRowIcon: { width: 15, height: 15 },
  settingsRowText: {
    flex: 1,
    marginLeft: 15,
    marginRight: 8,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: '#111827',
  },
  logoutText: { color: '#FF383C' },
  languageValue: {
    marginRight: 8,
    color: '#6B7280',
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
  },
  settingsChevron: {
    width: 16,
    color: '#6B7280',
    fontSize: 20,
    lineHeight: 22,
    textAlign: 'right',
  },
  detailContent: { position: 'absolute', left: 20, top: 68, right: 20 },
  detailRow: { minHeight: 54, borderBottomWidth: 0.5, borderColor: '#DED8E1', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  detailRowText: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20 },
  detailHint: { color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  radio: { color: ORANGE, fontSize: 20 },
  passwordForm: { position: 'absolute', left: 20, top: 72, right: 20, gap: 15 },
  settingInput: { height: 42, borderWidth: 0.5, borderColor: '#6B7280', borderRadius: 5, paddingHorizontal: 12, fontFamily: 'Inter_400Regular', fontSize: 12 },
  settingAction: { height: 42, borderRadius: 5, backgroundColor: ORANGE, alignItems: 'center', justifyContent: 'center' },
  ratingSubmitButton: { width: 220 },
  settingActionText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 14 },
  disabledAction: { opacity: 0.45 },
  policyScroll: { position: 'absolute', left: 20, top: 72, right: 20, bottom: 90 },
  policyHeading: { marginTop: 14, color: '#FF6F00', fontFamily: 'Poppins_700Bold', fontSize: 15, lineHeight: 22 },
  policyText: { marginTop: 8, color: '#3B3B3B', fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 20 },
  ratingBox: { position: 'absolute', left: 20, top: 88, right: 20, alignItems: 'center' },
  ratingTitle: { fontFamily: 'Poppins_700Bold', fontSize: 18, lineHeight: 26 },
  ratingSubtitle: { marginTop: 6, color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 12 },
  starsRow: { marginVertical: 28, flexDirection: 'row', gap: 9 },
  ratingStar: { color: '#E0E0E0', fontSize: 38 },
  ratingStarActive: { color: '#FFC107' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(1,17,30,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  logoutModal: { width: '100%', maxWidth: 335, borderRadius: 16, backgroundColor: BG, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 20, alignItems: 'center' },
  logoutModalIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFF0E5', alignItems: 'center', justifyContent: 'center' },
  logoutModalIconText: { color: '#FF383C', fontFamily: 'Inter_700Bold', fontSize: 27 },
  logoutModalTitle: { marginTop: 12, fontFamily: 'Poppins_700Bold', fontSize: 19, lineHeight: 27 },
  logoutModalMessage: { marginTop: 6, color: '#6B7280', fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  logoutModalActions: { width: '100%', marginTop: 22, flexDirection: 'row', gap: 12 },
  cancelLogoutButton: { flex: 1, height: 42, borderWidth: 1, borderColor: '#6B7280', borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  cancelLogoutIcon: { color: '#6B7280', fontFamily: 'Inter_700Bold', fontSize: 20, lineHeight: 22 },
  cancelLogoutText: { color: '#6B7280', fontFamily: 'Poppins_700Bold', fontSize: 13 },
  confirmLogoutButton: { flex: 1, height: 42, borderRadius: 6, backgroundColor: '#FF383C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  confirmLogoutIcon: { color: '#FFF', fontFamily: 'Inter_700Bold', fontSize: 16 },
  confirmLogoutText: { color: '#FFF', fontFamily: 'Poppins_700Bold', fontSize: 13 },
});
