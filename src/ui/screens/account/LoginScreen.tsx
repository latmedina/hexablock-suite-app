import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export type AuthMode = 'login' | 'register';
export type TranslateFn = (key: string) => string;

export interface LoginScreenProps {
  /** i18n translator (zero hard-coded visible text in screens). */
  readonly t: TranslateFn;
  readonly onSubmit: (credentials: {
    readonly email: string;
    readonly password: string;
    readonly mode: AuthMode;
    readonly username?: string;
  }) => void | Promise<void>;
  readonly onLogout?: () => void | Promise<void>;
  readonly onSyncNow?: () => void | Promise<void>;
  readonly onBack?: () => void;
  readonly authenticatedEmail?: string;
  readonly authenticatedUsername?: string;
  readonly loading?: boolean;
  readonly errorKey?: string;
  readonly statusKey?: string;
}

const PLACEHOLDER_COLOR = '#7b8794';

/** Account authentication screen (login / register with username / sync / sign-out). */
export const LoginScreen = ({
  t,
  onSubmit,
  onLogout,
  onSyncNow,
  onBack,
  authenticatedEmail,
  authenticatedUsername,
  loading = false,
  errorKey,
  statusKey,
}: LoginScreenProps) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (authenticatedEmail !== undefined) {
    const displayName = authenticatedUsername ?? authenticatedEmail;
    const initial = displayName.trim().charAt(0).toUpperCase() || '?';
    return (
      <ScrollView contentContainerStyle={styles.container}>
        {onBack !== undefined ? (
          <View style={styles.header}>
            <Pressable testID="account-back" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
              <Text style={styles.backText}>{t('game.exit')}</Text>
            </Pressable>
            <Text testID="account-title" style={styles.title}>
              {t('account.signedInTitle')}
            </Text>
          </View>
        ) : (
          <Text testID="account-title" style={styles.title}>
            {t('account.signedInTitle')}
          </Text>
        )}
        <View style={styles.card}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.profileInfo}>
              {authenticatedUsername !== undefined && (
                <Text testID="account-username" style={styles.usernameText}>
                  {authenticatedUsername}
                </Text>
              )}
              <Text testID="account-email" style={styles.subtitle}>
                {authenticatedEmail}
              </Text>
            </View>
          </View>
          {statusKey !== undefined && (
            <View style={styles.statusBox}>
              <Text testID="account-status" style={styles.status}>
                {t(statusKey)}
              </Text>
            </View>
          )}
          {errorKey !== undefined && (
            <View style={styles.errorBox}>
              <Text testID="auth-error" style={styles.error}>
                {t(errorKey)}
              </Text>
            </View>
          )}
          {loading && (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color="#1e88e5" />
              <Text testID="auth-loading-hint" style={styles.loadingHint}>
                {t('api.wakingServer')}
              </Text>
            </View>
          )}
          {onSyncNow !== undefined && (
            <Pressable
              testID="account-sync-button"
              accessibilityRole="button"
              style={[styles.secondaryButton, loading && styles.disabledButton]}
              onPress={() => void onSyncNow()}
              disabled={loading}
            >
              <Text style={styles.secondaryButtonText}>
                {t(loading ? 'account.syncing' : 'account.syncNow')}
              </Text>
            </Pressable>
          )}
          {onLogout !== undefined && (
            <Pressable
              testID="account-logout-button"
              accessibilityRole="button"
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={() => void onLogout()}
              disabled={loading}
            >
              <Text style={styles.primaryButtonText}>{t('account.logout')}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    );
  }

  const handleSubmit = () => {
    const trimmedUsername = username.trim();
    void onSubmit({
      email: email.trim(),
      password,
      mode,
      ...(mode === 'register' && trimmedUsername.length > 0
        ? { username: trimmedUsername }
        : {}),
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {onBack !== undefined ? (
        <View style={styles.header}>
          <Pressable testID="account-back" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
            <Text style={styles.backText}>{t('game.exit')}</Text>
          </Pressable>
          <Text testID="auth-heading" style={styles.title}>
            {t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}
          </Text>
        </View>
      ) : (
        <Text testID="auth-heading" style={styles.title}>
          {t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}
        </Text>
      )}

      <View style={styles.card}>
        {mode === 'register' && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('auth.usernameLabel')}</Text>
            <TextInput
              testID="auth-username-input"
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder={t('auth.usernamePlaceholder')}
              placeholderTextColor={PLACEHOLDER_COLOR}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={24}
            />
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{t('auth.emailLabel')}</Text>
          <TextInput
            testID="auth-email-input"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.emailPlaceholder')}
            placeholderTextColor={PLACEHOLDER_COLOR}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>{t('auth.passwordLabel')}</Text>
          <TextInput
            testID="auth-password-input"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder={t('auth.passwordPlaceholder')}
            placeholderTextColor={PLACEHOLDER_COLOR}
            secureTextEntry
          />
        </View>

        {errorKey !== undefined && (
          <View style={styles.errorBox}>
            <Text testID="auth-error" style={styles.error}>
              {t(errorKey)}
            </Text>
          </View>
        )}

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color="#1e88e5" />
            <Text testID="auth-loading-hint" style={styles.loadingHint}>
              {t('api.wakingServer')}
            </Text>
          </View>
        )}

        <Pressable
          testID="auth-submit-button"
          accessibilityRole="button"
          style={[styles.primaryButton, loading && styles.disabledButton]}
          disabled={loading}
          onPress={handleSubmit}
        >
          <Text style={styles.primaryButtonText}>
            {t(mode === 'login' ? 'auth.loginAction' : 'auth.registerAction')}
          </Text>
        </Pressable>

        <Pressable
          testID="auth-toggle-mode"
          accessibilityRole="button"
          style={styles.linkButton}
          onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          <Text style={styles.linkText}>
            {t(mode === 'login' ? 'auth.switchToRegister' : 'auth.switchToLogin')}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 16, backgroundColor: '#eef2f7' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { minHeight: 44, paddingHorizontal: 15, borderRadius: 13, backgroundColor: '#1e293b', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    padding: 20,
    gap: 14,
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#1e88e5', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#ffffff', fontSize: 22, fontWeight: '800' },
  profileInfo: { flex: 1, gap: 2 },
  usernameText: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  title: { fontSize: 24, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 14, color: '#64748b' },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: '#334155', marginLeft: 2 },
  input: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0f172a',
  },
  statusBox: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', borderRadius: 12, padding: 10 },
  status: { fontSize: 14, fontWeight: '700', color: '#15803d', textAlign: 'center' },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 10,
  },
  loadingHint: { flex: 1, fontSize: 13, fontWeight: '600', color: '#1d4ed8' },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 10 },
  error: { color: '#b91c1c', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  primaryButton: {
    backgroundColor: '#1e88e5',
    borderRadius: 14,
    minHeight: 48,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  secondaryButton: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    minHeight: 48,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  disabledButton: { opacity: 0.5 },
  linkButton: { alignItems: 'center', padding: 8 },
  linkText: { color: '#1e88e5', fontWeight: '700', fontSize: 15 },
});
