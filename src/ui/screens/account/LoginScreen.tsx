import { useState } from 'react';
import {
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
            <Text testID="account-status" style={styles.status}>
              {t(statusKey)}
            </Text>
          )}
          {errorKey !== undefined && (
            <Text testID="auth-error" style={styles.error}>
              {t(errorKey)}
            </Text>
          )}
          {onSyncNow !== undefined && (
            <Pressable
              testID="account-sync-button"
              accessibilityRole="button"
              style={styles.secondaryButton}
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
              style={styles.primaryButton}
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
    <ScrollView contentContainerStyle={styles.container}>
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
          <TextInput
            testID="auth-username-input"
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder={t('auth.usernamePlaceholder')}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={24}
          />
        )}

        <TextInput
          testID="auth-email-input"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />

        <TextInput
          testID="auth-password-input"
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder={t('auth.passwordPlaceholder')}
          secureTextEntry
        />

        {errorKey !== undefined && (
          <Text testID="auth-error" style={styles.error}>
            {t(errorKey)}
          </Text>
        )}

        <Pressable
          testID="auth-submit-button"
          accessibilityRole="button"
          style={styles.primaryButton}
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
  container: { flexGrow: 1, padding: 20, gap: 16, backgroundColor: '#f4f6fa' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: '#ffffff', borderRadius: 18, borderWidth: 2, borderColor: '#e1e5ec', padding: 18, gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#1e88e5', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  profileInfo: { flex: 1, gap: 2 },
  usernameText: { fontSize: 20, fontWeight: '800', color: '#1f2933' },
  title: { fontSize: 24, fontWeight: '800', color: '#1f2933' },
  subtitle: { fontSize: 14, color: '#5b6573' },
  status: { fontSize: 14, fontWeight: '600', color: '#2b8a3e' },
  input: { borderWidth: 1, borderColor: '#cbd2d9', borderRadius: 10, padding: 12, fontSize: 16, color: '#1f2933' },
  error: { color: '#d32f2f', fontSize: 14, fontWeight: '600' },
  primaryButton: {
    backgroundColor: '#1e88e5',
    borderRadius: 12,
    minHeight: 46,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  secondaryButton: {
    backgroundColor: '#1f2933',
    borderRadius: 12,
    minHeight: 46,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  linkButton: { alignItems: 'center', padding: 8 },
  linkText: { color: '#1e88e5', fontWeight: '600' },
});
