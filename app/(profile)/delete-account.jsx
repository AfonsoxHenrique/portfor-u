import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";

import { useTheme } from "../../theme/ThemeContext";
import ScreenHeader from "../../components/ui/ScreenHeader";
import { requestAccountDeletion, DELETION_GRACE_DAYS } from "../../services/account";

export default function DeleteAccount() {
  const { colors, spacing, radius } = useTheme();
  const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    try {
      setLoading(true);
      await requestAccountDeletion(password);
      router.replace("/login");
    } catch (e) {
      Alert.alert("Couldn't delete account", e.message);
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert(
      "Delete your account?",
      `Your account will be permanently deleted in ${DELETION_GRACE_DAYS} days. Log back in before then to restore it.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: handleDelete },
      ]
    );

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader title="Delete Account" />

      <View style={styles.content}>
        <Text style={styles.heading}>What happens next</Text>
        <Text style={styles.body}>
          • Your public profile goes offline immediately.{"\n"}
          • You'll be signed out.{"\n"}
          • After {DELETION_GRACE_DAYS} days, your projects, experience, education, certificates,
          resumes and login are permanently deleted.{"\n"}
          • Changed your mind? Just log back in before then.
        </Text>

        <Text style={styles.label}>Enter your password to confirm</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Password"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
        />

        <Pressable
          style={[styles.button, (!password || loading) && styles.disabled]}
          onPress={confirmDelete}
          disabled={!password || loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Delete my account</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (colors, spacing, radius) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg },
    heading: { fontSize: 17, fontWeight: "700", color: colors.textPrimary, marginBottom: spacing.sm },
    body: { fontSize: 14, lineHeight: 22, color: colors.textMuted, marginBottom: spacing.lg },
    label: { fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginBottom: spacing.sm },
    input: {
      backgroundColor: colors.surface,
      color: colors.textPrimary,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      marginBottom: spacing.lg,
    },
    button: { backgroundColor: colors.red, borderRadius: radius.lg, padding: spacing.md, alignItems: "center" },
    buttonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
    disabled: { opacity: 0.5 },
  });