export type AssetKind = "DOCUMENT" | "AUDIO" | "AVATAR";

// Spec section 8. shortcut: deleteObject is left out until something deletes assets (30-day audio cleanup, M4)
export type ObjectStoragePort = {
  uploadBuffer: (params: { key: string; buffer: Buffer; assetKind: AssetKind; mimeType: string }) => Promise<{ storageKey: string; bytes: number }>;
  getSignedDownloadUrl: (params: {
    storageKey: string;
    assetKind: Exclude<AssetKind, "AVATAR">;
    format: string;
    ttlSeconds: number;
    asAttachment?: boolean;
  }) => Promise<{ url: string; expiresAt: Date }>;
};
