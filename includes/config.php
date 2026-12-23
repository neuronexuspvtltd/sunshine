<?php
/**
 * Sunshine Aluminium And Steel — Backend Configuration
 *
 * IMPORTANT: Update CONTACT_RECIPIENT_EMAIL and CONTACT_FROM_EMAIL before
 * deploying to Hostinger shared hosting.
 */

define('CONTACT_RECIPIENT_EMAIL', 'CONFIGURE_BUSINESS_EMAIL@sunshineindustrie.in');
define('CONTACT_FROM_EMAIL', 'no-reply@sunshineindustrie.in');
define('BUSINESS_NAME', 'Sunshine Aluminium And Steel');

// Rate limiting: maximum submissions allowed per IP within the time window
define('RATE_LIMIT_MAX_REQUESTS', 5);
define('RATE_LIMIT_WINDOW_SECONDS', 900); // 15 minutes
