// TEMPORARY sample delivery locations. Phase 5 replaces this with the real map service.
// The fee rule (rate per km, rounded up) is applied in routes/bookings.ts using the "delivery_rate_per_km" setting.
export const deliverySpots = [
  { id: "the-ruins", name: "The Ruins", city: "Talisay City", lat: 10.7373, lng: 123.089, km: 10.8 },
  { id: "balay-negrense", name: "Balay Negrense", city: "Silay City", lat: 10.8004, lng: 122.9739, km: 16.2 },
  { id: "bago-city-plaza", name: "Bago City Plaza", city: "Bago City", lat: 10.5379, lng: 122.8355, km: 28.5 },
  { id: "victorias-city-plaza", name: "Victorias City Plaza", city: "Victorias City", lat: 10.9005, lng: 123.0713, km: 29.6 },
];
