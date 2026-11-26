import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Alert, Linking, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { onSnapshot, collection, doc, deleteDoc } from "firebase/firestore";

import { ref, deleteObject } from "firebase/storage";
import { auth, db, storage } from "../../../firebase/firebase";

import ScreenHeader from "../../../components/ui/ScreenHeader";
import TipCard from "../../../components/resume/TipCard";
import FabMenu from "../../../components/ui/FabMenu";
import { useTheme } from "../../../theme/ThemeContext";
import ProgressBar from "../../../components/ui/ProgressBar";

const scoreColor = (score, colors) =>
    score >= 80 ? colors.success : score >= 60 ? colors.amber : colors.red;

function SourceBadge({ generated, styles, colors }) {
    const tint = generated ? colors.accentBlue : colors.success;
    const bg = generated ? colors.lightBlueTint : colors.successTint;

    return (
        <View style={[styles.badge, { backgroundColor: bg }]}>
            <Ionicons
                name={generated ? "construct-outline" : "cloud-upload-outline"}
                size={12}
                color={tint}
            />
            <Text style={[styles.badgeText, { color: tint }]}>
                {generated ? "Built" : "Uploaded"}
            </Text>
        </View>
    );
}

function ResumeScore({ analysis, onAnalyze, styles, colors }) {
    const score = analysis?.score;

    if (typeof score !== "number") {
        return (
            <Pressable style={styles.analyzeRow} onPress={onAnalyze} hitSlop={6}>
                <Text style={styles.analyzeText}>Not analysed yet</Text>
                <Text style={styles.analyzeLink}>Analyze →</Text>
            </Pressable>
        );
    }

    const color = scoreColor(score, colors);

    return (
        <Pressable onPress={onAnalyze} accessibilityLabel={`Resume score ${Math.round(score)} percent`}>
            <View style={styles.scoreHeader}>
                <Text style={styles.scoreLabel}>Resume score</Text>
                <Text style={[styles.scoreValue, { color }]}>{Math.round(score)}%</Text>
            </View>
            <ProgressBar percent={score} color={color} />
        </Pressable>
    );
}

const Resumes = () => {
    const router = useRouter()
    const { colors, spacing, radius } = useTheme()
    const styles = createStyles(colors, spacing, radius)

    const [resumes, setResumes] = useState([]);
    const [loading, setLoading] = useState(true);

        useEffect(() => {
            const user = auth.currentUser;

            if (!user) {
                setLoading(false);
                Alert.alert(
                    "Login required",
                    "Please log in to view your resumes."
                );
                return;
            }

            const resumesRef = collection(
                db,
                "users",
                user.uid,
                "resumes"
            );

            const unsubscribe = onSnapshot(
                resumesRef,
                (snapshot) => {
                    const resumeList = snapshot.docs.map((document) => ({
                        id: document.id,
                        ...document.data(),
                    }));

                    resumeList.sort((a, b) => {
                        const dateA = a.updatedAt?.toDate?.()?.getTime() || 0;
                        const dateB = b.updatedAt?.toDate?.()?.getTime() || 0;
                        return dateB - dateA;
                    });

                    setResumes(resumeList);
                    setLoading(false);
                },
                (error) => {
                    console.error("Error loading resumes:", error);
                    setLoading(false);
                    Alert.alert("Error", "Could not load your resumes.");
                }
            );

            return unsubscribe;
        }, []);

        const handleAnalyze = (resume) => {
            router.push({ pathname: "/resume-analyzer", params: { id: resume.id } });
        };

        const handleEdit = (resume) => {
            if (resume.source !== "generated") return; // uploaded files can't be edited
            router.push({ pathname: "/edit-resume", params: { id: resume.id } });
        };

        const handleView = async (resume) => {
            if (!resume.downloadURL) {
                Alert.alert(
                    "File unavailable",
                    "There is no download link for this resume."
                );
                return;
            }

            try {
                await Linking.openURL(resume.downloadURL);
            } catch (error) {
                console.error("Error opening resume:", error);
                Alert.alert("Error", "Could not open this resume.");
            }
        };

        const handleDelete = (resume) => {
            Alert.alert(
                "Delete Resume",
                `Remove "${resume.fileName || resume.name}" from your resumes?`,
                [
                    { text: "Cancel", style: "cancel" },
                    {
                        text: "Delete",
                        style: "destructive",
                        onPress: async () => {
                            try {
                                const user = auth.currentUser;

                                if (!user) {
                                    Alert.alert("Error", "Please log in again.");
                                    return;
                                }

                                //deletes the file from Firebase Storage.
                                if (resume.storagePath) {
                                    try {
                                        await deleteObject(
                                            ref(storage, resume.storagePath)
                                        );
                                    } catch (storageError) {
                                        if (
                                            storageError.code !==
                                            "storage/object-not-found"
                                        ) {
                                            throw storageError;
                                        }
                                    }
                                }

                                //delete the resume details from Firestore.
                                await deleteDoc(
                                    doc(
                                        db,
                                        "users",
                                        user.uid,
                                        "resumes",
                                        resume.id
                                    )
                                );
                            } catch (error) {
                                console.error("Error deleting resume:", error);
                                Alert.alert(
                                    "Error",
                                    "Could not delete the resume. Please try again."
                                );
                            }
                        },
                    },
                ]
            );
        };

return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <ScreenHeader
                title="My Resumes"
                subtitle={`${resumes.length} FILE${resumes.length === 1 ? "" : "S"} UPLOADED`}
                bg={colors.lightBlueTint}
                subtitleColor={colors.accentBlue}
            />

            <View style={styles.body}>
                <TipCard
                    icon="sparkles"
                    title="Resume Analyzer"
                    body="Tip: review your resume and get feedback and improvement suggestions."
                    onPress={() => router.push('/resume-analyzer')}
                />
                {loading && (<Text style={{ color: colors.textMuted, marginBottom: spacing.md }}> Loading resumes...</Text>)}
                {resumes.map((resume) => (
                    <View key={resume.id} style={styles.resumeCard}>
                        <View style={styles.cardHeaderRow}>
                            <View style={styles.fileIconChip}>
                                <Ionicons name="document-text" size={18} color={colors.accentBlue} />
                            </View>
                            <View style={styles.fileTextBlock}>
                                <Text style={styles.fileName}>
                                    {resume.fileName || resume.name || "Resume"}
                                </Text>
                                <Text style={styles.fileMeta}>
                                    {resume.size
                                        ? `${(resume.size / (1024 * 1024)).toFixed(1)} MB`
                                        : "File size unavailable"}
                                    {" • "}
                                    {resume.updatedAt?.toDate
                                        ? `Updated ${resume.updatedAt.toDate().toLocaleDateString()}`
                                        : "Recently uploaded"}
                                </Text>
                            </View>
                            <View style={styles.actions}>
                                <TouchableOpacity
                                    style={styles.viewButton}
                                    activeOpacity={0.7}
                                    onPress={() => handleView(resume)}
                                >
                                    <Ionicons
                                        name="eye-outline"
                                        size={14}
                                        color={colors.accentBlue}
                                    />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.editButton, resume.source !== "generated" && styles.actionDisabled]}
                                    activeOpacity={0.7}
                                    onPress={() => handleEdit(resume)}
                                    disabled={resume.source !== "generated"}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                        resume.source === "generated" ? "Edit resume" : "Uploaded resumes can't be edited"
                                    }
                                    accessibilityState={{ disabled: resume.source !== "generated" }}
                                >
                                    <Ionicons
                                        name="pencil"
                                        size={14}
                                        color={resume.source === "generated" ? colors.accentBlue : colors.textMuted}
                                    />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.deleteButton}
                                    activeOpacity={0.7}
                                    onPress={() => handleDelete(resume)}
                                >
                                    <Ionicons name="trash" size={14} color={colors.red} />
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={styles.divider} />

                        <View style={styles.badgeRow}>
                            <SourceBadge
                                generated={resume.source === "generated"}
                                styles={styles}
                                colors={colors}
                            />
                        </View>
                        <ResumeScore
                            analysis={resume.analysis}
                            onAnalyze={() => handleAnalyze(resume)}
                            styles={styles}
                            colors={colors}
                        />
                    </View>
                ))}
            </View>
        </ScrollView>

        <FabMenu
            accessibilityLabel="Add resume"
            actions={[
                { icon: "cloud-upload-outline", label: "Upload PDF", onPress: () => router.push("/add-resume") },
                { icon: "construct-outline", label: "Build resume", onPress: () => router.push("/build-resume") },
            ]}
        />
    </SafeAreaView>
    )
}

export default Resumes

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: spacing.lg,
    },
    body: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
    },
    resumeCard: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.md,
        marginBottom: spacing.md,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    fileIconChip: {
        width: 36,
        height: 36,
        borderRadius: radius.sm,
        backgroundColor: colors.lightBlueTint,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    fileTextBlock: {
        flex: 1,
    },
    fileName: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    fileMeta: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
        gap: spacing.xs,
    },
    editButton: {
        width: 28,
        height: 28,
        borderRadius: radius.sm,
        backgroundColor: colors.lightBlueTint,
        alignItems: 'center',
        justifyContent: 'center',
    },
    viewButton: {
        width: 28,
        height: 28,
        borderRadius: radius.sm,
        backgroundColor: colors.lightBlueTint,
        alignItems: "center",
        justifyContent: "center",
    },
    deleteButton: {
        width: 28,
        height: 28,
        borderRadius: radius.sm,
        backgroundColor: colors.redTint,
        alignItems: 'center',
        justifyContent: 'center',
    },
    divider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.md,
    },
    badgeRow: {
        flexDirection: 'row',
        gap: spacing.xs,
        marginBottom: spacing.sm,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        borderRadius: radius.pill,
    },
    badgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    scoreHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginBottom: spacing.xs,
    },
    scoreLabel: {
        fontSize: 12.5,
        color: colors.textMuted,
    },
    scoreValue: {
        fontSize: 14,
        fontWeight: '800',
    },
    analyzeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    analyzeText: {
        fontSize: 12.5,
        color: colors.textMuted,
    },
    analyzeLink: {
        fontSize: 12.5,
        fontWeight: '700',
        color: colors.accentBlue,
    },
    actionDisabled: {
        opacity: 0.4,
    },
})
