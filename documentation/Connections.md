# Connections and mappings

For values starting with ={{ use expression mode and omit the initial equals sign in the editor. Other values are fixed. Each service accepts one item per execution.

## BV3 - Email Notification Service

Inputs — notification_type (string), booking_reference (string), customer_name (string), email (string), booking_date (string), booking_time (string), booking_end_time (string), guest_count (number), otp (string), expires_at (string)

## BV3 - Customer Verification Service

Inputs — action (string), booking_reference (string), purpose (string), verification_id (string), otp (string), session_id_hash (string)

Find Registered Booking → restaurant_bookings · get

Find Previous OTP Request → customer_verifications · get

Invalidate Previous OTP → customer_verifications · update

    {
      "status": "invalidated"
    }

Save Verification Record → customer_verifications · insert

    {
      "verification_id": "={{ $('Generate OTP Hash').first().json.verification_id }}",
      "booking_reference": "={{ $('Generate OTP Hash').first().json.booking_reference }}",
      "booking_id": "={{ $('Generate OTP Hash').first().json.booking_id }}",
      "purpose": "={{ $('Generate OTP Hash').first().json.purpose }}",
      "otp_hash": "={{ $('Generate OTP Hash').first().json.otp_hash }}",
      "expires_at": "={{ $('Generate OTP Hash').first().json.expires_at }}",
      "attempt_count": "={{ 0 }}",
      "status": "pending",
      "session_id_hash": "={{ $('Validate Verification Request').first().json.session_id_hash }}"
    }

**Call OTP Email Notification Service → BV3 - Email Notification Service**

    {
      "notification_type": "booking_cancellation_otp",
      "booking_reference": "={{ $json.booking_reference }}",
      "customer_name": "={{ $('Find Registered Booking').first().json.customer_name }}",
      "email": "={{ $('Find Registered Booking').first().json.email }}",
      "booking_date": "={{ $('Find Registered Booking').first().json.booking_date }}",
      "booking_time": "={{ $('Find Registered Booking').first().json.booking_time }}",
      "booking_end_time": "={{ $('Find Registered Booking').first().json.booking_end_time }}",
      "guest_count": "={{ $('Find Registered Booking').first().json.guest_count }}",
      "expires_at": "={{ $('Generate Secure OTP').first().json.expires_at }}",
      "otp": "={{ $('Generate Random Value').first().json.random_value.replace(/\\D/g, '').slice(0, 6) }}"
    }

Update OTP Sent Time → customer_verifications · update

    {
      "last_sent_at": "={{ $now.toISO() }}"
    }

Mark OTP Delivery Failed → customer_verifications · update

    {
      "status": "delivery_failed"
    }

Mark OTP Delivery Failed1 → customer_verifications · update

    {
      "status": "delivery_failed"
    }

Find Verification Record → customer_verifications · get

Update Failed OTP Attempts → customer_verifications · update

    {
      "attempt_count": "={{ $json.attempt_count }}",
      "status": "={{ $json.status }}"
    }

Mark OTP Verified → customer_verifications · update

    {
      "status": "verified",
      "verified_at": "={{ $now.toISO() }}"
    }

Retire Earlier Session Approval → customer_verifications · update

    {
      "status": "invalidated"
    }

## BV3 - Booking Cancellation Service

Inputs — booking_reference (string), action (string), verification_id (string), otp (string), confirmation (boolean), session_id_hash (string)

Find Existing Booking → restaurant_bookings · get

**Send Cancellation OTP → BV3 - Customer Verification Service**

    {
      "action": "send_otp",
      "booking_reference": "={{ $json.booking_reference }}",
      "purpose": "={{ $json.purpose }}",
      "verification_id": "={{ '' }}",
      "otp": "={{ '' }}",
      "session_id_hash": "={{ $json.session_id_hash }}"
    }

**Verify Cancellation OTP → BV3 - Customer Verification Service**

    {
      "action": "verify_otp",
      "booking_reference": "={{ $json.booking_reference }}",
      "purpose": "={{ $json.purpose }}",
      "verification_id": "={{ $json.verification_id }}",
      "otp": "={{ $('When Executed by Another Workflow').first().json.otp.trim() }}",
      "session_id_hash": "={{ $json.session_id_hash }}"
    }

Find Cancellation Verification → customer_verifications · get

Consume Cancellation Verification → customer_verifications · update

    {
      "status": "consumed",
      "consumed_at": "={{ $now.toISO() }}"
    }

Cancel Matching Booking → restaurant_bookings · update

    {
      "status": "cancelled"
    }

**Send Cancellation Receipt → BV3 - Email Notification Service**

    {
      "booking_reference": "={{ $json.booking_reference }}",
      "email": "={{ $json.email }}",
      "customer_name": "={{ $json.customer_name }}",
      "guest_count": "={{ $json.guest_count }}",
      "booking_date": "={{ $json.booking_date }}",
      "booking_time": "={{ $json.booking_time }}",
      "booking_end_time": "={{ $json.booking_end_time }}",
      "notification_type": "booking_cancelled",
      "otp": "",
      "expires_at": ""
    }

## BV3 - Table Availability Service

Inputs — booking_date (string), booking_time (string), guest_count (number)

Get Active Restaurant Tables → restaurant_tables · get

Get Existing Bookings → restaurant_bookings · get

## BV3 - Booking Service

Inputs — customer_name (string), email (string), phone (string), booking_date (string), booking_time (string), guest_count (number)

Check Duplicate Booking → restaurant_bookings · get

Create New Booking → restaurant_bookings · insert

    {
      "booking_reference": "={{ 'BV-' + $execution.id }}",
      "customer_name": "={{ $('Validate Booking Request').first().json.customer_name }}",
      "email": "={{ $('Validate Booking Request').first().json.email }}",
      "phone": "={{ $('Validate Booking Request').first().json.phone }}",
      "booking_date": "={{ $('Validate Booking Request').first().json.booking_date }}",
      "booking_time": "={{ $('Validate Booking Request').first().json.booking_time }}",
      "guest_count": "={{ $('Validate Booking Request').first().json.guest_count }}",
      "status": "pending",
      "booking_end_time": "={{ $json.booking_end_time }}",
      "table_id": "={{ $json.table_id }}"
    }

**Call Table Availability Service → BV3 - Table Availability Service**

    {
      "booking_date": "={{ $('Validate Booking Request').first().json.booking_date }}",
      "booking_time": "={{ $('Validate Booking Request').first().json.booking_time }}",
      "guest_count": "={{ $('Validate Booking Request').first().json.guest_count }}"
    }

**Call Email Notification Service → BV3 - Email Notification Service**

    {
      "notification_type": "booking_created",
      "booking_reference": "={{ $json.booking_reference }}",
      "customer_name": "={{ $json.customer_name }}",
      "email": "={{ $json.email }}",
      "booking_date": "={{ $json.booking_date }}",
      "booking_time": "={{ $json.booking_time }}",
      "booking_end_time": "={{ $json.booking_end_time }}",
      "guest_count": "={{ $json.guest_count }}",
      "otp": "",
      "expires_at": ""
    }

## BV3 - Booking Confirmation Service

Inputs — booking_reference (string)

Get Booking by Reference → restaurant_bookings · get

Update Booking Status → restaurant_bookings · update

    {
      "status": "confirmed"
    }

**Call Email Notification Service → BV3 - Email Notification Service**

    {
      "notification_type": "booking_confirmed",
      "booking_reference": "={{ $json.booking_reference }}",
      "customer_name": "={{ $json.customer_name }}",
      "email": "={{ $json.email }}",
      "booking_date": "={{ $json.booking_date }}",
      "booking_time": "={{ $json.booking_time }}",
      "booking_end_time": "={{ $json.booking_end_time }}",
      "guest_count": "={{ $json.guest_count }}",
      "otp": "",
      "expires_at": ""
    }

## BV3 - AI Customer Booking Agent

**Call 'Bella Vista - Booking Service' → BV3 - Booking Service**

    {
      "customer_name": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('customer_name', ``, 'string') }}",
      "email": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('email', ``, 'string') }}",
      "phone": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('phone', ``, 'string') }}",
      "booking_date": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('booking_date', ``, 'string') }}",
      "booking_time": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('booking_time', ``, 'string') }}",
      "guest_count": "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('guest_count', ``, 'number') }}"
    }

Find Recent Session Requests → customer_verifications · get

**Run Cancellation Service → BV3 - Booking Cancellation Service**

    {
      "booking_reference": "={{ $json.booking_reference }}",
      "action": "={{ $json.action }}",
      "verification_id": "={{ $json.verification_id }}",
      "otp": "={{ $json.otp }}",
      "confirmation": "={{ $json.confirmation }}",
      "session_id_hash": "={{ $json.session_id_hash }}"
    }

