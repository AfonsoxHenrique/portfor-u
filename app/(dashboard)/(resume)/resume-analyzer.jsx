import { useEffect, useState } from "react";
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams } from "expo-router";
import { analyzeLocalPdf, analyzeSavedResume, MAX_LOCAL_PDF_BYTES } from "../../../services/analyzer";
import { getResume } from "../../../services/resumeBuilder";
import { useTheme } from "../../../theme/ThemeContext";
import { SafeAreaView } from "react-native-safe-area-context";
import ScreenHeader from "../../../components/ui/ScreenHeader";
import CircularProgress from "../../../components/ui/CircularProgress";
import ScoreRow from "../../../components/resume/ScoreRow";
import SuggestionCard from "../../../components/resume/SuggestionCard";
import { auth } from "../../../firebase/firebase";

// Only PDFs can be analysed
const isPdf = (resume) =>
    (resume?.contentType ?? "application/pdf") === "application/pdf" ||
    (resume?.fileName ?? "").toLowerCase().endsWith(".pdf");

const ResumeAnalyzer = () => {
    const { colors, spacing, radius } = useTheme();
    const styles = createStyles(colors, spacing, radius);

    // Set when opened from a resume card
    const { id } = useLocalSearchParams();

    const [selectedFile, setSelectedFile] = useState(null);
    const [linkedResume, setLinkedResume] = useState(null);
    const [loadingResume, setLoadingResume] = useState(!!id);
    const [lastAnalyzed, setLastAnalyzed] = useState(null);

    const [targetRole, setTargetRole] = useState("");
    const [analysis, setAnalysis] = useState(null);
    const [loading, setLoading] = useState(false);

    const hasFile = !!linkedResume || !!selectedFile;

    // Opened from a resume card: load that resume and any saved analysis
    useEffect(() => {
        if (!id) return;
        let active = true;

        getResume(String(id))
            .then((resume) => {
                if (!active) return;
                if (!resume) {
                    Alert.alert("Not found", "This resume couldn't be found.");
                    return;
                }
                setLinkedResume(resume);
                if (resume.analysis?.result) {
                    setAnalysis(resume.analysis.result);
                    setTargetRole(resume.analysis.targetRole ?? "");
                    setLastAnalyzed(resume.analysis.analyzedAt?.toDate?.() ?? null);
                }
            })
            .catch((error) => {
                console.error("Load resume error:", error);
                if (active) Alert.alert("Error", "Could not load this resume.");
            })
            .finally(() => {
                if (active) setLoadingResume(false);
            });

        return () => {
            active = false;
        };
    }, [id]);

    const handleUpload = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: "application/pdf",
                copyToCacheDirectory: true,
                multiple: false,
            });

            if (result.canceled) return;

            const file = result.assets[0];

            if (file.size && file.size > MAX_LOCAL_PDF_BYTES) {
                Alert.alert("File too large", "Please upload a PDF file smaller than 5 MB.");
                return;
            }

            setSelectedFile(file);
            setAnalysis(null);
        } catch (error) {
            Alert.alert("Upload Error", "Unable to select your resume.");
        }
    };

    const handleAnalyze = async () => {
        if (!auth.currentUser) {
            Alert.alert("Login Required", "Please log in before analyzing your resume.");
            return;
        }

        if (!hasFile) {
            Alert.alert("Resume Required", "Please upload your resume first.");
            return;
        }

        if (linkedResume && !isPdf(linkedResume)) {
            Alert.alert(
                "PDF only",
                "The analyzer can only read PDF resumes. Upload a PDF version of this resume to get a score."
            );
            return;
        }

        setLoading(true);
        setAnalysis(null);

        try {
            const role = targetRole.trim();
            const result = linkedResume
                ? await analyzeSavedResume(linkedResume.id, role)
                : await analyzeLocalPdf(selectedFile.uri, role);

            setAnalysis(result);

            if (linkedResume) {
                setLastAnalyzed(new Date());
                Alert.alert(
                    "Analysis Complete",
                    "Your resume has been analysed and the score is saved to My Resumes."
                );
            } else {
                Alert.alert("Analysis Complete", "Your resume has been successfully analyzed!");
            }
        } catch (error) {
            console.error("Resume analysis error:", error);
            Alert.alert("Analysis Failed", error.message || "Please try again later.");
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveFile = () => {
        setSelectedFile(null);
        setAnalysis(null);
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <ScreenHeader
                    title="Resume Analyzer"
                    subtitle="AI-POWERED RESUME FEEDBACK"
                    bg={colors.purpleTint}
                    subtitleColor={colors.purple}
                />

                <View style={styles.body}>

                    {/* AI Upload Card */}
                    <View style={styles.uploadCard}>

                        <View style={styles.aiHeading}>
                            <View style={styles.aiIcon}>
                                <Ionicons name="sparkles" size={20} color={colors.purple} />
                            </View>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.uploadTitle}>
                                    Analyze Your Resume with AI
                                </Text>
                                <Text style={styles.helper}>
                                    {linkedResume
                                        ? "Get instant feedback on this resume."
                                        : "Upload your resume to receive instant feedback."}
                                </Text>
                            </View>
                        </View>

                        {/* The resume being analysed */}
                        {loadingResume ? (
                            <ActivityIndicator color={colors.purple} />
                        ) : linkedResume ? (
                            <View style={styles.fileRow}>
                                <Ionicons name="document-text-outline" size={22} color={colors.success} />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.fileName} numberOfLines={1}>
                                        {linkedResume.fileName || linkedResume.name || "Resume"}
                                    </Text>
                                    {lastAnalyzed ? (
                                        <Text style={styles.helper}>
                                            Last analysed {lastAnalyzed.toLocaleDateString()}
                                        </Text>
                                    ) : null}
                                </View>
                            </View>
                        ) : (
                            <>
                                {/* Upload Button */}
                                <TouchableOpacity
                                    style={styles.uploadButton}
                                    onPress={handleUpload}
                                    disabled={loading}
                                    activeOpacity={0.8}
                                >
                                    <Ionicons name="cloud-upload-outline" size={20} color={colors.navy} />
                                    <Text style={styles.uploadButtonText}>
                                        {selectedFile ? "Choose Another Resume" : "Upload Resume"}
                                    </Text>
                                </TouchableOpacity>

                                {/* Selected File */}
                                {selectedFile && (
                                    <View style={styles.fileRow}>
                                        <Ionicons name="document-text-outline" size={22} color={colors.success} />
                                        <Text style={styles.fileName} numberOfLines={1}>
                                            {selectedFile.name}
                                        </Text>
                                        <TouchableOpacity onPress={handleRemoveFile} disabled={loading}>
                                            <Ionicons name="close-circle" size={21} color={colors.textMuted} />
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </>
                        )}

                        {/* Target Job */}
                        <Text style={styles.roleLabel}>
                            Target Job Title (Optional)
                        </Text>

                        <TextInput
                            style={styles.input}
                            placeholder="e.g. Software Developer"
                            placeholderTextColor={colors.textMuted}
                            value={targetRole}
                            onChangeText={setTargetRole}
                            editable={!loading}
                        />

                        <Text style={styles.helper}>
                            Enter your target job to receive more relevant
                            keyword and skills suggestions.
                        </Text>

                        {/* Analyze Button */}
                        <TouchableOpacity
                            style={[
                                styles.analyzeButton,
                                (!hasFile || loading) && styles.disabledButton,
                            ]}
                            onPress={handleAnalyze}
                            disabled={!hasFile || loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color={colors.white} />
                            ) : (
                                <Ionicons name="sparkles" size={18} color={colors.white} />
                            )}

                            <Text style={styles.analyzeButtonText}>
                                {loading
                                    ? "Analyzing Resume..."
                                    : analysis
                                        ? "Analyze Again"
                                        : "Analyze My Resume"}
                            </Text>
                        </TouchableOpacity>

                        {loading && (
                            <Text style={styles.loadingText}>
                                AI is reviewing your resume. Please wait...
                            </Text>
                        )}

                        <Text style={styles.privacyNote}>
                            Your PDF is sent to PortFor-U's secure server and Gemini AI
                            for analysis. Please avoid uploading documents containing
                            sensitive personal information during prototype testing.
                        </Text>
                    </View>

                    {/* Actual AI Results */}
                    {analysis && (
                        <View style={styles.results}>

                            <Text style={styles.resultsHeading}>
                                Your AI Analysis
                            </Text>

                            {/* Overall Score */}
                            <CircularProgress
                                percent={Number(analysis.overallScore) || 0}
                                color={colors.purple}
                                label="RESUME SCORE"
                            />

                            {/* Summary */}
                            {!!analysis.summary && (
                                <Text style={styles.summary}>
                                    {analysis.summary}
                                </Text>
                            )}

                            {/* Score Breakdown */}
                            <View style={styles.breakdownCard}>
                                <Text style={styles.breakdownTitle}>
                                    Score Breakdown
                                </Text>

                                {(analysis.breakdown || []).map((row, index) => (
                                    <ScoreRow
                                        key={`${row.label}-${index}`}
                                        label={row.label}
                                        percent={Number(row.score) || 0}
                                        color={colors.navy}
                                    />
                                ))}
                            </View>

                            {/* Strengths */}
                            {!!analysis.strengths?.length && (
                                <View style={styles.infoCard}>
                                    <Text style={styles.breakdownTitle}>
                                        Your Strengths
                                    </Text>

                                    {analysis.strengths.map((item, index) => (
                                        <View style={styles.bulletRow} key={index}>
                                            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                                            <Text style={styles.bulletText}>{item}</Text>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {/* Suggestions */}
                            <Text style={styles.sectionTitle}>
                                Suggestions to Improve
                            </Text>

                            {(analysis.suggestions || []).map((item, index) => (
                                <SuggestionCard
                                    key={`suggestion-${index}`}
                                    title={`Improvement ${index + 1}`}
                                    description={
                                        typeof item === "string"
                                            ? item
                                            : item.description || item.title || ""
                                    }
                                />
                            ))}

                            {/* Missing Sections */}
                            {!!analysis.missingSections?.length && (
                                <View style={styles.infoCard}>
                                    <Text style={styles.breakdownTitle}>
                                        Sections to Consider
                                    </Text>
                                    <Text style={styles.summary}>
                                        {analysis.missingSections.join(" • ")}
                                    </Text>
                                </View>
                            )}

                            {/* Target Role Advice */}
                            {!!analysis.targetRoleAdvice && (
                                <View style={styles.infoCard}>
                                    <Text style={styles.breakdownTitle}>
                                        Target Role Advice
                                    </Text>
                                    <Text style={styles.summary}>
                                        {analysis.targetRoleAdvice}
                                    </Text>
                                </View>
                            )}

                            <Text style={styles.disclaimer}>
                                AI feedback is for guidance only. Please
                                review all suggestions and ensure your
                                resume remains accurate.
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

export default ResumeAnalyzer;

const createStyles = (colors, spacing, radius) =>
    StyleSheet.create({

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

        uploadCard: {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
            marginBottom: spacing.xl,
        },

        aiHeading: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: spacing.md,
        },

        aiIcon: {
            width: 40,
            height: 40,
            borderRadius: radius.md,
            backgroundColor: colors.purpleTint,
            alignItems: "center",
            justifyContent: "center",
            marginRight: spacing.sm,
        },

        uploadTitle: {
            color: colors.textPrimary,
            fontSize: 15,
            fontWeight: "800",
        },

        helper: {
            color: colors.textSecondary,
            fontSize: 12,
            marginTop: 4,
            lineHeight: 17,
        },

        uploadButton: {
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: colors.accentBlue,
            borderRadius: radius.md,
            paddingVertical: spacing.md,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: spacing.sm,
            backgroundColor: colors.lightBlueTint,
        },

        uploadButtonText: {
            color: colors.navy,
            fontWeight: "700",
            fontSize: 14,
        },

        fileRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            padding: spacing.sm,
            backgroundColor: colors.background,
            borderRadius: radius.sm,
            marginTop: spacing.sm,
        },

        fileName: {
            color: colors.textPrimary,
            flex: 1,
            fontSize: 12,
        },

        roleLabel: {
            color: colors.textPrimary,
            fontWeight: "700",
            fontSize: 13,
            marginTop: spacing.md,
            marginBottom: spacing.xs,
        },

        input: {
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: 11,
            color: colors.textPrimary,
            fontSize: 14,
            backgroundColor: colors.background,
        },

        analyzeButton: {
            backgroundColor: colors.navy,
            borderRadius: radius.md,
            paddingVertical: 14,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.md,
        },

        disabledButton: {
            opacity: 0.5,
        },

        analyzeButtonText: {
            color: colors.white,
            fontSize: 14,
            fontWeight: "800",
        },

        loadingText: {
            color: colors.purple,
            fontSize: 12,
            textAlign: "center",
            marginTop: spacing.sm,
        },

        privacyNote: {
            color: colors.textMuted,
            fontSize: 10.5,
            lineHeight: 15,
            marginTop: spacing.sm,
        },

        results: {
            marginTop: spacing.sm,
        },

        resultsHeading: {
            color: colors.textPrimary,
            fontSize: 18,
            fontWeight: "800",
            marginBottom: spacing.md,
        },

        summary: {
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 19,
            marginTop: spacing.sm,
            marginBottom: spacing.sm,
        },

        breakdownCard: {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.lg,
            marginTop: spacing.lg,
            marginBottom: spacing.lg,
        },

        breakdownTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
            marginBottom: spacing.md,
        },

        infoCard: {
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.md,
        },

        bulletRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            marginBottom: spacing.xs,
        },

        bulletText: {
            flex: 1,
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 18,
        },

        sectionTitle: {
            fontSize: 16,
            fontWeight: "800",
            color: colors.textPrimary,
            marginBottom: spacing.md,
        },

        disclaimer: {
            color: colors.textMuted,
            fontSize: 11,
            lineHeight: 16,
            marginTop: spacing.md,
            marginBottom: spacing.lg,
        },
    });