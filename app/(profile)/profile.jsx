import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Image } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme/ThemeContext";

import { SafeAreaView } from "react-native-safe-area-context";
import SectionGroup from "../../components/settings/SectionGroup";
import SettingsRow from "../../components/settings/SettingsRow";
import SettingsSwitchRow from "../../components/settings/SettingsSwitchRow";
import ScreenHeader from "../../components/ui/ScreenHeader";
import { useUserProfile } from "../../hooks/useUserProfile";

import { useState, useEffect } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebase/firebase";

const Profile = () => {
    const router = useRouter()
    const { colors, spacing, radius, isDark, toggleTheme } = useTheme()
    const styles = createStyles(colors, spacing, radius)
    const { profile } = useUserProfile();

    const publicSettings = profile?.publicSettings;
    const isPublic = !!publicSettings?.visible && !!publicSettings?.username;
    const visibilitySubtitle = isPublic
        ? `Public · /u/${publicSettings.username}`
        : "Private: only you can see it";

    const [photoURL, setPhotoURL] = useState(null);
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                router.replace("/");
                return;
            }

            try {
                const userRef = doc(db, "users", user.uid);
                const userSnap = await getDoc(userRef);
                
                if (userSnap.exists()) {
                    const data = userSnap.data();
                    setPhotoURL(data.photoURL || user.photoURL || null);

                    setFullName(
                        `${data.firstName || ""} ${data.lastName || ""}`.trim()
                        || data.fullName
                        || "User"
                    );
                } else {
                    setFullName("User");
                }

                // Use the email from Firebase Authentication.
                setEmail(user.email || "");
            } catch (error) {
                console.error("Error loading profile:", error);
                setFullName("User");
                setEmail(user.email || "");
            } finally {
                setLoading(false);
            }
        });

        return unsubscribe;
    }, []);

    const handleLogout = async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };

    return (
            <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
                <ScreenHeader
                    title="Profile"
                    bg={colors.lightBlueTint}
                    subtitleColor={colors.accentBlue}
                />
                <ScrollView 
                    style={styles.scroll} 
                    contentContainerStyle={styles.content} 
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.avatarBlock}>
                        <View style={styles.avatar}>
                        {photoURL ? (
                            <Image
                                source={{ uri: photoURL }}
                                style={styles.avatarImage}
                            />
                        ) : (
                            <Ionicons
                                name="person-outline"
                                size={40}
                                color={colors.accentBlue}
                            />
                        )}
                    </View>
                        <Text style={styles.name}>
                        {loading ? "Loading..." : fullName}
                    </Text>
                    <Text style={styles.email}>{email}</Text>
                    </View>

                    <SectionGroup title="ACCOUNT SETTINGS">
                        <SettingsRow
                            icon="person-outline"
                            title="Edit Profile"
                            onPress={() => router.push('/editprofile')}
                            showDivider
                        />
                        <SettingsRow
                            icon="key-outline"
                            title="Change Password"
                            onPress={() => router.push('/changepass')}
                        />
                    </SectionGroup>

                    <SectionGroup title="PREFERENCES">
                        <SettingsRow
                            icon="notifications-outline"
                            title="Notification Settings"
                            subtitle="Push alerts"
                            onPress={() => router.push('/notifications')}
                            showDivider
                        />
                        <SettingsSwitchRow
                        icon={isDark ? 'moon' : 'moon-outline'}
                        title="Dark Mode"
                        subtitle={isDark ? 'On' : 'Off'}
                        value={isDark}
                        onValueChange={toggleTheme}
                        />
                </SectionGroup>
                    

                    <SectionGroup title="PRIVACY">
                        <SettingsRow
                            icon={isPublic ? "eye-outline" : "eye-off-outline"}
                            title="Portfolio Visibility"
                            subtitle={visibilitySubtitle}
                            onPress={() => router.push('/public-profile')}
                        />
                    </SectionGroup>

                    <View style={styles.dangerGroup}>
                        <SettingsRow
                            icon="trash-outline"
                            title="Delete Graduate Account"
                            onPress={() => router.push('/delete-account')}
                            danger
                        />
                    </View>

                    <TouchableOpacity style={styles.logoutButton} activeOpacity={0.85} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={18} color={colors.red} />
                        <Text style={styles.logoutText}>Log out account</Text>
                    </TouchableOpacity>
                </ScrollView>

                
            </SafeAreaView>
    )
}

export default Profile

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    avatarImage: {
        width: "100%",
        height: "100%",
        borderRadius: 44,
    },
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scroll: {
        flex: 1,
    },
    content: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.lg,
    },
    avatarBlock: {
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    avatar: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: colors.lightBlueTint,
        borderWidth: 2,
        borderColor: colors.accentBlue,
        marginBottom: spacing.md,
    },
    name: {
        fontSize: 19,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    email: {
        fontSize: 13,
        color: colors.textMuted,
        marginTop: 2,
    },
    dangerGroup: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        overflow: 'hidden',
        marginBottom: spacing.lg,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        borderWidth: 1.5,
        borderColor: colors.red,
        backgroundColor: colors.redTint,
        borderRadius: radius.md,
        paddingVertical: 14,
    },
    logoutText: {
        fontSize: 15,
        fontWeight: '700',
        color: colors.red,
    },
})
