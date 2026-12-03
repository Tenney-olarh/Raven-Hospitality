# Raven Hospitality

## Auth and email link URLs

The hosted Supabase project must use the public site URL in **Authentication →
URL Configuration**:

- Site URL: `https://raven-hospitality.vercel.app`
- Redirect URLs: `https://raven-hospitality.vercel.app/**`,
  `http://localhost:5173/**`, `http://127.0.0.1:5173/**`

The local `supabase/config.jsonc` mirrors these values, but changing that file
does not update the hosted project. Set the dashboard values as well, otherwise
confirmation and password-reset emails will keep redirecting to localhost.

Production email links use `VITE_SITE_URL` when it is set and otherwise use the
origin the user is browsing. The `create-booking` Edge Function also accepts an
`APP_URL` secret/fallback so booking emails never send a localhost link.

## Supabase auth email delivery

The built-in Supabase email sender is for testing only: it is limited to about
two messages per hour and only delivers to project team addresses. For real
signups, configure a custom SMTP provider under **Authentication → SMTP
Settings** and then raise the email rate limit under **Authentication → Rate
Limits**. For example, Resend uses `smtp.resend.com`, port `465`, username
`resend`, and a verified domain as the sender.

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
