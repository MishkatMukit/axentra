import { v2 as cloudinary } from "cloudinary";
import httpStatus from "http-status";
import config from "../../config/index.js";
import { AppError } from "../../shared/errors.js";
import type { AssetKind, ObjectStoragePort } from "./storage.port.js";

// Spec section 8 asset policy
const POLICY: Record<AssetKind, { resource_type: "raw" | "video" | "image"; type: "authenticated" | "upload" }> = {
  DOCUMENT: { resource_type: "raw", type: "authenticated" },
  AUDIO: { resource_type: "video", type: "authenticated" },
  AVATAR: { resource_type: "image", type: "upload" },
};

const configured = () => {
  const { cloud_name, api_key, api_secret } = config.cloudinary;
  if (!cloud_name || !api_key || !api_secret) throw new AppError("File storage is not configured on this server", httpStatus.SERVICE_UNAVAILABLE);
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
};

export const cloudinaryStorage: ObjectStoragePort = {
  // Streams from memory, no temp files. overwrite makes a retried upload land on the same key.
  uploadBuffer: ({ key, buffer, assetKind }) =>
    new Promise((resolve, reject) => {
      configured()
        .uploader.upload_stream({ public_id: key, ...POLICY[assetKind], overwrite: true }, (err, result) =>
          err || !result ? reject(err ?? new Error("Cloudinary returned no result")) : resolve({ storageKey: result.public_id, bytes: result.bytes }),
        )
        .end(buffer);
    }),

  getSignedDownloadUrl: async ({ storageKey, assetKind, format, ttlSeconds, asAttachment }) => {
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const url = configured().utils.private_download_url(storageKey, format, {
      ...POLICY[assetKind],
      expires_at: Math.floor(expiresAt.getTime() / 1000),
      attachment: asAttachment ?? false,
    });
    return { url, expiresAt };
  },
};
