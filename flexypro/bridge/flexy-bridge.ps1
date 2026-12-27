# ════════════════════════════════════════════════════════════════════
#  جسر المودم — الأسطورة GSM Flexy Pro
#  يستقبل طلبات الشحن من تطبيق الويب ويرسلها عبر مودم USB بأوامر AT،
#  ثم يعيد ردّ الشبكة. يعمل على كل ويندوز (7→11) بلا تثبيت أي شيء.
#  شغّله بالنقر على «شغّل-الجسر.bat». لإيقافه: أغلق النافذة.
#  مكتوب ليعمل حتى على PowerShell 2.0 (ويندوز 7): بلا ::new() وبلا أوامر JSON.
# ════════════════════════════════════════════════════════════════════
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$ErrorActionPreference = 'Stop'

$HOST_ADDR = '127.0.0.1'
$PORT      = 8787
$BAUD      = 115200
$VERSION   = '1.0'

function Log($m) { Write-Host ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) }

function Get-Ports { try { @([System.IO.Ports.SerialPort]::GetPortNames() | Sort-Object) } catch { @() } }

# تهريب نصّ ليوضع داخل سلسلة JSON
function Esc([string]$s) {
  if ($null -eq $s) { return '' }
  $s = $s -replace '\\', '\\'
  $s = $s -replace '"', '\"'
  $s = $s -replace "`r", '\r'
  $s = $s -replace "`n", '\n'
  $s = $s -replace "`t", '\t'
  return $s
}
function JBool($b) { if ($b) { 'true' } else { 'false' } }

# فكّ ترميز UCS2 (رد عربي يأتي نصًّا سداسيًّا عشريًّا)
function Decode-Ussd([string]$text) {
  if ($text -match '^[0-9A-Fa-f]+$' -and ($text.Length % 4) -eq 0) {
    try {
      $sb = New-Object System.Text.StringBuilder
      for ($i = 0; $i -lt $text.Length; $i += 4) {
        [void]$sb.Append([char][Convert]::ToInt32($text.Substring($i, 4), 16))
      }
      return $sb.ToString()
    } catch { return $text }
  }
  return $text
}

# إرسال كود USSD عبر المودم وقراءة الرد. يُرجع hashtable: ok,text,raw,sim
function Send-Ussd([string]$com, [string]$ussd, [int]$timeoutSec = 25) {
  if ($com -eq 'SIM') {
    Start-Sleep -Milliseconds 600
    return @{ ok = $true; text = "تجريبي: تمت تعبئة $ussd بنجاح (وضع المحاكاة)"; raw = 'SIMULATION'; sim = $true }
  }
  $sp = New-Object System.IO.Ports.SerialPort($com, $BAUD, [System.IO.Ports.Parity]::None, 8, [System.IO.Ports.StopBits]::One)
  $sp.ReadTimeout = 1500; $sp.WriteTimeout = 2000; $sp.NewLine = "`r"; $sp.DtrEnable = $true; $sp.RtsEnable = $true
  try {
    $sp.Open(); Start-Sleep -Milliseconds 150; $sp.DiscardInBuffer()
    $sp.Write("AT`r"); Start-Sleep -Milliseconds 300
    $ping = ''; try { $ping = $sp.ReadExisting() } catch {}
    if ($ping -notmatch 'OK') { Log 'تحذير: لم يرد المودم على AT بعد (قد يكون مشغولًا)' }
    $sp.DiscardInBuffer()
    $sp.Write("AT+CUSD=1,`"$ussd`",15`r")
    $buf = ''; $deadline = (Get-Date).AddSeconds($timeoutSec)
    while ((Get-Date) -lt $deadline) {
      Start-Sleep -Milliseconds 250
      try { $buf += $sp.ReadExisting() } catch {}
      if ($buf -match '\+CUSD:' -or $buf -match '(^|\r|\n)ERROR' -or $buf -match '\+CME ERROR') {
        Start-Sleep -Milliseconds 400; try { $buf += $sp.ReadExisting() } catch {}; break
      }
    }
    if ($buf -match '\+CUSD:\s*\d+\s*,\s*"([^"]*)"') {
      return @{ ok = $true; text = (Decode-Ussd $Matches[1]); raw = $buf.Trim(); sim = $false }
    }
    if ($buf -match 'ERROR') { return @{ ok = $false; text = 'رفض المودم الطلب (ERROR). تحقّق من الرصيد ورمز PIN.'; raw = $buf.Trim(); sim = $false } }
    return @{ ok = $false; text = 'انتهى الوقت دون رد من الشبكة. تحقّق من الإشارة وأعد المحاولة.'; raw = $buf.Trim(); sim = $false }
  } finally {
    if ($sp.IsOpen) { $sp.Close() }
  }
}

# بناء ردّ HTTP مع ترويسات CORS (Origin ينعكس كما جاء — الجسر محليّ على 127.0.0.1 فقط)
function Write-Response($stream, [int]$code, [string]$json, [string]$origin) {
  $allow = if ($origin) { $origin } else { '*' }
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $statusText = @{ 200 = 'OK'; 400 = 'Bad Request'; 404 = 'Not Found'; 500 = 'Internal Server Error' }[$code]
  $head = "HTTP/1.1 $code $statusText`r`n" +
          "Content-Type: application/json; charset=utf-8`r`n" +
          "Access-Control-Allow-Origin: $allow`r`n" +
          "Vary: Origin`r`n" +
          "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`n" +
          "Access-Control-Allow-Headers: Content-Type`r`n" +
          "Cache-Control: no-store`r`n" +
          ("Content-Length: {0}`r`n" -f $bytes.Length) +
          "Connection: close`r`n`r`n"
  $hb = [System.Text.Encoding]::ASCII.GetBytes($head)
  $stream.Write($hb, 0, $hb.Length); $stream.Write($bytes, 0, $bytes.Length); $stream.Flush()
}

# ════════════════ تشغيل الخادم (TcpListener: لا يحتاج صلاحية مدير) ════════════════
Write-Host ''
Write-Host '  +============================================+'
Write-Host '  |      جسر المودم - GSM Flexy Pro            |'
Write-Host '  +============================================+'
Write-Host ''
Log ('المنافذ المتاحة: ' + (((Get-Ports) -join ', ')))
Log "يستمع على http://${HOST_ADDR}:${PORT}  —  أبقِ هذه النافذة مفتوحة."
Log 'افتح تطبيق الويب واختر طريقة الإرسال «مودم».'
Write-Host ''

$ip = [System.Net.IPAddress]::Parse($HOST_ADDR)
$listener = New-Object System.Net.Sockets.TcpListener($ip, $PORT)
try { $listener.Start() } catch { Log "تعذّر فتح المنفذ $PORT (قد يكون جسر آخر يعمل). $_"; Read-Host 'اضغط Enter للخروج'; exit 1 }

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream(); $stream.ReadTimeout = 4000
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII)
    $requestLine = $reader.ReadLine()
    if (-not $requestLine) { $client.Close(); continue }
    $sp2 = $requestLine.Split(' '); $method = $sp2[0]; $path = $sp2[1]
    $origin = ''; $len = 0; $line = ''
    while ($true) {
      $line = $reader.ReadLine()
      if ($null -eq $line -or $line -eq '') { break }
      if ($line -match '^(?i)Origin:\s*(.+)$') { $origin = $Matches[1].Trim() }
      if ($line -match '^(?i)Content-Length:\s*(\d+)') { $len = [int]$Matches[1] }
    }
    $body = ''
    if ($len -gt 0) { $chars = New-Object char[] $len; $n = $reader.Read($chars, 0, $len); if ($n -gt 0) { $body = -join $chars[0..($n - 1)] } }

    if ($method -eq 'OPTIONS') { Write-Response $stream 200 '{"ok":true}' $origin; $client.Close(); continue }

    $route = $path.Split('?')[0]
    if ($route -eq '/status') {
      $plist = ((Get-Ports) | ForEach-Object { '"' + (Esc $_) + '"' }) -join ','
      Write-Response $stream 200 ('{"ok":true,"app":"flexy-bridge","version":"' + $VERSION + '","ports":[' + $plist + ']}') $origin
    }
    elseif ($route -eq '/ussd' -and $method -eq 'POST') {
      $ussd = ''; $port = ''
      if ($body -match '"ussd"\s*:\s*"([^"]*)"') { $ussd = $Matches[1] }
      if ($body -match '"port"\s*:\s*"([^"]*)"') { $port = $Matches[1] }
      if (-not $ussd) { Write-Response $stream 400 '{"ok":false,"text":"طلب ناقص (ussd مطلوب)"}' $origin }
      else {
        if (-not $port) { $port = (Get-Ports | Select-Object -First 1) }
        if (-not $port) { Write-Response $stream 400 '{"ok":false,"text":"لا يوجد منفذ مودم. وصّل المودم أو اختر وضع المحاكاة (SIM)."}' $origin }
        else {
          Log "إرسال عبر $port : $ussd"
          $r = Send-Ussd $port $ussd
          Log ('النتيجة: ' + $(if ($r.ok) { 'نجاح' } else { 'فشل' }) + ' — ' + $r.text)
          $json = '{"ok":' + (JBool $r.ok) + ',"text":"' + (Esc $r.text) + '","raw":"' + (Esc $r.raw) + '","sim":' + (JBool $r.sim) + '}'
          Write-Response $stream 200 $json $origin
        }
      }
    }
    else { Write-Response $stream 404 '{"ok":false,"text":"مسار غير معروف"}' $origin }
  } catch { Log "خطأ: $_" } finally { $client.Close() }
}
