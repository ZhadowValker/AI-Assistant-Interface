import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import type { DrawerNavigationProp } from "@react-navigation/drawer";
import { useColors } from "@/hooks/useColors";
import { useSettings } from "@/context/SettingsContext";
import type { ProviderType } from "@/lib/ai-stream";

const PROVIDERS: { label: string; value: ProviderType; hint: string }[] = [
  { label: "OpenAI Compatible", value: "openai", hint: "OpenAI, Ollama, Groq, Together, LM Studio…" },
  { label: "Google Gemini", value: "gemini", hint: "gemini-1.5-pro, gemini-1.5-flash, gemma-3…" },
];

const PRESET_MODELS: Record<ProviderType, string[]> = {
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gemma3", "llama3.1", "codellama", "mistral"],
  gemini: ["gemini-1.5-pro", "gemini-1.5-flash", "gemma-3-27b-it", "gemma-3-9b-it"],
};

function SectionHeader({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionHeader, { color: colors.mutedForeground }]}>
      {title}
    </Text>
  );
}

function SettingsInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  hint,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  hint?: string;
  multiline?: boolean;
}) {
  const colors = useColors();
  const [show, setShow] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TextInput
          style={[styles.input, { color: colors.foreground }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={secureTextEntry && !show}
          autoCapitalize="none"
          autoCorrect={false}
          multiline={multiline}
        />
        {secureTextEntry && (
          <Pressable onPress={() => setShow((s) => !s)} hitSlop={8}>
            <Feather name={show ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>
      {hint && <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text>}
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object>>>();
  const { settings, updateSettings } = useSettings();
  const topPad = insets.top;
  const bottomPad = insets.bottom;

  const presets = PRESET_MODELS[settings.providerType] ?? [];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: bottomPad + 24 }}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => navigation.openDrawer()} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Feather name="menu" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Settings</Text>
      </View>

      <View style={styles.content}>
        <SectionHeader title="AI PROVIDER" />

        <View style={[styles.segmentRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {PROVIDERS.map((p) => {
            const active = settings.providerType === p.value;
            return (
              <Pressable
                key={p.value}
                onPress={() => updateSettings({ providerType: p.value })}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.providerHint, { color: colors.mutedForeground }]}>
          {PROVIDERS.find((p) => p.value === settings.providerType)?.hint}
        </Text>

        {settings.providerType === "openai" && (
          <SettingsInput
            label="Base URL"
            value={settings.baseUrl}
            onChangeText={(v) => updateSettings({ baseUrl: v })}
            placeholder="https://api.openai.com/v1"
            hint="For Ollama: http://localhost:11434/v1  |  For Groq: https://api.groq.com/openai/v1"
          />
        )}

        <SettingsInput
          label="API Key"
          value={settings.apiKey}
          onChangeText={(v) => updateSettings({ apiKey: v })}
          placeholder="sk-..."
          secureTextEntry
          hint={
            settings.providerType === "openai" && settings.baseUrl?.includes("localhost")
              ? "Ollama doesn't require an API key — leave blank or use any value"
              : undefined
          }
        />

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>MODEL</Text>
          <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={settings.model}
              onChangeText={(v) => updateSettings({ model: v })}
              placeholder={settings.providerType === "openai" ? "gpt-4o-mini" : "gemini-1.5-flash"}
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presets}>
            {presets.map((m) => (
              <Pressable
                key={m}
                onPress={() => updateSettings({ model: m })}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor:
                      settings.model === m ? colors.primary : colors.secondary,
                    borderColor:
                      settings.model === m ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetText,
                    {
                      color:
                        settings.model === m
                          ? colors.primaryForeground
                          : colors.foreground,
                    },
                  ]}
                >
                  {m}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <SectionHeader title="GITHUB" />

        <SettingsInput
          label="Personal Access Token"
          value={settings.githubToken}
          onChangeText={(v) => updateSettings({ githubToken: v })}
          placeholder="ghp_..."
          secureTextEntry
          hint="Create a token at github.com/settings/tokens — needs repo scope"
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  sectionHeader: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    marginTop: 12,
    marginBottom: 2,
  },
  segmentRow: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  segmentText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  providerHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: -4,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  hint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },
  presets: {
    marginTop: 4,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  presetText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
});
