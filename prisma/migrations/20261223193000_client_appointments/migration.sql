CREATE TABLE "ClientAppointment" (
  "id" SERIAL NOT NULL,
  "clientId" INTEGER NOT NULL,
  "createdById" INTEGER,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "notes" TEXT NOT NULL DEFAULT '',
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
  "result" TEXT,
  "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClientAppointment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ClientAppointment_status_check" CHECK ("status" IN ('PENDENTE', 'REALIZADO', 'CANCELADO')),
  CONSTRAINT "ClientAppointment_closure_check" CHECK (("status" = 'PENDENTE' AND "closedAt" IS NULL) OR ("status" <> 'PENDENTE' AND "closedAt" IS NOT NULL)),
  CONSTRAINT "ClientAppointment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ClientAppointment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Agent"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ClientAppointment_clientId_scheduledAt_key" ON "ClientAppointment"("clientId", "scheduledAt");
CREATE INDEX "ClientAppointment_status_scheduledAt_idx" ON "ClientAppointment"("status", "scheduledAt");
CREATE INDEX "ClientAppointment_createdById_idx" ON "ClientAppointment"("createdById");
