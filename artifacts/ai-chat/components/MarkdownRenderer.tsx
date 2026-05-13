import React, { memo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

// ─── Token types ────────────────────────────────────────────────────────────

type Token =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "code"; lang: string; code: string }
  | { type: "blockquote"; text: string }
  | { type: "hr" }
  | { type: "bullet_list"; items: string[] }
  | { type: "ordered_list"; items: string[] }
  | { type: "table"; headers: string[]; aligns: Align[]; rows: string[][] }
  | { type: "paragraph"; text: string }
  | { type: "blank" };

type Align = "left" | "center" | "right" | "none";

function parseAlign(cell: string): Align {
  const s = cell.trim();
  if (s.startsWith(":") && s.endsWith(":")) return "center";
  if (s.endsWith(":")) return "right";
  if (s.startsWith(":")) return "left";
  return "none";
}

function splitCells(line: string): string[] {
  return line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?([\s]*:?-+:?[\s]*\|)+[\s]*:?-+:?[\s]*\|?$/.test(line.trim());
}

// ─── Tokenizer ───────────────────────────────────────────────────────────────

function tokenize(raw: string): Token[] {
  const lines = raw.split("\n");
  const tokens: Token[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Code fence
    if (line.match(/^```/)) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].match(/^```/)) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      tokens.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Table — header row + separator + data rows
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitCells(line);
      const aligns = splitCells(lines[i + 1]).map(parseAlign);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|")) {
        rows.push(splitCells(lines[i]));
        i++;
      }
      tokens.push({ type: "table", headers, aligns, rows });
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,3})\s+(.+)/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 3) as 1 | 2 | 3;
      tokens.push({ type: "heading", level, text: headingMatch[2] });
      i++;
      continue;
    }

    // HR
    if (line.match(/^[-*_]{3,}$/)) {
      tokens.push({ type: "hr" });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const bqLines: string[] = [line.slice(2)];
      i++;
      while (i < lines.length && lines[i].startsWith("> ")) {
        bqLines.push(lines[i].slice(2));
        i++;
      }
      tokens.push({ type: "blockquote", text: bqLines.join("\n") });
      continue;
    }

    // Bullet list
    if (line.match(/^[-*+]\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^[-*+]\s+/)) {
        items.push(lines[i].replace(/^[-*+]\s+/, ""));
        i++;
      }
      tokens.push({ type: "bullet_list", items });
      continue;
    }

    // Ordered list
    if (line.match(/^\d+\.\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\d+\.\s+/)) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      tokens.push({ type: "ordered_list", items });
      continue;
    }

    // Blank line
    if (line.trim() === "") {
      tokens.push({ type: "blank" });
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].match(/^(#{1,3}\s|```|>|\s*[-*+]\s|\d+\.\s|[-*_]{3,}$)/) &&
      !lines[i].includes("|")
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    tokens.push({ type: "paragraph", text: paraLines.join(" ") });
  }

  return tokens;
}

// ─── Inline parser ───────────────────────────────────────────────────────────

type InlineSegment =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "bold_italic"; value: string }
  | { type: "code"; value: string };

function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const re = /(\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|__(.+?)__|_(.+?)_|\*(.+?)\*|`(.+?)`)/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last)
      segments.push({ type: "text", value: text.slice(last, match.index) });
    if (match[2]) segments.push({ type: "bold_italic", value: match[2] });
    else if (match[3]) segments.push({ type: "bold", value: match[3] });
    else if (match[4]) segments.push({ type: "bold", value: match[4] });
    else if (match[5]) segments.push({ type: "italic", value: match[5] });
    else if (match[6]) segments.push({ type: "italic", value: match[6] });
    else if (match[7]) segments.push({ type: "code", value: match[7] });
    last = match.index + match[0].length;
  }
  if (last < text.length)
    segments.push({ type: "text", value: text.slice(last) });
  return segments;
}

function InlineContent({
  text,
  style,
  codeStyle,
}: {
  text: string;
  style: object;
  codeStyle: object;
}) {
  const segments = parseInline(text);
  return (
    <Text style={style}>
      {segments.map((seg, i) => {
        switch (seg.type) {
          case "bold":
            return <Text key={i} style={{ fontFamily: "Inter_700Bold" }}>{seg.value}</Text>;
          case "italic":
            return <Text key={i} style={{ fontStyle: "italic" }}>{seg.value}</Text>;
          case "bold_italic":
            return <Text key={i} style={{ fontFamily: "Inter_700Bold", fontStyle: "italic" }}>{seg.value}</Text>;
          case "code":
            return <Text key={i} style={codeStyle}>{seg.value}</Text>;
          default:
            return <Text key={i}>{seg.value}</Text>;
        }
      })}
    </Text>
  );
}

// ─── Code block ──────────────────────────────────────────────────────────────

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const colors = useColors();

  async function handleCopy() {
    await Clipboard.setStringAsync(code);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  return (
    <View style={[cb.container, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
      <View style={[cb.header, { borderBottomColor: colors.border }]}>
        <Text style={[cb.lang, { color: colors.mutedForeground }]}>{lang || "code"}</Text>
        <Pressable onPress={handleCopy} hitSlop={10} style={cb.copyBtn}>
          <Feather name="copy" size={13} color={colors.mutedForeground} />
          <Text style={[cb.copyText, { color: colors.mutedForeground }]}>Copy</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text style={[cb.code, { color: colors.foreground }]} selectable>
          {code}
        </Text>
      </ScrollView>
    </View>
  );
}

// ─── Table block ─────────────────────────────────────────────────────────────

function TableBlock({
  headers,
  aligns,
  rows,
}: {
  headers: string[];
  aligns: Align[];
  rows: string[][];
}) {
  const colors = useColors();

  const alignStyle = (a: Align): "left" | "center" | "right" => {
    if (a === "center") return "center";
    if (a === "right") return "right";
    return "left";
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={tbl.scroll}
    >
      <View style={[tbl.table, { borderColor: colors.border }]}>
        {/* Header row */}
        <View style={[tbl.row, tbl.headerRow, { backgroundColor: colors.secondary }]}>
          {headers.map((h, ci) => (
            <View
              key={ci}
              style={[tbl.cell, tbl.headerCell, { borderColor: colors.border }]}
            >
              <Text
                style={[
                  tbl.headerText,
                  { color: colors.foreground, textAlign: alignStyle(aligns[ci] ?? "none") },
                ]}
              >
                {h}
              </Text>
            </View>
          ))}
        </View>

        {/* Data rows */}
        {rows.map((row, ri) => (
          <View
            key={ri}
            style={[
              tbl.row,
              {
                backgroundColor:
                  ri % 2 === 0
                    ? "transparent"
                    : "rgba(255,255,255,0.03)",
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            {headers.map((_, ci) => (
              <View
                key={ci}
                style={[tbl.cell, { borderColor: colors.border }]}
              >
                <Text
                  style={[
                    tbl.cellText,
                    {
                      color: colors.foreground,
                      textAlign: alignStyle(aligns[ci] ?? "none"),
                    },
                  ]}
                  selectable
                >
                  {row[ci] ?? ""}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// ─── Main renderer ───────────────────────────────────────────────────────────

export const MarkdownRenderer = memo(function MarkdownRenderer({
  content,
}: {
  content: string;
}) {
  const colors = useColors();
  const tokens = tokenize(content);

  const baseText = {
    color: colors.foreground,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 24,
  };
  const inlineCode = {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    color: colors.primary,
    backgroundColor: "rgba(232,168,124,0.13)",
    borderRadius: 3,
  };

  return (
    <View style={md.container}>
      {tokens.map((token, i) => {
        switch (token.type) {
          case "blank":
            return <View key={i} style={md.blank} />;

          case "heading": {
            const sizes = { 1: 22, 2: 18, 3: 16 } as const;
            const families = {
              1: "Inter_700Bold",
              2: "Inter_700Bold",
              3: "Inter_600SemiBold",
            } as const;
            return (
              <InlineContent
                key={i}
                text={token.text}
                style={[
                  {
                    fontSize: sizes[token.level],
                    fontFamily: families[token.level],
                    color: colors.foreground,
                    marginTop: token.level === 1 ? 16 : token.level === 2 ? 12 : 8,
                    marginBottom: token.level === 1 ? 8 : 4,
                    lineHeight: sizes[token.level] + 10,
                  },
                ]}
                codeStyle={inlineCode}
              />
            );
          }

          case "hr":
            return <View key={i} style={[md.hr, { backgroundColor: colors.border }]} />;

          case "blockquote":
            return (
              <View
                key={i}
                style={[
                  md.blockquote,
                  {
                    borderLeftColor: colors.primary,
                    backgroundColor: "rgba(232,168,124,0.06)",
                  },
                ]}
              >
                <InlineContent
                  text={token.text}
                  style={[baseText, { color: colors.mutedForeground, fontSize: 14 }]}
                  codeStyle={inlineCode}
                />
              </View>
            );

          case "code":
            return <CodeBlock key={i} code={token.code} lang={token.lang} />;

          case "table":
            return (
              <TableBlock
                key={i}
                headers={token.headers}
                aligns={token.aligns}
                rows={token.rows}
              />
            );

          case "bullet_list":
            return (
              <View key={i} style={md.list}>
                {token.items.map((item, j) => (
                  <View key={j} style={md.listItem}>
                    <Text style={[md.bullet, { color: colors.primary }]}>•</Text>
                    <InlineContent
                      text={item}
                      style={[baseText, md.listText]}
                      codeStyle={inlineCode}
                    />
                  </View>
                ))}
              </View>
            );

          case "ordered_list":
            return (
              <View key={i} style={md.list}>
                {token.items.map((item, j) => (
                  <View key={j} style={md.listItem}>
                    <Text
                      style={[
                        md.bullet,
                        { color: colors.primary, fontFamily: "Inter_600SemiBold" },
                      ]}
                    >
                      {j + 1}.
                    </Text>
                    <InlineContent
                      text={item}
                      style={[baseText, md.listText]}
                      codeStyle={inlineCode}
                    />
                  </View>
                ))}
              </View>
            );

          case "paragraph":
            return (
              <InlineContent
                key={i}
                text={token.text}
                style={[baseText, md.paragraph]}
                codeStyle={inlineCode}
              />
            );

          default:
            return null;
        }
      })}
    </View>
  );
});

// ─── Styles ──────────────────────────────────────────────────────────────────

const md = StyleSheet.create({
  container: { gap: 0 },
  blank: { height: 6 },
  hr: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  blockquote: {
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 6,
    borderRadius: 2,
  },
  list: { marginVertical: 4, gap: 4 },
  listItem: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  bullet: { fontSize: 15, lineHeight: 24, width: 18 },
  listText: { flex: 1 },
  paragraph: { marginBottom: 4 },
});

const cb = StyleSheet.create({
  container: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginVertical: 8,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lang: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  copyText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  code: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
    padding: 12,
  },
});

const tbl = StyleSheet.create({
  scroll: { marginVertical: 10 },
  table: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
  },
  headerRow: {},
  cell: {
    minWidth: 90,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  headerCell: {},
  headerText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 18,
  },
  cellText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
