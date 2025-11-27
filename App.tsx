import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardTypeOptions,
  Platform,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

const PROFILE_KEY = 'velvet-card-profile';
const ACCENT_OPTIONS = ['#7B5CFF', '#0EA5E9', '#EC4899', '#16A34A', '#F97316', '#111827'];

interface Profile {
  fullName: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  bio: string;
  location: string;
  accent: string;
}

type AppMode = 'onboarding' | 'editing' | 'dashboard';

type NfcModule = typeof import('react-native-nfc-manager');

const emptyProfile: Profile = {
  fullName: '',
  role: 'مؤسس مشارك',
  company: 'VELVET LAB',
  email: '',
  phone: '',
  website: 'https://',
  bio: 'بطاقة ذكية تحتفظ بكل التفاصيل المهمة عنك في مكانٍ واحد.',
  location: 'الرياض، المملكة العربية السعودية',
  accent: ACCENT_OPTIONS[0],
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [mode, setMode] = useState<AppMode>('onboarding');
  const [draft, setDraft] = useState<Profile>(emptyProfile);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(PROFILE_KEY);
        if (stored) {
          const nextProfile: Profile = JSON.parse(stored);
          setProfile(nextProfile);
          setMode('dashboard');
        }
      } catch (error) {
        console.warn('failed to load profile', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const beginEditing = (source?: Profile | null) => {
    setDraft(source ?? profile ?? emptyProfile);
    setMode('editing');
  };

  const handleSaveProfile = async (nextProfile: Profile) => {
    try {
      setSaving(true);
      await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(nextProfile));
      setProfile(nextProfile);
      setMode('dashboard');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.log(error);
      Alert.alert('لم يتم الحفظ', 'تأكد من منح التطبيق الصلاحيات اللازمة ثم حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const handleShare = async () => {
    if (!profile) return;
    try {
      await Share.share({ message: buildVCard(profile) });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (error) {
      console.log(error);
      Alert.alert('لم يتم الإرسال');
    }
  };

  const handleReset = async () => {
    Alert.alert('إعادة التهيئة', 'سيتم حذف البطاقة المخزنة نهائيًا.', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          await SecureStore.deleteItemAsync(PROFILE_KEY);
          setProfile(null);
          setDraft(emptyProfile);
          setMode('onboarding');
        },
      },
    ]);
  };

  const renderContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#ffffff" />
          <Text style={styles.loadingText}>جار التحميل…</Text>
        </View>
      );
    }

    if (mode === 'editing') {
      return (
        <ProfileForm
          value={draft}
          onChange={setDraft}
          onSubmit={() => handleSaveProfile(draft)}
          onCancel={() => (profile ? setMode('dashboard') : setMode('onboarding'))}
          saving={saving}
        />
      );
    }

    if (profile) {
      return (
        <View style={styles.dashboard}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>بطاقة واحدة لكل تفاصيلك</Text>
              <Text style={styles.pageTitle}>{profile.fullName.split(' ')[0]}، بطاقتك جاهزة</Text>
              <Text style={styles.subtitle}>يمكنك مشاركتها أو كتابة البيانات على بطاقة NFC حقيقية.</Text>
            </View>
            <TouchableOpacity onPress={() => beginEditing(profile)} style={styles.editChip}>
              <Ionicons name="create-outline" size={18} color="#C3C9FF" />
            </TouchableOpacity>
          </View>

          <BusinessCard profile={profile} />

          <View style={styles.actionsRow}>
            <ActionButton icon="share-outline" label="مشاركة" onPress={handleShare} />
            <ActionButton icon="repeat-outline" label="إعادة الضبط" variant="ghost" onPress={handleReset} />
          </View>

          <SectionCard title="تفاصيل التواصل" description="كل ما يحتاجه عميلك للتواصل فورًا">
            {getProfileRows(profile).map((row) => (
              <InfoRow key={row.label} icon={row.icon} label={row.label} value={row.value} />
            ))}
          </SectionCard>

          <SectionCard title="نبذة سريعة">
            <Text style={styles.bioText}>{profile.bio}</Text>
          </SectionCard>

          <NfcWriter profile={profile} />
        </View>
      );
    }

    return <Onboarding onStart={() => beginEditing(null)} />;
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll}>{renderContent()}</ScrollView>
    </SafeAreaView>
  );
}

const Onboarding = ({ onStart }: { onStart: () => void }) => {
  return (
    <LinearGradient colors={['#0f0f15', '#050509'] as const} style={styles.onboarding}>
      <Text style={styles.kicker}>VELVET NFC</Text>
      <Text style={styles.heroTitle}>بطاقة أعمال غنية بلمسة واحدة</Text>
      <Text style={styles.heroSubtitle}>
        صمّم بطاقة رقمية أنيقة، احفظ تفاصيلك مرة واحدة، وانسخها مباشرة إلى أي بطاقة تقبل NFC.
      </Text>

      <View style={styles.featureList}>
        {['ملف شخصي متكامل', 'نمط تصميم مستوحى من منتجات أبل', 'لوحة تحكم منطقية وسريعة'].map((feature) => (
          <View key={feature} style={styles.featureRow}>
            <Ionicons name="checkmark-circle" size={20} color="#4ade80" />
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.primaryBtn} onPress={onStart}>
        <Text style={styles.primaryBtnText}>ابدأ الآن</Text>
      </TouchableOpacity>
    </LinearGradient>
  );
};

interface ProfileFormProps {
  value: Profile;
  onChange: (next: Profile) => void;
  onSubmit: () => void;
  onCancel: () => void;
  saving: boolean;
}

const ProfileForm = ({ value, onChange, onSubmit, onCancel, saving }: ProfileFormProps) => {
  const disableSave = !value.fullName.trim() || !value.email.trim();
  const updateField = (key: keyof Profile, fieldValue: string) => {
    onChange({ ...value, [key]: fieldValue });
  };

  return (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>بيانات البطاقة</Text>
      <Text style={styles.sectionSubtitle}>املأ التفاصيل وسيتم حفظها على جهازك فورًا.</Text>

      <InputField
        label="الاسم الكامل"
        value={value.fullName}
        onChangeText={(text) => updateField('fullName', text)}
        placeholder="مثال: فيصل الحربي"
      />
      <InputField
        label="المسمى الوظيفي"
        value={value.role}
        onChangeText={(text) => updateField('role', text)}
        placeholder="الرئيس التنفيذي"
      />
      <InputField label="الشركة" value={value.company} onChangeText={(text) => updateField('company', text)} placeholder="اسم الشركة" />
      <InputField
        label="البريد الإلكتروني"
        value={value.email}
        onChangeText={(text) => updateField('email', text)}
        placeholder="you@brand.com"
        keyboardType="email-address"
      />
      <InputField
        label="رقم الهاتف"
        value={value.phone}
        onChangeText={(text) => updateField('phone', text)}
        placeholder="05xxxxxxxx"
        keyboardType="phone-pad"
      />
      <InputField
        label="الموقع الإلكتروني"
        value={value.website}
        onChangeText={(text) => updateField('website', text)}
        placeholder="https://"
        autoCapitalize="none"
      />
      <InputField label="الموقع" value={value.location} onChangeText={(text) => updateField('location', text)} placeholder="الرياض، السعودية" />
      <InputField
        label="نبذة مختصرة"
        value={value.bio}
        onChangeText={(text) => updateField('bio', text)}
        placeholder="رسالتك وقصتك"
        multiline
      />

      <Text style={styles.sectionSubtitle}>اختر لون البطاقة</Text>
      <View style={styles.colorsRow}>
        {ACCENT_OPTIONS.map((color) => (
          <TouchableOpacity
            key={color}
            style={[styles.colorSwatch, { backgroundColor: color }, value.accent === color && styles.colorSwatchActive]}
            onPress={() => updateField('accent', color)}
          />
        ))}
      </View>

      <TouchableOpacity style={[styles.primaryBtn, disableSave && { opacity: 0.5 }]} disabled={disableSave || saving} onPress={onSubmit}>
        <Text style={styles.primaryBtnText}>{saving ? 'جار الحفظ…' : 'حفظ البطاقة'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryBtn} onPress={onCancel}>
        <Text style={styles.secondaryBtnText}>رجوع</Text>
      </TouchableOpacity>
    </View>
  );
};

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
}

const InputField = ({ label, ...rest }: InputFieldProps) => {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput {...rest} style={[styles.input, rest.multiline && styles.inputMultiline]} placeholderTextColor="rgba(255,255,255,0.35)" />
    </View>
  );
};

const BusinessCard = ({ profile }: { profile: Profile }) => {
  const gradient = useMemo<[string, string]>(() => [profile.accent, shadeColor(profile.accent, -30)], [profile.accent]);
  const initials = getInitials(profile.fullName);
  const rows = getProfileRows(profile).slice(0, 3);

  return (
    <LinearGradient colors={gradient} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName}>{profile.fullName}</Text>
          <Text style={styles.cardMeta}>{profile.role}</Text>
          <Text style={styles.cardMeta}>{profile.company}</Text>
        </View>
      </View>

      <View style={styles.divider} />
      {rows.map((row) => (
        <View key={row.label} style={styles.cardRow}>
          <Ionicons name={row.icon} size={18} color="rgba(255,255,255,0.85)" />
          <Text style={styles.cardRowText}>{row.value}</Text>
        </View>
      ))}
    </LinearGradient>
  );
};

const InfoRow = ({ icon, label, value }: { icon: string; label: string; value: string }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoIcon}>
      <Ionicons name={icon as any} size={18} color="#A5ADFF" />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  </View>
);

const SectionCard = ({ title, description, children }: { title: string; description?: string; children: ReactNode }) => (
  <View style={styles.sectionCard}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {description ? <Text style={styles.sectionSubtitle}>{description}</Text> : null}
    {children}
  </View>
);

const ActionButton = ({
  icon,
  label,
  onPress,
  variant = 'solid',
}: {
  icon: string;
  label: string;
  onPress: () => void;
  variant?: 'solid' | 'ghost';
}) => (
  <TouchableOpacity onPress={onPress} style={[styles.actionBtn, variant === 'ghost' && styles.actionBtnGhost]}>
    <Ionicons name={icon as any} size={18} color={variant === 'ghost' ? '#94a3b8' : '#050509'} />
    <Text style={[styles.actionBtnText, variant === 'ghost' && styles.actionBtnGhostText]}>{label}</Text>
  </TouchableOpacity>
);

const NfcWriter = ({ profile }: { profile: Profile }) => {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [status, setStatus] = useState<'idle' | 'scanning' | 'success' | 'error'>('idle');
  const nfcModuleRef = useRef<NfcModule | null>(null);
  const isExpoGo = Constants.appOwnership === 'expo';

  useEffect(() => {
    let mounted = true;
    const prepare = async () => {
      if (Platform.OS === 'web') {
        setSupported(false);
        return;
      }

      if (isExpoGo) {
        setSupported(false);
        return;
      }

      try {
        const module = await import('react-native-nfc-manager');
        if (!mounted) return;
        nfcModuleRef.current = module;
        const manager = module.default;
        const isSupported = await manager.isSupported();
        if (!mounted) return;
        setSupported(isSupported);
        if (isSupported) {
          await manager.start();
        }
      } catch (error) {
        console.log('nfc start error', error);
        if (mounted) {
          setSupported(false);
        }
      }
    };

    prepare();
    return () => {
      mounted = false;
      const manager = nfcModuleRef.current?.default;
      manager?.cancelTechnologyRequest().catch(() => null);
    };
  }, [isExpoGo]);

  const writeToTag = async () => {
    const module = nfcModuleRef.current;
    if (!supported || !module) {
      Alert.alert(
        'NFC غير مدعوم',
        isExpoGo
          ? 'Expo Go لا يتضمن وحدات NFC، أنشئ Development Build لاستخدام هذه الميزة.'
          : 'استخدم بطاقة أو جهازًا يدعم NFC.'
      );
      return;
    }

    const manager = module.default;
    const { Ndef, NfcTech } = module;

    try {
      setStatus('scanning');
      await manager.requestTechnology(NfcTech.Ndef, {
        alertMessage: 'قرّب البطاقة لكتابة البيانات',
      });
      const bytes = Ndef.encodeMessage([Ndef.textRecord(buildVCard(profile))]);
      await manager.ndefHandler.writeNdefMessage(bytes);
      setStatus('success');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.log(error);
      setStatus('error');
      Alert.alert('لم يتم النسخ', 'تأكد من بقاء البطاقة بالقرب من الهاتف ثم حاول مرة أخرى.');
    } finally {
      manager.cancelTechnologyRequest().catch(() => null);
      setTimeout(() => setStatus('idle'), 1500);
    }
  };

  const statusCopy = isExpoGo
    ? 'Expo Go لا يمكنه الوصول لوحدة NFC. قم بإنشاء Development Build عبر Expo لاستخدام هذه الميزة.'
    : supported === false
    ? 'جهازك الحالي لا يدعم NFC، جرّب جهازًا أو بطاقة متوافقة.'
    : {
        idle: 'اضغط لبدء الكتابة ثم قرّب البطاقة المتوافقة مع NFC.',
        scanning: 'جارِ البحث عن بطاقة… استمر في تقريبها من الهاتف.',
        success: 'تمت الكتابة بنجاح، جرّب لمس البطاقة بهاتف آخر.',
        error: 'حدث خلل بسيط، حاول مجددًا.',
      }[status];

  const sectionDescription = isExpoGo
    ? 'هذه الميزة تتطلب تشغيل التطبيق في Development Build يدعم NFC (خارج Expo Go).'
    : supported === false
    ? 'جهازك الحالي لا يدعم NFC، لكن يمكنك مزامنة البيانات لاحقًا.'
    : undefined;

  return (
    <SectionCard title="النسخ إلى بطاقة NFC" description={sectionDescription}>
      <Text style={styles.nfcStatus}>{supported === null && !isExpoGo ? 'جار التحقق من توفر NFC…' : statusCopy}</Text>
      <TouchableOpacity style={styles.nfcBtn} onPress={writeToTag} disabled={!supported || status === 'scanning'}>
        <Ionicons name="radio-outline" size={20} color="#08090f" />
        <Text style={styles.nfcBtnText}>
          {isExpoGo
            ? 'غير متاح في Expo Go'
            : supported === false
            ? 'جهازك لا يدعم NFC'
            : status === 'scanning'
            ? 'انتظر...'
            : 'اكتب على بطاقة'}
        </Text>
      </TouchableOpacity>
    </SectionCard>
  );
};

const getProfileRows = (profile: Profile) => {
  return [
    { icon: 'call-outline', label: 'الجوال', value: profile.phone },
    { icon: 'mail-outline', label: 'البريد', value: profile.email },
    { icon: 'earth-outline', label: 'الموقع الإلكتروني', value: profile.website },
    { icon: 'pin-outline', label: 'الموقع الجغرافي', value: profile.location },
  ].filter((row) => row.value?.trim());
};

const shadeColor = (hex: string, amount: number) => {
  const col = hex.replace('#', '');
  const num = parseInt(col, 16);
  let r = (num >> 16) + amount;
  let g = ((num >> 8) & 0x00ff) + amount;
  let b = (num & 0x0000ff) + amount;
  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};

const getInitials = (value: string) => {
  const parts = value.trim().split(' ').filter(Boolean);
  if (!parts.length) return 'V';
  const initials = parts.slice(0, 2).map((part) => part[0].toUpperCase());
  return initials.join('');
};

const buildVCard = (profile: Profile) => {
  const rows = [
    'BEGIN:VCARD',
    'VERSION:4.0',
    `FN:${profile.fullName}`,
    `ORG:${profile.company}`,
    `TITLE:${profile.role}`,
    profile.phone ? `TEL;TYPE=cell:${profile.phone}` : null,
    profile.email ? `EMAIL;TYPE=work:${profile.email}` : null,
    profile.website ? `URL:${profile.website}` : null,
    profile.location ? `ADR;TYPE=work:${profile.location}` : null,
    profile.bio ? `NOTE:${profile.bio}` : null,
    'END:VCARD',
  ].filter(Boolean);

  return rows.join('\n');
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#020308',
  },
  scroll: {
    padding: 24,
    paddingBottom: 120,
  },
  loadingCard: {
    backgroundColor: '#0c0f1a',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
  },
  onboarding: {
    borderRadius: 32,
    padding: 28,
    gap: 18,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'right',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  featureList: {
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    color: '#e2e8f0',
    fontSize: 15,
    textAlign: 'right',
  },
  primaryBtn: {
    backgroundColor: '#f8fafc',
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#050509',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryBtn: {
    paddingVertical: 12,
  },
  secondaryBtnText: {
    color: '#a5b4fc',
    fontSize: 16,
    textAlign: 'center',
  },
  kicker: {
    color: '#7c83ff',
    letterSpacing: 2,
    fontSize: 12,
    textAlign: 'right',
  },
  headerRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  pageTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'right',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 15,
    marginTop: 8,
    textAlign: 'right',
  },
  editChip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(124,131,255,0.12)',
  },
  dashboard: {
    gap: 24,
  },
  card: {
    borderRadius: 28,
    padding: 24,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8,
  },
  cardHeader: {
    flexDirection: 'row-reverse',
    gap: 16,
    alignItems: 'center',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
  },
  cardName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'right',
  },
  cardMeta: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 14,
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 4,
  },
  cardRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  cardRowText: {
    color: '#fff',
    fontSize: 15,
    flex: 1,
    textAlign: 'right',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f4f6ff',
    flexDirection: 'row-reverse',
    gap: 8,
  },
  actionBtnText: {
    fontWeight: '600',
    color: '#050509',
  },
  actionBtnGhost: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  actionBtnGhostText: {
    color: '#cbd5f5',
  },
  sectionCard: {
    backgroundColor: '#0b0d16',
    borderRadius: 28,
    padding: 24,
    gap: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'right',
  },
  sectionSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'right',
  },
  infoRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 14,
  },
  infoIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(124,131,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    textAlign: 'right',
  },
  infoValue: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'right',
  },
  bioText: {
    color: '#e2e8f0',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  nfcStatus: {
    color: '#cbd5f5',
    lineHeight: 22,
    textAlign: 'right',
  },
  nfcBtn: {
    marginTop: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 22,
    paddingVertical: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nfcBtnText: {
    color: '#050509',
    fontWeight: '600',
  },
  formCard: {
    backgroundColor: '#080911',
    padding: 24,
    borderRadius: 28,
    gap: 14,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    textAlign: 'right',
  },
  input: {
    backgroundColor: '#0f101a',
    borderRadius: 16,
    padding: 14,
    color: '#fff',
    textAlign: 'right',
    fontSize: 15,
  },
  inputMultiline: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  colorsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 12,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: '#ffffff',
  },
});
