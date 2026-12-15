-- Stores the latest GPS position for each vehicle and whether it is the one selected by the demo phone.
CREATE TABLE "vehicle_locations" (
    "id" UUID NOT NULL,
    "vehicle_id" UUID NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "accuracy" DOUBLE PRECISION,
    "heading" DOUBLE PRECISION,
    "speed" DOUBLE PRECISION,
    "is_tracking" BOOLEAN NOT NULL DEFAULT false,
    "started_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vehicle_locations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "vehicle_locations_vehicle_id_key" ON "vehicle_locations"("vehicle_id");
CREATE INDEX "vehicle_locations_is_tracking_idx" ON "vehicle_locations"("is_tracking");
ALTER TABLE "vehicle_locations" ADD CONSTRAINT "vehicle_locations_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
