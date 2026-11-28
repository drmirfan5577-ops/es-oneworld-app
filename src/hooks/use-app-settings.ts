import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";

// Parses the flat key/value array from appSettings into a typed object
export function useAppSettings() {
  const raw = useQuery(api.admin.getAppSettings);

  const get = (key: string, fallback = "") => {
    return raw?.find((s) => s.key === key)?.value ?? fallback;
  };

  const appName = get("app_name", "E.S Bubblo Assistant");
  const appTagline = get("app_tagline", "آپ کا ذاتی AI اسسٹنٹ");
  const announcement = get("announcement", "");
  const featureChat = get("feature_chat", "true") === "true";
  const featureBrowser = get("feature_browser", "true") === "true";
  const featureRecords = get("feature_records", "true") === "true";
  const featureTasks = get("feature_tasks", "true") === "true";

  // Expose all settings as a key/value record for arbitrary lookups
  const rawRecord: Record<string, string> = {};
  if (raw) {
    for (const s of raw) rawRecord[s.key] = s.value;
  }

  return {
    appName,
    appTagline,
    announcement,
    featureChat,
    featureBrowser,
    featureRecords,
    featureTasks,
    isLoading: raw === undefined,
    raw: rawRecord,
  };
}
