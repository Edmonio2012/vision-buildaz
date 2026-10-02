import { Body, Controller, Get, Param, Post, Put, UseGuards } from "@nestjs/common";

import { AdminUserParam } from "../auth/admin-user.decorator";
import { SupabaseAdminGuard } from "../auth/supabase-admin.guard";
import type { AdminUser } from "../common/types/admin-user.type";
import { PublishDocumentDto } from "./dto/publish-document.dto";
import { RestoreRevisionDto } from "./dto/restore-revision.dto";
import { SaveDocumentDto } from "./dto/save-document.dto";
import { CmsService } from "./cms.service";

@Controller("site")
export class PublicSiteController {
  constructor(private readonly cms: CmsService) {}

  @Get(":slug")
  getPublishedDocument(@Param("slug") slug: string) {
    return this.cms.getPublishedDocument(slug);
  }
}

@UseGuards(SupabaseAdminGuard)
@Controller("admin/site")
export class AdminSiteController {
  constructor(private readonly cms: CmsService) {}

  @Get(":slug")
  getDocument(@Param("slug") slug: string) {
    return this.cms.getAdminDocument(slug);
  }

  @Put(":slug")
  saveDraft(
    @Param("slug") slug: string,
    @Body() body: SaveDocumentDto,
    @AdminUserParam() admin: AdminUser
  ) {
    return this.cms.saveDraft(slug, body, admin);
  }

  @Post(":slug/publish")
  publish(
    @Param("slug") slug: string,
    @Body() body: PublishDocumentDto,
    @AdminUserParam() admin: AdminUser
  ) {
    return this.cms.publishDocument(slug, body, admin);
  }

  @Get(":slug/revisions")
  listRevisions(@Param("slug") slug: string) {
    return this.cms.listRevisions(slug);
  }

  @Post(":slug/revisions/:revisionId/restore")
  restoreRevision(
    @Param("slug") slug: string,
    @Param("revisionId") revisionId: string,
    @Body() body: RestoreRevisionDto,
    @AdminUserParam() admin: AdminUser
  ) {
    return this.cms.restoreRevision(slug, revisionId, body, admin);
  }
}
