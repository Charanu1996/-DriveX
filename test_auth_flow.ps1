$ErrorActionPreference = 'Stop'
$BaseUrl = 'http://localhost:5000/api'
$Session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " DriveX Complete Auth & Session Verification Suite" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Health check
Write-Host "`n=== 1. Health check ===" -ForegroundColor Cyan
$h = Invoke-RestMethod -Uri "$BaseUrl/health" -Method Get
Write-Host "   Health status: $($h.status) | Database: $($h.database)" -ForegroundColor Green

# 2. New user registration
Write-Host "`n=== 2. New user registration ===" -ForegroundColor Cyan
$rand = Get-Random -Minimum 10000 -Maximum 99999
$email = "authtest_$rand@example.com"
$password = 'TestPass123!'
$regBody = @{ name = 'Auth Tester'; email = $email; password = $password } | ConvertTo-Json
$regRes = Invoke-RestMethod -Uri "$BaseUrl/auth/register" -Method Post -Body $regBody -ContentType 'application/json' -WebSession $Session
Write-Host "   [PASS] User registered with ID: $($regRes.user.id)" -ForegroundColor Green
Write-Host "   [PASS] User email: $($regRes.user.email)" -ForegroundColor Green
if ($regRes.user.passwordHash -ne $null) {
    throw "Security violation: passwordHash exposed in response!"
} else {
    Write-Host "   [PASS] Security check: passwordHash is not exposed in response" -ForegroundColor Green
}

# 3. Duplicate email registration
Write-Host "`n=== 3. Duplicate email registration ===" -ForegroundColor Cyan
try {
    Invoke-RestMethod -Uri "$BaseUrl/auth/register" -Method Post -Body $regBody -ContentType 'application/json' -WebSession $Session
    throw "Should have rejected duplicate email"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    if ($statusCode -eq 409) {
        Write-Host "   [PASS] Duplicate registration rejected with HTTP 409 Conflict" -ForegroundColor Green
    } else {
        throw "Expected HTTP 409, got $statusCode"
    }
}

# 4. Invalid registration (short password)
Write-Host "`n=== 4. Invalid registration (short password) ===" -ForegroundColor Cyan
try {
    $invBody = @{ name = 'Auth Tester'; email = "other_$rand@example.com"; password = '123' } | ConvertTo-Json
    Invoke-RestMethod -Uri "$BaseUrl/auth/register" -Method Post -Body $invBody -ContentType 'application/json' -WebSession $Session
    throw "Should have rejected short password"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    if ($statusCode -eq 400) {
        Write-Host "   [PASS] Short password rejected with HTTP 400 Bad Request" -ForegroundColor Green
    } else {
        throw "Expected HTTP 400, got $statusCode"
    }
}

# 5. Nonexistent user login
Write-Host "`n=== 5. Nonexistent user login ===" -ForegroundColor Cyan
try {
    $noUserBody = @{ email = "nonexistent_$rand@example.com"; password = 'Password123!' } | ConvertTo-Json
    Invoke-RestMethod -Uri "$BaseUrl/auth/login" -Method Post -Body $noUserBody -ContentType 'application/json'
    throw "Should have rejected nonexistent user"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    if ($statusCode -eq 401) {
        Write-Host "   [PASS] Nonexistent user rejected with HTTP 401 Unauthorized" -ForegroundColor Green
    } else {
        throw "Expected HTTP 401, got $statusCode"
    }
}

# 6. Valid user with wrong password
Write-Host "`n=== 6. Valid user with wrong password ===" -ForegroundColor Cyan
try {
    $wrongPassBody = @{ email = $email; password = 'WrongPassword999!' } | ConvertTo-Json
    Invoke-RestMethod -Uri "$BaseUrl/auth/login" -Method Post -Body $wrongPassBody -ContentType 'application/json'
    throw "Should have rejected wrong password"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    if ($statusCode -eq 401) {
        Write-Host "   [PASS] Wrong password rejected with HTTP 401 Unauthorized" -ForegroundColor Green
    } else {
        throw "Expected HTTP 401, got $statusCode"
    }
}

# 7. Valid user login
Write-Host "`n=== 7. Valid user login ===" -ForegroundColor Cyan
$loginSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginBody = @{ email = $email; password = $password } | ConvertTo-Json
$loginRes = Invoke-RestMethod -Uri "$BaseUrl/auth/login" -Method Post -Body $loginBody -ContentType 'application/json' -WebSession $loginSession
Write-Host "   [PASS] Login successful for: $($loginRes.user.email) (ID: $($loginRes.user.id))" -ForegroundColor Green

if ($loginRes.user.passwordHash -ne $null) {
    throw "Security violation: passwordHash exposed in login response!"
} else {
    Write-Host "   [PASS] Security check: passwordHash is not exposed in login response" -ForegroundColor Green
}

$cookieHeader = $loginSession.Cookies.GetCookieHeader($BaseUrl)
if ($cookieHeader -like '*token=*') {
    Write-Host "   [PASS] HTTP-only JWT auth cookie received in session" -ForegroundColor Green
} else {
    throw "Auth cookie 'token' missing from response!"
}

# 8. GET /api/auth/me
Write-Host "`n=== 8. GET /api/auth/me ===" -ForegroundColor Cyan
$meRes = Invoke-RestMethod -Uri "$BaseUrl/auth/me" -Method Get -WebSession $loginSession
if ($meRes.user.email -eq $email) {
    Write-Host "   [PASS] /me verified user identity: $($meRes.user.email)" -ForegroundColor Green
} else {
    throw "User email mismatch on /me endpoint"
}

# 9. Logout and /me after logout
Write-Host "`n=== 9. Logout and /me verification ===" -ForegroundColor Cyan
$logoutRes = Invoke-RestMethod -Uri "$BaseUrl/auth/logout" -Method Post -WebSession $loginSession
Write-Host "   [PASS] Logout response: $($logoutRes.message)" -ForegroundColor Green

try {
    Invoke-RestMethod -Uri "$BaseUrl/auth/me" -Method Get -WebSession $loginSession
    throw "Should have rejected /me after logout"
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    if ($statusCode -eq 401) {
        Write-Host "   [PASS] /me after logout correctly rejected with HTTP 401 Unauthorized" -ForegroundColor Green
    } else {
        throw "Expected HTTP 401, got $statusCode"
    }
}

Write-Host "`n==========================================================" -ForegroundColor Green
Write-Host " ALL 9 AUTH & SESSION VERIFICATIONS PASSED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
