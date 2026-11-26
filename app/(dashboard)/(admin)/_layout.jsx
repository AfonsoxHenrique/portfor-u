import { Redirect, Stack } from "expo-router";
import { useUserProfile } from "../../../hooks/useUserProfile";

export default function AdminLayout() {
    const { profile } = useUserProfile();

    if (profile === null) return null; // still loading
    if (profile.role !== "admin") return <Redirect href="/home" />;

    return <Stack screenOptions={{ headerShown: false }} />;
}
