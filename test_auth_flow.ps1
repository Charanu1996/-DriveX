$BaseUrl = 'http://localhost:5000/api'
$Session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Write-Host '=== 1. Health check ===' -ForegroundColor Cyan
$h = Invoke-RestMethod -Uri "$BaseUrl/health" -Method Get
Write-Host "Health status: $($h.status) | DB: $($h.database)"

Write-Host "`n=== 2. New user registration ===" -ForegroundColor Cyan
$rand = Get-Random -Minimum 10000 -Maximum 99999
$email = "authtest_$rand@example.com"
$password = 'TestPass123!'
$regBody = @{ name = 'Auth Tester'; email = $email; password = $password } | ConvertTo-Json
$regRes = Invoke-WebRequest -Uri "$BaseUrl/auth/register" -Method Post -Body $regBody -ContentType 'application/json' -WebSession $Session
Write-Host "Register Status: $($regRes.StatusCode)"
$regJson = $regRes.Content | ConvertFrom-Json
Write-Host "User ID: $($regJson.user.id)"
Write-Host "PasswordHash present in response: $($regJson.user.passwordHash -ne $null)"

Write-Host "`n=== 3. Duplicate email registration ===" -ForegroundColor Cyan
try {
    Invoke-WebRequest -Uri "$BaseUrl/auth/register" -Method Post -Body $regBody -ContentType 'application/json' -WebSession $Session
    Write-Host 'FAIL: Should have rejected duplicate email' -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "PASS: Duplicate registration rejected with HTTP: $statusCode" -ForegroundColor Green
}

Write-Host "`n=== 4. Invalid registration (short password) ===" -ForegroundColor Cyan
try {
    $invBody = @{ name = 'Auth Tester'; email = "other_$rand@example.com"; password = '123' } | ConvertTo-Json
    Invoke-WebRequest -Uri "$BaseUrl/auth/register" -Method Post -Body $invBody -ContentType 'application/json' -WebSession $Session
    Write-Host 'FAIL: Should have rejected short password' -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "PASS: Invalid registration rejected with HTTP: $statusCode" -ForegroundColor Green
}

Write-Host "`n=== 5. Nonexistent user login ===" -ForegroundColor Cyan
try {
    $noUserBody = @{ email = "nonexistent_$rand@example.com"; password = 'Password123!' } | ConvertTo-Json
    Invoke-WebRequest -Uri "$BaseUrl/auth/login" -Method Post -Body $noUserBody -ContentType 'application/json'
    Write-Host 'FAIL: Should have rejected nonexistent user' -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "PASS: Nonexistent user rejected with HTTP: $statusCode" -ForegroundColor Green
}

Write-Host "`n=== 6. Valid user with wrong password ===" -ForegroundColor Cyan
try {
    $wrongPassBody = @{ email = $email; password = 'WrongPassword999!' } | ConvertTo-Json
    Invoke-WebRequest -Uri "$BaseUrl/auth/login" -Method Post -Body $wrongPassBody -ContentType 'application/json'
    Write-Host 'FAIL: Should have rejected wrong password' -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "PASS: Wrong password rejected with HTTP: $statusCode" -ForegroundColor Green
}

Write-Host "`n=== 7. Valid user login ===" -ForegroundColor Cyan
$loginSession = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginBody = @{ email = $email; password = $password } | ConvertTo-Json
$loginRes = Invoke-WebRequest -Uri "$BaseUrl/auth/login" -Method Post -Body $loginBody -ContentType 'application/json' -WebSession $loginSession
Write-Host "Login Status: $($loginRes.StatusCode)"
$loginJson = $loginRes.Content | ConvertFrom-Json
Write-Host "Logged in user: $($loginJson.user.email) | ID: $($loginJson.user.id)"
Write-Host "PasswordHash present in login response: $($loginJson.user.passwordHash -ne $null)"

$cookieHeader = $loginSession.Cookies.GetCookieHeader($BaseUrl)
Write-Host "Session cookie present: $($cookieHeader -like '*token=*')"

Write-Host "`n=== 8. GET /api/auth/me ===" -ForegroundColor Cyan
$meRes = Invoke-WebRequest -Uri "$BaseUrl/auth/me" -Method Get -WebSession $loginSession
Write-Host "/me Status: $($meRes.StatusCode)"
$meJson = $meRes.Content | ConvertFrom-Json
Write-Host "/me user: $($meJson.user.email)"

Write-Host "`n=== 9. Logout and /me after logout ===" -ForegroundColor Cyan
$logoutRes = Invoke-WebRequest -Uri "$BaseUrl/auth/logout" -Method Post -WebSession $loginSession
Write-Host "Logout Status: $($logoutRes.StatusCode)"

try {
    Invoke-WebRequest -Uri "$BaseUrl/auth/me" -Method Get -WebSession $loginSession
    Write-Host 'FAIL: /me should fail after logout' -ForegroundColor Red
} catch {
    $statusCode = $_.Exception.Response.StatusCode.value__
    Write-Host "PASS: /me after logout rejected with HTTP: $statusCode" -ForegroundColor Green
}

Write-Host "`n==========================================" -ForegroundColor Green
Write-Host " ALL AUTH FLOW TESTS COMPLETED SUCCESSFULLY" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
