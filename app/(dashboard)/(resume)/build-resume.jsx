import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import ScreenHeader from "../../../components/ui/ScreenHeader";
import { useTheme } from "../../../theme/ThemeContext";
import { buildResumeHtml } from "../../../utils/resumeTemplate";
import { createResumeContent, contentToTemplateData } from "../../../utils/resumeContent";
import {
  generateResumePdf,
  loadResumeData,
  previewResume,
  saveGeneratedResume,
  shareResumePdf,
} from "../../../services/resumeBuilder";

const SECTIONS = [
  { key: "summary", label: "Summary", hint: "Your bio from Edit Profile" },
  { key: "experience", label: "Work experience" },
  { key: "projects", label: "Projects" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills", hint: "Built from the tech stack of included projects" },
];

function ToggleRow({ label, hint, value, onChange, styles, colors }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} />
    </View>
  );
}

function ProjectRow({ project, selected, onToggle, styles, colors }) {
  return (
    <Pressable style={styles.row} onPress={onToggle}>
      <Ionicons
        name={selected ? "checkbox" : "square-outline"}
        size={22}
        color={selected ? colors.textPrimary : colors.textSecondary}
      />
      <Text style={[styles.rowLabel, styles.projectLabel]} numberOfLines={1}>
        {project.title}
      </Text>
      {project.featured ? <Ionicons name="star" size={14} color={colors.textSecondary} /> : null}
    </Pressable>
  );
}

function ActionButton({ icon, label, onPress, disabled, styles, colors }) {
  return (
    <Pressable
      style={[styles.button, styles.buttonPrimary, disabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={18} color={colors.white} />
      <Text style={[styles.buttonText]}>{label}</Text>
    </Pressable>
  );
}

export default function BuildResume() {
  const { colors, spacing, radius } = useTheme();
  const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // "preview" | "share" | "save" | null
  const [sections, setSections] = useState({
    summary: true,
    experience: true,
    projects: true,
    education: true,
    skills: true,
  });
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    let active = true;
    loadResumeData()
      .then((result) => {
        if (!active) return;
        setData(result);
        // Start with featured projects ticked; if nothing is starred, tick everything.
        const featured = result.projects.filter((p) => p.featured);
        setSelectedIds((featured.length ? featured : result.projects).map((p) => p.id));
      })
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);

 const content = useMemo(() => {
  if (!data) return null;
  const projects = data.projects.filter((p) => selectedIds.includes(p.id));
  return createResumeContent({ ...data, projects });
}, [data, selectedIds]);

const html = useMemo(
  () => (content ? buildResumeHtml(contentToTemplateData(content), sections) : ""),
  [content, sections]
);

  const fileName = `${data?.profile?.fullName || "My"} Resume`;

  const toggleProject = (id) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const run = async (kind, action) => {
    if (busy) return;
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      Alert.alert("Something went wrong", e.message);
    } finally {
      setBusy(null);
    }
  };

  const onPreview = () => run("preview", () => previewResume(html));
  const onShare = () => run("share", async () => shareResumePdf(await generateResumePdf(html, fileName)));
  const onSave = () =>
  run("save", async () => {
    const uri = await generateResumePdf(html, fileName);
    await saveGeneratedResume(uri, fileName, { content, sections });
    router.back();
  });

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScreenHeader 
        title="Build resume" 
        subtitle= "Create resumes easily"
        bg={colors.lightBlueTint}
        subtitleColor={colors.accentBlue}
      />

      {error ? (
        <Text style={styles.message}>{error}</Text>
      ) : !data ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.intro}>
              Pick what goes in. The PDF is built from your profile, so fix any typos there and they update here too.
            </Text>

            <Text style={styles.heading}>Sections</Text>
            <View style={styles.card}>
              {SECTIONS.map((item) => (
                <ToggleRow
                  key={item.key}
                  label={item.label}
                  hint={item.hint}
                  value={sections[item.key]}
                  onChange={(value) => setSections((s) => ({ ...s, [item.key]: value }))}
                  styles={styles}
                  colors={colors}
                />
              ))}
            </View>

            {sections.projects && data.projects.length > 0 ? (
              <>
                <Text style={styles.heading}>
                  Projects ({selectedIds.length}/{data.projects.length})
                </Text>
                <View style={styles.card}>
                  {data.projects.map((project) => (
                    <ProjectRow
                      key={project.id}
                      project={project}
                      selected={selectedIds.includes(project.id)}
                      onToggle={() => toggleProject(project.id)}
                      styles={styles}
                      colors={colors}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <ActionButton
              icon="eye-outline"
              label="Preview"
              onPress={onPreview}
              disabled={!!busy}
              styles={styles}
              colors={colors}
            />
            <ActionButton
              icon="share-outline"
              label="Share"
              onPress={onShare}
              disabled={!!busy}
              styles={styles}
              colors={colors}
            />
            <ActionButton
              icon="save-outline"
              label={busy === "save" ? "Saving…" : "Save"}
              onPress={onSave}
              disabled={!!busy}
              styles={styles}
              colors={colors}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    screen: { 
      flex: 1, 
      backgroundColor: colors.background 
    },
    loader: { 
      marginTop: spacing.xl 
    },
    message: { 
      margin: spacing.lg, 
      color: colors.textSecondary, 
      textAlign: "center" 
    },
    content: { 
      padding: spacing.md, 
      paddingBottom: spacing.xl 
    },
    intro: { 
      color: colors.textSecondary, 
      fontSize: 14, 
      lineHeight: 20 
    },
    heading: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: "700",
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
    },
    row: { 
      flexDirection: "row", 
      alignItems: "center", 
      paddingVertical: spacing.sm, 
      gap: spacing.sm 
    },
    rowText: { 
      flex: 1 
    },
    rowLabel: { 
      color: colors.textPrimary, 
      fontSize: 15 
    },
    rowHint: { 
      color: colors.textSecondary, 
      fontSize: 12, 
      marginTop: 2 
    },
    projectLabel: { 
      flex: 1 
    },
    footer: {
      flexDirection: "row",
      gap: spacing.sm,
      padding: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    button: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: spacing.sm + 2,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.accentBlue,
    },
    buttonPrimary: { 
      backgroundColor: colors.navy, 
      borderColor: colors.accentBlue 
    },
    buttonDisabled: { 
      opacity: 0.5 
    },
    buttonText: { 
      fontSize: 15, 
      fontWeight: "600",
      color: colors.white
    },
  });
