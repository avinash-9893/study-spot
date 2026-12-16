# StudySpot verification

## Executed

- Chrome loaded the local index against the actual public Supabase API. Six sample results were returned. The homepage, comparison table, explore page, detail view and registration form rendered. Added a listing to comparison and checked its plan data. Examined desktop and mobile screenshots. At 375 CSS pixels the homepage, exploration, detail and registration screens had no body overflow. JavaScript syntax check passed.
- Ran tests/booking.sql against Supabase with temporary JWT subject settings. Checked a student request, denial of student self-acceptance, owner acceptance, admission, partial payment and cancellation.
- Ran tests/capacity.sql. Created a one-seat branch and overnight plan, admitted a walk-in with full payment, rejected a second admission, confirmed rollback, and checked midnight overlap, adjacent reuse, full-day conflicts, expired holds and cross-owner denial.
- Ran tests/roles.sql. Checked the signup trigger against an attempted admin role, admin dashboard query, listing suspension and reapproval, student review and trial request and acceptance.
- Ran setup_admin.sql on a temporary confirmed profile in a transaction. Verified the admin role and rolled back. Supabase's security advisor returned no findings at the final check. This is not an independent security audit.
- The SQL tests use rollback. Sequence values can still advance. To repeat, use a disposable Supabase copy with the original sample data and run each file separately in SQL Editor.

## Still to test

1. Run a complete email registration and login flow with actual inboxes. Check duplicate email, invalid password, confirmation redirect, token refresh, logout and account suspension. Tests used simulated identities inside SQL, not actual email delivery.
2. Check private dashboards end to end on phones and desktops. Exercise uploaded photos, profile edits, renewal, rejected requests, moderation, payment retry and correction submissions. Test malformed and oversized images. No physical iPhone, Android or Safari tests were performed.
3. Use two owner sessions to accept two different pending requests for the same final slot concurrently. Expect one success. The executed overbooking test was sequential. No concurrency or load benchmark was run.
4. Have a security reviewer check unauthorized API access, payload limits, content injection, replay, upload handling and account linking before collecting real student information.

## Current trade-offs

- The frontend is static. The Supabase backend is online and needs network access. The original XAMPP database and PHP session implementation was replaced. A permanent administrator must be provisioned by the project owner.
- Sample listings cannot accept real requests. The homepage displays recent listings, not a measured popularity ranking. Samples may appear in administrator totals. Use a clean installation without seeds for production.
- Discovery uses paged name and location queries, then filters and sorts matched results in the browser. Dashboard history is loaded together. Add server-side pagination and reporting summaries before increasing volume.
- Branch hours, days and physical capacity are fixed after creation to protect commitments. Replace plans by deactivating and adding. Deactivation blocks new applications. Existing pending requests retain their original terms. Hours spanning midnight use the shift start day as its operating day. Trial hours use a same-day window and owners must check accommodation. The booking horizon is two years and one term is at most 366 days.
- Photos are converted in browser to JPEG. Database checks restrict data format, size and JPEG markers but do not fully decode the image server-side. Photos are returned as image data only. Add server-side decoding, storage policies and malware scanning before public uploads at scale.
- The app tracks the latest listing decision, not a complete audit trail. Owners maintain walk-in details. Account linking does not merge two preexisting records. No payment processing, proof of payment, attendance, cancellation refunds or automated reminders are included.

