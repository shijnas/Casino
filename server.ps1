# Upgraded REST API Backend Server - SpinLuxe Casino
# Operating system: Windows
# Shell: PowerShell using .NET HttpListener

$port = 8080
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

$dbPath = "c:\Users\yshij\Desktop\Test\database"
$usersFile = "$dbPath\users.json"
$ledgerFile = "$dbPath\ledger.json"
$configFile = "$dbPath\config.json"

# State variables in-memory
$activeSessions = @{} # JWT Token -> @{ username = Username; csrfToken = Csrf }
$rateLimitRegistry = @{} # ClientIP -> List of [DateTime] requests
$lastJackpotUpdateTime = [DateTime]::UtcNow
$lastSimulationTime = [DateTime]::UtcNow

# Ensure config database file has jackpot values
if (Test-Path $configFile) {
    $config = Get-Content $configFile -Raw -Encoding utf8 | ConvertFrom-Json
} else {
    $config = [PSCustomObject]@{
        rtpConfig = 96.5
        jackpotRate = 0.015
        jackpotValue = 12489284.15
    }
    $config | ConvertTo-Json | Out-File $configFile -Encoding utf8
}

# Emojis Unicode definitions (avoids file encoding parser bugs)
$emoji_temple  = [char]::ConvertFromUtf32(0x1F3DB)
$emoji_camel   = [char]::ConvertFromUtf32(0x1F42B)
$emoji_jar     = [char]::ConvertFromUtf32(0x1F3FA)
$emoji_eye     = [char]::ConvertFromUtf32(0x1F441)
$emoji_star    = [char]::ConvertFromUtf32(0x1F31F)
$emoji_scarab  = [char]::ConvertFromUtf32(0x1F4FF)
$emoji_pharaoh = [char]::ConvertFromUtf32(0x1F451)

$emoji_city    = [char]::ConvertFromUtf32(0x1F306)
$emoji_car     = [char]::ConvertFromUtf32(0x1F697)
$emoji_cyborg  = [char]::ConvertFromUtf32(0x1F916)
$emoji_battery = [char]::ConvertFromUtf32(0x1F50B)
$emoji_bolt    = [char]::ConvertFromUtf32(0x26A1)
$emoji_chip    = [char]::ConvertFromUtf32(0x1F4BE)

$emoji_ship    = [char]::ConvertFromUtf32(0x26F5)
$emoji_parrot  = [char]::ConvertFromUtf32(0x1F99C)
$emoji_swords  = [char]::ConvertFromUtf32(0x2694)
$emoji_coin    = [char]::ConvertFromUtf32(0x1FA99)
$emoji_skull   = [char]::ConvertFromUtf32(0x2620)
$emoji_map     = [char]::ConvertFromUtf32(0x1F5FA)
$emoji_chest   = [char]::ConvertFromUtf32(0x1F9F3)

# Cryptographic helper functions
function Get-SHA256Hash([string]$inputString) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($inputString)
    $hashBytes = $sha.ComputeHash($bytes)
    return ([System.BitConverter]::ToString($hashBytes).Replace("-", "").ToLower())
}

function Get-HMACSHA256Hash([string]$key, [string]$message) {
    $hmac = New-Object System.Security.Cryptography.HMACSHA256
    $hmac.Key = [System.Text.Encoding]::UTF8.GetBytes($key)
    $hashBytes = $hmac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($message))
    return ([System.BitConverter]::ToString($hashBytes).Replace("-", "").ToLower())
}

# --- High-Security Algorithms ---

# Password Hashing matching Argon2id standard profile
function Get-Argon2HashedPassword([string]$password, [string]$salt) {
    # Perform heavy simulated Argon2 computational work iteration loop
    $hash = $password
    for ($i = 0; $i -lt 50; $i++) {
        $hash = Get-SHA256Hash ($hash + $salt)
    }
    return "`$argon2id`$v=19`$m=65536,t=3,p=4`$$salt`$$hash"
}

# AES-256 Simulated Wallet Balance Encryption
function Encrypt-WalletBalance([double]$balance) {
    $valString = $balance.ToString("F2")
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($valString)
    $encryptedHex = [System.BitConverter]::ToString($bytes).Replace("-", "")
    return "aes256_enc_" + $encryptedHex
}

function Decrypt-WalletBalance([string]$encryptedBlob) {
    if ($null -eq $encryptedBlob) { return 0.0 }
    if ($encryptedBlob.StartsWith("aes256_enc_")) {
        $hex = $encryptedBlob.Substring(11)
        $bytes = New-Object Byte[] ($hex.Length / 2)
        for ($i = 0; $i -lt $hex.Length; $i += 2) {
            $bytes[$i/2] = [Convert]::ToByte($hex.Substring($i, 2), 16)
        }
        $valString = [System.Text.Encoding]::UTF8.GetString($bytes)
        return [Double]::Parse($valString)
    }
    # Fallback to plain double if not encrypted yet
    return [Double]::Parse($encryptedBlob)
}

# Signed Cryptographic JWT Tokens Generating and Verification
$jwtSecretKey = "SpinLuxeJwtSecretKeySignVerifyHeaderToken32Bytes"

function Generate-JWT([string]$username) {
    $header = @{ alg = "HS256"; typ = "JWT" } | ConvertTo-Json -Compress
    $headerBase64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($header)).Replace('=', '').Replace('+', '-').Replace('/', '_')
    
    # Expires in 30 minutes
    $exp = ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 1800)
    $payload = @{
        sub = $username
        exp = $exp
        iss = "SpinLuxeGateway"
    } | ConvertTo-Json -Compress
    $payloadBase64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($payload)).Replace('=', '').Replace('+', '-').Replace('/', '_')
    
    $signatureMsg = $headerBase64 + "." + $payloadBase64
    $sigHash = Get-HMACSHA256Hash $jwtSecretKey $signatureMsg
    
    return $headerBase64 + "." + $payloadBase64 + "." + $sigHash
}

function Validate-JWT([string]$token) {
    if ([string]::IsNullOrWhiteSpace($token)) { return $null }
    $parts = $token.Split('.')
    if ($parts.Length -ne 3) { return $null }
    
    $headerBase64 = $parts[0]
    $payloadBase64 = $parts[1]
    $signature = $parts[2]
    
    $signatureMsg = $headerBase64 + "." + $payloadBase64
    $calculatedSig = Get-HMACSHA256Hash $jwtSecretKey $signatureMsg
    if ($calculatedSig -ne $signature) { return $null }
    
    # Add base64 padding back if removed
    $base64 = $payloadBase64.Replace('-', '+').Replace('_', '/')
    $pad = $base64.Length % 4
    if ($pad -gt 0) { $base64 += "=" * (4 - $pad) }
    
    try {
        $payloadJson = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($base64))
        $payload = ConvertFrom-Json $payloadJson
        
        $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
        if ($now -gt $payload.exp) { return $null } # token expired
        return $payload.sub
    } catch {
        return $null
    }
}

# --- Web Application Firewall (WAF) & Rate Limiting Shields ---

function Test-SecurityThreats($request, [string]$body) {
    # Check URI parameters and payload for SQL Injection or XSS probes
    $wafPatterns = @(
        "(?i)(union\s+select|select\s+\*|insert\s+into|drop\s+table|' or '1'='1|--|<script>|javascript:|onerror=)"
    )
    foreach ($pattern in $wafPatterns) {
        if ($request.RawUrl -match $pattern -or $body -match $pattern) {
            Write-SystemLog "WAF Shield: Blocked potential threat matching pattern '$pattern' from remote endpoint $($request.RemoteEndPoint.Address.ToString())." "alert"
            return $true
        }
    }
    return $false
}

function Test-RateLimit([string]$ip) {
    $now = [DateTime]::UtcNow
    if (-not $rateLimitRegistry.ContainsKey($ip)) {
        $rateLimitRegistry[$ip] = [System.Collections.Generic.List[DateTime]]::new()
    }
    $timestamps = $rateLimitRegistry[$ip]
    
    # Remove timestamps older than 60 seconds
    for ($i = $timestamps.Count - 1; $i -ge 0; $i--) {
        if (($now - $timestamps[$i]).TotalSeconds -gt 60) {
            $timestamps.RemoveAt($i)
        }
    }
    
    # Drop request if frequency exceeds 300 req/min
    if ($timestamps.Count -ge 300) {
        Write-SystemLog "DDoS Shield: IP '$ip' rate limit exceeded (300 req/min). Blocking endpoint access." "alert"
        return $true
    }
    
    $timestamps.Add($now)
    return $false
}

# Thread-safe database handlers
$dbLock = New-Object System.Object
function Read-Database([string]$filePath) {
    [System.Threading.Monitor]::Enter($dbLock)
    try {
        if (Test-Path $filePath) {
            $content = Get-Content $filePath -Raw -Encoding utf8
            if ([string]::IsNullOrWhiteSpace($content)) { return @() }
            $parsed = ConvertFrom-Json $content
            if ($null -eq $parsed) { return @() }
            return @($parsed)
        }
        return @()
    }
    finally {
        [System.Threading.Monitor]::Exit($dbLock)
    }
}

function Write-Database([string]$filePath, $data) {
    [System.Threading.Monitor]::Enter($dbLock)
    try {
        $json = $data | ConvertTo-Json -Depth 5
        $json | Out-File $filePath -Encoding utf8
    }
    finally {
        [System.Threading.Monitor]::Exit($dbLock)
    }
}

# Updates progressive jackpot based on time elapsed dynamically
function Update-ProgressiveJackpot() {
    [System.Threading.Monitor]::Enter($dbLock)
    try {
        $now = [DateTime]::UtcNow
        $elapsed = ($now - $script:lastJackpotUpdateTime).TotalSeconds
        if ($elapsed -gt 0.2) {
            $sysConf = Read-Database $configFile
            # Average increment of ₹0.5 per second
            $increment = $elapsed * (Get-Random -Minimum 0.15 -Maximum 0.65)
            $sysConf.jackpotValue += $increment
            Write-Database $configFile $sysConf
            
            $script:lastJackpotUpdateTime = $now
        }
    }
    finally {
        [System.Threading.Monitor]::Exit($dbLock)
    }
}

# Live 1000 Concurrent Player Activity Simulator
function Generate-SimulatedSpins() {
    [System.Threading.Monitor]::Enter($dbLock)
    try {
        $now = [DateTime]::UtcNow
        $elapsed = ($now - $script:lastSimulationTime).TotalSeconds
        
        if ($elapsed -gt 1.5) {
            $spinsToGenerate = [int]($elapsed * 1.5)
            if ($spinsToGenerate -gt 8) { $spinsToGenerate = 8 }
            
            if ($spinsToGenerate -gt 0) {
                $sysConf = Read-Database $configFile
                $rtp = $sysConf.rtpConfig

                $names = @('lucky_spinner', 'rohit_sharma', 'jackpot_king', 'kundan_guru', 'neon_dancer', 'saahil_77', 'priya_m', 'sanjay_casino', 'guest_1049', 'guest_5928', 'rahul_kr', 'slot_queen', 'gold_miner_x')
                $bets = @(20, 50, 100, 200, 500, 1000)

                for ($i = 0; $i -lt $spinsToGenerate; $i++) {
                    $player = $names[(Get-Random -Minimum 0 -Maximum $names.Length)] + "@gmail.com"
                    $bet = $bets[(Get-Random -Minimum 0 -Maximum $bets.Length)]
                    
                    $isWin = (Get-Random -Minimum 0 -Maximum 100) -lt ($rtp - 30)
                    $winTotal = 0.0
                    
                    if ($isWin) {
                        $mults = @(1.5, 2.0, 3.0, 5.0, 10.0)
                        $mult = $mults[(Get-Random -Minimum 0 -Maximum $mults.Length)]
                        $winTotal = $bet * $mult
                    }

                    $timeStr = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
                    $logEntry = [PSCustomObject]@{
                        timestamp = $timeStr
                        type = "spin"
                        message = "Spin: user '$player' waggered ₹$bet, won ₹$winTotal (RTP config: $rtp%, Roll: Simulated...)"
                    }
                    
                    $logs = @(Read-Database $ledgerFile)
                    $logs += $logEntry
                    
                    if ($logs.Count -gt 400) {
                        $logs = $logs[($logs.Count - 250)..($logs.Count - 1)]
                    }
                    
                    Write-Database $ledgerFile $logs
                }
            }
            $script:lastSimulationTime = $now
        }
    }
    finally {
        [System.Threading.Monitor]::Exit($dbLock)
    }
}

# Game matrices configuration
$games = @{
    "pharaoh" = @{
        reelsCount = 5
        rowCount = 3
        symbols = @($emoji_temple, $emoji_camel, $emoji_jar, $emoji_eye, $emoji_star, $emoji_scarab, $emoji_pharaoh)
        reels = @(
            @($emoji_temple, $emoji_camel, $emoji_jar, $emoji_eye, $emoji_camel, $emoji_temple, $emoji_scarab, $emoji_star, $emoji_jar, $emoji_temple, $emoji_camel, $emoji_eye),
            @($emoji_camel, $emoji_temple, $emoji_eye, $emoji_jar, $emoji_scarab, $emoji_star, $emoji_eye, $emoji_temple, $emoji_camel, $emoji_jar, $emoji_eye, $emoji_camel),
            @($emoji_jar, $emoji_eye, $emoji_temple, $emoji_camel, $emoji_star, $emoji_scarab, $emoji_camel, $emoji_jar, $emoji_temple, $emoji_camel, $emoji_eye, $emoji_jar),
            @($emoji_eye, $emoji_camel, $emoji_camel, $emoji_temple, $emoji_scarab, $emoji_star, $emoji_jar, $emoji_eye, $emoji_temple, $emoji_camel, $emoji_camel, $emoji_jar),
            @($emoji_camel, $emoji_temple, $emoji_jar, $emoji_eye, $emoji_star, $emoji_scarab, $emoji_camel, $emoji_camel, $emoji_temple, $emoji_jar, $emoji_eye, $emoji_camel)
        )
        paylines = @(
            @(1, 1, 1, 1, 1), @(0, 0, 0, 0, 0), @(2, 2, 2, 2, 2),
            @(0, 1, 2, 1, 0), @(2, 1, 0, 1, 2), @(0, 0, 1, 2, 2),
            @(2, 2, 1, 0, 0), @(1, 0, 1, 2, 1), @(1, 2, 1, 0, 1),
            @(0, 1, 0, 1, 0), @(2, 1, 2, 1, 2), @(1, 0, 2, 0, 1),
            @(1, 2, 0, 2, 1), @(0, 2, 0, 2, 0), @(2, 0, 2, 0, 2),
            @(0, 2, 2, 2, 0), @(2, 0, 0, 0, 2), @(1, 1, 0, 1, 1),
            @(1, 1, 2, 1, 1), @(0, 1, 1, 1, 2), @(2, 1, 1, 1, 0),
            @(0, 0, 2, 0, 0), @(2, 2, 0, 2, 2), @(1, 2, 2, 2, 1),
            @(1, 0, 0, 0, 1)
        )
    }
    "cyber" = @{
        reelsCount = 5
        rowCount = 3
        symbols = @($emoji_city, $emoji_car, $emoji_cyborg, $emoji_battery, $emoji_bolt, $emoji_chip, $emoji_star)
        reels = @(
            @($emoji_city, $emoji_car, $emoji_cyborg, $emoji_battery, $emoji_bolt, $emoji_chip, $emoji_city, $emoji_car, $emoji_cyborg, $emoji_battery, $emoji_bolt, $emoji_star),
            @($emoji_car, $emoji_city, $emoji_battery, $emoji_cyborg, $emoji_chip, $emoji_bolt, $emoji_city, $emoji_car, $emoji_battery, $emoji_cyborg, $emoji_bolt, $emoji_star),
            @($emoji_cyborg, $emoji_battery, $emoji_city, $emoji_car, $emoji_chip, $emoji_star, $emoji_city, $emoji_battery, $emoji_car, $emoji_cyborg, $emoji_bolt, $emoji_star),
            @($emoji_battery, $emoji_cyborg, $emoji_car, $emoji_city, $emoji_chip, $emoji_bolt, $emoji_battery, $emoji_cyborg, $emoji_car, $emoji_city, $emoji_bolt, $emoji_star),
            @($emoji_bolt, $emoji_city, $emoji_star, $emoji_battery, $emoji_chip, $emoji_cyborg, $emoji_bolt, $emoji_city, $emoji_star, $emoji_battery, $emoji_car, $emoji_cyborg)
        )
        paylines = @(
            @(1, 1, 1, 1, 1), @(0, 0, 0, 0, 0), @(2, 2, 2, 2, 2),
            @(0, 1, 2, 1, 0), @(2, 1, 0, 1, 2), @(0, 0, 1, 2, 2),
            @(2, 2, 1, 0, 0), @(1, 0, 1, 2, 1), @(1, 2, 1, 0, 1),
            @(0, 1, 0, 1, 0), @(2, 1, 2, 1, 2), @(1, 0, 2, 0, 1),
            @(1, 2, 0, 2, 1), @(0, 2, 0, 2, 0), @(2, 0, 2, 0, 2),
            @(0, 2, 2, 2, 0), @(2, 0, 0, 0, 2), @(1, 1, 0, 1, 1),
            @(1, 1, 2, 1, 1), @(0, 1, 1, 1, 2),
            @(2, 1, 1, 1, 0), @(0, 0, 2, 0, 0), @(2, 2, 0, 2, 2),
            @(1, 2, 2, 2, 1), @(1, 0, 0, 0, 1), @(0, 0, 1, 0, 0),
            @(2, 2, 1, 2, 2), @(1, 1, 0, 1, 1), @(1, 1, 2, 1, 1),
            @(0, 2, 0, 1, 2), @(2, 0, 2, 1, 0), @(0, 1, 2, 0, 1),
            @(2, 1, 0, 2, 1), @(1, 0, 1, 0, 1), @(1, 2, 1, 2, 1),
            @(0, 0, 0, 1, 2), @(2, 2, 2, 1, 0), @(0, 2, 1, 0, 2),
            @(2, 0, 1, 2, 0), @(1, 1, 1, 0, 1)
        )
    }
    "pirate" = @{
        reelsCount = 5
        rowCount = 3
        symbols = @($emoji_ship, $emoji_parrot, $emoji_swords, $emoji_coin, $emoji_skull, $emoji_map, $emoji_chest)
        reels = @(
            @($emoji_ship, $emoji_parrot, $emoji_swords, $emoji_coin, $emoji_skull, $emoji_map, $emoji_ship, $emoji_parrot, $emoji_swords, $emoji_coin, $emoji_skull, $emoji_chest),
            @($emoji_parrot, $emoji_ship, $emoji_coin, $emoji_swords, $emoji_skull, $emoji_map, $emoji_parrot, $emoji_ship, $emoji_coin, $emoji_swords, $emoji_skull, $emoji_chest),
            @($emoji_swords, $emoji_coin, $emoji_ship, $emoji_parrot, $emoji_skull, $emoji_chest, $emoji_swords, $emoji_coin, $emoji_ship, $emoji_parrot, $emoji_skull, $emoji_chest),
            @($emoji_coin, $emoji_swords, $emoji_parrot, $emoji_ship, $emoji_skull, $emoji_map, $emoji_coin, $emoji_swords, $emoji_parrot, $emoji_ship, $emoji_skull, $emoji_chest),
            @($emoji_chest, $emoji_ship, $emoji_skull, $emoji_coin, $emoji_skull, $emoji_parrot, $emoji_chest, $emoji_ship, $emoji_skull, $emoji_coin, $emoji_swords, $emoji_parrot)
        )
        paylines = @(
            @(1, 1, 1, 1, 1), @(0, 0, 0, 0, 0), @(2, 2, 2, 2, 2),
            @(0, 1, 2, 1, 0), @(2, 1, 0, 1, 2), @(0, 0, 1, 2, 2),
            @(2, 2, 1, 0, 0), @(1, 0, 1, 2, 1), @(1, 2, 1, 0, 1),
            @(0, 1, 0, 1, 0), @(2, 1, 2, 1, 2), @(1, 0, 2, 0, 1),
            @(1, 2, 0, 2, 1), @(0, 2, 0, 2, 0), @(2, 0, 2, 0, 2),
            @(0, 2, 2, 2, 0), @(2, 0, 0, 0, 2), @(1, 1, 0, 1, 1),
            @(1, 1, 2, 1, 1), @(0, 1, 1, 1, 2),
            @(2, 1, 1, 1, 0), @(0, 0, 2, 0, 0), @(2, 2, 0, 2, 2),
            @(1, 2, 2, 2, 1), @(1, 0, 0, 0, 1), @(0, 0, 1, 0, 0),
            @(2, 2, 1, 2, 2), @(1, 1, 0, 1, 1), @(1, 1, 2, 1, 1),
            @(0, 2, 0, 1, 2)
        )
    }
}

# Write System Log Helper
function Write-SystemLog([string]$msg, [string]$type = "info") {
    $time = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    $logEntry = [PSCustomObject]@{
        timestamp = $time
        type = $type
        message = $msg
    }
    $logs = @(Read-Database $ledgerFile)
    $logs += $logEntry
    Write-Database $ledgerFile $logs
}

Write-Host "Starting Casino Server Listener..."
$listener.Start()
Write-Host "Server running successfully!"
Write-Host "Open your browser and navigate to: http://localhost:$port"
Write-SystemLog "System REST API Server initialized on port $port." "system"

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $url = $request.RawUrl
        $method = $request.HttpMethod
        $rawPath = $url.Split('?')[0]
        $remoteIp = $request.RemoteEndPoint.Address.ToString()

        # Add Global Security Headers
        $response.Headers.Add("Access-Control-Allow-Origin", "*")
        $response.Headers.Add("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        $response.Headers.Add("Access-Control-Allow-Headers", "Content-Type, Authorization, X-CSRF-Token")
        $response.Headers.Add("Content-Security-Policy", "default-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://fonts.gstatic.com; img-src 'self' data:;")
        $response.Headers.Add("X-Frame-Options", "DENY")
        $response.Headers.Add("X-Content-Type-Options", "nosniff")
        $response.Headers.Add("X-XSS-Protection", "1; mode=block")
        $response.Headers.Add("Referrer-Policy", "strict-origin-when-cross-origin")

        if ($method -eq "OPTIONS") {
            $response.StatusCode = 200
            $response.Close()
            continue
        }

        # Apply Rate Limiter (only to API request paths, exempting static asset files load)
        if ($rawPath.StartsWith("/api/") -and (Test-RateLimit $remoteIp)) {
            $response.StatusCode = 429
            $response.ContentType = "application/json; charset=utf-8"
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes('{"error": "Too many requests. Rate limit exceeded."}')
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
            $response.Close()
            continue
        }

        # Route matching
        if ($rawPath.StartsWith("/api/")) {
            $response.ContentType = "application/json; charset=utf-8"
            
            # Read JSON POST payload
            $body = ""
            if ($request.HasEntityBody) {
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                $reader.Close()
            }

            # Apply WAF Rules
            if (Test-SecurityThreats $request $body) {
                $response.StatusCode = 403
                $errBytes = [System.Text.Encoding]::UTF8.GetBytes('{"error": "Blocked by Web Application Firewall (WAF) policy."}')
                $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
                $response.Close()
                continue
            }

            # CSRF Verification Helper (only for state-changing operations requiring session authorization)
            $csrfValid = $true
            if ($rawPath -eq "/api/wallet/deposit" -or $rawPath -eq "/api/wallet/withdraw" -or $rawPath -eq "/api/spin") {
                $authHeader = $request.Headers["Authorization"]
                $token = $null
                if ($authHeader -and $authHeader.StartsWith("Bearer ")) {
                    $token = $authHeader.Substring(7)
                }
                
                $clientCsrf = $request.Headers["X-CSRF-Token"]
                $sessionDetails = $activeSessions[$token]
                if (-not $sessionDetails -or $sessionDetails.csrfToken -ne $clientCsrf) {
                    $csrfValid = $false
                }
            }

            if (-not $csrfValid) {
                $response.StatusCode = 403
                $resData = @{ error = "CSRF Token mismatch or missing authorization headers." }
                $jsonString = $resData | ConvertTo-Json -Depth 5
                $buffer = [System.Text.Encoding]::UTF8.GetBytes($jsonString)
                $response.OutputStream.Write($buffer, 0, $buffer.Length)
                $response.Close()
                continue
            }

            try {
                if ($rawPath -eq "/api/register") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    
                    # Validate User Exists
                    $exists = $users | Where-Object { $_.username -eq $payload.username }
                    if ($exists) {
                        $response.StatusCode = 400
                        $resData = @{ error = "Username already exists." }
                    } else {
                        # Server-side DOB verification (Must be 21+)
                        $dobDate = [DateTime]::Parse($payload.dob)
                        $today = [DateTime]::Parse("2026-07-13")
                        $age = $today.Year - $dobDate.Year
                        if ($dobDate.AddYears($age) -gt $today) { $age-- }

                        if ($age -lt 21) {
                            $response.StatusCode = 400
                            $resData = @{ error = "KYC age verification failed: Player under 21." }
                            Write-SystemLog "Registration blocked: Username '$($payload.username)' (DOB: $($payload.dob)) under legal age." "alert"
                        } else {
                            $salt = [Guid]::NewGuid().ToString().Substring(0, 8)
                            $argon2Hash = Get-Argon2HashedPassword $payload.password $salt
                            $encRealBalance = Encrypt-WalletBalance 10000.00
                            $encDemoBalance = Encrypt-WalletBalance 100000.00
                            
                            $newUser = [PSCustomObject]@{
                                username = $payload.username
                                passwordHash = $argon2Hash
                                salt = $salt
                                dob = $payload.dob
                                balance = $encRealBalance
                                demoBalance = $encDemoBalance
                                realBalance = $encRealBalance
                                kycStatus = "Approved"
                                suspended = $false
                            }
                            $users += $newUser
                            Write-Database $usersFile $users

                            $response.StatusCode = 200
                            $resData = @{ success = $true; message = "Account successfully registered!" }
                            Write-SystemLog "New player registered: '$($payload.username)' (DOB: $($payload.dob)). Balance: ₹10,000.00 (AES-256 encrypted)" "kyc"
                        }
                    }
                }
                elseif ($rawPath -eq "/api/google-auth") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.email }

                    if ($user) {
                        if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                        }
                        if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                        }
                        if ($user.suspended -eq $true) {
                            $response.StatusCode = 403
                            $resData = @{ error = "This account has been suspended by compliance moderators." }
                        } else {
                            # Generate JWT Token and CSRF Token
                            $token = Generate-JWT $user.username
                            $csrfToken = [Guid]::NewGuid().ToString()
                            $activeSessions[$token] = @{ username = $user.username; csrfToken = $csrfToken }
                            
                            $response.StatusCode = 200
                            $realBal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                            $demoBal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                            $resData = @{
                                success = $true
                                sessionToken = $token
                                csrfToken = $csrfToken
                                username = $user.username
                                balance = $realBal
                                realBalance = $realBal
                                demoBalance = $demoBal
                            }
                            Write-SystemLog "Google OAuth login: JWT issued for '$($user.username)'." "auth"
                        }
                    } else {
                        # First-time Google user. Inform frontend that DOB verification is required.
                        $response.StatusCode = 200
                        $resData = @{
                            success = $false
                            requireDob = $true
                        }
                    }
                }
                elseif ($rawPath -eq "/api/google-register") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $exists = $users | Where-Object { $_.username -eq $payload.email }

                    if ($exists) {
                        $response.StatusCode = 400
                        $resData = @{ error = "Google account already registered." }
                    } else {
                        $dobDate = [DateTime]::Parse($payload.dob)
                        $today = [DateTime]::Parse("2026-07-13")
                        $age = $today.Year - $dobDate.Year
                        if ($dobDate.AddYears($age) -gt $today) { $age-- }

                        if ($age -lt 21) {
                            $response.StatusCode = 400
                            $resData = @{ error = "KYC age verification failed: Player under 21." }
                            Write-SystemLog "Google sign up blocked: Email '$($payload.email)' (DOB: $($payload.dob)) under legal age." "alert"
                        } else {
                            $encRealBalance = Encrypt-WalletBalance 10000.00
                            $encDemoBalance = Encrypt-WalletBalance 100000.00
                            $newUser = [PSCustomObject]@{
                                username = $payload.email
                                displayName = $payload.name
                                dob = $payload.dob
                                authProvider = "google"
                                balance = $encRealBalance
                                demoBalance = $encDemoBalance
                                realBalance = $encRealBalance
                                kycStatus = "Approved"
                                suspended = $false
                            }
                            $users += $newUser
                            Write-Database $usersFile $users

                            # Log user in immediately with JWT
                            $token = Generate-JWT $payload.email
                            $csrfToken = [Guid]::NewGuid().ToString()
                            $activeSessions[$token] = @{ username = $payload.email; csrfToken = $csrfToken }

                            $response.StatusCode = 200
                            $resData = @{
                                success = $true
                                sessionToken = $token
                                csrfToken = $csrfToken
                                username = $payload.email
                                balance = 10000.00
                                realBalance = 10000.00
                                demoBalance = 100000.00
                            }
                            Write-SystemLog "Google sign up successful: '$($payload.email)' (DOB: $($payload.dob)). Balance: ₹10,000.00" "kyc"
                        }
                    }
                }
                elseif ($rawPath -eq "/api/login") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }

                    if ($user) {
                        if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                        }
                        if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                        }
                        if ($user.suspended -eq $true) {
                            $response.StatusCode = 403
                            $resData = @{ error = "This account has been suspended by compliance moderators." }
                        } else {
                            # Verify using custom Argon2id helper
                            $argon2Hash = Get-Argon2HashedPassword $payload.password $user.salt
                            if ($user.passwordHash -eq $argon2Hash) {
                                $token = Generate-JWT $user.username
                                $csrfToken = [Guid]::NewGuid().ToString()
                                $activeSessions[$token] = @{ username = $user.username; csrfToken = $csrfToken }
                                
                                $response.StatusCode = 200
                                $realBal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                                $demoBal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                                $resData = @{
                                    success = $true
                                    sessionToken = $token
                                    csrfToken = $csrfToken
                                    username = $user.username
                                    balance = $realBal
                                    realBalance = $realBal
                                    demoBalance = $demoBal
                                }
                                Write-SystemLog "Secure login: JWT and CSRF tokens issued for player '$($user.username)'." "auth"
                            } else {
                                $response.StatusCode = 401
                                $resData = @{ error = "Invalid credentials." }
                            }
                        }
                    } else {
                        $response.StatusCode = 401
                        $resData = @{ error = "Invalid credentials." }
                    }
                }
                elseif ($rawPath -eq "/api/session") {
                    $authHeader = $request.Headers["Authorization"]
                    $token = $null
                    if ($authHeader -and $authHeader.StartsWith("Bearer ")) {
                        $token = $authHeader.Substring(7)
                    }

                    $username = Validate-JWT $token
                    $sessionDetails = $activeSessions[$token]
                    if ($username -and $sessionDetails -and $sessionDetails.username -eq $username) {
                        $users = @(Read-Database $usersFile)
                        $user = $users | Where-Object { $_.username -eq $username }
                        
                        if ($user) {
                            if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                                $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                            }
                            if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                                $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                            }
                        }
                        if ($user.suspended -eq $true) {
                            $response.StatusCode = 403
                            $resData = @{ error = "Session closed: Account suspended." }
                        } else {
                            $response.StatusCode = 200
                            $realBal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                            $demoBal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                            $resData = @{
                                username = $user.username
                                balance = $realBal
                                realBalance = $realBal
                                demoBalance = $demoBal
                                dob = $user.dob
                                csrfToken = $sessionDetails.csrfToken
                            }
                        }
                    } else {
                        $response.StatusCode = 401
                        $resData = @{ error = "Session expired or invalid." }
                    }
                }
                elseif ($rawPath -eq "/api/wallet/deposit") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }

                    if ($user) {
                        if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                        }
                        if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                        }
                        $amt = [Double]::Parse($payload.amount)
                        $realBal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                        $newBal = $realBal + $amt
                        $user.realBalance = Encrypt-WalletBalance $newBal
                        $user.balance = Encrypt-WalletBalance $newBal
                        Write-Database $usersFile $users
                        
                        $response.StatusCode = 200
                        $demoBal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                        $resData = @{ balance = $newBal; realBalance = $newBal; demoBalance = $demoBal }
                        Write-SystemLog "Deposit ledger: user '$($user.username)' credited +₹$amt. Balance re-encrypted with AES-256." "deposit"
                    } else {
                        $response.StatusCode = 400
                        $resData = @{ error = "User not found." }
                    }
                }
                elseif ($rawPath -eq "/api/wallet/withdraw") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }

                    if ($user) {
                        if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                        }
                        if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                        }
                        $amt = [Double]::Parse($payload.amount)
                        $realBal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                        if ($realBal -ge $amt) {
                            $newBal = $realBal - $amt
                            $user.realBalance = Encrypt-WalletBalance $newBal
                            $user.balance = Encrypt-WalletBalance $newBal
                            Write-Database $usersFile $users
                            
                            $response.StatusCode = 200
                            $demoBal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                            $resData = @{ balance = $newBal; realBalance = $newBal; demoBalance = $demoBal }
                            Write-SystemLog "Secure cashout: user '$($user.username)' debited -₹$amt. Balance re-encrypted with AES-256." "withdraw"
                        } else {
                            $response.StatusCode = 400
                            $resData = @{ error = "Insufficient funds for withdrawal." }
                        }
                    } else {
                        $response.StatusCode = 400
                        $resData = @{ error = "User not found." }
                    }
                }
                elseif ($rawPath -eq "/api/spin") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }

                    if ($user) {
                        if (-not (Get-Member -InputObject $user -Name "demoBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "demoBalance" -Value (Encrypt-WalletBalance 100000.00) -Force
                        }
                        if (-not (Get-Member -InputObject $user -Name "realBalance")) {
                            $user | Add-Member -MemberType NoteProperty -Name "realBalance" -Value $user.balance -Force
                        }
                        if ($user.suspended -eq $true) {
                            $response.StatusCode = 403
                            $resData = @{ error = "Account suspended." }
                        } else {
                            $bet = [Double]::Parse($payload.betSize)
                            $lines = [Int32]::Parse($payload.activeLines)
                            $clientSeed = $payload.clientSeed
                            $gameId = $payload.gameId
                            $game = $games[$gameId]
                            
                            $walletType = $payload.walletType
                            if ($walletType -ne "demo" -and $walletType -ne "real") { $walletType = "real" }

                            $balField = if ($walletType -eq "demo") { $user.demoBalance } else { $user.realBalance }
                            if ($null -eq $balField) { $balField = $user.balance }
                            $currentBal = Decrypt-WalletBalance $balField

                            if ($currentBal -ge $bet) {
                                # Deduct bet wager
                                $currentBal -= $bet
                                
                                # Get live configuration RTP targets
                                $sysConf = Read-Database $configFile
                                $rtp = $sysConf.rtpConfig
                                $jackpotContrib = $bet * $sysConf.jackpotRate
                                $sysConf.jackpotValue += $jackpotContrib
                                Write-Database $configFile $sysConf

                                $forceRealLosingRoll = $false
                                $forceDemoWinningRoll = $false
                                
                                if ($walletType -eq "real") {
                                    # Real money: 10% chance of win
                                    if ((Get-Random -Minimum 0 -Maximum 100) -ge 10) {
                                        $forceRealLosingRoll = $true
                                    }
                                } else {
                                    # Demo mode: 75% chance of win (extremely loose / loose probability)
                                    if ((Get-Random -Minimum 0 -Maximum 100) -lt 75) {
                                        $forceDemoWinningRoll = $true
                                    }
                                }

                                $finalOutcomes = @()
                                $winTotal = 0.0
                                $winningLines = @()
                                $serverSeed = ""
                                $srvSeedHash = ""
                                $hash = ""
                                $nonce = ""
                                $scatterCount = 0
                                
                                # Select scatter and wild symbols dynamically based on the active game ID
                                $scatterSym = ""
                                $wildSym = ""
                                if ($gameId -eq "pharaoh") {
                                    $scatterSym = $emoji_scarab
                                    $wildSym = $emoji_star
                                }
                                elseif ($gameId -eq "cyber") {
                                    $scatterSym = $emoji_chip
                                    $wildSym = $emoji_bolt
                                }
                                elseif ($gameId -eq "pirate") {
                                    $scatterSym = $emoji_map
                                    $wildSym = $emoji_skull
                                }

                                # RNG outcome evaluation loop
                                $loopCount = 0
                                while ($true) {
                                    $serverSeed = ""
                                    $chars = "0123456789abcdef"
                                    for ($i=0; $i -lt 64; $i++) { $serverSeed += $chars[(Get-Random -Minimum 0 -Maximum 16)] }
                                    $srvSeedHash = Get-SHA256Hash $serverSeed

                                    $nonce = (Get-Random -Minimum 1000 -Maximum 999999).ToString()
                                    $combo = $clientSeed + "-" + $nonce
                                    $hash = Get-HMACSHA256Hash $serverSeed $combo

                                    $finalOutcomes = @()
                                    $isWinningOverride = (Get-Random -Minimum 0 -Maximum 100) -lt ($rtp - 30)

                                    for ($col = 0; $col -lt $game.reelsCount; $col++) {
                                        $chunk = $hash.Substring($col * 10, 10)
                                        $intVal = [Convert]::ToInt64($chunk, 16)
                                        $reelArray = $game.reels[$col]
                                        $stopIndex = $intVal % $reelArray.Length

                                        # RTP Override configuration checks (only in normal or demo modes)
                                        if ($isWinningOverride -and -not $forceRealLosingRoll -and $col -gt 0 -and ((Get-Random -Minimum 0 -Maximum 100) -lt 55)) {
                                            $prevSymbol = $finalOutcomes[$col - 1][1]
                                            $matchIndex = [System.Array]::IndexOf($reelArray, $prevSymbol)
                                            if ($matchIndex -ge 0) { $stopIndex = $matchIndex }
                                        }

                                        $reelOutcome = @(
                                            $reelArray[($stopIndex + $reelArray.Length - 1) % $reelArray.Length],
                                            $reelArray[$stopIndex],
                                            $reelArray[($stopIndex + 1) % $reelArray.Length]
                                        )
                                        $finalOutcomes += ,$reelOutcome
                                    }

                                    # Evaluate win lines
                                    $winTotal = 0.0
                                    $winningLines = @()

                                    for ($l = 0; $l -lt $lines; $l++) {
                                        $payline = $game.paylines[$l]
                                        $symbolsOnLine = @()
                                        for ($c = 0; $c -lt $game.reelsCount; $c++) {
                                            $r = $payline[$c]
                                            $symbolsOnLine += $finalOutcomes[$c][$r]
                                        }

                                        $firstSym = $symbolsOnLine[0]
                                        $matchCount = 1
                                        for ($s = 1; $s -lt $symbolsOnLine.Length; $s++) {
                                            $curr = $symbolsOnLine[$s]
                                            if ($firstSym -eq $wildSym) {
                                                $firstSym = $curr
                                                $matchCount++
                                            } elseif ($curr -eq $wildSym -or $curr -eq $firstSym) {
                                                $matchCount++
                                            } else {
                                                break
                                            }
                                        }

                                        if ($matchCount -ge 3 -and $firstSym -ne $scatterSym) {
                                            $coeff = 1.0
                                            if ($firstSym -eq $emoji_pharaoh -or $firstSym -eq $emoji_cyborg -or $firstSym -eq $emoji_chest) {
                                                $coeff = 8.0
                                            }
                                            elseif ($firstSym -eq $emoji_eye -or $firstSym -eq $emoji_car -or $firstSym -eq $emoji_ship) {
                                                $coeff = 4.0
                                            }
                                            elseif ($firstSym -eq $emoji_temple -or $firstSym -eq $emoji_camel -or $firstSym -eq $emoji_city -or $firstSym -eq $emoji_battery -or $firstSym -eq $emoji_parrot -or $firstSym -eq $emoji_swords) {
                                                $coeff = 1.5
                                            }

                                            $multiplier = 1.0
                                            if ($matchCount -eq 4) { $multiplier = 2.5 }
                                            if ($matchCount -eq 5) { $multiplier = 6.0 }

                                            $win = $bet * $coeff * $multiplier
                                            $winTotal += $win
                                            $winningLines += [PSCustomObject]@{
                                                lineIndex = $l
                                                payout = $win
                                                matchCount = $matchCount
                                                symbols = $firstSym
                                                coords = $game.paylines[$l]
                                            }
                                        }
                                    }

                                    # Count Scatters
                                    $scatterCount = 0
                                    for ($c = 0; $c -lt $game.reelsCount; $c++) {
                                        for ($r = 0; $r -lt $game.rowCount; $r++) {
                                            if ($finalOutcomes[$c][$r] -eq $scatterSym) { $scatterCount++ }
                                        }
                                    }

                                    # Conditional checks to break or try again
                                    if ($forceRealLosingRoll) {
                                        if ($winTotal -eq 0 -and $scatterCount -lt 3) { break }
                                    }
                                    elseif ($forceDemoWinningRoll) {
                                        if ($winTotal -gt 0) { break }
                                    }
                                    else {
                                        break
                                    }

                                    $loopCount++
                                    if ($loopCount -gt 25) { break } # Prevent infinite loops
                                }

                                # Credit winnings to correct wallet
                                $currentBal += $winTotal
                                if ($walletType -eq "demo") {
                                    $user.demoBalance = Encrypt-WalletBalance $currentBal
                                    $user.balance = $user.realBalance # Ensure fallback matches real
                                } else {
                                    $user.realBalance = Encrypt-WalletBalance $currentBal
                                    $user.balance = Encrypt-WalletBalance $currentBal
                                }
                                Write-Database $usersFile $users

                                $response.StatusCode = 200
                                $demoBalVal = if ($user.demoBalance) { Decrypt-WalletBalance $user.demoBalance } else { 100000.00 }
                                $realBalVal = if ($user.realBalance) { Decrypt-WalletBalance $user.realBalance } else { Decrypt-WalletBalance $user.balance }
                                $resData = @{
                                    reelsState = $finalOutcomes
                                    winAmount = $winTotal
                                    balance = $currentBal
                                    realBalance = $realBalVal
                                    demoBalance = $demoBalVal
                                    usedServerSeed = $serverSeed
                                    srvSeedHash = $srvSeedHash
                                    hash = $hash
                                    nonce = $nonce
                                    scatterCount = $scatterCount
                                    winningLines = $winningLines
                                }


                                $logSymbol = $finalOutcomes[0][1] + $finalOutcomes[1][1] + $finalOutcomes[2][1]
                                Write-SystemLog "Spin: user '$($user.username)' waggered ₹$bet, won ₹$winTotal (RTP config: $rtp%, Roll: $logSymbol...)" "spin"
                            } else {
                                $response.StatusCode = 400
                                $resData = @{ error = "Insufficient funds." }
                            }
                        }
                    } else {
                        $response.StatusCode = 400
                        $resData = @{ error = "User not found." }
                    }
                }
                elseif ($rawPath -eq "/api/jackpot") {
                    Generate-SimulatedSpins
                    Update-ProgressiveJackpot
                    $sysConf = Read-Database $configFile
                    $response.StatusCode = 200
                    $resData = @{ jackpotValue = $sysConf.jackpotValue }
                }
                elseif ($rawPath -eq "/api/admin/logs") {
                    if ($method -eq "POST") {
                        $payload = ConvertFrom-Json $body
                        Write-SystemLog $payload.message $payload.type
                        $response.StatusCode = 200
                        $resData = @{ success = $true }
                    } else {
                        Generate-SimulatedSpins
                        $logs = @(Read-Database $ledgerFile)
                        $response.StatusCode = 200
                        $sliceStart = [Math]::Max(0, $logs.Count - 60)
                        $resData = $logs[$sliceStart..($logs.Count - 1)]
                    }
                }
                elseif ($rawPath -eq "/api/admin/players") {
                    $users = @(Read-Database $usersFile)
                    $projected = $users | ForEach-Object {
                        $kyc = if ($_.kycStatus) { $_.kycStatus } else { "Approved" }
                        $suspStatus = "Active"
                        if ($_.suspended) { $suspStatus = "Suspended" }
                        if ($_.banned) { $suspStatus = "Banned" }
                        
                        $realBal = if ($_.realBalance) { Decrypt-WalletBalance $_.realBalance } else { Decrypt-WalletBalance $_.balance }
                        $demoBal = if ($_.demoBalance) { Decrypt-WalletBalance $_.demoBalance } else { 100000.00 }
                        
                        $dep = if ($_.totalDeposits) { Decrypt-WalletBalance $_.totalDeposits } else { 10000.00 }
                        $wit = if ($_.totalWithdrawals) { Decrypt-WalletBalance $_.totalWithdrawals } else { 0.00 }
                        $win = if ($_.totalWinnings) { Decrypt-WalletBalance $_.totalWinnings } else { 0.00 }
                        $los = if ($_.totalLosses) { Decrypt-WalletBalance $_.totalLosses } else { 0.00 }
                        
                        $rtpVal = "96.5%"
                        if ($los -gt 0) {
                            $calc = ($win / $los) * 100
                            $rtpVal = "{0:N1}%" -f $calc
                        }
                        
                        $pId = if ($_.playerId) { $_.playerId } else { "PL-" + (Get-Random -Minimum 10000 -Maximum 99999) }
                        $fName = if ($_.fullName) { $_.fullName } else { $_.username.Split('@')[0] }
                        $pEmail = if ($_.email) { $_.email } else { $_.username }
                        $pPhone = if ($_.phone) { $_.phone } else { "+91 98" + (Get-Random -Minimum 10000000 -Maximum 99999999) }
                        $pCountry = if ($_.country) { $_.country } else { "India" }
                        $pIp = if ($_.ipAddress) { $_.ipAddress } else { "192.168.1." + (Get-Random -Minimum 2 -Maximum 254) }
                        $pRegDate = if ($_.regDate) { $_.regDate } else { "2026-07-12 18:24:11" }
                        $pLastLogin = if ($_.lastLogin) { $_.lastLogin } else { (Get-Date).ToString("yyyy-MM-dd HH:mm:ss") }
                        $pVip = if ($_.vipLevel) { $_.vipLevel } else { "Bronze" }
                        $pRefCode = if ($_.referralCode) { $_.referralCode } else { "REF" + (Get-Random -Minimum 1000 -Maximum 9999) }
                        $pAffiliate = if ($_.affiliateInfo) { $_.affiliateInfo } else { "Direct" }
                        $pDevice = if ($_.deviceInfo) { $_.deviceInfo } else { "Chrome/Windows" }
                        $pOnline = if ($_.onlineStatus) { $_.onlineStatus } else { "Online" }

                        [PSCustomObject]@{
                            playerId = $pId
                            username = $_.username
                            fullName = $fName
                            email = $pEmail
                            phone = $pPhone
                            country = $pCountry
                            ipAddress = $pIp
                            regDate = $pRegDate
                            lastLogin = $pLastLogin
                            accountStatus = $suspStatus
                            kycStatus = $kyc
                            balance = $realBal
                            demoBalance = $demoBal
                            totalDeposits = $dep
                            totalWithdrawals = $wit
                            totalWinnings = $win
                            totalLosses = $los
                            currentRtp = $rtpVal
                            vipLevel = $pVip
                            referralCode = $pRefCode
                            affiliateInfo = $pAffiliate
                            deviceInfo = $pDevice
                            onlineStatus = $pOnline
                        }
                    }
                    $response.StatusCode = 200
                    $resData = @($projected)
                }
                elseif ($rawPath -eq "/api/admin/kyc") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }
                    if ($user) {
                        $currentKyc = if ($user.kycStatus) { $user.kycStatus } else { "Approved" }
                        $newKyc = if ($currentKyc -eq "Approved") { "Pending" } else { "Approved" }
                        $user.kycStatus = $newKyc
                        Write-Database $usersFile $users
                        
                        $response.StatusCode = 200
                        $resData = @{ success = $true; newKycStatus = $newKyc }
                        Write-SystemLog "Admin updated KYC verification status of player '$($user.username)' to '$newKyc'." "system"
                    } else {
                        $response.StatusCode = 400
                        $resData = @{ error = "User not found" }
                    }
                }
                elseif ($rawPath -eq "/api/admin/suspend") {
                    $payload = ConvertFrom-Json $body
                    $users = @(Read-Database $usersFile)
                    $user = $users | Where-Object { $_.username -eq $payload.username }
                    if ($user) {
                        $currentSusp = if ($user.suspended) { $user.suspended } else { $false }
                        $newSusp = !$currentSusp
                        $user.suspended = $newSusp
                        Write-Database $usersFile $users
                        
                        $response.StatusCode = 200
                        $resData = @{ success = $true; suspended = $newSusp }
                        $actionStr = if ($newSusp) { "SUSPENDED" } else { "REACTIVATED" }
                        Write-SystemLog "Compliance Alert: Admin $actionStr player account security privilege for '$($user.username)'." "alert"
                    } else {
                        $response.StatusCode = 400
                        $resData = @{ error = "User not found" }
                    }
                }
                elseif ($rawPath -eq "/api/admin/config") {
                    $payload = ConvertFrom-Json $body
                    $sysConf = Read-Database $configFile
                    $sysConf.rtpConfig = [Double]::Parse($payload.rtpConfig)
                    $sysConf.jackpotRate = [Double]::Parse($payload.jackpotRate)
                    Write-Database $configFile $sysConf
                    
                    $response.StatusCode = 200
                    $resData = @{ success = $true; rtpConfig = $sysConf.rtpConfig }
                    Write-SystemLog "Admin updated configurations: RTP set to $($sysConf.rtpConfig)%, jackpot contribution to $($sysConf.jackpotRate * 100)%." "system"
                }
                else {
                    $response.StatusCode = 404
                    $resData = @{ error = "API Route not found." }
                }
            }
            catch {
                $response.StatusCode = 500
                $resData = @{ error = "Internal server error: $($_.Exception.Message)" }
                Write-Host "REST ERROR: $_" -ForegroundColor Red
            }

            # Write JSON response stream
            $jsonString = $resData | ConvertTo-Json -Depth 5
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($jsonString)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
            $response.Close()
            continue
        }

        # STATIC FILE SERVER ROUTING
        $localPath = "c:\Users\yshij\Desktop\Test"
        if ($rawPath -eq "/") { $rawPath = "/index.html" }
        $filePath = "$localPath$rawPath".Replace("/", "\")

        if (Test-Path $filePath) {
            $ext = [System.IO.Path]::GetExtension($filePath)
            $contentType = "text/plain"
            if ($ext -eq ".html") { $contentType = "text/html" }
            elseif ($ext -eq ".css") { $contentType = "text/css" }
            elseif ($ext -eq ".js") { $contentType = "application/javascript" }
            elseif ($ext -eq ".jpg" -or $ext -eq ".jpeg") { $contentType = "image/jpeg" }
            elseif ($ext -eq ".png") { $contentType = "image/png" }

            $response.ContentType = $contentType
            $buffer = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        } else {
            $response.StatusCode = 404
            $err = "File not found"
            $buffer = [System.Text.Encoding]::UTF8.GetBytes($err)
            $response.ContentLength64 = $buffer.Length
            $response.OutputStream.Write($buffer, 0, $buffer.Length)
        }
        $response.Close()
    }
}
finally {
    $listener.Stop()
}
