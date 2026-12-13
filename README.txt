STUDIO D — UPDATED WEBSITE PACKAGE

The original homepage design, typography, colours, gallery, contact details, owner dashboard and supplied images have been preserved.

ADDED
- what-we-do.html: separate photography services page with matching visual style and image cards.
- Main navigation link to What We Do.
- Continue with Google button in the existing Owner sign-in panel.
- Google OAuth uses the existing Supabase JS client.
- Owner access is restricted in the frontend to sanjayok46@gmail.com.
- supabase-setup.sql owner policies use sanjayok46@gmail.com.

SETUP
1. Open index.html and find CFG near the top of the script.
2. Fill SUPABASE_URL and SUPABASE_ANON_KEY with your Supabase Project URL and publishable/anon key.
3. In Supabase Authentication > Sign In / Providers, enable Google.
4. Configure Google OAuth Client ID and Client Secret in Supabase's Google provider settings.
5. Add the Supabase callback URL shown in that provider screen to Google Cloud Console > OAuth client > Authorized redirect URIs.
6. Add your deployed website origin to Google Cloud > Authorized JavaScript origins.
7. In Supabase Authentication > URL Configuration, set Site URL to your deployed homepage and add the homepage URL to Redirect URLs.
8. Ensure the Supabase user sanjayok46@gmail.com exists.
9. Deploy the entire folder, including images/ and what-we-do.html, to Vercel or another static host.

DATABASE
The supplied SQL is a starter schema and owner policy script. Run it only if you have not already created the photos/settings tables and policies. Do not rerun it blindly on an existing database; duplicate policy names can cause errors. If you already ran an earlier SQL script with a placeholder email, update the existing policies rather than creating duplicates.

SECURITY
The frontend publishable/anon key is intended to be public. Never place a Supabase service_role/secret key in index.html. Frontend email checks are for UI access; enforce data permissions with Supabase Row Level Security policies too.

NOTE
The Google OAuth flow cannot complete until you add your own Supabase project URL/key and configure Google OAuth credentials. The UI button is included and wired to Supabase.


Contact update:
- Studio phone number: 8300824024.
- WhatsApp number: +91 8300824024.

Google sign-in note:
- The Continue with Google button is included and calls Supabase Google OAuth.
- To activate it, enter your own Supabase Project URL and publishable/anon key in CFG in index.html, enable Google under Supabase Authentication > Sign In / Providers, and add the Supabase callback URL to the Google OAuth client's Authorized redirect URIs.
- Supabase project keys and Google OAuth client credentials were not supplied, so these cannot be pre-filled or activated from the website ZIP alone.


=====================================================================
UPDATE: SLIDER FIX, HD THUMBNAILS, CRM  (latest)
=====================================================================
HOME PAGE
- The top slider now runs edge to edge (no side gaps) and is sized to the screen, so the whole slide and its dots are visible.
- Call Now / WhatsApp Us / View Gallery / Find Our Studio sit in their own bar BELOW the slider, never on top of photos.
- On computers the slider shows landscape photos only (nothing cropped to a zoomed face); phones show every photo.
- HD: images/hd/ holds 1800px copies of every bundled photo, used by the slider and the full-screen viewer.
  Photos uploaded from the Owner dashboard are stored at up to 2400px (Supabase mode).
  NOTE: the bundled originals are only ~860px wide, so the HD copies are upscaled and sharpened. For truly crisp
  results re-upload your original camera files from Owner > Photos.
- Link-preview thumbnail (WhatsApp/Facebook/Google): images/og-thumb.jpg (1200x630). In index.html and what-we-do.html
  replace YOUR-DOMAIN in the og:image / twitter:image tags with your live address (e.g. https://studiod.in).
  WhatsApp caches previews: after deploying, test with a fresh link or add ?v=2 to the end.

CRM (Owner > Dashboard / Customers / Bookings / Receipts / Messages)
- FOLLOW: visitors tap "Follow" (header + a band above Contact) and see a Confirm Follow dialog like Blogger's.
  Name and number are private to you (never shown publicly). They must tick the WhatsApp consent box.
- ENQUIRIES: the "Book a shoot" form now also saves the enquiry into your CRM (name and phone are required).
- Both land in a private inbox and are turned into Customers / Bookings automatically when you open the dashboard.
- RECEIPTS: numbered SD-YYYY-0001. Items, discount, advance payment, extra payments later, balance, PAID/PARTIAL/UNPAID stamp,
  Print / Save as PDF, Send on WhatsApp, CSV export. Add your UPI ID and footer note in Settings.
- MESSAGES: templates (welcome, new photos, offer, festival, booking confirmed, photos ready, thank you, payment reminder),
  audiences (all followers, by tag, balance due, one customer), personalised {name}, send list, full history.
  Booking status changes (Confirmed / Ready / Delivered) offer a ready-made update message. Receipts and payment
  reminders send straight to the customer.
- HOW MESSAGES ARE SENT: WhatsApp opens one customer at a time with the text filled in; you press Send. WhatsApp does not allow
  a website to send messages on its own. Fully automatic sending needs the WhatsApp Business Cloud API (Meta approval,
  a paid business account, and a small server function). This package is ready to be connected to it later.

CRM SETUP (Supabase)
1. Run supabase-setup.sql first (if not done), then supabase-crm.sql once in the Supabase SQL Editor.
2. Visitors can only insert into crm_inbox; they can never read customer data. Only sanjayok46@gmail.com can read/write the rest.
3. Without Supabase keys the CRM runs in preview mode and saves in this browser only (the Follow button then only
   records on the device that clicked it). Use Supabase for real use.

BUG FIXED
- Preview-mode owner password setup always failed ("Only ... can be the Studio D owner"). Fixed.
