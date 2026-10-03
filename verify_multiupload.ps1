$ErrorActionPreference = "Stop"
$BaseUrl = "http://localhost:5000/api"
$Session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " DriveX Multi-File Upload & Limits Verification Suite" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Register test user
$randomSuffix = Get-Random -Minimum 1000 -Maximum 9999
$email = "testuser_$randomSuffix@example.com"
$password = "Secret123!"
$registerBody = @{
    name = "Upload Test User"
    email = $email
    password = $password
} | ConvertTo-Json

Write-Host "`n1. Registering test user: $email..." -ForegroundColor Yellow
$regRes = Invoke-RestMethod -Uri "$BaseUrl/auth/register" -Method Post -Body $registerBody -ContentType "application/json" -WebSession $Session
Write-Host "   [PASS] User registered with ID: $($regRes.user.id)" -ForegroundColor Green

# Temp directory for test files
$tempDir = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "drivex_upload_tests_$randomSuffix")
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

try {
    # 2. Test 1: Upload single valid file (< 3 MB)
    Write-Host "`n2. Testing single valid file upload (100 KB)..." -ForegroundColor Yellow
    $file1Path = [System.IO.Path]::Combine($tempDir, "file1.txt")
    [System.IO.File]::WriteAllBytes($file1Path, [byte[]]::new(100 * 1024))

    $curlOut = curl.exe -s -b $Session.Cookies.GetCookieHeader($BaseUrl) -F "files=@$file1Path" "$BaseUrl/files/upload" | ConvertFrom-Json
    if ($curlOut.file -and $curlOut.files.Length -eq 1) {
        Write-Host "   [PASS] Single file uploaded successfully. File ID: $($curlOut.file.id)" -ForegroundColor Green
    } else {
        throw "Single file upload failed or unexpected response: $(ConvertTo-Json $curlOut)"
    }

    # 3. Test 2: Upload 2 valid files (< 3 MB each)
    Write-Host "`n3. Testing 2 valid files upload at once..." -ForegroundColor Yellow
    $file2Path = [System.IO.Path]::Combine($tempDir, "file2.txt")
    $file3Path = [System.IO.Path]::Combine($tempDir, "file3.txt")
    [System.IO.File]::WriteAllBytes($file2Path, [byte[]]::new(50 * 1024))
    [System.IO.File]::WriteAllBytes($file3Path, [byte[]]::new(75 * 1024))

    $curlOut2 = curl.exe -s -b $Session.Cookies.GetCookieHeader($BaseUrl) -F "files=@$file2Path" -F "files=@$file3Path" "$BaseUrl/files/upload" | ConvertFrom-Json
    if ($curlOut2.files.Length -eq 2) {
        Write-Host "   [PASS] 2 files uploaded in one request! Count: $($curlOut2.files.Length)" -ForegroundColor Green
    } else {
        throw "2-file upload failed: $(ConvertTo-Json $curlOut2)"
    }

    # 4. Test 3: Upload 3 valid files (< 3 MB each)
    Write-Host "`n4. Testing exactly 3 valid files upload at once..." -ForegroundColor Yellow
    $file4Path = [System.IO.Path]::Combine($tempDir, "file4.txt")
    $file5Path = [System.IO.Path]::Combine($tempDir, "file5.txt")
    $file6Path = [System.IO.Path]::Combine($tempDir, "file6.txt")
    [System.IO.File]::WriteAllBytes($file4Path, [byte[]]::new(20 * 1024))
    [System.IO.File]::WriteAllBytes($file5Path, [byte[]]::new(30 * 1024))
    [System.IO.File]::WriteAllBytes($file6Path, [byte[]]::new(40 * 1024))

    $curlOut3 = curl.exe -s -b $Session.Cookies.GetCookieHeader($BaseUrl) -F "files=@$file4Path" -F "files=@$file5Path" -F "files=@$file6Path" "$BaseUrl/files/upload" | ConvertFrom-Json
    if ($curlOut3.files.Length -eq 3) {
        Write-Host "   [PASS] Exactly 3 files accepted and uploaded! Count: $($curlOut3.files.Length)" -ForegroundColor Green
    } else {
        throw "3-file upload failed: $(ConvertTo-Json $curlOut3)"
    }

    # 5. Test 4: Attempt 4 files upload (must be rejected with 400 "Maximum 3 files can be uploaded at once.")
    Write-Host "`n5. Testing 4 files upload (limit is 3)..." -ForegroundColor Yellow
    $fileExtraPath = [System.IO.Path]::Combine($tempDir, "fileExtra.txt")
    [System.IO.File]::WriteAllBytes($fileExtraPath, [byte[]]::new(10 * 1024))

    $curlOut4 = curl.exe -s -w "`n%{http_code}" -b $Session.Cookies.GetCookieHeader($BaseUrl) `
        -F "files=@$file1Path" -F "files=@$file2Path" -F "files=@$file3Path" -F "files=@$fileExtraPath" `
        "$BaseUrl/files/upload"
    $lines = $curlOut4 -split "`n"
    $statusCode = $lines[-1].Trim()
    $body = ($lines[0..($lines.Length - 2)] -join "`n") | ConvertFrom-Json

    if ($statusCode -eq "400" -and $body.message -eq "Maximum 3 files can be uploaded at once.") {
        Write-Host "   [PASS] Correctly rejected 4 files: Status $statusCode, Message: '$($body.message)'" -ForegroundColor Green
    } else {
        throw "Expected status 400 and 'Maximum 3 files can be uploaded at once.' but got status $statusCode and message '$($body.message)'"
    }

    # 6. Test 5: Attempt file >= 3 MB (e.g. 3.2 MB) (must be rejected with 413 "Each file must be smaller than 3 MB.")
    Write-Host "`n6. Testing single file >= 3 MB (3.2 MB)..." -ForegroundColor Yellow
    $largeFilePath = [System.IO.Path]::Combine($tempDir, "large_3_2MB.bin")
    [System.IO.File]::WriteAllBytes($largeFilePath, [byte[]]::new([int](3.2 * 1024 * 1024)))

    $curlOut5 = curl.exe -s -w "`n%{http_code}" -b $Session.Cookies.GetCookieHeader($BaseUrl) `
        -F "files=@$largeFilePath" "$BaseUrl/files/upload"
    $lines5 = $curlOut5 -split "`n"
    $statusCode5 = $lines5[-1].Trim()
    $body5 = ($lines5[0..($lines5.Length - 2)] -join "`n") | ConvertFrom-Json

    if ($statusCode5 -eq "413" -and $body5.message -eq "Each file must be smaller than 3 MB.") {
        Write-Host "   [PASS] Correctly rejected file >= 3 MB: Status $statusCode5, Message: '$($body5.message)'" -ForegroundColor Green
    } else {
        throw "Expected status 413 and 'Each file must be smaller than 3 MB.' but got status $statusCode5 and message '$($body5.message)'"
    }

    # 7. Test 6: Attempt batch with 1 valid file and 1 file >= 3 MB (both must be rejected, no partial uploads)
    Write-Host "`n7. Testing batch containing one oversized file (atomic failure)..." -ForegroundColor Yellow
    $curlOut6 = curl.exe -s -w "`n%{http_code}" -b $Session.Cookies.GetCookieHeader($BaseUrl) `
        -F "files=@$file1Path" -F "files=@$largeFilePath" "$BaseUrl/files/upload"
    $lines6 = $curlOut6 -split "`n"
    $statusCode6 = $lines6[-1].Trim()
    $body6 = ($lines6[0..($lines6.Length - 2)] -join "`n") | ConvertFrom-Json

    if ($statusCode6 -eq "413" -and $body6.message -eq "Each file must be smaller than 3 MB.") {
        Write-Host "   [PASS] Correctly rejected mixed batch: Status $statusCode6, Message: '$($body6.message)'" -ForegroundColor Green
    } else {
        throw "Expected status 413 for mixed batch, but got ${statusCode6}: $($body6.message)"
    }

    # 8. Test 7: Verify file download and storage listing
    Write-Host "`n8. Verifying file listing and download..." -ForegroundColor Yellow
    $listRes = Invoke-RestMethod -Uri "$BaseUrl/files" -Method Get -WebSession $Session
    Write-Host "   [PASS] Total files in user root: $($listRes.files.Length)" -ForegroundColor Green

    $testFile = $listRes.files[0]
    $downloadPath = [System.IO.Path]::Combine($tempDir, "downloaded_$($testFile.name)")
    Invoke-WebRequest -Uri "$BaseUrl/files/$($testFile.id)/download" -Method Get -WebSession $Session -OutFile $downloadPath
    if ((Get-Item $downloadPath).Length -eq $testFile.size) {
        Write-Host "   [PASS] Downloaded file matches original size ($($testFile.size) bytes)" -ForegroundColor Green
    } else {
        throw "Downloaded file size mismatch"
    }

    Write-Host "`n==========================================================" -ForegroundColor Green
    Write-Host " ALL MULTI-FILE UPLOAD & LIMIT VERIFICATIONS PASSED!" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
} finally {
    if (Test-Path $tempDir) {
        Remove-Item -Path $tempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
