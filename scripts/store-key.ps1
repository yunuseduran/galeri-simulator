# Google Play yükleme anahtarını oluşturur. Şifreyi sen belirlersin; şifre ekrana yazılmaz ve depoya girmez.
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$key = Join-Path $root "android\oto-baron-upload.jks"
$props = Join-Path $root "android\keystore.properties"
if ((Test-Path $key) -or (Test-Path $props)) { Write-Host "Anahtar zaten var, dokunulmadı: $key"; exit 1 }

$jdk = Get-ChildItem (Join-Path $root ".tooling") -Directory -Filter "jdk-*" | Select-Object -First 1
$keytool = Join-Path $jdk.FullName "bin\keytool.exe"

function Read-Secret($text) {
  $s = Read-Host $text -AsSecureString
  return (New-Object System.Net.NetworkCredential("", $s)).Password
}
$pass = Read-Secret "Yeni anahtar şifresi (en az 8 karakter, yalnız İngilizce harf ve rakam)"
if ($pass -cnotmatch '^[A-Za-z0-9]{8,}$') { Write-Host "Şifre uygun değil. Baştan dene."; exit 1 }
if ($pass -cne (Read-Secret "Şifreyi tekrar yaz")) { Write-Host "Şifreler aynı değil. Baştan dene."; exit 1 }

$env:OTO_KEY_PASS = $pass
$ErrorActionPreference = "Continue"
& $keytool -genkeypair -keystore $key -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Oto Baron" -storepass:env OTO_KEY_PASS
$code = $LASTEXITCODE
Remove-Item Env:OTO_KEY_PASS
if ($code -ne 0) { Write-Host "Anahtar oluşturulamadı."; exit 1 }

$keyPath = $key.Replace("\", "/")
$lines = @("storeFile=$keyPath", "storePassword=$pass", "keyAlias=upload", "keyPassword=$pass")
[IO.File]::WriteAllLines($props, [string[]]$lines)
Write-Host ""
Write-Host "Tamam. Bu iki dosyayı ve şifreyi güvenli bir yere de yedekle:"
Write-Host "  $key"
Write-Host "  $props"
