# PRANA KITCHEN MANAGEMENT SYSTEM

A new responsive kitchen and restaurant operations portal, built for mobile and desktop.

## Included modules
- Supabase email/password login, registration, password reset, logout
- Role-based access: Admin, Owner, Manager, CDP, Leader, Cook, Cook Helper, Cashier, Service
- Dashboard with inventory alerts, open orders, waste and KPI summaries
- SOP & daily checklist
- Recipes & food-cost calculation
- Inventory and minimum-stock monitoring
- Supplier directory
- Purchasing / purchase orders
- Waste / spoiled report
- Quality control
- Attendance
- KPI & staff evaluation
- Training & test records
- POS / order records, payment state, cancel/refund reasons
- Reports, JSON backup and print
- Responsive layout for phones and laptops

## 1. Supabase database setup
1. Open the Supabase project intended for this new website.
2. Open **SQL Editor → New query**.
3. Paste all of `supabase-setup.sql` and run it.
4. Open **Authentication → Providers → Email** and enable Email provider.
5. Open **Authentication → URL Configuration**. Add the final Vercel domain to Site URL and Redirect URLs.
6. Register the first account from the website.
7. Promote the first account to Admin by uncommenting the final SQL statement in `supabase-setup.sql`, replacing `YOUR_ADMIN_EMAIL`, and running it once.
8. Sign out and sign in again. Admin/Manager can then assign staff roles in Team & Roles.

## 2. Deploy to Vercel
1. Create a new GitHub repository, for example `prana-kitchen-management-new`.
2. Upload `index.html`, `supabase-setup.sql`, `README.md`, and `vercel.json` to the repository root.
3. In Vercel choose **Add New → Project**, import the new repository.
4. Framework Preset: **Other**. Build Command: leave blank. Output Directory: `.`.
5. Deploy, then add the deployed domain to Supabase Auth URL Configuration.

## Security notes
- The browser contains only the Supabase publishable key. Never use `service_role`, secret, SMTP, or Resend API keys in frontend code.
- Access control is enforced by Supabase RLS policies, not only by hiding buttons.
- Profile policies call SECURITY DEFINER role helpers to avoid recursive policy evaluation.
- New accounts receive the least-privileged `cook_helper` role. Elevate the first Admin manually using the SQL instruction above.
- All signed-in users can read operational entries. Writes are limited by role and module; only Admin/Manager can delete entries and manage roles.
- Before production use, test every role with a separate account. Configure Supabase SMTP for reliable verification and password-reset email delivery.

## Current scope
This is an operational portal with POS/order recording. It is not yet connected to payment gateways, delivery marketplaces, accounting, payroll, or kitchen printers. Those require separate integrations and credentials.
