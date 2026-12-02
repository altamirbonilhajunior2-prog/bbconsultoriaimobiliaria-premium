CREATE TABLE "SheetSigningLink" (
  "id" UUID NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "propertyCode" VARCHAR(30) NOT NULL,
  "createdBy" VARCHAR(180) NOT NULL,
  "kind" VARCHAR(30) NOT NULL,
  "model" JSONB NOT NULL,
  "signedPdf" BYTEA,
  "completedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SheetSigningLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SheetSigningLink_tokenHash_key" ON "SheetSigningLink"("tokenHash");
CREATE INDEX "SheetSigningLink_propertyCode_createdBy_idx" ON "SheetSigningLink"("propertyCode", "createdBy");
CREATE INDEX "SheetSigningLink_expiresAt_idx" ON "SheetSigningLink"("expiresAt");
