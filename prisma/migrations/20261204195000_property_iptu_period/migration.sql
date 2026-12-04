CREATE TYPE "IptuPeriod" AS ENUM ('MENSAL', 'ANUAL');

-- Existing amounts have no known period; do not infer or convert them.
ALTER TABLE "Property" ADD COLUMN "iptuPeriod" "IptuPeriod";
