<?php
/**
 * Sunshine Aluminium And Steel — Secure Contact Form Handler
 * Supports:
 *   GET  ?action=csrf  -> Issues a session-bound CSRF token
 *   POST               -> Validates CSRF, honeypot, rate limit, inputs, and sends email
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function generate_csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function respond(int $status, bool $success, string $message, array $extra = []): never
{
    http_response_code($status);
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $message,
    ], $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

// Handle CSRF token request
if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['action'] ?? '') === 'csrf') {
    respond(200, true, 'OK', ['csrf_token' => generate_csrf_token()]);
}

// Only allow POST for form submission
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, false, 'Method not allowed.');
}

// 1. CSRF verification
$submitted_token = $_POST['csrf_token'] ?? '';
$session_token = $_SESSION['csrf_token'] ?? '';
if ($submitted_token === '' || $session_token === '' || !hash_equals($session_token, $submitted_token)) {
    respond(403, false, 'Security verification failed. Please refresh the page and try again.');
}

// 2. Honeypot check (bots often fill hidden fields)
$honeypot = trim((string) ($_POST['website_url'] ?? ''));
if ($honeypot !== '') {
    respond(400, false, 'Invalid submission detected.');
}

// 3. IP-based rate limiting
$client_ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rate_file = sys_get_temp_dir() . '/sunshine_rate_' . hash('sha256', $client_ip) . '.json';
$now = time();
$timestamps = [];

if (file_exists($rate_file)) {
    $raw = file_get_contents($rate_file);
    $decoded = json_decode((string) $raw, true);
    if (is_array($decoded)) {
        $timestamps = array_values(array_filter(
            $decoded,
            static fn ($ts) => is_int($ts) && ($now - $ts) < RATE_LIMIT_WINDOW_SECONDS
        ));
    }
}

if (count($timestamps) >= RATE_LIMIT_MAX_REQUESTS) {
    respond(429, false, 'Too many enquiries sent from your network. Please try again in 15 minutes or call us directly.');
}

// 4. Input extraction & sanitization
$clean_text = static function (string $val, int $max_len): string {
    $val = trim(strip_tags($val));
    $val = preg_replace('/[\r\n]+/', ' ', $val) ?? '';
    return mb_substr($val, 0, $max_len, 'UTF-8');
};

$full_name = $clean_text((string) ($_POST['full_name'] ?? ''), 100);
$phone_raw = $clean_text((string) ($_POST['phone'] ?? ''), 20);
$service   = $clean_text((string) ($_POST['service'] ?? ''), 60);
$location  = $clean_text((string) ($_POST['location'] ?? ''), 100);
$message   = trim(strip_tags((string) ($_POST['message'] ?? '')));
$message   = mb_substr($message, 0, 1500, 'UTF-8');

// 5. Validation
if (mb_strlen($full_name, 'UTF-8') < 2) {
    respond(422, false, 'Please enter your full name.');
}

$phone_digits = preg_replace('/\D/', '', $phone_raw) ?? '';
if (strlen($phone_digits) < 10 || strlen($phone_digits) > 13) {
    respond(422, false, 'Please enter a valid 10-digit phone number.');
}

$allowed_services = [
    'Aluminium Windows',
    'Stainless Steel Railing',
    'Kitchen Trolley',
    'Powder Coating',
    'French Door',
    'Other',
];
if (!in_array($service, $allowed_services, true)) {
    respond(422, false, 'Please select a valid service.');
}

if (mb_strlen($location, 'UTF-8') < 2) {
    respond(422, false, 'Please enter your city or area (e.g., Ichalkaranji, Kolhapur, Sangli).');
}

if (mb_strlen($message, 'UTF-8') < 10) {
    respond(422, false, 'Please enter a brief description of your requirement (at least 10 characters).');
}

// 6. Ensure recipient email has been configured
if (str_contains(CONTACT_RECIPIENT_EMAIL, 'CONFIGURE_BUSINESS_EMAIL') || !filter_var(CONTACT_RECIPIENT_EMAIL, FILTER_VALIDATE_EMAIL)) {
    respond(
        503,
        false,
        'The email recipient is not yet configured on this server. Please call +91 9158284048 or contact us on WhatsApp.'
    );
}

// 7. Compose & send email
$subject = '[' . BUSINESS_NAME . '] New Enquiry: ' . $service . ' - ' . $location;
$body_lines = [
    'New Customer Enquiry — ' . BUSINESS_NAME,
    str_repeat('-', 50),
    'Full Name : ' . $full_name,
    'Phone     : ' . $phone_raw,
    'Service   : ' . $service,
    'Location  : ' . $location,
    '',
    'Message:',
    $message,
    '',
    str_repeat('-', 50),
    'Submitted : ' . date('Y-m-d H:i:s T'),
    'IP        : ' . $client_ip,
];
$body = implode("\r\n", $body_lines);

$from_email = filter_var(CONTACT_FROM_EMAIL, FILTER_VALIDATE_EMAIL)
    ? CONTACT_FROM_EMAIL
    : CONTACT_RECIPIENT_EMAIL;

$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'From: ' . BUSINESS_NAME . ' <' . $from_email . '>',
    'Reply-To: ' . $from_email,
    'X-Mailer: PHP/' . phpversion(),
];

$sent = @mail(CONTACT_RECIPIENT_EMAIL, $subject, $body, implode("\r\n", $headers));

if (!$sent) {
    respond(500, false, 'We could not deliver your enquiry via email at this moment. Please call +91 9158284048 or message us on WhatsApp.');
}

// Record rate-limit timestamp only on successful submission
$timestamps[] = $now;
@file_put_contents($rate_file, json_encode($timestamps), LOCK_EX);

// Rotate CSRF token after successful submission
unset($_SESSION['csrf_token']);
$new_token = generate_csrf_token();

respond(200, true, 'Thank you! Your enquiry has been submitted. Our team will contact you shortly.', [
    'csrf_token' => $new_token,
]);
