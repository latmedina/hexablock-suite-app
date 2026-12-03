import { useState } from 'react';
import {
  Pressable,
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
  }) => void | Promise<void>;
  readonly onLogout?: () => void | Promise<void>;
  readonly authenticatedEmail?: string;
  readonly loading?: boolean;
  readonly errorKey?: string;
}

/** Account authentication screen (login / register / sign-out) driven purely by ViewModel props. */
export const LoginScreen = ({
  t,
  onSubmit,
  onLogout,
  authenticatedEmail,
  loading = false,
  errorKey,
}: LoginScreenProps) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (authenticatedEmail !== undefined) {
    return (
      <View style={styles.container}>
        <Text testID="account-title" style={styles.title}>
          {t('account.signedInTitle')}
        </Text>
        <Text testID="account-email" style={styles.subtitle}>
          {authenticatedEmail}
        </Text>
        {onLogout !== undefined && (
          <Pressable
            testID="account-logout-button"
            style={styles.primaryButton}
            onPress={() => void onLogout()}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>{t('account.logout')}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text testID="auth-heading" style={styles.title}>
        {t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}
      </Text>

      <TextInput
        testID="auth-email-input"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder={t('auth.emailPlaceholder')}
        autoCapitalize="none"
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
        style={styles.primaryButton}
        disabled={loading}
        onPress={() => void onSubmit({ email: email.trim(), password, mode })}
      >
        <Text style={styles.primaryButtonText}>
          {t(mode === 'login' ? 'auth.loginAction' : 'auth.registerAction')}
        </Text>
      </Pressable>

      <Pressable
        testID="auth-toggle-mode"
        style={styles.linkButton}
        onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
      >
        <Text style={styles.linkText}>
          {t(mode === 'login' ? 'auth.switchToRegister' : 'auth.switchToLogin')}
        </Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, gap: 12, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 16 },
  input: { borderWidth: 1, borderColor: '#cbd2d9', borderRadius: 8, padding: 12 },
  error: { color: '#d32f2f', fontSize: 14 },
  primaryButton: {
    backgroundColor: '#1e88e5',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#ffffff', fontWeight: '600' },
  linkButton: { alignItems: 'center', padding: 8 },
  linkText: { color: '#1e88e5' },
});
