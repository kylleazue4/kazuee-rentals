
-- Rule enforced by the database itself:
-- the same vehicle can never have two APPROVED bookings with overlapping dates.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_overlapping_approved"
  EXCLUDE USING gist (
    "vehicle_id" WITH =,
    daterange("start_date", "end_date", '[]') WITH &&
  )
  WHERE ("status" = 'APPROVED');
