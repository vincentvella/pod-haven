import { Platform } from "react-native";
import GroupStorage from "@/modules/group-storage";

// Download the given remote artwork URL into the app group container and return
// the local file path. Returns null on non-iOS or on failure.
export async function cacheArtworkForGroup(url: string | undefined | null): Promise<string | null> {
  if (Platform.OS !== "ios" || !url) return null;
  // Unique filename per URL so Data(contentsOf:) doesn't serve a stale
  // cached image when a new episode shares the old file path.
  const hash = Math.abs(hashString(url));
  const filename = `np_${hash}.jpg`;
  try {
    const path = await GroupStorage.downloadToGroup(url, filename);
    console.log("[groupArtwork] path:", JSON.stringify(path));
    return path;
  } catch (err) {
    console.warn("[groupArtwork] download failed", url, err);
    return null;
  }
}

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
