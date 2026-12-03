-- CreateTable
CREATE TABLE "IrisLeadSession" (
    "id" UUID NOT NULL,
    "leadId" INTEGER NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "phoneNumberId" VARCHAR(40) NOT NULL,
    "state" VARCHAR(24) NOT NULL DEFAULT 'WAITING',
    "profile" JSONB,
    "lastInboundAt" TIMESTAMP(3),
    "reason" VARCHAR(180),
    "consentEvidence" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IrisLeadSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IrisLeadMessage" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "state" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "text" TEXT NOT NULL,
    "externalId" VARCHAR(255),
    "attemptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IrisLeadMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IrisLeadSession_leadId_key" ON "IrisLeadSession"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "IrisLeadSession_phone_key" ON "IrisLeadSession"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "IrisLeadMessage_externalId_key" ON "IrisLeadMessage"("externalId");

-- CreateIndex
CREATE INDEX "IrisLeadMessage_state_createdAt_idx" ON "IrisLeadMessage"("state", "createdAt");

-- CreateIndex
CREATE INDEX "IrisLeadMessage_sessionId_createdAt_idx" ON "IrisLeadMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "IrisLeadMessage_kind_attemptedAt_idx" ON "IrisLeadMessage"("kind", "attemptedAt");

-- AddForeignKey
ALTER TABLE "IrisLeadSession" ADD CONSTRAINT "IrisLeadSession_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "PortalLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IrisLeadMessage" ADD CONSTRAINT "IrisLeadMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "IrisLeadSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
