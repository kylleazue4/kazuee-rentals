-- CreateEnum
CREATE TYPE "LicenseOrigin" AS ENUM ('LOCAL', 'FOREIGN');

-- CreateEnum
CREATE TYPE "LicenseStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "driver_licenses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "license_number" VARCHAR(20) NOT NULL,
    "issuing_country" CHAR(2) NOT NULL,
    "origin" "LicenseOrigin" NOT NULL,
    "expiry_date" DATE NOT NULL,
    "arrival_date" DATE,
    "front_image_path" VARCHAR(120) NOT NULL,
    "back_image_path" VARCHAR(120),
    "status" "LicenseStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" VARCHAR(150),
    "consent_at" TIMESTAMP(3) NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),

    CONSTRAINT "driver_licenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "driver_licenses_user_id_idx" ON "driver_licenses"("user_id");

-- CreateIndex
CREATE INDEX "driver_licenses_status_idx" ON "driver_licenses"("status");

-- AddForeignKey
ALTER TABLE "driver_licenses" ADD CONSTRAINT "driver_licenses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "driver_licenses" ADD CONSTRAINT "driver_licenses_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
