import { Platform } from 'react-native';
import {
  CLOUDINARY_FOLDER,
  CLOUDINARY_UPLOAD_PRESET,
  CLOUDINARY_UPLOAD_URL,
} from '../config/cloudinary';

export type CloudinaryUploadResult = {
  secure_url: string;
  public_id?: string;
};

const UPLOAD_TIMEOUT_MS = 60_000;

export function isRemoteImageUrl(uri: string | null | undefined): boolean {
  if (!uri) return false;
  return /^https?:\/\//i.test(uri);
}

function guessMime(uri: string, fileName: string): string {
  const lower = `${uri} ${fileName}`.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  if (lower.includes('.gif')) return 'image/gif';
  return 'image/jpeg';
}

async function appendFile(
  formData: FormData,
  source: string | Blob | File,
  fileName: string
): Promise<void> {
  if (typeof source !== 'string') {
    formData.append('file', source, fileName);
    return;
  }

  // Web: blob:/data: URIs → Blob. Native: RN FormData file shape.
  if (Platform.OS === 'web') {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`Could not read image (${response.status})`);
    }
    const blob = await response.blob();
    formData.append('file', blob, fileName);
    return;
  }

  formData.append('file', {
    uri: source,
    type: guessMime(source, fileName),
    name: fileName,
  } as unknown as Blob);
}

/**
 * Upload an image to Cloudinary via unsigned preset.
 * Accepts a local URI (Expo ImagePicker), Blob, or File.
 */
export async function uploadImageAsync(
  source: string | Blob | File,
  options?: { folder?: string; fileName?: string }
): Promise<CloudinaryUploadResult> {
  const fileName = options?.fileName ?? `upload_${Date.now()}.jpg`;
  const formData = new FormData();
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', options?.folder ?? CLOUDINARY_FOLDER);
  await appendFile(formData, source, fileName);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

  try {
    const res = await fetch(CLOUDINARY_UPLOAD_URL, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    const bodyText = await res.text();
    if (!res.ok) {
      throw new Error(`Upload failed (${res.status}): ${bodyText.slice(0, 200)}`);
    }

    let json: { secure_url?: string; public_id?: string };
    try {
      json = JSON.parse(bodyText);
    } catch {
      throw new Error('Invalid upload response');
    }

    if (!json.secure_url) {
      throw new Error('Upload response missing secure_url');
    }

    return {
      secure_url: json.secure_url,
      public_id: json.public_id,
    };
  } catch (e: unknown) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('Upload timed out');
    }
    throw e;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** If already a remote URL, return as-is; otherwise upload local URI. */
export async function ensureCloudinaryUrl(
  uri: string | null | undefined
): Promise<string | null> {
  if (!uri) return null;
  if (isRemoteImageUrl(uri)) return uri;
  const { secure_url } = await uploadImageAsync(uri);
  return secure_url;
}
