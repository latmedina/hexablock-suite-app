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
  screen: { padding: 20, gap: 16, backgroundColor: '#f4f6fa', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  title: { fontSize: 26, fontWeight: '800', color: '#1f2933' },
  card: { borderRadius: 18, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#e1e5ec', paddingHorizontal: 16 },
  apiCard: { borderRadius: 18, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#e1e5ec', padding: 16, gap: 10 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#eef0f4' },
  label: { fontSize: 17, color: '#1f2933', flexShrink: 1 },
  language: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: '#c5cad3', justifyContent: 'center' },
  languageText: { fontSize: 15, fontWeight: '600', color: '#1f2933' },
  input: { borderWidth: 1, borderColor: '#cbd2d9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#1f2933' },
  apiFooter: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  saveButton: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  saveText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  savedHint: { fontSize: 14, fontWeight: '600', color: '#2b8a3e' },
});
