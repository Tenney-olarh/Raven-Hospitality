// Concierge team shown in the "Concierge Team" popup. Each person is rendered
// as a horizontally slidable card with a photo, live status and key details.
export const conciergeTeam = [
  {
    id: 1,
    name: "Amara Okafor",
    role: "Head Concierge",
    status: "free",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=600&q=80",
    specialty: "VIP arrivals & theatre tickets",
    languages: "English · French",
    extension: "Ext. 101",
  },
  {
    id: 2,
    name: "Julian Beaumont",
    role: "Guest Relations",
    status: "booked",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
    specialty: "Suite upgrades & celebrations",
    languages: "English · Spanish",
    extension: "Ext. 102",
  },
  {
    id: 3,
    name: "Priya Nair",
    role: "Travel & Tours",
    status: "free",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
    specialty: "Private guides & city itineraries",
    languages: "English · Hindi",
    extension: "Ext. 103",
  },
  {
    id: 4,
    name: "Marcus Reed",
    role: "Dining Reservations",
    status: "booked",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
    specialty: "Restaurant bookings & in-room dining",
    languages: "English · Italian",
    extension: "Ext. 104",
  },
  {
    id: 5,
    name: "Sofia Marchetti",
    role: "Spa & Wellness",
    status: "free",
    image:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80",
    specialty: "Treatments, pool & fitness",
    languages: "English · Italian",
    extension: "Ext. 105",
  },
  {
    id: 6,
    name: "Daniel Kim",
    role: "Transport & Chauffeur",
    status: "free",
    image:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80",
    specialty: "Airport transfers & city cars",
    languages: "English · Korean",
    extension: "Ext. 106",
  },
];

// What a guest can reserve through the concierge. Mirrors the services in
// ServiceLayout plus Room and Chauffeur.
export const reservationPurposes = [
  { value: "room", label: "Room" },
  { value: "food", label: "Food" },
  { value: "drinks", label: "Drinks" },
  { value: "spa", label: "Spa" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "activities", label: "Activities" },
  { value: "chauffeur", label: "Chauffeur service" },
];

// The six dropdown rows. `action` maps to a view inside the concierge dialog.
// Rows without an action are placeholders for now and render as "Coming soon".
export const conciergeRows = [
  {
    id: "team",
    title: "Concierge Team",
    description: "Meet the team on duty",
    icon: "users",
    action: "team",
  },
  {
    id: "chauffeur",
    title: "Chauffeur Service",
    description: "Airport transfers and city rides",
    icon: "navigation",
    badge: "Coming soon",
    action: null,
  },
  {
    id: "reservations",
    title: "Reservations & Bookings",
    description: "Book a stay or reserve for your visit",
    icon: "calendar",
    action: "reservations",
  },
  {
    id: "dining",
    title: "In-Room Dining",
    description: "24-hour menu delivered to your door",
    icon: "coffee",
    badge: "Coming soon",
    action: null,
  },
  {
    id: "spa",
    title: "Spa & Wellness",
    description: "Treatments, pool and fitness access",
    icon: "sun",
    badge: "Coming soon",
    action: null,
  },
  {
    id: "housekeeping",
    title: "Housekeeping",
    description: "Fresh linens, turndown and laundry",
    icon: "home",
    badge: "Coming soon",
    action: null,
  },
];
