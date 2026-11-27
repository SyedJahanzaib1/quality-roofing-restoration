<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

// Honeypot spam check
$honeypot = trim((string)($_POST['website_url'] ?? ''));
if ($honeypot !== '') {
    echo json_encode(['ok' => true]);
    exit;
}

$fullName = trim(strip_tags((string)($_POST['full_name'] ?? '')));
$phone    = trim(strip_tags((string)($_POST['phone'] ?? '')));
$email    = trim((string)($_POST['email'] ?? ''));
$service  = trim(strip_tags((string)($_POST['service'] ?? '')));
$address  = trim(strip_tags((string)($_POST['property_address'] ?? '')));
$message  = trim(strip_tags((string)($_POST['message'] ?? '')));

if ($fullName === '' || $phone === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $service === '' || $address === '') {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'Please complete all required fields with a valid email address.']);
    exit;
}

// Sanitize header-injection characters
$cleanName  = str_replace(["\r", "\n"], ' ', $fullName);
$cleanEmail = str_replace(["\r", "\n"], '', $email);

$to      = 'diego@qualityroofingrestoration.com';
$subject = "New Free Inspection Request: {$service} - {$cleanName}";

$bodyLines = [
    "New Inspection Request from qualityroofingrestorationsllc.com",
    "--------------------------------------------------------------",
    "Name: {$cleanName}",
    "Phone: {$phone}",
    "Email: {$cleanEmail}",
    "Service Needed: {$service}",
    "Property Address: {$address}",
    "Message:",
    ($message !== '' ? $message : '(None provided)'),
    "--------------------------------------------------------------",
    "Submitted at: " . gmdate('Y-m-d H:i:s') . " UTC",
];
$textBody = implode("\r\n", $bodyLines);

$hasAttachment = isset($_FILES['roof_photo']) && is_array($_FILES['roof_photo']['tmp_name'] ?? null);
$boundary = '==QRR_BOUNDARY_' . bin2hex(random_bytes(8));

$headers = [
    'MIME-Version: 1.0',
    'From: Quality Roofing Restoration LLC <noreply@qualityroofingrestorationsllc.com>',
    "Reply-To: {$cleanName} <{$cleanEmail}>",
];

if ($hasAttachment && !empty($_FILES['roof_photo']['tmp_name'][0])) {
    $headers[] = "Content-Type: multipart/mixed; boundary=\"{$boundary}\"";
    $payload = "--{$boundary}\r\n";
    $payload .= "Content-Type: text/plain; charset=UTF-8\r\n\r\n";
    $payload .= $textBody . "\r\n\r\n";

    $allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
    $count = count($_FILES['roof_photo']['tmp_name']);
    for ($i = 0; $i < $count; $i++) {
        if ($_FILES['roof_photo']['error'][$i] !== UPLOAD_ERR_OK) {
            continue;
        }
        $tmpPath = $_FILES['roof_photo']['tmp_name'][$i];
        $mime = mime_content_type($tmpPath) ?: '';
        if (!in_array($mime, $allowedMime, true) || filesize($tmpPath) > 8 * 1024 * 1024) {
            continue;
        }
        $fileName = basename((string)$_FILES['roof_photo']['name'][$i]);
        $fileData = chunk_split(base64_encode((string)file_get_contents($tmpPath)));
        $payload .= "--{$boundary}\r\n";
        $payload .= "Content-Type: {$mime}; name=\"{$fileName}\"\r\n";
        $payload .= "Content-Disposition: attachment; filename=\"{$fileName}\"\r\n";
        $payload .= "Content-Transfer-Encoding: base64\r\n\r\n";
        $payload .= $fileData . "\r\n";
    }
    $payload .= "--{$boundary}--";
} else {
    $headers[] = 'Content-Type: text/plain; charset=UTF-8';
    $payload = $textBody;
}

$sent = @mail($to, $subject, $payload, implode("\r\n", $headers));

if (!$sent) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Mail delivery failed on server.']);
    exit;
}

echo json_encode(['ok' => true]);
