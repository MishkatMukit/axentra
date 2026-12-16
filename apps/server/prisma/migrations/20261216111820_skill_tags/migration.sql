-- CreateTable
CREATE TABLE "analytics"."SkillTag" (
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "category" TEXT NOT NULL,

    CONSTRAINT "SkillTag_pkey" PRIMARY KEY ("slug")
);
