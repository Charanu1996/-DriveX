# DriveX Step 5 - Sharing & Permissions Automated Test Suite
$ErrorActionPreference = "Stop"

$baseUrl = "http://localhost:5000/api"
$ts = Get-Date -Format "yyyyMMddHHmmss"

$userA_Email = "alice_$ts@test.com"
$userA_Pass  = "Password123!"
$userB_Email = "bob_$ts@test.com"
$userB_Pass  = "Password123!"
$userC_Email = "charlie_$ts@test.com"
$userC_Pass  = "Password123!"

$sessionA = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$sessionB = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$sessionC = New-Object Microsoft.PowerShell.Commands.WebRequestSession

function Assert-Condition($condition, $message) {
    if (-not $condition) {
        Write-Error "FAILED: $message"
        exit 1
    } else {
        Write-Host "PASSED: $message" -ForegroundColor Green
    }
}

function Get-StatusCode($ex) {
    if ($ex.Response -and $ex.Response.StatusCode) {
        return [int]$ex.Response.StatusCode
    }
    return 0
}

Write-Host "=== 1. REGISTER USERS ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$baseUrl/auth/register" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ name = "Alice"; email = $userA_Email; password = $userA_Pass } | ConvertTo-Json) | Out-Null
Invoke-RestMethod -Uri "$baseUrl/auth/register" -Method Post -WebSession $sessionB -ContentType "application/json" -Body (@{ name = "Bob"; email = $userB_Email; password = $userB_Pass } | ConvertTo-Json) | Out-Null
Invoke-RestMethod -Uri "$baseUrl/auth/register" -Method Post -WebSession $sessionC -ContentType "application/json" -Body (@{ name = "Charlie"; email = $userC_Email; password = $userC_Pass } | ConvertTo-Json) | Out-Null
Assert-Condition $true "Registered Alice, Bob, and Charlie"

Write-Host "`n=== 2. USER A CREATES FOLDER AND UPLOADS FILES ===" -ForegroundColor Cyan
$folderRes = Invoke-RestMethod -Uri "$baseUrl/folders" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ name = "Project Alpha" } | ConvertTo-Json)
$folderId = $folderRes.folder.id
Assert-Condition ($folderId -ne $null) "Alice created folder 'Project Alpha' ($folderId)"

# Create temp files for upload
$tempSpec = "$PSScriptRoot/temp_spec_$ts.txt"
Set-Content -Path $tempSpec -Value "Specifications for Project Alpha"

$tempNote = "$PSScriptRoot/temp_note_$ts.txt"
Set-Content -Path $tempNote -Value "Alice private personal note"

# Upload spec into Project Alpha
$uploadSpecRes = curl.exe -s -b $sessionA.Cookies.GetCookieHeader($baseUrl) -F "file=@$tempSpec" -F "folderId=$folderId" "$baseUrl/files/upload" | ConvertFrom-Json
$specFileId = $uploadSpecRes.file.id
Assert-Condition ($specFileId -ne $null) "Alice uploaded spec.txt into Project Alpha ($specFileId)"

# Upload note at root
$uploadNoteRes = curl.exe -s -b $sessionA.Cookies.GetCookieHeader($baseUrl) -F "file=@$tempNote" "$baseUrl/files/upload" | ConvertFrom-Json
$noteFileId = $uploadNoteRes.file.id
Assert-Condition ($noteFileId -ne $null) "Alice uploaded personal_note.txt at root ($noteFileId)"

Remove-Item -Force $tempSpec
Remove-Item -Force $tempNote

Write-Host "`n=== 3. USER ISOLATION CHECK (BOB & CHARLIE CANNOT SEE ALICE'S ITEMS) ===" -ForegroundColor Cyan
$bShared = Invoke-RestMethod -Uri "$baseUrl/shared-with-me" -Method Get -WebSession $sessionB
Assert-Condition ($bShared.files.Count -eq 0 -and $bShared.folders.Count -eq 0) "Bob's shared-with-me is initially empty"

try {
    Invoke-RestMethod -Uri "$baseUrl/files/$specFileId/preview" -Method Get -WebSession $sessionB
    Assert-Condition $false "Bob should NOT access Alice's spec.txt without sharing"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 404) "Bob preview Alice's file returned 404 Not Found (got $code)"
}

Write-Host "`n=== 4. INVALID SHARE VALIDATIONS ===" -ForegroundColor Cyan
# Self-share
try {
    Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ resourceType = "file"; resourceId = $specFileId; email = $userA_Email; role = "viewer" } | ConvertTo-Json)
    Assert-Condition $false "Alice sharing with herself should fail"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 400) "Self-sharing returned 400 Bad Request"
}

# Non-existent user
try {
    Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ resourceType = "file"; resourceId = $specFileId; email = "nonexistent_$ts@test.com"; role = "viewer" } | ConvertTo-Json)
    Assert-Condition $false "Sharing with nonexistent user should fail"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 404) "Sharing with nonexistent user returned 404 Not Found"
}

# Non-owner Charlie trying to share Alice's file
try {
    Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionC -ContentType "application/json" -Body (@{ resourceType = "file"; resourceId = $specFileId; email = $userB_Email; role = "viewer" } | ConvertTo-Json)
    Assert-Condition $false "Charlie sharing Alice's file should fail"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 404) "Non-owner sharing file returned 404 Not Found"
}

Write-Host "`n=== 5. ALICE SHARES SPEC.TXT WITH BOB AS VIEWER ===" -ForegroundColor Cyan
$shareFileRes = Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ resourceType = "file"; resourceId = $specFileId; email = $userB_Email; role = "viewer" } | ConvertTo-Json)
$fileShareId = $shareFileRes.share.id
Assert-Condition ($fileShareId -ne $null -and $shareFileRes.share.role -eq "viewer") "Alice shared spec.txt with Bob as viewer"

# Bob checks shared-with-me
$bShared = Invoke-RestMethod -Uri "$baseUrl/shared-with-me" -Method Get -WebSession $sessionB
Assert-Condition ($bShared.files.Count -eq 1 -and $bShared.files[0].id -eq $specFileId -and $bShared.files[0].role -eq "viewer") "Bob sees spec.txt in shared-with-me with role 'viewer'"

# Bob can preview
$bPreview = Invoke-RestMethod -Uri "$baseUrl/files/$specFileId/text-preview" -Method Get -WebSession $sessionB
Assert-Condition ($bPreview.content -match "Specifications for Project Alpha") "Bob can read text-preview of spec.txt"

# Bob (viewer) attempts to rename -> 403
try {
    Invoke-RestMethod -Uri "$baseUrl/files/$specFileId" -Method Patch -WebSession $sessionB -ContentType "application/json" -Body (@{ name = "hacked_spec.txt" } | ConvertTo-Json)
    Assert-Condition $false "Viewer Bob should NOT be able to rename file"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 403) "Viewer renaming file returned 403 Forbidden"
}

# Bob (viewer) attempts to delete -> 403
try {
    Invoke-RestMethod -Uri "$baseUrl/files/$specFileId" -Method Delete -WebSession $sessionB
    Assert-Condition $false "Bob should NOT be able to delete Alice's file"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 403) "Bob deleting file returned 403 Forbidden"
}

Write-Host "`n=== 6. ALICE UPGRADES BOB TO EDITOR ON SPEC.TXT ===" -ForegroundColor Cyan
$upRes = Invoke-RestMethod -Uri "$baseUrl/shares/$fileShareId" -Method Patch -WebSession $sessionA -ContentType "application/json" -Body (@{ role = "editor" } | ConvertTo-Json)
Assert-Condition ($upRes.share.role -eq "editor") "Alice updated Bob's share role to editor"

# Bob can now rename
$renameRes = Invoke-RestMethod -Uri "$baseUrl/files/$specFileId" -Method Patch -WebSession $sessionB -ContentType "application/json" -Body (@{ name = "spec_v2.txt" } | ConvertTo-Json)
Assert-Condition ($renameRes.file.name -eq "spec_v2.txt") "Editor Bob successfully renamed file to spec_v2.txt"

# Editor Bob still CANNOT delete file (only owner can delete)
try {
    Invoke-RestMethod -Uri "$baseUrl/files/$specFileId" -Method Delete -WebSession $sessionB
    Assert-Condition $false "Editor Bob should NOT delete owner's file"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 403) "Editor Bob deleting file returned 403 Forbidden"
}

Write-Host "`n=== 7. FOLDER SHARING & INHERITANCE ===" -ForegroundColor Cyan
# Alice shares folder Project Alpha with Bob as editor
$shareFolderRes = Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ resourceType = "folder"; resourceId = $folderId; email = $userB_Email; role = "editor" } | ConvertTo-Json)
$folderShareId = $shareFolderRes.share.id
Assert-Condition ($folderShareId -ne $null) "Alice shared folder 'Project Alpha' with Bob as editor"

# Bob lists folders inside Project Alpha
$subRes = Invoke-RestMethod -Uri "$baseUrl/folders?parentFolderId=$folderId" -Method Get -WebSession $sessionB
Assert-Condition ($null -ne $subRes.folders) "Bob can list folders inside Project Alpha"

# Bob creates subfolder 'Design' inside Project Alpha
$createSubRes = Invoke-RestMethod -Uri "$baseUrl/folders" -Method Post -WebSession $sessionB -ContentType "application/json" -Body (@{ name = "Design"; parentFolderId = $folderId } | ConvertTo-Json)
$designFolderId = $createSubRes.folder.id
Assert-Condition ($designFolderId -ne $null) "Editor Bob created subfolder 'Design' inside Project Alpha"

# Bob uploads file into subfolder
$tempDesignDoc = "$PSScriptRoot/temp_design_$ts.txt"
Set-Content -Path $tempDesignDoc -Value "Design system wireframes"
$uploadDesignRes = curl.exe -s -b $sessionB.Cookies.GetCookieHeader($baseUrl) -F "file=@$tempDesignDoc" -F "folderId=$designFolderId" "$baseUrl/files/upload" | ConvertFrom-Json
$designFileId = $uploadDesignRes.file.id
Assert-Condition ($designFileId -ne $null) "Bob uploaded design file into Design folder"
Remove-Item -Force $tempDesignDoc

# Alice (parent owner) inherits owner access over Bob's subfolder and child file
$aliceFileCheck = Invoke-RestMethod -Uri "$baseUrl/files/$designFileId/text-preview" -Method Get -WebSession $sessionA
Assert-Condition ($aliceFileCheck.content -match "Design system wireframes") "Alice inherits access to Bob's file inside shared folder"

# Charlie STILL has no access
try {
    Invoke-RestMethod -Uri "$baseUrl/files/$designFileId/text-preview" -Method Get -WebSession $sessionC
    Assert-Condition $false "Charlie should not access design file"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 404) "Charlie access design file returned 404 Not Found"
}

Write-Host "`n=== 8. REVOKE ACCESS ===" -ForegroundColor Cyan
Invoke-RestMethod -Uri "$baseUrl/shares/$fileShareId" -Method Delete -WebSession $sessionA | Out-Null
Invoke-RestMethod -Uri "$baseUrl/shares/$folderShareId" -Method Delete -WebSession $sessionA | Out-Null
Assert-Condition $true "Alice revoked both shares"

# Bob checks shared-with-me: should be 0
$bSharedAfter = Invoke-RestMethod -Uri "$baseUrl/shared-with-me" -Method Get -WebSession $sessionB
Assert-Condition ($bSharedAfter.files.Count -eq 0 -and $bSharedAfter.folders.Count -eq 0) "Bob's shared-with-me is now empty"

# Bob can no longer access spec_v2.txt
try {
    Invoke-RestMethod -Uri "$baseUrl/files/$specFileId/text-preview" -Method Get -WebSession $sessionB
    Assert-Condition $false "Bob should NOT access spec_v2.txt after revocation"
} catch {
    $code = Get-StatusCode $_.Exception
    Assert-Condition ($code -eq 404) "Bob accessing revoked file returned 404 Not Found"
}

Write-Host "`n=== 9. SEARCH ISOLATION & SHARING ===" -ForegroundColor Cyan
# Alice re-shares spec_v2.txt with Bob as viewer
Invoke-RestMethod -Uri "$baseUrl/shares" -Method Post -WebSession $sessionA -ContentType "application/json" -Body (@{ resourceType = "file"; resourceId = $specFileId; email = $userB_Email; role = "viewer" } | ConvertTo-Json) | Out-Null

# Bob searches for 'spec'
$bSearch = Invoke-RestMethod -Uri "$baseUrl/search?q=spec" -Method Get -WebSession $sessionB
Assert-Condition ($bSearch.files.Count -eq 1 -and $bSearch.files[0].id -eq $specFileId) "Bob finds shared file 'spec_v2.txt' in search"

# Charlie searches for 'spec' -> 0 results
$cSearch = Invoke-RestMethod -Uri "$baseUrl/search?q=spec" -Method Get -WebSession $sessionC
Assert-Condition ($cSearch.files.Count -eq 0 -and $cSearch.folders.Count -eq 0) "Charlie finds 0 results for 'spec'"

Write-Host "`nALL STEP 5 PERMISSION & SHARING BACKEND TESTS PASSED SUCCESSFULLY!" -ForegroundColor Green
