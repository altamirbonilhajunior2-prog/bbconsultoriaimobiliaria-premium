CREATE TABLE "IrisLeadSuppression" (
  "phoneHash" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IrisLeadSuppression_pkey" PRIMARY KEY ("phoneHash")
);
