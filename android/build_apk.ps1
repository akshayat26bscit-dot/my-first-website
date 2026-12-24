# Builds a properly signed Android Release APK (Connecta.apk) using local Android SDK + JDK 17.
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$AndroidDir = $PSScriptRoot
$BuildDir = Join-Path $AndroidDir "build"
$AssetsWww = Join-Path $BuildDir "assets\www"
$CompiledRes = Join-Path $BuildDir "res.zip"
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
$UnsignedApk = Join-Path $BuildDir "Connecta-unsigned.apk"
$AlignedApk = Join-Path $BuildDir "Connecta-aligned.apk"
$FinalApk = Join-Path $Root "Connecta.apk"
$Keystore = Join-Path $AndroidDir "connecta-release.jks"
$KeyProps = Join-Path $AndroidDir "keystore.properties"

$JdkBin = "C:\Users\a17ks\tools\jdk17\bin"
$SdkRoot = "C:\Users\a17ks\android-sdk"
$BuildTools = Join-Path $SdkRoot "build-tools\34.0.0"
$AndroidJar = Join-Path $SdkRoot "platforms\android-34\android.jar"

$env:JAVA_HOME = "C:\Users\a17ks\tools\jdk17"
$env:PATH = "$JdkBin;$BuildTools;$env:PATH"

$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$ZipAlign = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"
$Javac = Join-Path $JdkBin "javac.exe"
$Keytool = Join-Path $JdkBin "keytool.exe"

# Clean build directory
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
New-Item -ItemType Directory -Force -Path $AssetsWww, $GenDir, $ClassesDir, $DexDir | Out-Null

# 1. Generate crisp blue-and-white launcher PNG icon using Python (no Pillow dependency needed)
$IconDir = Join-Path $BuildDir "res\mipmap-xxhdpi"
New-Item -ItemType Directory -Force -Path $IconDir | Out-Null
python -c "
import struct, zlib, math
w = h = 192
raw = bytearray()
for y in range(h):
    raw.append(0)
    for x in range(w):
        # Rounded square blue gradient background
        dx = max(0, abs(x - 95.5) - 62)
        dy = max(0, abs(y - 95.5) - 62)
        if dx*dx + dy*dy > 34*34:
            raw += bytes((0, 0, 0, 0))
            continue
        t = (x + y) / (2.0 * 192.0)
        r = int(11 + (2 - 11) * t)
        g = int(37 + (132 - 37) * t)
        b = int(69 + (199 - 69) * t)
        # White simple house silhouette centered
        nx, ny = (x - 96) / 48.0, (y - 96) / 48.0
        roof = (-0.95 <= ny <= -0.10) and (abs(nx) <= (ny + 0.95) * 1.15)
        body = (-0.12 <= ny <= 0.85) and (abs(nx) <= 0.68)
        door = (0.28 <= ny <= 0.85) and (abs(nx) <= 0.22)
        if (roof or body) and not door:
            raw += bytes((255, 255, 255, 255))
        else:
            raw += bytes((r, g, b, 255))
def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
open(r'$IconDir\ic_launcher.png', 'wb').write(png)
"

# 2. Bundle web assets inside assets/www/
Copy-Item -Path (Join-Path $Root "index.html") -Destination (Join-Path $AssetsWww "index.html") -Force
Copy-Item -Path (Join-Path $Root "css") -Destination (Join-Path $AssetsWww "css") -Recurse -Force
Copy-Item -Path (Join-Path $Root "js") -Destination (Join-Path $AssetsWww "js") -Recurse -Force

# 3. Compile Android resources with aapt2
& $Aapt2 compile --dir (Join-Path $AndroidDir "res") -o (Join-Path $BuildDir "res-base.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile base res failed" }
& $Aapt2 compile --dir (Join-Path $BuildDir "res") -o (Join-Path $BuildDir "res-icon.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile icon res failed" }

# 4. Link resources & assets into unsigned APK and generate R.java
& $Aapt2 link `
    -o $UnsignedApk `
    -I $AndroidJar `
    --manifest (Join-Path $AndroidDir "AndroidManifest.xml") `
    -A (Join-Path $BuildDir "assets") `
    --java $GenDir `
    (Join-Path $BuildDir "res-base.zip") `
    (Join-Path $BuildDir "res-icon.zip") `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

# 5. Compile Java sources
$JavaFiles = Get-ChildItem -Recurse -Path (Join-Path $AndroidDir "src"), $GenDir -Filter "*.java" | ForEach-Object { $_.FullName }
& $Javac -encoding UTF-8 --release 8 -classpath $AndroidJar -d $ClassesDir $JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

# 6. Convert bytecode to DEX using d8
$ClassFiles = Get-ChildItem -Recurse -Path $ClassesDir -Filter "*.class" | ForEach-Object { $_.FullName }
& $D8 --lib $AndroidJar --min-api 24 --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

# 7. Package classes.dex into unsigned APK using Python zipfile
python -c "
import zipfile
with zipfile.ZipFile(r'$UnsignedApk', 'a', compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write(r'$DexDir\classes.dex', 'classes.dex')
"

# 8. Align APK on 4-byte boundary
& $ZipAlign -f -p 4 $UnsignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# 9. Generate release keystore with random password (stored locally only, gitignored)
if (-not (Test-Path $Keystore) -or -not (Test-Path $KeyProps)) {
    $StorePass = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
    Set-Content -Path $KeyProps -Value "storePassword=$StorePass`nkeyPassword=$StorePass`nkeyAlias=connecta" -Encoding ASCII
    if (Test-Path $Keystore) { Remove-Item -Force $Keystore }
    & $Keytool -genkeypair -v `
        -keystore $Keystore `
        -alias connecta `
        -keyalg RSA `
        -keysize 2048 `
        -validity 10000 `
        -storepass $StorePass `
        -keypass $StorePass `
        -dname "CN=Connecta Local Community, OU=Senjerimalai, O=Connecta, L=Coimbatore, ST=Tamil Nadu, C=IN"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$Props = @{}
Get-Content $KeyProps | ForEach-Object {
    if ($_ -match '^([^=]+)=(.*)$') { $Props[$Matches[1]] = $Matches[2] }
}

# 10. Sign APK (v1 + v2 schemes)
& $ApkSigner sign `
    --ks $Keystore `
    --ks-key-alias $Props['keyAlias'] `
    --ks-pass "pass:$($Props['storePassword'])" `
    --key-pass "pass:$($Props['keyPassword'])" `
    --v1-signing-enabled true `
    --v2-signing-enabled true `
    --out $FinalApk `
    $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

# 11. Verify signed APK
& $ApkSigner verify --verbose $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$Item = Get-Item $FinalApk
Write-Host ""
Write-Host "SIGNED APK READY: $($Item.FullName) ($($Item.Length) bytes)"
