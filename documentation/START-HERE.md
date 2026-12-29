# Bella Vista | Seven-workflow local pilot

Import these inactive templates into seven new workflows. Configure credentials in n8n. The exports contain no pinned data.

## 1. Prepare a test environment

Use isolated test tables and only a mailbox you control. Keep public chat disabled. Table and workflow IDs are blank. Select each local table and sub-workflow explicitly. Check every selector before running anything. If changing the selected table clears mappings, use Connections.md to restore them.

Preview prevents new booking, staff confirmation and final cancellation writes. Cancellation requests still send real codes, invalidate older codes and change verification rows. Normal chat can call Groq. For zero external calls use only node tests/test.cjs.

## 2. Import one JSON at a time

Open the workflows directory. In each new workflow use the editor menu to import one file. Select credentials locally. Use From list for child workflows. Blank workflow IDs are deliberate because imports get local IDs. Check the input expressions against Connections.md and save. Use private sub-workflows callable only by your project. If a published child is required, publish the reviewed private test copy before selecting it.

| Step | File | Required selections |
|---|---|---|
| 01 | BV3 - Email Notification Service.json | Send Notification Email → Gmail account |
| 02 | BV3 - Customer Verification Service.json | Call OTP Email Notification Service → 01. Both OTP hash nodes → same Bella Vista OTP Secret credential |
| 03 | BV3 - Booking Cancellation Service.json | Send Cancellation OTP and Verify Cancellation OTP → 02. Send Cancellation Receipt → 01 |
| 04 | BV3 - Table Availability Service.json | Check active table and booking table selectors |
| 05 | BV3 - Booking Service.json | Call Table Availability Service → 04. Call Email Notification Service → 01 |
| 06 | BV3 - Booking Confirmation Service.json | Call Email Notification Service → 01. Keep this workflow staff-only |
| 07 | BV3 - AI Customer Booking Agent.json | Booking tool → 05. Run Cancellation Service → 03. Select Groq and Bella Vista Session Secret |

Use separate high-entropy Crypto secrets for sessions and OTPs. The original OTP nodes used the session credential name. Reselect the dedicated OTP credential for both and start with a fresh code. Agent-Prompt.txt is already embedded in 07.

## 3. Tables and operating assumptions

Check types locally. All tables use system id, createdAt and updatedAt. Keep system fields automatic.

| Table | Fields inferred from exports |
|---|---|
| restaurant_tables | capacity (Number), is_active (Boolean), table_number (display identifier, preserve existing type). The system id is the foreign key. |
| restaurant_bookings | customer_name, email, phone, booking_reference, booking_date (YYYY-MM-DD), booking_time and booking_end_time (HH:mm), status (all String). guest_count and table_id (Number). |
| customer_verifications | verification_id, booking_reference, purpose, otp_hash, session_id_hash, status (String). booking_id, attempt_count (Number). expires_at, verified_at, consumed_at, last_sent_at (Date). Unused timestamps start null. |

The availability service determines the schedule. A booking takes 120 minutes, starts between 11:00 and 21:00 IST inclusive and ends by 23:00. The old agent said 12:00–20:00. Update both if a narrower policy is desired. Parties contain 1–10 people. Pending and confirmed rows hold a table. Adjacent reservations are allowed. The smallest adequate active table wins, then lowest id. Cancelled bookings release the slot. Duplicate means same normalized email, date and start time for an active reservation.

## 4. Preview switches

Follow TEST-PLAN.md. For an intentional write test on isolated data, change the IF node's Boolean expression from {{ false }} to {{ true }}. Keep operator “is true”. Save the called version. Each gate is independent.

| Workflow | Gate | When enabled |
|---|---|---|
| 05 | Enable New Bookings | Inserts pending booking and requests a receipt |
| 06 | Enable Staff Confirmation | Updates a future pending booking and requests an email |
| 03 | Enable Booking Writes | Consumes verification, cancels the reservation and requests an email |

Restore false after testing. Never expose gates as customer inputs. Chat consent submits a pending request. Only an authorized staff caller should invoke 06. Its input consists of a booking reference alone. It assumes staff have checked the table hold. There is no customer-facing staff tool.

## 5. Recovery and limits

- Exact cancellation commands bypass Groq and Simple Memory. Other chat text can reach the model. Use private test chat and dummy data only. Execution saving is disabled in these copies but logs and clients can retain data. Session HMAC links requests to a conversation. Public use requires authenticated server sessions, private OTP entry and server-side authorization. Restrict direct service calls.
- If email alone fails, check Gmail Sent and resend only the notification if needed. Never repeat booking operations to repair email.
- On review_required or timeout, check the booking and verification rows. If cancellation succeeded, reconcile the receipt alone. If a code was consumed while the booking stayed active, fix the cause and start with a fresh OTP. Never reset a consumed verification.
- Conditional writes limit stale updates. Availability and insertion are separate operations, as are verification consumption and cancellation. For concurrent production use, enforce occupancy, idempotency and cancellation in database transactions, add durable notification retries and define how to handle long-pending bookings.
- Import, credentials, timestamp comparisons, model behaviour and mail delivery require local n8n testing. Only simulated offline tests have run.
