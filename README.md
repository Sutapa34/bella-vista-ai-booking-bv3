# Bella Vista BV3 | AI restaurant booking assistant

Bella Vista handles restaurant reservations through chat. A customer can request a table, receive an acknowledgement and cancel a reservation after email verification. Staff approve pending requests separately.

**Project status** · Local portfolio demo, December 2026  
**Stack** · n8n, JavaScript, Groq, Gmail, n8n Data Tables and Docker

This README documents the working BV3 version. The [seven workflow templates](workflows/) are inactive and require local configuration. Laravel and MySQL are planned for a separate BV4 project.

## How a reservation moves through the system

A customer asks for a table for four at 7 pm. The assistant collects any missing details, summarizes the request and waits for consent. The booking service checks for duplicates and available tables. If successful, it returns a booking reference with **pending** status. Only staff can change that status to **confirmed**.

```mermaid
flowchart TD
    Chat[Customer chat] --> Router[Read chat command]
    Router -->|New reservation| Agent[AI agent and conversation memory]
    Agent -->|Customer approves details| Booking[Booking service]
    Booking --> Availability[Table availability]
    Booking -->|Pending request| Store[(n8n Data Tables)]
    Staff[Staff confirmation service] -->|Approve pending booking| Store
    Router -->|Cancellation commands| Cancel[Cancellation service]
    Cancel --> Verify[Customer verification]
    Verify --> Store
    Cancel -->|Verified and explicitly confirmed| Store
    Booking --> Mail[Email notification service]
    Staff --> Mail
    Verify --> Mail
    Cancel --> Mail
    Mail --> Gmail
```

## Seven n8n workflows

| Workflow | Responsibility |
| --- | --- |
| AI Customer Booking Agent | Collects name, email, phone, date, time and guest count. Routes cancellation commands outside the language model. |
| Table Availability Service | Checks active tables, capacity and overlapping reservations. Selects the smallest suitable available table. |
| Booking Service | Validates requests, checks for duplicates, creates pending bookings and requests an acknowledgement email. |
| Booking Confirmation Service | Lets staff approve eligible pending bookings and triggers a confirmation email. |
| Customer Verification Service | Issues and verifies one-time codes, tracks failed attempts and limits resends. |
| Booking Cancellation Service | Checks eligibility, requires explicit confirmation, consumes verification and updates the booking before requesting a receipt. |
| Email Notification Service | Validates inputs and sends acknowledgements, confirmations, verification codes and cancellation receipts through Gmail. |

The three main tables are `restaurant_tables`, `restaurant_bookings` and `customer_verifications`. Reservations last two hours. Start times run from 11:00 to 21:00 IST for parties of 1–10.

## Chat walkthrough

Use a disposable test booking and a mailbox you control. The sample reference below is illustrative.

1. Ask “Can I book a table for four on 15 February 2027 at 7 pm?” Substitute a future date when testing.
2. Supply the missing contact details. Review the summary and approve the request once.
3. Check that the assistant reports the new reference as pending. Use the staff workflow to test approval separately.
4. In the same chat, enter `CANCEL BV-123`, replacing the reference with the test booking.
5. Enter `CODE BV-123 <six-digit-code>` using the latest email. The code expires five minutes after generation.
6. To cancel the test reservation, copy the complete command returned by the chat, including its suffix, in the format `CONFIRM CANCEL BV-123 <eight-character-suffix>`. Check the cancellation receipt.

The workflow uses HMAC-SHA256 to associate requests with a chat session. The session hash alone does not establish customer identity. The final cancellation requires a valid verification record and explicit consent. Keep codes and session identifiers out of shared screenshots.

## Integration support case study

**Symptom** — A booking was cancelled, but the customer did not receive a receipt. The parent execution appeared successful while its response contained `cancelled: true` and `notification_sent: false`.

**Diagnosis** — The Send Cancellation Receipt node returned `validation_failed`. The child workflow received an empty `notification_type`. Repeating the cancellation returned `already_cancelled` and skipped the email branch.

**Resolution** — Set the notification type to the fixed value `booking_cancelled`. Tested the email service independently, then verified receipt delivery during a separate chat cancellation.

**Support lesson** — Check the business result and the notification result separately. For a completed cancellation, investigate the receipt delivery path before retrying any operation.

## Verification record

| Evidence | Coverage |
| --- | --- |
| Local n8n executions | Table selection, booking preview, pending booking creation, staff approval and confirmation email response |
| Chat and inbox tests | Conversational booking, OTP delivery, verification, explicit cancellation and receipt delivery |
| Rejection paths observed | Expired and superseded codes, exhausted attempts, resend limits, incomplete commands and repeat cancellation |
| Offline tests | All 65 JavaScript Code nodes compiled. Simulations covered overlap, session mismatch, replay, expiry, rebooking and email failure. |
| Still to verify on a running instance | Concurrent booking attempts, cross-session rejection, database-level duplicate prevention, released capacity and recovery from service outages |

## Reproducing the local demo

See the [setup guide](documentation/START-HERE.md), [node mappings](documentation/Connections.md) and [test plan](documentation/TEST-PLAN.md).

1. Run n8n locally with Docker and keep public chat disabled.
2. Import the seven JSON workflows into an isolated test environment. Check the table selectors, credentials and child workflow inputs against the node mappings.
3. Configure Gmail and Groq credentials in n8n. Use separate secrets for session hashing and OTP hashing.
4. Start with Enable New Bookings, Enable Staff Confirmation and Enable Booking Writes set to false. Preview still allows real OTP emails, verification record changes and model calls.
5. Run `node tests/test.cjs` from the repository root for offline checks. These simulations do not contact Gmail, Groq or a live database.
6. Enable writes only for controlled test records and verify each workflow response against the stored booking and mailbox.

## Next steps

Keep BV3 as the n8n portfolio version. Improve its distinction between booking acknowledgements and staff confirmations, and test recovery from notification failures. Explore Laravel APIs, MySQL transactions, a Filament dashboard and centralized monitoring separately in BV4.
