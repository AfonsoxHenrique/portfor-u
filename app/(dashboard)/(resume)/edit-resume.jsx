import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import ScreenHeader from "../../../components/ui/ScreenHeader";
import TagInput from "../../../components/form/TagInput";
import { useTheme } from "../../../theme/ThemeContext";
import { buildResumeHtml } from "../../../utils/resumeTemplate";
import { contentToTemplateData, addNewEntries } from "../../../utils/resumeContent";
import { formatRange } from "../../../utils/dates";
import {
  generateResumePdf,
  getResume,
  loadResumeData,
  previewResume,
  shareResumePdf,
  updateGeneratedResume,
} from "../../../services/resumeBuilder";

const DEFAULT_SECTIONS = { summary: true, experience: true, projects: true, education: true, skills: true };

const PROFILE_FIELDS = [
  { key: "fullName", label: "Full name" },
  { key: "headline", label: "Headline" },
  { key: "email", label: "Email", keyboardType: "email-address" },
  { key: "phone", label: "Phone", keyboardType: "phone-pad" },
  { key: "location", label: "Location" },
  { key: "linkedin", label: "LinkedIn", keyboardType: "url" },
  { key: "portfolio", label: "Website", keyboardType: "url" },
];

const BULLET_HINT = "Each new line becomes a bullet point.";

const LISTS = [
  {
    key: "experience",
    label: "Work experience",
    heading: (e) => e.jobTitle || "Untitled role",
    sub: (e) => e.company,
    fields: [
      { key: "jobTitle", label: "Job title" },
      { key: "company", label: "Company" },
      { key: "location", label: "Location" },
      { key: "description", label: "Description", multiline: true, hint: BULLET_HINT },
    ],
  },
  {
    key: "projects",
    label: "Projects",
    heading: (p) => p.title || "Untitled project",
    sub: (p) => p.role,
    fields: [
      { key: "title", label: "Title" },
      { key: "role", label: "Your role" },
      { key: "link", label: "Link", keyboardType: "url" },
      { key: "description", label: "Description", multiline: true, hint: BULLET_HINT },
    ],
    tags: { key: "techStack", label: "Skills / tools" },
  },
  {
    key: "education",
    label: "Education",
    heading: (ed) => ed.degree || ed.school || "Untitled",
    sub: (ed) => (ed.degree ? ed.school : ""),
    fields: [
      { key: "degree", label: "Degree / qualification" },
      { key: "fieldOfStudy", label: "Field of study" },
      { key: "school", label: "School / institution" },
      { key: "description", label: "Description", multiline: true, hint: BULLET_HINT },
    ],
  },
];

function Field({ label, value, onChangeText, multiline, hint, keyboardType, styles, colors }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMultiline]}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "url" || keyboardType === "email-address" ? "none" : "sentences"}
        placeholderTextColor={colors.textMuted}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function SectionHeader({ title, count, enabled, onToggle, styles, colors }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>
        {title}
        {count != null ? <Text style={styles.sectionCount}>  {count}</Text> : null}
      </Text>
      <Switch
        value={enabled}
        onValueChange={onToggle}
        trackColor={{ true: colors.accentBlue, false: colors.border }}
        thumbColor={colors.white}
      />
    </View>
  );
}

function EntryCard({ entry, config, expanded, onExpand, onToggleHidden, onChange, styles, colors }) {
  const range = formatRange(entry.startDate, entry.current ? null : entry.endDate);
  const meta = [config.sub(entry), range].filter(Boolean).join(" · ");

  return (
    <View style={[styles.entry, entry.hidden && styles.entryHidden]}>
      <Pressable style={styles.entryHeader} onPress={onExpand}>
        <View style={styles.flex}>
          <Text style={styles.entryTitle} numberOfLines={1}>{config.heading(entry)}</Text>
          {meta ? <Text style={styles.entryMeta} numberOfLines={1}>{meta}</Text> : null}
        </View>
        <Pressable
          onPress={onToggleHidden}
          hitSlop={8}
          style={styles.iconBtn}
          accessibilityLabel={entry.hidden ? "Show on resume" : "Hide from resume"}
        >
          <Ionicons
            name={entry.hidden ? "eye-off-outline" : "eye-outline"}
            size={18}
            color={entry.hidden ? colors.textMuted : colors.accentBlue}
          />
        </Pressable>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
      </Pressable>

      {expanded ? (
        <View style={styles.entryBody}>
          {config.fields.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              multiline={f.multiline}
              hint={f.hint}
              keyboardType={f.keyboardType}
              value={entry[f.key] ?? ""}
              onChangeText={(value) => onChange(f.key, value)}
              styles={styles}
              colors={colors}
            />
          ))}
          {config.tags ? (
            <TagInput
              label={config.tags.label}
              tags={entry[config.tags.key] ?? []}
              onChange={(value) => onChange(config.tags.key, value)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function ActionButton({ icon, label, onPress, disabled, styles, colors }) {
  return (
    <Pressable
      style={[styles.button, disabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={18} color={colors.white} />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export default function EditResume() {
  const { id } = useLocalSearchParams();
  const { colors, spacing, radius } = useTheme();
  const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);

  const [resume, setResume] = useState(undefined); 
  const [name, setName] = useState("");
  const [content, setContent] = useState(null);
  const [sections, setSections] = useState(DEFAULT_SECTIONS);
  const [expanded, setExpanded] = useState(null); 
  const [busy, setBusy] = useState(null); 

  useEffect(() => {
    let active = true;
    getResume(String(id))
      .then((result) => {
        if (!active) return;
        setResume(result);
        if (result) {
          setName(result.name ?? "");
          setContent(result.content ?? null);
          setSections({ ...DEFAULT_SECTIONS, ...(result.sections ?? {}) });
        }
      })
      .catch((error) => {
        console.error("Load resume error:", error);
        if (active) setResume(null);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const html = useMemo(
    () => (content ? buildResumeHtml(contentToTemplateData(content), sections) : ""),
    [content, sections]
  );

  const fileName = name.trim() || "Resume";

  const setProfileField = (key, value) =>
    setContent((c) => ({ ...c, profile: { ...c.profile, [key]: value } }));

  const setEntryField = (list, index, key, value) =>
    setContent((c) => ({
      ...c,
      [list]: c[list].map((entry, i) => (i === index ? { ...entry, [key]: value } : entry)),
    }));

  const toggleHidden = (list, index) =>
    setContent((c) => ({
      ...c,
      [list]: c[list].map((entry, i) => (i === index ? { ...entry, hidden: !entry.hidden } : entry)),
    }));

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

  const onRefresh = () =>
    run("refresh", async () => {
      const fresh = await loadResumeData();
      const { content: merged, added } = addNewEntries(content, fresh);
      setContent(merged);
      Alert.alert(
        added ? "New items added" : "Up to date",
        added
          ? `${added} new item${added === 1 ? "" : "s"} added from your profile. They're hidden for now. Tap the eye icon to include them.`
          : "There's nothing new in your profile to add."
      );
    });

  const onSave = () =>
    run("save", async () => {
      const uri = await generateResumePdf(html, fileName);
      await updateGeneratedResume(String(id), {
        uri,
        name: fileName,
        content,
        sections,
        previousStoragePath: resume.storagePath,
      });
      router.back();
    });

  // Loading
  if (resume === undefined) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScreenHeader title="Edit resume" bg={colors.lightBlueTint} />
        <ActivityIndicator style={styles.loader} color={colors.accentBlue} />
      </SafeAreaView>
    );
  }

  // Not found, or created before editing existed
  if (resume === null || !content) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <ScreenHeader title="Edit resume" bg={colors.lightBlueTint} />
        <Text style={styles.message}>
          {resume === null
            ? "This resume couldn't be found."
            : "This resume was made before editing was available. Build a new one to edit it."}
        </Text>
        {resume !== null ? (
          <Pressable style={styles.inlineBtn} onPress={() => router.replace("/build-resume")}>
            <Text style={styles.inlineBtnText}>Open Build Resume</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScreenHeader title="Edit resume" bg={colors.lightBlueTint} />

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>
            Changes here only affect this resume. Your profile stays the same.
          </Text>

          {/* Name + refresh */}
          <View style={styles.card}>
            <Field label="Resume name" value={name} onChangeText={setName} styles={styles} colors={colors} />
            <Pressable style={styles.refreshBtn} onPress={onRefresh} disabled={!!busy}>
              <Ionicons name="refresh" size={16} color={colors.accentBlue} />
              <Text style={styles.refreshText}>
                {busy === "refresh" ? "Checking…" : "Refresh from profile"}
              </Text>
            </Pressable>
          </View>

          {/* Header */}
          <Text style={styles.heading}>Header</Text>
          <View style={styles.card}>
            {PROFILE_FIELDS.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                keyboardType={f.keyboardType}
                value={content.profile?.[f.key] ?? ""}
                onChangeText={(value) => setProfileField(f.key, value)}
                styles={styles}
                colors={colors}
              />
            ))}
          </View>

          {/* Summary */}
          <SectionHeader
            title="Summary"
            enabled={sections.summary}
            onToggle={(value) => setSections((s) => ({ ...s, summary: value }))}
            styles={styles}
            colors={colors}
          />
          {sections.summary ? (
            <View style={styles.card}>
              <Field
                label="Summary"
                value={content.summary ?? ""}
                onChangeText={(value) => setContent((c) => ({ ...c, summary: value }))}
                multiline
                styles={styles}
                colors={colors}
              />
            </View>
          ) : null}

          {/* Experience, Projects, Education */}
          {LISTS.map((config) => {
            const entries = content[config.key] ?? [];
            return (
              <View key={config.key}>
                <SectionHeader
                  title={config.label}
                  count={entries.filter((e) => !e.hidden).length}
                  enabled={sections[config.key]}
                  onToggle={(value) => setSections((s) => ({ ...s, [config.key]: value }))}
                  styles={styles}
                  colors={colors}
                />
                {sections[config.key] ? (
                  entries.length ? (
                    entries.map((entry, index) => {
                      const entryKey = `${config.key}-${index}`;
                      return (
                        <EntryCard
                          key={entry.sourceId ?? entryKey}
                          entry={entry}
                          config={config}
                          expanded={expanded === entryKey}
                          onExpand={() => setExpanded((cur) => (cur === entryKey ? null : entryKey))}
                          onToggleHidden={() => toggleHidden(config.key, index)}
                          onChange={(key, value) => setEntryField(config.key, index, key, value)}
                          styles={styles}
                          colors={colors}
                        />
                      );
                    })
                  ) : (
                    <Text style={styles.empty}>Nothing here yet.</Text>
                  )
                ) : null}
              </View>
            );
          })}

          {/* Skills */}
          <SectionHeader
            title="Skills"
            enabled={sections.skills}
            onToggle={(value) => setSections((s) => ({ ...s, skills: value }))}
            styles={styles}
            colors={colors}
          />
          {sections.skills ? (
            <View style={styles.card}>
              <TagInput
                tags={content.skills ?? []}
                onChange={(value) => setContent((c) => ({ ...c, skills: value }))}
                placeholder="Add a skill and press enter"
              />
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <ActionButton icon="eye-outline" label="Preview" onPress={onPreview} disabled={!!busy} styles={styles} colors={colors} />
          <ActionButton icon="share-outline" label="Share" onPress={onShare} disabled={!!busy} styles={styles} colors={colors} />
          <ActionButton
            icon="save-outline"
            label={busy === "save" ? "Saving…" : "Save"}
            onPress={onSave}
            disabled={!!busy}
            styles={styles}
            colors={colors}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors, spacing, radius) =>
  StyleSheet.create({
    flex: { flex: 1 },
    screen: { flex: 1, backgroundColor: colors.background },
    loader: { marginTop: spacing.xl },
    message: { margin: spacing.lg, color: colors.textSecondary, textAlign: "center", lineHeight: 20 },
    inlineBtn: { alignSelf: "center", padding: spacing.sm },
    inlineBtnText: { color: colors.accentBlue, fontWeight: "700", fontSize: 14 },
    content: { padding: spacing.md, paddingBottom: spacing.xl },
    intro: { color: colors.textSecondary, fontSize: 13.5, lineHeight: 19, marginBottom: spacing.md },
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
      padding: spacing.md,
    },
    sectionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    sectionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
    sectionCount: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
    field: { marginBottom: spacing.md },
    label: { color: colors.textSecondary, fontSize: 12.5, fontWeight: "600", marginBottom: 4 },
    hint: { color: colors.textMuted, fontSize: 11.5, marginTop: 4 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.textPrimary,
    },
    inputMultiline: { minHeight: 110 },
    refreshBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
    refreshText: { color: colors.accentBlue, fontSize: 13.5, fontWeight: "700" },
    entry: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      marginBottom: spacing.sm,
      overflow: "hidden",
    },
    entryHidden: { opacity: 0.55 },
    entryHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      padding: spacing.md,
    },
    entryTitle: { color: colors.textPrimary, fontSize: 14.5, fontWeight: "700" },
    entryMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
    iconBtn: { padding: 4 },
    entryBody: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      paddingTop: spacing.md,
    },
    empty: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.sm },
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
      backgroundColor: colors.navy,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { fontSize: 15, fontWeight: "600", color: colors.white },
  });