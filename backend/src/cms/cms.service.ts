import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException
} from "@nestjs/common";

import type { AdminUser } from "../common/types/admin-user.type";
import { SupabaseService } from "../supabase/supabase.service";
import type { PublishDocumentDto } from "./dto/publish-document.dto";
import type { RestoreRevisionDto } from "./dto/restore-revision.dto";
import type { SaveDocumentDto } from "./dto/save-document.dto";

const MAX_DOCUMENT_BYTES = 1_000_000;

export interface SiteDocument {
  created_at: string;
  draft: Record<string, unknown>;
  draft_title: string;
  draft_updated_by: string | null;
  draft_version: number;
  id: string;
  published: Record<string, unknown> | null;
  published_at: string | null;
  published_by: string | null;
  published_title: string | null;
  published_version: number | null;
  slug: string;
  updated_at: string;
}

export interface SiteRevision {
  created_at: string;
  created_by: string | null;
  document_id: string;
  id: string;
  note: string | null;
  snapshot: DocumentSnapshot;
  state: "draft" | "published";
  version: number;
}

export interface DocumentSnapshot {
  content: Record<string, unknown>;
  title: string;
}

function normalizeSlug(value: string): string {
  const slug = value.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new BadRequestException("The page slug may only use lowercase letters, numbers, and hyphens.");
  }
  return slug;
}

function validateDocument(value: Record<string, unknown>): Record<string, unknown> {
  if (!value || Array.isArray(value)) throw new BadRequestException("The document draft must be an object.");

  const size = Buffer.byteLength(JSON.stringify(value), "utf8");
  if (size > MAX_DOCUMENT_BYTES) {
    throw new BadRequestException("The document is too large. Store large files in the asset library instead.");
  }

  return value;
}

function normalizeTitle(title: string | undefined, fallback: string): string {
  const nextTitle = title?.trim() || fallback;
  if (nextTitle.length > 160) throw new BadRequestException("The document title is too long.");
  return nextTitle;
}

function createSnapshot(content: Record<string, unknown>, title: string): DocumentSnapshot {
  return { content, title };
}

function validateSnapshot(value: unknown): DocumentSnapshot {
  if (!value || Array.isArray(value) || typeof value !== "object") {
    throw new BadRequestException("This revision has an invalid snapshot.");
  }

  const snapshot = value as Partial<DocumentSnapshot>;
  const content = validateDocument(snapshot.content as Record<string, unknown>);
  if (typeof snapshot.title !== "string" || !snapshot.title.trim()) {
    throw new BadRequestException("This revision has an invalid title.");
  }

  return { content, title: normalizeTitle(snapshot.title, "Untitled") };
}

function isEmptyDocument(document: Record<string, unknown>): boolean {
  return Object.keys(document).length === 0;
}

@Injectable()
export class CmsService {
  constructor(private readonly supabase: SupabaseService) {}

  async getPublishedDocument(rawSlug: string) {
    const slug = normalizeSlug(rawSlug);
    const { data, error } = await this.supabase.client
      .from("site_documents")
      .select("slug, published_title, published, published_version, published_at")
      .eq("slug", slug)
      .maybeSingle();

    if (error) throw new InternalServerErrorException("Could not load the published page.");
    const published = data?.published as Record<string, unknown> | null | undefined;
    if (!data || !published || isEmptyDocument(published)) {
      throw new NotFoundException("This page has not been published yet.");
    }

    return {
      document: {
        published,
        publishedAt: data.published_at,
        publishedVersion: data.published_version,
        slug: data.slug,
        title: data.published_title
      }
    };
  }

  async getAdminDocument(rawSlug: string) {
    const document = await this.findDocument(rawSlug);
    if (!document) throw new NotFoundException("This site document does not exist yet.");
    return { document };
  }

  async saveDraft(rawSlug: string, input: SaveDocumentDto, admin: AdminUser) {
    const slug = normalizeSlug(rawSlug);
    const draft = validateDocument(input.draft);
    const existing = await this.findDocument(slug);

    this.assertExpectedVersion(input.expectedVersion, existing?.draft_version ?? 0);

    const draftVersion = (existing?.draft_version ?? 0) + 1;
    const title = normalizeTitle(input.title, existing?.draft_title ?? slug);
    const payload = {
      draft,
      draft_title: title,
      draft_updated_by: admin.id,
      draft_version: draftVersion
    };

    const result = existing
      ? await this.supabase.client
          .from("site_documents")
          .update(payload)
          .eq("id", existing.id)
          .eq("draft_version", existing.draft_version)
          .select()
          .maybeSingle()
      : await this.supabase.client
          .from("site_documents")
          .insert({ ...payload, slug })
          .select()
          .single();

    if (result.error?.code === "23505") this.throwConcurrentUpdate();
    if (result.error) throw new InternalServerErrorException("Could not save the draft.");
    if (!result.data) this.throwConcurrentUpdate();

    const document = result.data as SiteDocument;
    await this.createRevision({
      createdBy: admin.id,
      documentId: document.id,
      note: input.note,
      snapshot: createSnapshot(draft, title),
      state: "draft",
      version: draftVersion
    });

    return { document };
  }

  async publishDocument(rawSlug: string, input: PublishDocumentDto, admin: AdminUser) {
    const document = await this.requireDocument(rawSlug);
    this.assertExpectedVersion(input.expectedVersion, document.draft_version);

    if (isEmptyDocument(document.draft)) {
      throw new BadRequestException("Save content in the draft before publishing.");
    }

    // Publishing an already-published version is a no-op. Besides avoiding an
    // unnecessary write, this preserves the unique revision version safely.
    if (document.published_version === document.draft_version) return { document };

    const { data, error } = await this.supabase.client
      .from("site_documents")
      .update({
        published: document.draft,
        published_at: new Date().toISOString(),
        published_by: admin.id,
        published_title: document.draft_title,
        published_version: document.draft_version
      })
      .eq("id", document.id)
      .eq("draft_version", document.draft_version)
      .select()
      .maybeSingle();

    if (error) throw new InternalServerErrorException("Could not publish this page.");
    if (!data) this.throwConcurrentUpdate();

    const publishedDocument = data as SiteDocument;
    await this.createRevision({
      createdBy: admin.id,
      documentId: publishedDocument.id,
      note: "Published",
      snapshot: createSnapshot(
        publishedDocument.published ?? document.draft,
        publishedDocument.published_title ?? document.draft_title
      ),
      state: "published",
      version: publishedDocument.published_version ?? document.draft_version
    });

    return { document: publishedDocument };
  }

  async listRevisions(rawSlug: string) {
    const document = await this.requireDocument(rawSlug);
    const { data, error } = await this.supabase.client
      .from("site_revisions")
      .select("id, document_id, version, state, snapshot, note, created_by, created_at")
      .eq("document_id", document.id)
      .order("created_at", { ascending: false });

    if (error) throw new InternalServerErrorException("Could not load page revisions.");
    return { revisions: (data ?? []) as SiteRevision[] };
  }

  async restoreRevision(rawSlug: string, revisionId: string, input: RestoreRevisionDto, admin: AdminUser) {
    const document = await this.requireDocument(rawSlug);
    this.assertExpectedVersion(input.expectedVersion, document.draft_version);

    const { data: revision, error: revisionError } = await this.supabase.client
      .from("site_revisions")
      .select("id, document_id, version, state, snapshot, note, created_by, created_at")
      .eq("id", revisionId)
      .eq("document_id", document.id)
      .maybeSingle();

    if (revisionError) throw new InternalServerErrorException("Could not load this revision.");
    if (!revision) throw new NotFoundException("This revision does not belong to the selected page.");

    const snapshot = validateSnapshot(revision.snapshot);
    const draft = snapshot.content;
    const draftVersion = document.draft_version + 1;
    const { data, error } = await this.supabase.client
      .from("site_documents")
      .update({
        draft,
        draft_title: snapshot.title,
        draft_updated_by: admin.id,
        draft_version: draftVersion
      })
      .eq("id", document.id)
      .eq("draft_version", document.draft_version)
      .select()
      .maybeSingle();

    if (error) throw new InternalServerErrorException("Could not restore this revision.");
    if (!data) this.throwConcurrentUpdate();

    const restoredDocument = data as SiteDocument;
    await this.createRevision({
      createdBy: admin.id,
      documentId: restoredDocument.id,
      note: input.note?.trim() || `Restored revision ${revision.version} (${revision.state})`,
      snapshot: createSnapshot(draft, snapshot.title),
      state: "draft",
      version: draftVersion
    });

    return { document: restoredDocument };
  }

  private assertExpectedVersion(expectedVersion: number | undefined, actualVersion: number) {
    if (expectedVersion !== undefined && expectedVersion !== actualVersion) {
      throw new ConflictException({
        currentVersion: actualVersion,
        message: "This page changed elsewhere. Reload it before saving again."
      });
    }
  }

  private throwConcurrentUpdate(): never {
    throw new ConflictException("This page changed elsewhere. Reload it before saving again.");
  }

  private async createRevision({
    createdBy,
    documentId,
    note,
    snapshot,
    state,
    version
  }: {
    createdBy: string;
    documentId: string;
    note?: string;
    snapshot: DocumentSnapshot;
    state: "draft" | "published";
    version: number;
  }) {
    const { error } = await this.supabase.client.from("site_revisions").insert({
      created_by: createdBy,
      document_id: documentId,
      note: note?.trim() || null,
      snapshot,
      state,
      version
    });

    if (error) throw new InternalServerErrorException("The page was saved but its revision history could not be updated.");
  }

  private async findDocument(rawSlug: string): Promise<SiteDocument | null> {
    const slug = normalizeSlug(rawSlug);
    const { data, error } = await this.supabase.client
      .from("site_documents")
      .select(
        "id, slug, draft_title, published_title, draft, published, draft_version, published_version, draft_updated_by, published_by, published_at, created_at, updated_at"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (error) throw new InternalServerErrorException("Could not load this site document.");
    return (data as SiteDocument | null) ?? null;
  }

  private async requireDocument(rawSlug: string): Promise<SiteDocument> {
    const document = await this.findDocument(rawSlug);
    if (!document) throw new NotFoundException("This site document does not exist yet.");
    return document;
  }
}
