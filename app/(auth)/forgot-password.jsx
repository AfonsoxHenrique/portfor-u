import { useEffect, useMemo, useState } from "react";
import {
    StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView,
    Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { sendPasswordResetEmail } from "firebase/auth";

import { auth } from "../../firebase/firebase";
import { useTheme } from "../../theme/ThemeContext";

const RESEND_COOLDOWN = 30; // seconds

const ForgotPassword = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { colors, spacing, radius } = useTheme();
    const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);

    const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
    const [sending, setSending] = useState(false);
    const [sentTo, setSentTo] = useState(null);
    const [cooldown, setCooldown] = useState(0);

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

    // Count down before "Resend" is allowed again
    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleSend = async () => {
        const trimmed = email.trim().toLowerCase();

        if (!emailValid) {
            Alert.alert("Invalid email", "Please enter the email address you signed up with.");
            return;
        }

        try {
            setSending(true);
            await sendPasswordResetEmail(auth, trimmed);
            setSentTo(trimmed);
            setCooldown(RESEND_COOLDOWN);
        } catch (error) {
            console.log("Password reset error:", error);

            if (error.code === "auth/invalid-email") {
                Alert.alert("Invalid email", "Please enter a valid email address.");
            } else if (error.code === "auth/too-many-requests") {
                Alert.alert("Slow down", "Too many requests. Please wait a few minutes and try again.");
            } else if (error.code === "auth/network-request-failed") {
                Alert.alert("No connection", "Check your internet connection and try again.");
            } else {
                setSentTo(trimmed);
                setCooldown(RESEND_COOLDOWN);
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
                        accessibilityRole="button"
                        accessibilityLabel="Back to sign in"
                        hitSlop={8}
                    >
                        <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                    </TouchableOpacity>

                    <View style={styles.iconChip}>
                        <Ionicons
                            name={sentTo ? "mail-unread-outline" : "key-outline"}
                            size={30}
                            color={colors.accentBlue}
                        />
                    </View>

                    {!sentTo ? (
                        <>
                            <Text style={styles.title}>Forgot your password?</Text>
                            <Text style={styles.subtitle}>
                                Enter the email you signed up with and we'll send you a link to reset it.
                            </Text>

                            <Text style={styles.label}>Email Address</Text>
                            <View style={styles.inputRow}>
                                <TextInput
                                    placeholder="Email"
                                    placeholderTextColor={colors.textMuted}
                                    style={styles.input}
                                    value={email}
                                    onChangeText={setEmail}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    keyboardType="email-address"
                                    autoComplete="email"
                                    textContentType="emailAddress"
                                    returnKeyType="send"
                                    onSubmitEditing={handleSend}
                                    autoFocus={!email}
                                />
                                {emailValid && (
                                    <Ionicons
                                        name="checkmark-circle"
                                        size={20}
                                        color={colors.success}
                                        style={styles.checkIcon}
                                    />
                                )}
                            </View>

                            <TouchableOpacity
                                style={[styles.button, (sending || !emailValid) && styles.buttonDisabled]}
                                activeOpacity={0.85}
                                onPress={handleSend}
                                disabled={sending || !emailValid}
                            >
                                {sending ? (
                                    <ActivityIndicator color={colors.white} />
                                ) : (
                                    <Text style={styles.buttonText}>Send Reset Link</Text>
                                )}
                            </TouchableOpacity>
                        </>
                    ) : (
                        <>
                            <Text style={styles.title}>Check your email</Text>
                            <Text style={styles.subtitle}>
                                If an account exists for{" "}
                                <Text style={styles.emailText}>{sentTo}</Text>, you'll get an email
                                with a link to reset your password.
                            </Text>

                            <View style={styles.tipCard}>
                                <Ionicons name="information-circle-outline" size={18} color={colors.accentBlue} />
                                <Text style={styles.tipText}>
                                    Can't find it? Check your spam or junk folder.
                                </Text>
                            </View>

                            <TouchableOpacity
                                style={styles.button}
                                activeOpacity={0.85}
                                onPress={() => router.replace("/login")}
                            >
                                <Text style={styles.buttonText}>Back to Sign In</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.secondaryButton}
                                onPress={handleSend}
                                disabled={cooldown > 0 || sending}
                            >
                                <Text
                                    style={[
                                        styles.secondaryButtonText,
                                        (cooldown > 0 || sending) && styles.secondaryDisabled,
                                    ]}
                                >
                                    {sending
                                        ? "Sending..."
                                        : cooldown > 0
                                            ? `Resend email in ${cooldown}s`
                                            : "Resend email"}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity onPress={() => setSentTo(null)} disabled={sending}>
                                <Text style={styles.changeEmailText}>Use a different email</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default ForgotPassword;

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    flex: { flex: 1 },
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scrollContent: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.xl,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: spacing.lg,
    },
    iconChip: {
        width: 64,
        height: 64,
        borderRadius: radius.pill,
        backgroundColor: colors.lightBlueTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: spacing.md,
    },
    title: {
        fontSize: 26,
        fontWeight: "800",
        color: colors.textPrimary,
    },
    subtitle: {
        fontSize: 14,
        lineHeight: 21,
        color: colors.textSecondary,
        marginTop: spacing.xs,
        marginBottom: spacing.lg,
    },
    emailText: {
        fontWeight: "700",
        color: colors.textPrimary,
    },
    label: {
        fontSize: 13,
        fontWeight: "600",
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    inputRow: {
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        marginBottom: spacing.md,
    },
    input: {
        flex: 1,
        paddingHorizontal: spacing.md,
        paddingVertical: 12,
        fontSize: 15,
        color: colors.textPrimary,
    },
    checkIcon: {
        marginRight: spacing.md,
    },
    button: {
        backgroundColor: colors.navy,
        borderRadius: radius.md,
        paddingVertical: 14,
        alignItems: "center",
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: colors.white,
        fontSize: 15,
        fontWeight: "700",
    },
    tipCard: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.sm,
        backgroundColor: colors.lightBlueTint,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.lg,
    },
    tipText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 18,
        color: colors.textSecondary,
    },
    secondaryButton: {
        alignItems: "center",
        paddingVertical: spacing.md,
        marginTop: spacing.xs,
    },
    secondaryButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: colors.accentBlue,
    },
    secondaryDisabled: {
        color: colors.textMuted,
    },
    changeEmailText: {
        textAlign: "center",
        fontSize: 13,
        color: colors.textSecondary,
    },
});