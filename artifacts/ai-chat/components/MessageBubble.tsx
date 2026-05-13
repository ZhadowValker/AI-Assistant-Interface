import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import type { ChatMessage } from "@/lib/ai-stream";

type Props = { message: ChatMessage };

export const MessageBubble = memo(function MessageBubble({ message }: Props) {
  const colors = useColors();
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <View style={styles.userWrapper}>
        <View style={[styles.userBubble, { backgroundColor: colors.primary }]}>
          <Text
            style={[styles.userText, { color: colors.primaryForeground }]}
            selectable
          >
            {message.content}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.assistantWrapper}>
      <MarkdownRenderer content={message.content} />
    </View>
  );
});

const styles = StyleSheet.create({
  userWrapper: {
    alignItems: "flex-end",
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  userBubble: {
    maxWidth: "82%",
    borderRadius: 20,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  userText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: "Inter_400Regular",
  },
  assistantWrapper: {
    alignSelf: "flex-start",
    width: "100%",
    marginBottom: 12,
    paddingHorizontal: 16,
  },
});
