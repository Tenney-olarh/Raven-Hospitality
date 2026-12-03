import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const STAYS: Record<
  string,
  { id: string; title: string; city: string; country: string; image: string; price: number }
> = {
  "eko-royal-suite": { id: "eko-royal-suite", title: "The Eko Royal Suite", city: "Lagos", country: "Nigeria", image: "/stay-royal.webp", price: 245 },
  "heritage-loft": { id: "heritage-loft", title: "Heritage Loft", city: "Lagos", country: "Nigeria", image: "/stay-loft.webp", price: 180 },
  "savanna-presidential": { id: "savanna-presidential", title: "Savanna Presidential", city: "Abuja", country: "Nigeria", image: "/stay-savanna.webp", price: 310 },
  "luxury-king-suite": { id: "luxury-king-suite", title: "Luxury King Suite", city: "London", country: "United Kingdom", image: "/payment-room.webp", price: 225 },
  "calabar-riverside-villa": { id: "calabar-riverside-villa", title: "Calabar Riverside Villa", city: "Calabar", country: "Nigeria", image: "/room1.webp", price: 165 },
  "ph-skyline-room": { id: "ph-skyline-room", title: "Port Harcourt Skyline Room", city: "Port Harcourt", country: "Nigeria", image: "/hero-room.webp", price: 140 },
  "gold-coast-ocean-suite": { id: "gold-coast-ocean-suite", title: "Gold Coast Ocean Suite", city: "Accra", country: "Ghana", image: "/stay-royal.webp", price: 260 },
  "obudu-hills-lodge": { id: "obudu-hills-lodge", title: "Obudu Hills Family Lodge", city: "Obudu", country: "Nigeria", image: "/stay-loft.webp", price: 210 },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseDate(value: string) {
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function nightsBetween(checkIn: string, checkOut: string) {
  const start = parseDate(checkIn);
  const end = parseDate(checkOut);
  if (!start || !end || end <= start) return 0;
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

function formatDate(value: string) {
  const d = parseDate(value);
  if (!d) return value;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

function confirmationCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "RVN-";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function sendBookingEmail(booking: Record<string, unknown>, appUrl: string) {
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  const from = Deno.env.get("BOOKING_EMAIL_FROM") ?? "Raven Hospitality <onboarding@resend.dev>";
  const registerUrl = `${appUrl}/signup?email=${encodeURIComponent(String(booking.guest_email))}&booking=${encodeURIComponent(String(booking.confirmation_code))}`;
  const stayImage = String(booking.stay_image || "");
  const imageUrl = stayImage.startsWith("http") ? stayImage : `${appUrl}${stayImage}`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1c1a17;background:#f7f4ef;padding:24px">
      <div style="background:#ffffff;border:1px solid #e5ddd0;border-radius:16px;overflow:hidden">
        <div style="padding:28px 28px 8px">
          <p style="margin:0 0 8px;color:#b89c4e;font-size:12px;letter-spacing:0.18em;text-transform:uppercase">Booking confirmed</p>
          <h1 style="margin:0 0 8px;font-size:28px;line-height:1.2">Your stay is reserved</h1>
          <p style="margin:0;color:#5f5a52">Confirmation <strong>${booking.confirmation_code}</strong></p>
        </div>
        <img src="${imageUrl}" alt="${booking.stay_title}" style="width:100%;height:260px;object-fit:cover;display:block;background:#ddd" />
        <div style="padding:24px 28px">
          <h2 style="margin:0 0 4px;font-size:22px">${booking.stay_title}</h2>
          <p style="margin:0 0 20px;color:#5f5a52">${booking.stay_city}, ${booking.stay_country}</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <tr><td style="padding:8px 0;color:#5f5a52">Guest</td><td style="padding:8px 0;text-align:right"><strong>${booking.guest_name}</strong></td></tr>
            <tr><td style="padding:8px 0;color:#5f5a52">Check-in</td><td style="padding:8px 0;text-align:right"><strong>${formatDate(String(booking.check_in))}</strong></td></tr>
            <tr><td style="padding:8px 0;color:#5f5a52">Check-out</td><td style="padding:8px 0;text-align:right"><strong>${formatDate(String(booking.check_out))}</strong></td></tr>
            <tr><td style="padding:8px 0;color:#5f5a52">Guests</td><td style="padding:8px 0;text-align:right"><strong>${booking.guests}</strong></td></tr>
            <tr><td style="padding:8px 0;color:#5f5a52">Total paid</td><td style="padding:8px 0;text-align:right"><strong>${formatCurrency(Number(booking.total))}</strong></td></tr>
          </table>
          <div style="margin:28px 0;padding:20px;background:#f7f4ef;border-radius:12px">
            <p style="margin:0 0 12px;font-size:14px;color:#5f5a52">Create your Raven account to manage this stay, view your bookings, and check in faster next time.</p>
            <a href="${registerUrl}" style="display:inline-block;background:#b89c4e;color:#1c1a17;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:700">Create your account</a>
          </div>
          <p style="margin:0;font-size:12px;color:#7a746b">If you already have an account, sign in with <strong>${booking.guest_email}</strong> and your booking will appear automatically.</p>
        </div>
      </div>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [booking.guest_email],
      subject: `Your Raven booking is confirmed (${booking.confirmation_code})`,
      html,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    return { sent: false, reason: detail };
  }

  return { sent: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json();
    const guestName = String(body.guestName ?? "").trim();
    const guestEmail = String(body.guestEmail ?? "").trim().toLowerCase();
    const guestPhone = String(body.guestPhone ?? "").trim();
    const stayId = String(body.stayId ?? "");
    const checkIn = String(body.checkIn ?? "");
    const checkOut = String(body.checkOut ?? "");
    const guests = Math.max(1, Number(body.guests) || 0);
    const paymentMethod = String(body.paymentMethod ?? "card");
    const appUrl = String(
      body.appUrl ?? Deno.env.get("APP_URL") ?? "https://raven-hospitality.vercel.app",
    ).replace(/\/$/, "");

    if (guestName.length < 2) return json({ error: "Guest name is required." }, 400);
    if (!isEmail(guestEmail)) return json({ error: "A valid email is required." }, 400);
    if (guestPhone.replace(/\D/g, "").length < 7) return json({ error: "A valid phone number is required." }, 400);

    const stay = STAYS[stayId];
    if (!stay) return json({ error: "Selected stay was not found." }, 400);
    if (guests > 20) return json({ error: "Guest count is invalid." }, 400);

    const nights = nightsBetween(checkIn, checkOut);
    if (nights < 1) return json({ error: "Check-out must be after check-in." }, 400);

    const subtotal = stay.price * nights;
    const taxes = Math.round(subtotal * 0.12);
    const total = subtotal + taxes;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const booking = {
      confirmation_code: confirmationCode(),
      guest_name: guestName,
      guest_email: guestEmail,
      guest_phone: guestPhone,
      stay_id: stay.id,
      stay_title: stay.title,
      stay_city: stay.city,
      stay_country: stay.country,
      stay_image: stay.image,
      check_in: checkIn,
      check_out: checkOut,
      nights,
      guests,
      price_per_night: stay.price,
      subtotal,
      taxes,
      total,
      currency: "USD",
      payment_method: paymentMethod,
      payment_status: "confirmed",
    };

    const { data, error } = await supabase.from("bookings").insert(booking).select().single();
    if (error) {
      console.error("Booking insert error", error);
      return json({ error: "Could not save your booking. Please try again." }, 500);
    }

    // The booking is already saved at this point. Email delivery is
    // best-effort and must never turn a successful booking into an error.
    let email = { sent: false, reason: "Email not attempted" };
    try {
      email = await sendBookingEmail(data, appUrl);
    } catch (emailError) {
      console.error("Booking email error", emailError);
      email = { sent: false, reason: "Email delivery failed" };
    }

    return json({ booking: data, email });
  } catch (error) {
    console.error("create-booking error", error);
    return json({ error: "Unexpected error creating booking." }, 500);
  }
});
