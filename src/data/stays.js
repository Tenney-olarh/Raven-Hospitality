export const stays = [
  {
    id: "eko-royal-suite",
    title: "The Eko Royal Suite",
    city: "Lagos",
    country: "Nigeria",
    price: 245,
    maxGuests: 3,
    beds: "1 king bed + sofa bed",
    size: "68 m²",
    rating: 4.9,
    reviews: 214,
    image: "/stay-royal.webp",
    tag: "Ocean view",
    description:
      "Ocean view, private balcony, and 24-hour dedicated butler service in the heart of Victoria Island.",
    amenities: ["Ocean view", "Private balcony", "Butler service", "Free Wi-Fi"],
    keywords: ["eko", "victoria island", "lekki", "lagos island"],
  },
  {
    id: "heritage-loft",
    title: "Heritage Loft",
    city: "Lagos",
    country: "Nigeria",
    price: 180,
    maxGuests: 2,
    beds: "1 queen bed",
    size: "46 m²",
    rating: 4.8,
    reviews: 168,
    image: "/stay-loft.webp",
    tag: "Creative retreat",
    description:
      "Industrial aesthetics meet African craft. A calm, design-led retreat perfect for creative stays.",
    amenities: ["City view", "Work desk", "Rain shower", "Free Wi-Fi"],
    keywords: ["ikoyi", "yaba", "lagos mainland"],
  },
  {
    id: "savanna-presidential",
    title: "Savanna Presidential",
    city: "Abuja",
    country: "Nigeria",
    price: 310,
    maxGuests: 4,
    beds: "2 king beds",
    size: "94 m²",
    rating: 5.0,
    reviews: 96,
    image: "/stay-savanna.webp",
    tag: "Presidential",
    description:
      "Expansive living space with floor-to-ceiling windows, a premium bar, and skyline views.",
    amenities: ["Skyline view", "Private bar", "Lounge access", "Free Wi-Fi"],
    keywords: ["fct", "maitama", "asokoro", "wuse"],
  },
  {
    id: "luxury-king-suite",
    title: "Luxury King Suite",
    city: "London",
    country: "United Kingdom",
    price: 225,
    maxGuests: 2,
    beds: "1 king bed",
    size: "52 m²",
    rating: 4.8,
    reviews: 302,
    image: "/payment-room.webp",
    tag: "Raven London",
    description:
      "A refined central London suite with tailored concierge service and classic Raven comfort.",
    amenities: ["City view", "Concierge", "Espresso bar", "Free Wi-Fi"],
    keywords: ["uk", "england", "britain", "london central"],
  },
  {
    id: "calabar-riverside-villa",
    title: "Calabar Riverside Villa",
    city: "Calabar",
    country: "Nigeria",
    price: 165,
    maxGuests: 4,
    beds: "1 king bed + 2 singles",
    size: "82 m²",
    rating: 4.7,
    reviews: 84,
    image: "/room1.webp",
    tag: "Riverside",
    description:
      "A private villa framed by tropical gardens, with a shaded terrace and easy river access.",
    amenities: ["Garden terrace", "River access", "Family friendly", "Free Wi-Fi"],
    keywords: ["cross river", "tinapa", "marina resort"],
  },
  {
    id: "ph-skyline-room",
    title: "Port Harcourt Skyline Room",
    city: "Port Harcourt",
    country: "Nigeria",
    price: 140,
    maxGuests: 2,
    beds: "1 queen bed",
    size: "38 m²",
    rating: 4.6,
    reviews: 121,
    image: "/hero-room.webp",
    tag: "Skyline view",
    description:
      "A smart, elevated room with panoramic city views and fast access to the business district.",
    amenities: ["Skyline view", "Fast Wi-Fi", "Work desk", "Breakfast"],
    keywords: ["ph", "rivers state", "garden city"],
  },
  {
    id: "gold-coast-ocean-suite",
    title: "Gold Coast Ocean Suite",
    city: "Accra",
    country: "Ghana",
    price: 260,
    maxGuests: 3,
    beds: "1 king bed + day bed",
    size: "72 m²",
    rating: 4.8,
    reviews: 143,
    image: "/stay-royal.webp",
    tag: "Beachfront",
    description:
      "Wake up to Atlantic views in a bright suite with a private lounge and beachfront access.",
    amenities: ["Beachfront", "Private lounge", "Pool access", "Free Wi-Fi"],
    keywords: ["ghana", "osu", "labadi", "airport city"],
  },
  {
    id: "obudu-hills-lodge",
    title: "Obudu Hills Family Lodge",
    city: "Obudu",
    country: "Nigeria",
    price: 210,
    maxGuests: 6,
    beds: "3 bedrooms",
    size: "120 m²",
    rating: 4.7,
    reviews: 61,
    image: "/stay-loft.webp",
    tag: "Mountain escape",
    description:
      "A spacious family lodge in the hills with a fireplace, wraparound deck, and cool mountain air.",
    amenities: ["Mountain view", "Fireplace", "Family friendly", "Free parking"],
    keywords: ["cross river", "ranch", "mountain resort"],
  },
]

export const destinationGroups = Object.values(
  stays.reduce((groups, stay) => {
    if (!groups[stay.country]) {
      groups[stay.country] = { country: stay.country, cities: new Set() }
    }
    groups[stay.country].cities.add(stay.city)
    return groups
  }, {})
)
  .map(({ country, cities }) => ({
    country,
    cities: [...cities].sort((a, b) => a.localeCompare(b)),
  }))
  .sort((a, b) => a.country.localeCompare(b.country))

export function getStayById(id) {
  return stays.find((stay) => stay.id === id)
}

export function searchStays({ destination = "", guests = 1 } = {}) {
  const guestCount = Math.max(1, Number(guests) || 1)
  const tokens = destination
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1)

  return stays.filter((stay) => {
    if (stay.maxGuests < guestCount) return false
    if (!tokens.length) return true

    const haystack = [
      stay.title,
      stay.city,
      stay.country,
      `${stay.city}, ${stay.country}`,
      stay.description,
      ...stay.amenities,
      ...stay.keywords,
    ]
      .join(" ")
      .toLowerCase()

    return tokens.every((token) => haystack.includes(token))
  })
}
