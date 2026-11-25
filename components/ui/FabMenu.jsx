import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, BackHandler, Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme/ThemeContext";
import FloatingActionButton from "./FloatingActionButton";

const FAB_SIZE = 56;

function MenuItem({ action, onSelect, styles, colors }) {
    return (
        <Pressable
            onPress={() => onSelect(action)}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed }) => [styles.item, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}
        >
            <Text style={styles.itemLabel}>{action.label}</Text>
            <Animated.View style={[styles.itemIcon, { backgroundColor: action.color ?? colors.accentBlue }]}>
                <Ionicons name={action.icon} size={20} color={colors.white} />
            </Animated.View>
        </Pressable>
    );
}
const FabMenu = ({ actions = [], icon = "add", accessibilityLabel = "Open menu", bottom }) => {
    const { colors, spacing, radius } = useTheme();
    const styles = useMemo(() => createStyles(colors, spacing, radius), [colors, spacing, radius]);

    const [open, setOpen] = useState(false);
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(anim, { toValue: open ? 1 : 0, duration: 160, useNativeDriver: true }).start();
    }, [open, anim]);

    useEffect(() => {
        if (!open) return;
        const sub = BackHandler.addEventListener("hardwareBackPress", () => {
            setOpen(false);
            return true;
        });
        return () => sub.remove();
    }, [open]);

    const select = (action) => {
        setOpen(false);
        action.onPress?.();
    };

    const fabBottom = bottom ?? spacing.lg;
    const backdrop = colors.overlay ?? "rgba(0,0,0,0.4)";

    return (
        <>
            <Animated.View
                pointerEvents={open ? "auto" : "none"}
                style={[StyleSheet.absoluteFill, styles.backdrop, { backgroundColor: backdrop, opacity: anim }]}
            >
                <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
            </Animated.View>

            <Animated.View
                pointerEvents={open ? "box-none" : "none"}
                style={[
                    styles.menu,
                    {
                        bottom: fabBottom + FAB_SIZE + spacing.md,
                        opacity: anim,
                        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
                    },
                ]}
            >
                {actions.map((action) => (
                    <MenuItem key={action.label} action={action} onSelect={select} styles={styles} colors={colors} />
                ))}
            </Animated.View>

            <FloatingActionButton
                icon={open ? "close" : icon}
                onPress={() => setOpen((o) => !o)}
                accessibilityLabel={open ? "Close menu" : accessibilityLabel}
                bottom={fabBottom}
            />
        </>
    );
};

export default FabMenu;

const createStyles = (colors, spacing, radius) => StyleSheet.create({
    backdrop: {},
    menu: {
        position: "absolute",
        right: spacing.lg,
        alignItems: "flex-end",
        gap: spacing.sm,
        elevation: 7,
    },
    item: {
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
    },
    itemLabel: {
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        fontSize: 14.5,
        fontWeight: "600",
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs + 2,
        borderRadius: radius.pill,
        overflow: "hidden",
        elevation: 3,
        shadowColor: "#000",
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
    },
    itemIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        marginRight: (FAB_SIZE - 44) / 2,
        alignItems: "center",
        justifyContent: "center",
        elevation: 4,
    },
});
