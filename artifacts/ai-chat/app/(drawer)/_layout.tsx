import { Drawer } from "expo-router/drawer";
import { DrawerContentScrollView } from "@react-navigation/drawer";
import { Feather } from "@expo/vector-icons";
import { SymbolView } from "expo-symbols";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useChat } from "@/context/ChatContext";
import { useSettings } from "@/context/SettingsContext";
import { useNavigation, usePathname } from "expo-router";
import type { DrawerNavigationProp } from "@react-navigation/drawer";

type NavItem = {
  label: string;
  route: string;
  icon: string;
  sfSymbol: string;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Chat", route: "index", icon: "message-circle", sfSymbol: "bubble.left" },
  { label: "History", route: "history", icon: "clock", sfSymbol: "clock" },
  { label: "GitHub", route: "github", icon: "github", sfSymbol: "chevron.left.forwardslash.chevron.right" },
  { label: "Settings", route: "settings", icon: "settings", sfSymbol: "gearshape" },
];

function DrawerItem({
  item,
  isActive,
  onPress,
}: {
  item: NavItem;
  isActive: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const isIOS = Platform.OS === "ios";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.navItem,
        isActive && { backgroundColor: colors.secondary },
        pressed && { opacity: 0.75 },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: isActive ? colors.primary : colors.secondary },
        ]}
      >
        {isIOS ? (
          <SymbolView
            name={item.sfSymbol as Parameters<typeof SymbolView>[0]["name"]}
            tintColor={isActive ? colors.primaryForeground : colors.mutedForeground}
            size={18}
          />
        ) : (
          <Feather
            name={item.icon as React.ComponentProps<typeof Feather>["name"]}
            size={18}
            color={isActive ? colors.primaryForeground : colors.mutedForeground}
          />
        )}
      </View>
      <Text
        style={[
          styles.navLabel,
          {
            color: isActive ? colors.foreground : colors.mutedForeground,
            fontFamily: isActive ? "Inter_600SemiBold" : "Inter_400Regular",
          },
        ]}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}

function CustomDrawerContent(props: React.ComponentProps<typeof DrawerContentScrollView>) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const { conversations } = useChat();
  const pathname = usePathname();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object>>>();

  function routeIsActive(route: string) {
    if (route === "index") return pathname === "/" || pathname === "/index";
    return pathname.includes(route);
  }

  return (
    <View style={[styles.drawer, { backgroundColor: colors.background }]}>
      <View style={[styles.drawerTop, { paddingTop: insets.top + 20 }]}>
        <View style={[styles.logoRow]}>
          <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
            <Feather name="cpu" size={22} color={colors.primaryForeground} />
          </View>
          <View>
            <Text style={[styles.appName, { color: colors.foreground }]}>AI Chat</Text>
            <Text style={[styles.modelName, { color: colors.mutedForeground }]}>
              {settings.model || "No model set"}
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.nav}>
          {NAV_ITEMS.map((item) => (
            <DrawerItem
              key={item.route}
              item={item}
              isActive={routeIsActive(item.route)}
              onPress={() => {
                navigation.navigate(item.route);
                navigation.closeDrawer();
              }}
            />
          ))}
        </View>
      </View>

      <View style={[styles.drawerBottom, { paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        <Text style={[styles.statsText, { color: colors.mutedForeground }]}>
          {conversations.length} conversation{conversations.length !== 1 ? "s" : ""}
        </Text>
      </View>
    </View>
  );
}

function MenuButton() {
  const colors = useColors();
  const navigation = useNavigation<DrawerNavigationProp<Record<string, object>>>();
  return (
    <Pressable
      onPress={() => navigation.openDrawer()}
      style={({ pressed }) => [styles.menuBtn, { opacity: pressed ? 0.7 : 1 }]}
      hitSlop={12}
    >
      <Feather name="menu" size={22} color={colors.foreground} />
    </Pressable>
  );
}

export default function DrawerLayout() {
  const colors = useColors();

  return (
    <Drawer
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: { width: 280, backgroundColor: colors.background },
        overlayColor: "rgba(0,0,0,0.6)",
        swipeEdgeWidth: 60,
      }}
    >
      <Drawer.Screen name="index" />
      <Drawer.Screen name="history" />
      <Drawer.Screen name="github" />
      <Drawer.Screen name="settings" />
    </Drawer>
  );
}

export { MenuButton };

const styles = StyleSheet.create({
  drawer: { flex: 1 },
  drawerTop: { flex: 1, paddingHorizontal: 16 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  appName: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modelName: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginBottom: 12 },
  nav: { gap: 4 },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  navLabel: { fontSize: 15 },
  drawerBottom: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  statsText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  menuBtn: { paddingLeft: 4 },
});
