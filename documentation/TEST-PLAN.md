# Test checklist

## Offline
Run node tests/test.cjs from the repository root with Node.js 20 or newer. No npm packages are required. The harness evaluates JavaScript and a subset of node expressions using synthetic data, mocked tables and fake mail. Child calls are resolved by name. It does not run n8n, Groq or Gmail.

## Local editor

1. Check all nine child call selectors in Connections.md. Use a test table with one active four-seat table. Test 05 with a future booking and replace the address with a controlled mailbox before enabling writes.

        [{"customer_name":"Test Guest","email":"test@example.org","phone":"9999999999","booking_date":"2099-05-02","booking_time":"18:00","guest_count":4}]

2. Expect preview_only and zero inserts. Enable New Bookings in 05. Try a natural-language request in 07, review the summary and confirm once. Check for one pending row, a BV reference and a receipt. Repeat the same booking for duplicate_booking.
3. Call 04 with the date, time and guest_count. Check 19:59 is unavailable, 20:00 is available, 21:01 is invalid and five guests cannot fit. Temporarily disable the only test table, expect no_table_available and restore it.
4. Use private editor test input in 06 with [{"booking_reference":"BV-123"}] using your new reference. Confirm preview first. Enable Staff Confirmation and run once. Expect confirmed and one notification. Repeat for already_confirmed and no additional email. A past, unknown or cancelled booking must not transition.
5. Use one private editor chat in 07. Type CANCEL BV-123 with the real test reference. Check for one pending verification row with the session hash. Within five minutes type CODE BV-123 followed by a space and the six emailed digits. Preserve leading zeros. Check the returned details.
6. Copy the whole command from the reply. Example only: CONFIRM CANCEL BV-123 1234abcd. The suffix selects a challenge and is not a secret. A second session, wrong suffix or plain yes must not cancel. In the original session expect Preview passed. Verify booking unchanged and consumed_at null. To decline, leave the challenge unused.
7. Enable Booking Writes in 03 on isolated test data. Request a fresh OTP after cooldown, verify and confirm. Expect one consumed verification, one cancelled booking and one cancellation email. Repeat and check for no new writes or receipt. Staff confirmation must now refuse. Check 04 offers the table again and 05 accepts the same slot.
8. Test expired verification, booking changed after verification, reused code, three wrong attempts then correct code, another session, immediate resend and four requests within 15 minutes. Expect rejection without cancellation. Simulate email failure in a sandbox and verify the saved status remains accurate. Restore preview and clear test data from pinned inputs.
