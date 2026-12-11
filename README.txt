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
