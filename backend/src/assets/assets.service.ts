import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";

import type { AdminUser } from "../common/types/admin-user.type";
import { AppConfigService } from "../config/app-config.service";
import { SupabaseService } from "../supabase/supabase.service";
import type { UploadAssetDto } from "./dto/upload-asset.dto";

const ASSET_BUCKET = "site-assets";
const MAX_ASSET_BYTES = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

interface SiteAsset {
  alt_text: string | null;
  bucket: string;
  created_at: string;
  created_by: string | null;
  id: string;
  mime_type: string | null;
  path: string;
  public_url: string | null;
  size_bytes: number | null;
}

function decodeImageDataUrl(value: string): { bytes: Buffer; mimeType: string } {
  const match = value.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!match) throw new BadRequestException("Upload a PNG, JPEG, WebP, or GIF image as a valid data URL.");

  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0 || bytes.length > MAX_ASSET_BYTES) {
    throw new BadRequestException("Images must be between 1 byte and 5 MB.");
  }

  return { bytes, mimeType: match[1] };
}

function filenameFor(value: string | undefined, extension: string): string {
  const baseName = (value ?? "image")
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9-_]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);

  return `${baseName || "image"}.${extension}`;
}

@Injectable()
export class AssetsService {
  constructor(
    private readonly config: AppConfigService,
    private readonly supabase: SupabaseService
  ) {}

  async listAssets() {
    const { data, error } = await this.supabase.client
      .from("site_assets")
      .select("id, bucket, path, public_url, alt_text, mime_type, size_bytes, created_by, created_at")
      .order("created_at", { ascending: false });

    if (error) throw new InternalServerErrorException("Could not load the asset library.");
    return { assets: (data ?? []).map((asset) => this.serializeAsset(asset as SiteAsset)) };
  }

  async uploadAsset(input: UploadAssetDto, admin: AdminUser) {
    const { bytes, mimeType } = decodeImageDataUrl(input.dataUrl);
    const extension = EXTENSIONS[mimeType];
    const path = `editor/${admin.id}/${Date.now()}-${randomUUID()}-${filenameFor(input.filename, extension)}`;

    const { error: uploadError } = await this.supabase.client.storage.from(ASSET_BUCKET).upload(path, bytes, {
      cacheControl: "31536000",
      contentType: mimeType,
      upsert: false
    });

    if (uploadError) throw new InternalServerErrorException("Could not upload this image.");

    const { data, error } = await this.supabase.client
      .from("site_assets")
      .insert({
        alt_text: input.altText?.trim() || null,
        bucket: ASSET_BUCKET,
        created_by: admin.id,
        mime_type: mimeType,
        path,
        size_bytes: bytes.length
      })
      .select("id, bucket, path, public_url, alt_text, mime_type, size_bytes, created_by, created_at")
      .single();

    if (error || !data) {
      await this.supabase.client.storage.from(ASSET_BUCKET).remove([path]);
      throw new InternalServerErrorException("Could not save the image record.");
    }

    return { asset: this.serializeAsset(data as SiteAsset) };
  }

  async getPublicAssetUrl(assetId: string): Promise<string> {
    const asset = await this.requireAsset(assetId);
    const { data, error } = await this.supabase.client.storage.from(asset.bucket).createSignedUrl(asset.path, 60 * 60);

    if (error || !data?.signedUrl) throw new InternalServerErrorException("Could not prepare this image.");
    return data.signedUrl;
  }

  async deleteAsset(assetId: string) {
    const asset = await this.requireAsset(assetId);
    const { error: storageError } = await this.supabase.client.storage.from(asset.bucket).remove([asset.path]);
    if (storageError) throw new InternalServerErrorException("Could not remove the image from storage.");

    const { error: metadataError } = await this.supabase.client.from("site_assets").delete().eq("id", assetId);
    if (metadataError) throw new InternalServerErrorException("Could not remove the image record.");

    return { deleted: true, id: assetId };
  }

  private async requireAsset(assetId: string): Promise<SiteAsset> {
    const { data, error } = await this.supabase.client
      .from("site_assets")
      .select("id, bucket, path, public_url, alt_text, mime_type, size_bytes, created_by, created_at")
      .eq("id", assetId)
      .maybeSingle();

    if (error) throw new InternalServerErrorException("Could not load this image.");
    if (!data) throw new NotFoundException("This image no longer exists.");
    return data as SiteAsset;
  }

  private serializeAsset(asset: SiteAsset) {
    return {
      ...asset,
      url: `${this.config.publicApiOrigin}/api/assets/${asset.id}`
    };
  }
}
