import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "../firebase/firebase";
import { useTheme } from "../theme/ThemeContext";
import { cancelAccountDeletion, getDeletionDate } from "../services/account";

export default function AccountPending() {
  const { colors, spacing, radius } = useTheme();
  const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);
  const [deleteOn, setDeleteOn] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    getDoc(doc(db, "users", uid)).then((snap) =>
      setDeleteOn(getDeletionDate(snap.data()?.deletionRequestedAt))
    );
  }, []);

  const restore = async () => {
    try {
      setLoading(true);
      await cancelAccountDeletion();
      Alert.alert(
        "Welcome back",
        "Your account has been restored. You can republish your public profile from Portfolio Visibility."
      );
      router.replace("/");
    } catch (e) {
      Alert.alert("Couldn't restore account", e.message);
    } finally {
      setLoading(false);
    }
  };

  const formatted = deleteOn?.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.heading}>Your account is scheduled for deletion</Text>
        <Text style={styles.body}>
          {formatted ? `It will be permanently deleted on ${formatted}.` : "It will be permanently deleted soon."}
        </Text>

        <Pressable style={[styles.button, styles.primary]} onPress={restore} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Restore my account</Text>}
        </Pressable>

        <Pressable style={styles.button} onPress={() => signOut(auth)}>
          <Text style={styles.secondaryText}>Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors, spacing, radius) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, justifyContent: "center" },
    content: { padding: spacing.lg },
    heading: { fontSize: 20, fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.sm },
    body: { fontSize: 15, color: colors.textMuted, marginBottom: spacing.lg },
    button: { borderRadius: radius.lg, padding: spacing.md, alignItems: "center", marginBottom: spacing.sm },
    primary: { backgroundColor: colors.accentBlue },
    primaryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
    secondaryText: { color: colors.textMuted, fontWeight: "600", fontSize: 15 },
  });