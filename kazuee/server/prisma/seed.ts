// Loads the starting data: your 8 sample cars and the business settings. Safe to run more than once.
// No customers, bookings, deliveries or payments are created here: those come from using the system.
// The cars are SAMPLE data from the prototype. Replace them with your real fleet before launch.
import { prisma } from "../src/lib/prisma";

const photos = [
  "https://images.unsplash.com/photo-1738810476816-dc142e1dcf9b?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1686440706452-56b603b4af99?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1764775312386-2fe406ca51d1?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1747330022587-e4e5a0f0f5c5?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1736426215741-612d2710a415?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1716189620369-1c9fa0976ad0?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1709085599581-03e868266a56?auto=format&fit=crop&w=1200&q=85",
  "https://images.unsplash.com/photo-1740806832345-89f8020764b7?auto=format&fit=crop&w=1200&q=85",
];

// A car's status (available / reserved / rented) is worked out from bookings by the server.
// Only UNAVAILABLE is ever set by hand.
const vehicles = [
  { brand: "Lamborghini", modelName: "Huracán EVO", type: "Supercar", year: 2024, dailyRate: 35000, status: "AVAILABLE", color: "Black", plateNumber: "KZR 2401" },
  { brand: "Ferrari", modelName: "488 GTB", type: "Supercar", year: 2023, dailyRate: 38000, status: "AVAILABLE", color: "Red", plateNumber: "KZR 2302" },
  { brand: "McLaren", modelName: "720S", type: "Supercar", year: 2024, dailyRate: 40000, status: "AVAILABLE", color: "Orange", plateNumber: "KZR 2403" },
  { brand: "Porsche", modelName: "911 Turbo S", type: "Sports Car", year: 2024, dailyRate: 30000, status: "AVAILABLE", color: "White", plateNumber: "KZR 2404" },
  { brand: "Audi", modelName: "R8 V10", type: "Supercar", year: 2023, dailyRate: 32000, status: "AVAILABLE", color: "Gray", plateNumber: "KZR 2305" },
  { brand: "Nissan", modelName: "GT-R", type: "Sports Car", year: 2024, dailyRate: 28000, status: "AVAILABLE", color: "Blue", plateNumber: "KZR 2406" },
  { brand: "Chevrolet", modelName: "Corvette C8", type: "Supercar", year: 2024, dailyRate: 25000, status: "AVAILABLE", color: "Yellow", plateNumber: "KZR 2407" },
  { brand: "Aston Martin", modelName: "Vantage", type: "Luxury Sports Car", year: 2024, dailyRate: 33000, status: "AVAILABLE", color: "Green", plateNumber: "KZR 2408" },
] as const;

const settings: Record<string, string> = {
  business_name: "Kazuee Car Rentals",
  office_city: "Talisay City, Negros Occidental, Philippines",
  delivery_rate_per_km: "500",
  currency: "PHP",
  support_email: "KazueeRentals@gmail.com",
  support_phone: "+63 917 123 4567",
};

async function main() {
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  for (const [i, v] of vehicles.entries()) {
    await prisma.vehicle.upsert({
      where: { plateNumber: v.plateNumber },
      update: {},
      create: { ...v, code: `KZV-${String(i + 1).padStart(3, "0")}`, imageUrl: photos[i] },
    });
  }

  const counts = {
    vehicles: await prisma.vehicle.count(),
    settings: await prisma.setting.count(),
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
