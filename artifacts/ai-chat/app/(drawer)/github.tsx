import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import type { DrawerNavigationProp } from "@react-navigation/drawer";
import { useColors } from "@/hooks/useColors";
import { useSettings } from "@/context/SettingsContext";
import {
  fetchContents,
  fetchFileContent,
  fetchRepos,
  type GithubContent,
  type GithubRepo,
} from "@/lib/github";

type StackEntry = { type: "repos" } | { type: "contents"; owner: string; repo: string; path: string; repoName: string } | { type: "file"; owner: string; repo: string; path: string; name: string };

export default function GitHubScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object>>>();
  const { settings } = useSettings();
  const topPad = insets.top;
  const bottomPad = insets.bottom;

  const [stack, setStack] = useState<StackEntry[]>([{ type: "repos" }]);
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [contents, setContents] = useState<GithubContent[]>([]);
  const [fileContent, setFileContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = stack[stack.length - 1];
  const token = settings.githubToken;

  const loadCurrent = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      if (current.type === "repos") {
        const data = await fetchRepos(token);
        setRepos(data);
      } else if (current.type === "contents") {
        const data = await fetchContents(token, current.owner, current.repo, current.path);
        const sorted = [...data].sort((a, b) => {
          if (a.type === b.type) return a.name.localeCompare(b.name);
          return a.type === "dir" ? -1 : 1;
        });
        setContents(sorted);
      } else if (current.type === "file") {
        const data = await fetchFileContent(token, current.owner, current.repo, current.path);
        setFileContent(data);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [current, token]);

  useEffect(() => {
    loadCurrent();
  }, [loadCurrent]);

  function pushRepo(repo: GithubRepo) {
    const [owner] = repo.full_name.split("/");
    setStack((s) => [
      ...s,
      { type: "contents", owner, repo: repo.name, path: "", repoName: repo.name },
    ]);
  }

  function pushDir(item: GithubContent, ctx: { owner: string; repo: string }) {
    setStack((s) => [
      ...s,
      { type: "contents", owner: ctx.owner, repo: ctx.repo, path: item.path, repoName: ctx.repo },
    ]);
  }

  function pushFile(item: GithubContent, ctx: { owner: string; repo: string }) {
    setStack((s) => [
      ...s,
      { type: "file", owner: ctx.owner, repo: ctx.repo, path: item.path, name: item.name },
    ]);
  }

  function goBack() {
    if (stack.length > 1) setStack((s) => s.slice(0, -1));
  }

  function getTitle(): string {
    if (current.type === "repos") return "Repositories";
    if (current.type === "contents") return current.repoName + (current.path ? `/${current.path}` : "");
    if (current.type === "file") return current.name;
    return "";
  }

  if (!token) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => navigation.openDrawer()} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Feather name="menu" size={22} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.title, { color: colors.foreground }]}>GitHub</Text>
          </View>
        </View>
        <View style={styles.empty}>
          <Feather name="github" size={48} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Connect GitHub</Text>
          <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
            Add your GitHub personal access token in Settings to browse your repositories and files
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          {stack.length > 1 ? (
            <Pressable onPress={goBack} hitSlop={10} style={styles.backBtn}>
              <Feather name="chevron-left" size={22} color={colors.foreground} />
            </Pressable>
          ) : (
            <Pressable onPress={() => navigation.openDrawer()} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Feather name="menu" size={22} color={colors.foreground} />
            </Pressable>
          )}
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
            {getTitle()}
          </Text>
          <Pressable onPress={loadCurrent} hitSlop={10} style={styles.refreshBtn}>
            <Feather name="refresh-cw" size={16} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Feather name="alert-circle" size={32} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          <Pressable onPress={loadCurrent} style={[styles.retryBtn, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.retryText, { color: colors.foreground }]}>Retry</Text>
          </Pressable>
        </View>
      ) : current.type === "repos" ? (
        <FlatList
          data={repos}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: bottomPad + 16 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => pushRepo(item)}
              style={({ pressed }) => [
                styles.repoItem,
                { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <View style={styles.repoTop}>
                <Feather name="book" size={16} color={colors.primary} />
                <Text style={[styles.repoName, { color: colors.foreground }]}>{item.name}</Text>
                {item.private && (
                  <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                    <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>private</Text>
                  </View>
                )}
              </View>
              {!!item.description && (
                <Text style={[styles.repoDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {item.description}
                </Text>
              )}
              <View style={styles.repoMeta}>
                {!!item.language && (
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                    {item.language}
                  </Text>
                )}
                <View style={styles.stars}>
                  <Feather name="star" size={12} color={colors.mutedForeground} />
                  <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                    {item.stargazers_count}
                  </Text>
                </View>
              </View>
            </Pressable>
          )}
          showsVerticalScrollIndicator={false}
        />
      ) : current.type === "contents" ? (
        <FlatList
          data={contents}
          keyExtractor={(c) => c.sha + c.path}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: bottomPad + 16 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                if (current.type !== "contents") return;
                if (item.type === "dir") pushDir(item, { owner: current.owner, repo: current.repo });
                else pushFile(item, { owner: current.owner, repo: current.repo });
              }}
              style={({ pressed }) => [
                styles.fileItem,
                { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Feather
                name={item.type === "dir" ? "folder" : "file-text"}
                size={16}
                color={item.type === "dir" ? colors.primary : colors.mutedForeground}
              />
              <Text style={[styles.fileName, { color: colors.foreground }]}>{item.name}</Text>
              {item.type === "file" && (
                <Text style={[styles.fileSize, { color: colors.mutedForeground }]}>
                  {item.size > 1024 ? `${(item.size / 1024).toFixed(1)}k` : `${item.size}b`}
                </Text>
              )}
              {item.type === "dir" && (
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} style={{ marginLeft: "auto" }} />
              )}
            </Pressable>
          )}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottomPad + 16, paddingTop: 12 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.fileViewer, { backgroundColor: colors.card }]}>
            <Text
              style={[styles.fileViewerText, { color: colors.foreground }]}
              selectable
            >
              {fileContent}
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: { marginRight: 4 },
  refreshBtn: { marginLeft: "auto" },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
  },
  errorText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  repoItem: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  repoTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  repoName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  repoDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  repoMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metaText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  stars: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  fileItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fileName: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  fileSize: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  fileViewer: {
    marginHorizontal: 12,
    borderRadius: 12,
    padding: 14,
  },
  fileViewerText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
});
