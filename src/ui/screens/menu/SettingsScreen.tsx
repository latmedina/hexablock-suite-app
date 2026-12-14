import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

export interface SettingsScreenProps {
  readonly t: (key: string) => string;
  readonly musicOn: boolean;
  readonly effectsOn: boolean;
  readonly onToggleMusic: () => void;
  readonly onToggleEffects: () => void;
  readonly onToggleLanguage: () => void;
  readonly onBack: () => void;
  readonly apiUrl?: string;
  readonly onSaveApiUrl?: (url: string) => void | Promise<void>;
  readonly apiUrlSaved?: boolean;
}

const Row = ({ id, label, value, onChange }: { id: string; label: string; value: boolean; onChange: () => void }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Switch testID={id} accessibilityLabel={label} value={value} onValueChange={onChange} />
  </View>
);

/** Settings reached from the home screen: music, sound effects (mute), language and API server URL. */
export const SettingsScreen = ({
  t,
  musicOn,
  effectsOn,
  onToggleMusic,
  onToggleEffects,
  onToggleLanguage,
  onBack,
  apiUrl,
  onSaveApiUrl,
  apiUrlSaved = false,
}: SettingsScreenProps) => {
  const [draftUrl, setDraftUrl] = useState(apiUrl ?? '');

  useEffect(() => {
    if (apiUrl !== undefined) setDraftUrl(apiUrl);
  }, [apiUrl]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="settings-back" accessibilityRole="button" onPress={onBack} style={styles.back}>
          <Text style={styles.backText}>{t('game.exit')}</Text>
        </Pressable>
        <Text style={styles.title}>{t('settings.title')}</Text>
      </View>
      <View style={styles.card}>
        <Row id="settings-music" label={t('settings.music')} value={musicOn} onChange={onToggleMusic} />
        <Row id="settings-effects" label={t('settings.effects')} value={effectsOn} onChange={onToggleEffects} />
        <View style={styles.row}>
          <Text style={styles.label}>{t('settings.language')}</Text>
          <Pressable testID="settings-language" accessibilityRole="button" onPress={onToggleLanguage} style={styles.language}>
            <Text style={styles.languageText}>{t('app.language')}</Text>
          </Pressable>
        </View>
      </View>
      {apiUrl !== undefined && onSaveApiUrl !== undefined && (
        <View style={styles.apiCard}>
          <Text style={styles.label}>{t('settings.apiUrl')}</Text>
          <TextInput
            testID="settings-api-url"
            style={styles.input}
            value={draftUrl}
            onChangeText={setDraftUrl}
            placeholder={t('settings.apiUrlPlaceholder')}
            placeholderTextColor="#7b8794"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <View style={styles.apiFooter}>
            <Pressable
              testID="settings-api-url-save"
              accessibilityRole="button"
              onPress={() => void onSaveApiUrl(draftUrl)}
              style={styles.saveButton}
            >
              <Text style={styles.saveText}>{t('settings.saveApiUrl')}</Text>
            </Pressable>
            {apiUrlSaved && (
              <Text testID="settings-api-url-saved" style={styles.savedHint}>
                {t('settings.apiUrlSaved')}
              </Text>
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16, backgroundColor: '#eef2f7', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { minHeight: 44, paddingHorizontal: 15, borderRadius: 13, backgroundColor: '#1e293b', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  title: { fontSize: 25, fontWeight: '800', color: '#0f172a' },
  card: {
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    paddingHorizontal: 18,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  apiCard: {
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    padding: 18,
    gap: 10,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#eef2f7' },
  label: { fontSize: 16, fontWeight: '600', color: '#0f172a', flexShrink: 1 },
  language: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#cbd5e1', backgroundColor: '#f8fafc', justifyContent: 'center' },
  languageText: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  input: { borderWidth: 1.5, borderColor: '#cbd5e1', backgroundColor: '#f8fafc', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#0f172a' },
  apiFooter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  saveButton: { minHeight: 44, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#1e88e5', justifyContent: 'center' },
  saveText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  savedHint: { fontSize: 14, fontWeight: '700', color: '#15803d' },
});
