-- Optional exact floor-plan areas. Existing single areas remain unchanged.
ALTER TABLE "Property" ADD COLUMN "areaOptions" DECIMAL(10,2)[] NOT NULL DEFAULT ARRAY[]::DECIMAL(10,2)[];
