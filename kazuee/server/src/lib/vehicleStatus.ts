import { prisma } from "./prisma";
import { isoDay, todayInManila } from "./validate";

// A car's status is WORKED OUT from its approved bookings, nobody sets it by hand:
//   UNAVAILABLE : marked by the admin (for example, in the workshop)
//   RENTED      : an approved booking includes today
//   RESERVED    : an approved booking starts in the future
//   AVAILABLE   : none of the above
export async function listVehiclesWithStatus() {
  const today = todayInManila();
  const [vehicles, approved] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { code: "asc" } }),
    prisma.booking.findMany({
      where: { status: "APPROVED", endDate: { gte: new Date(`${today}T00:00:00Z`) } },
      select: { vehicleId: true, startDate: true, endDate: true },
    }),
  ]);

  return vehicles.map((vehicle) => {
    const mine = approved.filter((b) => b.vehicleId === vehicle.id);
    let status = "AVAILABLE";
    if (vehicle.status === "UNAVAILABLE") status = "UNAVAILABLE";
    else if (mine.some((b) => isoDay(b.startDate) <= today && isoDay(b.endDate) >= today)) status = "RENTED";
    else if (mine.length > 0) status = "RESERVED";
    return { vehicle, status };
  });
}
