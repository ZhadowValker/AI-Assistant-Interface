import React, { useCallback, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import type { DrawerNavigationProp } from "@react-navigation/drawer";
import { useColors } from "@/hooks/useColors";
import { useChat } from "@/context/ChatContext";
import { useSettings } from "@/context/SettingsContext";
import { streamAI } from "@/lib/ai-stream";
import { MessageBubble } from "@/components/MessageBubble";
import { ChatInput } from "@/components/ChatInput";
import { TypingIndicator } from "@/components/TypingIndicator";
import type { ChatMessage } from "@/lib/ai-stream";

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object>>>();
  const {
    activeConversation,
    createConversation,
    addMessage,
    updateLastMessage,
  } = useChat();
  const { aiConfig, isConfigured, settings } = useSettings();
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const messages = activeConversation?.messages ?? [];
  const topPad = insets.top;

  const handleSend = useCallback(
    async (text: string) => {
      if (!isConfigured) return;

      let convId = activeConversation?.id ?? null;
      if (!convId) {
        const conv = createConversation();
        convId = conv.id;
      }

      const userMsg: ChatMessage = { role: "user", content: text };
      addMessage(convId, userMsg);

      setShowTyping(true);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const history: ChatMessage[] = [
        ...(activeConversation?.messages ?? []),
        userMsg,
      ];

      let started = false;
      let accumulated = "";
      const targetId = convId;

      try {
        await streamAI(
          aiConfig,
          history,
          (chunk) => {
            accumulated += chunk;
            if (!started) {
              started = true;
              setShowTyping(false);
              addMessage(targetId, { role: "assistant", content: accumulated });
            } else {
              updateLastMessage(targetId, accumulated);
            }
          },
          () => {
            setIsStreaming(false);
            setShowTyping(false);
          },
          controller.signal
        );
      } catch (err: unknown) {
        setShowTyping(false);
        setIsStreaming(false);
        if (err instanceof Error && err.name !== "AbortError") {
          addMessage(targetId, {
            role: "assistant",
            content: `Error: ${err.message}`,
          });
        }
      }
    },
    [activeConversation, createConversation, addMessage, updateLastMessage, aiConfig, isConfigured]
  );

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setShowTyping(false);
  }, []);

  const handleNew = useCallback(() => {
    createConversation();
  }, [createConversation]);

  const renderItem = useCallback(
    ({ item }: { item: ChatMessage }) => <MessageBubble message={item} />,
    []
  );

  const inverted = messages.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: topPad + 12,
            borderBottomColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}
      >
        <Pressable
          onPress={() => navigation.openDrawer()}
          hitSlop={12}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Feather name="menu" size={22} color={colors.foreground} />
        </Pressable>

        <Text style={[styles.modelLabel, { color: colors.mutedForeground }]}>
          {settings.model || "No model set"}
        </Text>

        <Pressable
          onPress={handleNew}
          style={[styles.newBtn, { backgroundColor: colors.secondary }]}
          hitSlop={8}
        >
          <Feather name="edit-2" size={16} color={colors.foreground} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyContainer}>
            {!isConfigured ? (
              <>
                <Feather name="settings" size={40} color={colors.mutedForeground} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  Configure your AI model
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
                  Open the menu and go to Settings to add your API key
                </Text>
              </>
            ) : (
              <>
                <View style={[styles.logoMark, { backgroundColor: colors.primary }]}>
                  <Feather name="cpu" size={28} color={colors.primaryForeground} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  How can I help?
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
                  Ask anything — code, analysis, writing, GitHub...
                </Text>
              </>
            )}
          </View>
        ) : (
          <FlatList
            data={inverted ? [...messages].reverse() : messages}
            renderItem={renderItem}
            keyExtractor={(_, i) => i.toString()}
            inverted={inverted}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              showTyping ? (
                <View style={styles.typingWrap}>
                  <TypingIndicator />
                </View>
              ) : null
            }
          />
        )}

        <ChatInput
          onSend={handleSend}
          disabled={!isConfigured || (isStreaming && !showTyping)}
          onStop={handleStop}
          isStreaming={isStreaming}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modelLabel: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
    textAlign: "center",
  },
  newBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: { paddingTop: 16, paddingBottom: 8 },
  typingWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
});
