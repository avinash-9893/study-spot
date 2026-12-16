# StudySpot 1.0

Students often have to call several study centres just to compare hours, fees and seats. StudySpot connects a public directory with the owner's admission and payment records. A walk-in at the desk changes the slots students see online. There is no book inventory or online payment processing.

[Open StudySpot](https://avinash-9893.github.io/study-spot/)

## Open the app

1. Extract the ZIP. Open **studyspot/index.html** in Chrome or Edge with an internet connection. Keep the assets directory beside it. No build step is needed.
2. The supplied app is already connected to [StudySpot in Mumbai](https://supabase.com/dashboard/project/pnthhrcpaaubemapdyix). Do not reimport the SQL on this project. The six Indore listings, three owners and ten student profiles are fictional. Sample profiles have no Auth credentials. The illustrative photos are generated. Sample listings support discovery and comparison only.
3. For email confirmation with the local development server, in PowerShell from this folder run `php -S localhost:3000` and open http://localhost:3000/. Use the actual PHP path if different. This uses PHP only as a static server. Alternatively copy index.html and assets to C:\xampp\htdocs\studyspot and start Apache. Open http://localhost/studyspot/. Match the **Authentication → URL Configuration → Site URL** in Supabase to the address you use. The confirmation email may otherwise return to a different localhost address. After confirming, open the app and log in. Never publish the SQL or tests as part of a hosted site.
4. For the first administrator, register a fresh student account with your own email and verify it. Edit the email in setup_admin.sql, run that file in the [SQL Editor](https://supabase.com/dashboard/project/pnthhrcpaaubemapdyix/sql/new), then sign in again. The script locks the user table and refuses further promotions once an admin exists. No default password exists.
5. Use separate browser profiles for owner, admin and student. Register the owner using **List your library**, confirm email, log in, create a branch and add its first plan. The branch goes from Draft to Pending. Under **Pending**, the admin can inspect photos and approve or request corrections. Approval means listing review only. The owner can switch branches, create replacement plans and deactivate old ones.
6. As a student, search the approved branch, compare plans, select a date and request membership. As owner, accept under Bookings, then confirm admission and enter the amount received in person. Check Memberships, Fees and Seats. Try a walk-in under Students and add another payment under Fees. Students can also request trials, cancel eligible requests, request renewals and review confirmed stays once started.

## Architecture for a presentation

- **Frontend** — index.html, assets/style.css and assets/app.js. Hash routes change screens without a server rewrite. Fetch sends JSON to Supabase. Comparison IDs persist in localStorage. The signed-in session stays in sessionStorage for that tab. Sign out on shared computers.
- **Backend** — Supabase Auth handles passwords, confirmation, access and refresh tokens. PostgreSQL replaces the original MySQL and PHP backend. The browser uses only a publishable key. The public study function delegates to a restricted function in the unexposed spot schema. Tables have no browser grants. Keep spot out of exposed schemas. The function uses auth.uid(), rechecks suspension and ownership, and never trusts a client administrator role. Registration copies only owner or student into the private profile. A public key grants no management access.
- **Requests** — read operations include discover, photo, me and desk. Each mutation carries an independent submission UUID. A unique constraint blocks replay. Browser requests use explicit bearer tokens instead of ambient session cookies. The page limits network destinations with CSP and escapes user strings before display.
- **Business model** — free student discovery plus operations software for library owners. The distinguishing feature is date-aware availability based on the same records used for admissions. Future revenue could come from optional owner subscriptions and labeled promotion. No billing is enabled.

## Data relationships

The complete definitions are in database.sql. Use a fresh dedicated Supabase project if making a separate installation. Run database.sql once, optionally sample_data.sql once immediately afterward, and replace the URL and publishable key in assets/app.js plus the CSP domain in index.html. The signup trigger assumes StudySpot registration fields. Do not install into an unrelated application.

| Parent | Related records |
| --- | --- |
| Auth identity | One spot.users profile created by trigger. Demo profiles have no Auth identity. |
| Owner profile | Many libraries. A separate reviewer field points to the last administrator. Facilities, weekly opening days and trial settings belong to the branch. |
| Library | Many photos, plans, members, bookings and trials. Photos are compressed JPEG data stored separately. The first image is the cover. |
| Member | One local contact per linked account per branch. A walk-in can have no login. Linking requires a confirmed matching email and matching phone. |
| Booking | References one member, branch and plan. Includes the original plan snapshot, date range, agreed fee and hold deadline. Confirmation adds an admission timestamp. The same row becomes a membership. Renewal creates a new row. |
| Payments | Many per admission, recorded by an owner. The records view calculates totals and effective status. Payment history is manual and unverified. |
| Review | At most one per booking. The owner can reply. Administrators can hide or republish. |
| Trial | One per student, branch and date. Owners check room before accepting. Trials create no membership. |
| Settings and submissions | One reservation duration in hours and separate replay-prevention tokens. |

## Capacity and fees

Dates use India time and include the last day. A month uses PostgreSQL calendar arithmetic with the end set one day before the next period. Each open day produces a time interval. The end time is exclusive. A shift ending at noon and another starting at noon can reuse a seat. Overnight shifts extend into the next date. The calculation includes the previous night and checks the day after the last shift begins. Full-day plans use the entire operating window.

The function counts starts and ends of intersecting commitments and finds peak use. Free slots are the smaller of remaining physical seats and remaining plan capacity, floored at zero. Confirmed and reserved counts show distinct matching commitments across the period. These counts need not occur simultaneously. Slots do not measure attendance. Pending requests consume nothing. A hold lasts 24 hours by default. Expiration is evaluated on read. The owner must confirm before it expires. The transaction locks the branch, checks again and excludes the request's own hold. A failed admission rolls back its other changes. Change the hold period in SQL with `update spot.settings set hold_hours=12;`.

Agreed fees use fixed-point amounts. The outstanding balance equals fee minus recorded payments. Cancellations keep payment history and leave outstanding dashboard totals. There is no refund module.

## Testing and limitations

See TESTING.md. This is a college project with a live backend and a local frontend. Keep test data separate from real operations. Before public rollout, configure a hosted HTTPS origin and Auth redirects, email delivery, backups, privacy and retention procedures, abuse controls and monitoring. Review all privileges before adding new database functions. Never ship a secret or service-role key.

