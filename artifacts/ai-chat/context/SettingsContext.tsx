import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { storageGet, storageSet } from "@/lib/storage";
import type { AIConfig, ProviderType } from "@/lib/ai-stream";

const STORAGE_KEY = "ai_settings_v1";

type Settings = {
  providerType: ProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  githubToken: string;
};

const DEFAULT_SETTINGS: Settings = {
  providerType: "openai",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  githubToken: "",
};

type SettingsContextValue = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  aiConfig: AIConfig;
  isConfigured: boolean;
};

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  updateSettings: () => {},
  aiConfig: { ...DEFAULT_SETTINGS },
  isConfigured: false,
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    storageGet<Settings>(STORAGE_KEY).then((saved) => {
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...saved });
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      storageSet(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const aiConfig: AIConfig = {
    providerType: settings.providerType,
    baseUrl: settings.baseUrl,
    apiKey: settings.apiKey,
    model: settings.model,
  };

  const isConfigured =
    !!settings.model &&
    (settings.providerType === "openai"
      ? !!settings.apiKey || settings.baseUrl.includes("localhost") || settings.baseUrl.includes("127.0.0.1")
      : !!settings.apiKey);

  return (
    <SettingsContext.Provider
      value={{ settings, updateSettings, aiConfig, isConfigured }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
