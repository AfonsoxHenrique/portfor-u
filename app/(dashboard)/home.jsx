import { StyleSheet, Text, View, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useMemo, useState } from "react";

import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "../../firebase/firebase";

import { useTheme } from "../../theme/ThemeContext"
import ProgressBar from "../../components/ui/ProgressBar";
import CredentialCard from "../../components/home/CredentialCard";
import { useUserProfile } from "../../hooks/useUserProfile";
import ProfileAvatar from "../../components/home/ProfileAvatar";

// Live list of one of the user's subcollections, newest data on every change
const listen = (uid, name, onData) =>
    onSnapshot(
        collection(db, "users", uid, name),
        (snapshot) => onData(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))),
        (error) => console.error(`${name} error:`, error)
    );

const Home = () => {
    const router = useRouter()
    const { colors, spacing, radius } = useTheme()
    const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius])
    const { firstName, photoURL, profile } = useUserProfile();

    const [resumeList, setResumeList] = useState([]);
    const [workExperienceList, setWorkExperienceList] = useState([]);
    const [certificateList, setCertificateList] = useState([]);
    const [projectList, setProjectList] = useState([]);
    const [educationList, setEducationList] = useState([]);

    useEffect(() => {
        const user = auth.currentUser;
        if (!user) return;

        const unsubscribers = [
            listen(user.uid, "resumes", (items) => {
                // Newest first, so "Latest:" shows the most recent resume
                items.sort((a, b) => {
                    const dateA = a.updatedAt?.toDate?.()?.getTime() || 0;
                    const dateB = b.updatedAt?.toDate?.()?.getTime() || 0;
                    return dateB - dateA;
                });
                setResumeList(items);
            }),
            listen(user.uid, "workExperience", setWorkExperienceList),
            listen(user.uid, "certificates", setCertificateList),
            listen(user.uid, "projects", setProjectList),
            listen(user.uid, "education", setEducationList),
        ];

        return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
    }, []);

    // Check what is done for profile completion
    const checklist = [
        { done: Boolean(profile?.firstName), hint: "Add your name in Edit Profile" },
        { done: Boolean(photoURL), hint: "Add a profile photo" },
        { done: Boolean(profile?.headline), hint: "Add a headline, e.g. IT Student | Developer" },
        { done: Boolean(profile?.bio), hint: "Write a short About me" },
        { done: workExperienceList.length > 0, hint: "Add your work experience" },
        { done: educationList.length > 0, hint: "Add your education" },
        { done: projectList.length > 0, hint: "Add a project to show your work" },
        { done: certificateList.length > 0, hint: "Add your first certificate" },
        { done: resumeList.length > 0, hint: "Build or upload your first resume" },
    ];

    const completedCount = checklist.filter((item) => item.done).length;
    const completionPercent = Math.round((completedCount / checklist.length) * 100);
    const nextStep = checklist.find((item) => !item.done);

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <View style={styles.circleLarge} />
                    <View style={styles.circleSmall} />
                    <Text style={styles.dashboardLabel}>DASHBOARD</Text>
                    <View style={styles.greetingRow}>
                        <ProfileAvatar
                            photoURL={photoURL}
                            name={profile?.fullName || firstName}
                            onPress={() => router.push("/profile")}
                            badgeBorderColor={colors.homeHeader}
                        />
                        <Text style={styles.greeting} numberOfLines={1}>
                            Hi, {profile?.firstName || firstName || auth.currentUser?.displayName?.split(" ")[0]}
                        </Text>
                    </View>
                </View>

                <View style={styles.completionCard}>
                    <View style={styles.completionHeaderRow}>
                        <Text style={styles.completionTitle}>Profile completion</Text>
                        <Text style={styles.completionPercent}>
                            {completionPercent}% COMPLETE
                        </Text>
                    </View>
                    <ProgressBar percent={completionPercent} />
                    <Text style={styles.completionHint}>
                        {nextStep ? `Next: ${nextStep.hint}` : "Your profile is complete. Nice work!"}
                    </Text>
                </View>

                <Text style={styles.sectionTitle}>Your Credentials</Text>

                <CredentialCard
                    icon="document-text-outline"
                    iconColor={colors.accentBlue}
                    iconBg={colors.lightBlueTint}
                    title="My Resumes"
                    stat={`${resumeList.length} ${resumeList.length === 1 ? "file" : "files"}`}
                    statColor={colors.accentBlue}
                    subtitle={
                        resumeList.length > 0
                            ? `Latest: ${resumeList[0].fileName || resumeList[0].name || "Resume"}`
                            : "No resumes uploaded yet"
                    }
                    onPress={() => router.push('/resume')}
                />

                <CredentialCard
                    icon="briefcase-outline"
                    iconColor={colors.success}
                    iconBg={colors.successTint}
                    title="Work Experience"
                    stat={`${workExperienceList.length} ${workExperienceList.length === 1 ? "entry" : "entries"}`}
                    statColor={colors.success}
                    subtitle={
                        workExperienceList.length > 0
                            ? workExperienceList
                                .slice(0, 2)
                                .map((item) => item.jobTitle || item.position || item.title || "Experience")
                                .join(", ")
                            : "No work experience added yet"
                    }
                    onPress={() => router.push('/work-experience')}
                />

                <CredentialCard
                    icon="ribbon-outline"
                    iconColor={colors.amber}
                    iconBg={colors.amberTint}
                    title="Certificates"
                    stat={`${certificateList.length} earned`}
                    statColor={colors.amber}
                    subtitle={
                        certificateList.length > 0
                            ? certificateList
                                .slice(0, 2)
                                .map((item) => item.name || item.title || item.certificateName || "Certificate")
                                .join(", ")
                            : "No certificates added yet"
                    }
                    onPress={() => router.push('/certificates')}
                />

                <CredentialCard
                    icon="locate-outline"
                    iconColor={colors.red}
                    iconBg={colors.redTint}
                    title="Resume Guideline"
                    subtitle="How to make a good resume?"
                    onPress={() => router.push('/guideline')}
                />
            </ScrollView>
        </SafeAreaView>
    )
}

export default Home

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scroll: {
        flex: 1,
    },
    content: {
        paddingBottom: spacing.lg,
    },
    header: {
        backgroundColor: colors.homeHeader,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.xl + spacing.md,
        overflow: 'hidden',
    },
    circleLarge: {
        position: 'absolute',
        width: 160,
        height: 160,
        borderRadius: 80,
        backgroundColor: colors.purpleTint,
        top: -60,
        right: -40,
    },
    circleSmall: {
        position: 'absolute',
        width: 90,
        height: 90,
        borderRadius: 45,
        backgroundColor: colors.successTint,
        top: 50,
        right: 50,
    },
    dashboardLabel: {
        fontSize: 12,
        fontWeight: '700',
        color: 'rgba(255,255,255,0.7)',
        letterSpacing: 1,
    },
    greetingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        marginTop: spacing.sm,
    },
    greeting: {
        flexShrink: 1,
        fontSize: 24,
        fontWeight: '800',
        color: colors.white,
    },
    completionCard: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        marginHorizontal: spacing.lg,
        marginTop: -spacing.xl,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
    },
    completionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.sm,
    },
    completionTitle: {
        fontSize: 15,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    completionPercent: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.success,
    },
    completionHint: {
        fontSize: 12.5,
        color: colors.textMuted,
        marginTop: spacing.sm,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: '800',
        color: colors.textPrimary,
        marginHorizontal: spacing.lg,
        marginTop: spacing.lg,
        marginBottom: spacing.md,
    },
})