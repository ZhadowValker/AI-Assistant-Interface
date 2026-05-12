import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import type { ChatMessage } from "@/lib/ai-stream";

type Props = {
  message: ChatMessage;
};

function parseSegments(content: string) {
  const segments: Array<{ type: "text" | "code"; value: string; lang?: string }> = [];
  const codeBlockRe = /```(\w*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRe.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", value: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: "code", value: match[2].trim(), lang: match[1] || undefined });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: "text", value: content.slice(lastIndex) });
  }

  return segments;
}

function InlineText({ text, style }: { text: string; style: object }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <Text key={i} style={{ fontWeight: "700" as const }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <Text key={i} style={styles.inlineCode}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const colors = useColors();

  async function handleCopy() {
    await Clipboard.setStringAsync(code);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  return (
    <View style={[styles.codeBlock, { backgroundColor: colors.secondary }]}>
      <View style={styles.codeHeader}>
        <Text style={[styles.codeLang, { color: colors.mutedForeground }]}>
          {lang || "code"}
        </Text>
        <Pressable onPress={handleCopy} hitSlop={8}>
          <Feather name="copy" size={14} color={colors.mutedForeground} />
        </Pressable>
      </View>
      <Text style={[styles.codeText, { color: colors.foreground }]} selectable>
        {code}
      </Text>
    </View>
  );
}

export const MessageBubble = memo(function MessageBubble({ message }: Props) {
  const colors = useColors();
  const isUser = message.role === "user";
  const segments = parseSegments(message.content);

  if (isUser) {
    return (
      <View style={styles.userWrapper}>
        <View
          style={[
            styles.userBubble,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={[styles.userText, { color: colors.primaryForeground }]} selectable>
            {message.content}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.assistantWrapper}>
      {segments.map((seg, i) => {
        if (seg.type === "code") {
          return <CodeBlock key={i} code={seg.value} lang={seg.lang} />;
        }
        return (
          <InlineText
            key={i}
            text={seg.value}
            style={[styles.assistantText, { color: colors.foreground }]}
          />
        );
      })}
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
    maxWidth: "92%",
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  assistantText: {
    fontSize: 15,
    lineHeight: 24,
    fontFamily: "Inter_400Regular",
  },
  inlineCode: {
    fontFamily: "Inter_400Regular",
    backgroundColor: "rgba(255,255,255,0.08)",
    fontSize: 13,
  },
  codeBlock: {
    borderRadius: 10,
    padding: 12,
    marginVertical: 6,
    width: "100%",
  },
  codeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  codeLang: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  codeText: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
  },
});
