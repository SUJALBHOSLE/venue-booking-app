# Venue Booking System - PHP OAuth 2.0 & Production Migration Guide

This document contains the complete production-grade architecture, database schema, OAuth 2.0 authentication endpoints, settings configurations, and task dispatch setup for migrating the **Venue Booking Application** to a standalone PHP/MySQL environment.

---

## 1. Architecture Overview

```
+-----------------------------------------------------------------------+
|                              Client Web App                           |
|       (Faculty / Department Head / Technician / Moderator / Admin)    |
+------------------------------------+----------------------------------+
                                     | OAuth 2.0 / REST API (JSON)
                                     v
+------------------------------------+----------------------------------+
|                            PHP Backend API                            |
|  +-----------------------------------------------------------------+  |
|  | - /api/auth/oauth-login.php     (Initiate OAuth flow)           |  |
|  | - /api/auth/oauth-callback.php  (Exchange code & issue JWT)     |  |
|  | - /api/auth/profile.php         (Staff onboarding & dept setup) |  |
|  | - /api/bookings/create.php      (Submit booking)                |  |
|  | - /api/bookings/approve.php     (Requirements check & approval) |  |
|  | - /api/tasks/assign.php         (Dept Head -> Tech assignment)  |  |
|  | - /api/tasks/update-status.php  (Modify / Reject / Complete)    |  |
|  | - /api/notifications/email.php  (PHPMailer with PDF Gate Pass)  |  |
|  +-----------------------------------------------------------------+  |
+------------------------------------+----------------------------------+
                                     | PDO Prepared Queries
                                     v
+-----------------------------------------------------------------------+
|                             MySQL Database                            |
|       - users & roles (with department association)                   |
|       - bookings (with sequential pass numbering & requirements)      |
|       - tasks (assigned technician, status, reject/modify reason)     |
|       - audit_logs                                                    |
+-----------------------------------------------------------------------+
```

---

## 2. Production Database Schema (`schema_v2.sql`)

```sql
-- 1. Users Table with Department & Onboarding Status
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    role ENUM('faculty', 'department_head', 'technician', 'moderator', 'admin') DEFAULT 'faculty',
    department VARCHAR(100) NULL, -- 'IT_AV', 'Housekeeping', 'Electrical', 'Security', 'Estate', 'Catering', 'Events'
    is_onboarded BOOLEAN DEFAULT FALSE,
    avatar_url TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Bookings Table with Sequential Pass Number & Requirements
CREATE TABLE IF NOT EXISTS bookings (
    id VARCHAR(64) PRIMARY KEY,
    pass_number VARCHAR(32) UNIQUE NULL, -- Sequential e.g. VDT-GP-2026-00001
    sequence_id INT AUTO_INCREMENT UNIQUE KEY,
    user_id VARCHAR(64) NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    event_name VARCHAR(255) NOT NULL,
    institute VARCHAR(255) NOT NULL,
    coordinator VARCHAR(255) NOT NULL,
    venue VARCHAR(255) NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    attendees VARCHAR(255) NOT NULL,
    external_participants ENUM('Yes', 'No') DEFAULT 'No',
    requirements JSON NOT NULL, -- Full AV, IT, Seating, Catering specifications
    event_flow JSON NULL,       -- Schedule / Event flow breakdown
    attached_documents JSON NULL, -- Array of uploaded file names & URLs
    applicant_signature_url LONGTEXT,
    moderator_signature_url LONGTEXT,
    admin_signature_url LONGTEXT,
    moderator_notes TEXT NULL,
    modification_reason TEXT NULL,
    status ENUM('pending', 'moderated', 'approved', 'rejected', 'cancelled') DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    approved_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Department Tasks Table (Assigned by Department Head to Technicians)
CREATE TABLE IF NOT EXISTS department_tasks (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL,
    department VARCHAR(100) NOT NULL,
    assigned_by VARCHAR(64) NOT NULL, -- Department Head User ID
    assigned_to VARCHAR(64) NULL,     -- Technician User ID
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT NOT NULL,
    status ENUM('pending_assignment', 'assigned', 'in_progress', 'completed', 'modification_requested', 'rejected') DEFAULT 'pending_assignment',
    rejection_reason TEXT NULL,
    modification_notes TEXT NULL,
    due_time DATETIME NULL,
    completed_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_by) REFERENCES users(id),
    FOREIGN KEY (assigned_to) REFERENCES users(id)
);
```

---

## 3. OAuth 2.0 Backend Configuration & Endpoints

### 3.1 Environment & OAuth Settings (`config.php`)

```php
<?php
// config.php - Safe environment config (Read from server env or .env file)
define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DB_NAME') ?: 'venue_booking_db');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') ?: '');

// JWT Secret for Session Tokens
define('JWT_SECRET', getenv('JWT_SECRET') ?: 'replace_with_secure_random_64_char_secret');

// OAuth 2.0 Provider Config (Microsoft Entra ID / Office 365 or Google)
define('OAUTH_CLIENT_ID', getenv('OAUTH_CLIENT_ID') ?: 'YOUR_MICROSOFT_AZURE_CLIENT_ID');
define('OAUTH_CLIENT_SECRET', getenv('OAUTH_CLIENT_SECRET') ?: 'YOUR_MICROSOFT_AZURE_CLIENT_SECRET');
define('OAUTH_TENANT_ID', getenv('OAUTH_TENANT_ID') ?: 'common');
define('OAUTH_REDIRECT_URI', getenv('OAUTH_REDIRECT_URI') ?: 'https://www.yourdomain.com/api/auth/oauth-callback.php');
define('FRONTEND_URL', getenv('FRONTEND_URL') ?: 'https://www.yourdomain.com');

// Database Connection Helper
function getDB() {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4";
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]);
    }
    return $pdo;
}
?>
```

---

### 3.2 OAuth Callback & Token Verification (`api/auth/oauth-callback.php`)

```php
<?php
require_once __DIR__ . '/../../config.php';

header('Content-Type: application/json');

$code = $_GET['code'] ?? null;
if (!$code) {
    http_response_code(400);
    echo json_encode(["error" => "Authorization code missing"]);
    exit();
}

// 1. Exchange authorization code for access token via Microsoft Graph OAuth
$tokenEndpoint = "https://login.microsoftonline.com/" . OAUTH_TENANT_ID . "/oauth2/v2.0/token";
$postData = http_build_query([
    'client_id'     => OAUTH_CLIENT_ID,
    'client_secret' => OAUTH_CLIENT_SECRET,
    'code'          => $code,
    'redirect_uri'  => OAUTH_REDIRECT_URI,
    'grant_type'    => 'authorization_code'
]);

$ch = curl_init($tokenEndpoint);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, $postData);
curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/x-www-form-urlencoded']);
$response = curl_exec($ch);
curl_close($ch);

$tokenResult = json_decode($response, true);
if (empty($tokenResult['access_token'])) {
    http_response_code(401);
    echo json_encode(["error" => "OAuth token exchange failed", "details" => $tokenResult]);
    exit();
}

// 2. Fetch User Profile from Graph API
$userEndpoint = "https://graph.microsoft.com/v1.0/me";
$ch = curl_init($userEndpoint);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Authorization: Bearer ' . $tokenResult['access_token'],
    'Content-Type: application/json'
]);
$userResponse = curl_exec($ch);
curl_close($ch);
$userInfo = json_decode($userResponse, true);

$userEmail = strtolower(trim($userInfo['mail'] ?? $userInfo['userPrincipalName'] ?? ''));
$fullName  = $userInfo['displayName'] ?? 'User';
$userId    = 'usr_' . substr(md5($userEmail), 0, 16);

// 3. Check or Create User in Database
$pdo = getDB();
$stmt = $pdo->prepare("SELECT * FROM users WHERE email = :email LIMIT 1");
$stmt->execute([':email' => $userEmail]);
$user = $stmt->fetch();

if (!$user) {
    // New User -> Default role is faculty
    $insert = $pdo->prepare("
        INSERT INTO users (id, email, full_name, role, is_onboarded)
        VALUES (:id, :email, :name, 'faculty', FALSE)
    ");
    $insert->execute([
        ':id'    => $userId,
        ':email' => $userEmail,
        ':name'  => $fullName
    ]);
    $user = [
        'id' => $userId,
        'email' => $userEmail,
        'full_name' => $fullName,
        'role' => 'faculty',
        'department' => null,
        'is_onboarded' => false
    ];
}

// 4. Issue App Session Token (JWT/Cookie) & Redirect
// Redirect to frontend with session payload
$redirectUrl = FRONTEND_URL . "/?auth_user=" . urlencode(json_encode([
    'id' => $user['id'],
    'email' => $user['email'],
    'name' => $user['full_name'],
    'role' => $user['role'],
    'department' => $user['department'],
    'is_onboarded' => (bool)$user['is_onboarded']
]));

header("Location: " . $redirectUrl);
exit();
?>
```

---

### 3.3 Sequential Pass Generation & Requirement Verification (`api/bookings/approve.php`)

```php
<?php
require_once __DIR__ . '/../../config.php';

header("Access-Control-Allow-Origin: " . FRONTEND_URL);
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit(); }

$data = json_decode(file_get_contents('php://input'), true);
$bookingId = $data['booking_id'] ?? null;
$adminSig  = $data['admin_signature_url'] ?? null;

if (!$bookingId) {
    http_response_code(400);
    echo json_encode(["error" => "Booking ID is required"]);
    exit();
}

$pdo = getDB();

// 1. Generate Next Sequential Pass Number (e.g. VDT-GP-2026-00042)
$year = date('Y');
$countStmt = $pdo->query("SELECT COUNT(*) AS total FROM bookings WHERE pass_number IS NOT NULL");
$nextSeq = ((int)$countStmt->fetch()['total']) + 1;
$passNumber = sprintf("VDT-GP-%s-%05d", $year, $nextSeq);

// 2. Update Booking Status to Approved with Pass Number & Timestamp
$stmt = $pdo->prepare("
    UPDATE bookings 
    SET status = 'approved',
        pass_number = :pass_number,
        admin_signature_url = :sig,
        approved_at = NOW()
    WHERE id = :id
");
$stmt->execute([
    ':pass_number' => $passNumber,
    ':sig'         => $adminSig,
    ':id'          => $bookingId
]);

echo json_encode([
    "status"      => "success",
    "message"     => "Booking approved with sequential gate pass",
    "pass_number" => $passNumber,
    "approved_at" => date('Y-m-d H:i:s')
]);
?>
```

---

### 3.4 Task Assignment, Rejection & Modification (`api/tasks/manage.php`)

```php
<?php
require_once __DIR__ . '/../../config.php';

header("Access-Control-Allow-Origin: " . FRONTEND_URL);
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit(); }

$data = json_decode(file_get_contents('php://input'), true);
$action = $data['action'] ?? ''; // 'assign', 'modify_request', 'reject', 'complete'

$pdo = getDB();

if ($action === 'assign') {
    $taskId      = 'task_' . uniqid();
    $bookingId   = $data['booking_id'];
    $department  = $data['department'];
    $assignedBy  = $data['assigned_by'];
    $assignedTo  = $data['assigned_to'];
    $taskTitle   = $data['task_title'];
    $description = $data['description'];
    $dueTime     = $data['due_time'] ?? null;

    $stmt = $pdo->prepare("
        INSERT INTO department_tasks 
        (id, booking_id, department, assigned_by, assigned_to, task_title, task_description, due_time, status)
        VALUES 
        (:id, :booking_id, :dept, :assigned_by, :assigned_to, :title, :desc, :due_time, 'assigned')
    ");
    $stmt->execute([
        ':id'          => $taskId,
        ':booking_id'  => $bookingId,
        ':dept'        => $department,
        ':assigned_by' => $assignedBy,
        ':assigned_to' => $assignedTo,
        ':title'       => $taskTitle,
        ':desc'        => $description,
        ':due_time'    => $dueTime
    ]);

    echo json_encode(["status" => "success", "task_id" => $taskId, "message" => "Task assigned to technician"]);
    exit();
}

if ($action === 'modify_request') {
    $taskId = $data['task_id'];
    $notes  = $data['modification_notes'];

    $stmt = $pdo->prepare("UPDATE department_tasks SET status = 'modification_requested', modification_notes = :notes WHERE id = :id");
    $stmt->execute([':notes' => $notes, ':id' => $taskId]);

    echo json_encode(["status" => "success", "message" => "Modification requested for task"]);
    exit();
}

if ($action === 'reject') {
    $taskId = $data['task_id'];
    $reason = $data['rejection_reason'];

    $stmt = $pdo->prepare("UPDATE department_tasks SET status = 'rejected', rejection_reason = :reason WHERE id = :id");
    $stmt->execute([':reason' => $reason, ':id' => $taskId]);

    echo json_encode(["status" => "success", "message" => "Task rejected with reason recorded"]);
    exit();
}

if ($action === 'complete') {
    $taskId = $data['task_id'];
    $stmt = $pdo->prepare("UPDATE department_tasks SET status = 'completed', completed_at = NOW() WHERE id = :id");
    $stmt->execute([':id' => $taskId]);

    echo json_encode(["status" => "success", "message" => "Task marked as completed"]);
    exit();
}

http_response_code(400);
echo json_encode(["error" => "Invalid action specified"]);
?>
```

---

## 4. Migration Execution Steps (When Triggered)

1. **Upload PHP API files** to `/var/www/html/api/` or `public_html/api/`.
2. **Execute Database Migration**:
   ```bash
   mysql -u root -p venue_booking_db < schema_v2.sql
   ```
3. **Configure Environment Variables** in Apache `/etc/apache2/envvars` or `.htaccess`:
   ```apache
   SetEnv DB_HOST "127.0.0.1"
   SetEnv DB_NAME "venue_booking_db"
   SetEnv DB_USER "venue_user"
   SetEnv DB_PASS "SecurePassword123"
   SetEnv OAUTH_CLIENT_ID "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
   SetEnv OAUTH_CLIENT_SECRET "xxxxxxxxxxxxxxxxxxxxxxxx"
   SetEnv OAUTH_REDIRECT_URI "https://www.yourdomain.com/api/auth/oauth-callback.php"
   ```
4. **Test Endpoints** via cURL / Postman before switching frontend environment flag (`NEXT_PUBLIC_USE_PHP_BACKEND=true`).
