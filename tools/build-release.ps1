# 스토어 제출용 AAB 빌드 + 서명.  실행: npm run app:release
# 비밀번호는 실행할 때 직접 입력하고, 어떤 파일에도 저장하지 않는다.
param([string]$KeyStore = "$env:USERPROFILE\keys\packinglab.jks")
$root = Split-Path $PSScriptRoot
$jbr = 'C:\Program Files\Android\Android Studio\jbr'
if (-not (Test-Path $KeyStore)) { Write-Host "서명 키가 없습니다: $KeyStore"; exit 1 }

$env:JAVA_HOME = $jbr
$typed = -not $env:PACKING_KEY_PASSWORD
$code = 1
try {
  if ($typed) {
    $sec = Read-Host '서명 키 비밀번호 (화면에 *로 보입니다)' -AsSecureString
    $env:PACKING_KEY_PASSWORD = (New-Object Net.NetworkCredential('', $sec)).Password
  }
  $env:PACKING_KEYSTORE = $KeyStore
  & "$jbr\bin\keytool.exe" -list -keystore $KeyStore -alias packinglab -storepass:env PACKING_KEY_PASSWORD | Out-Null
  if ($LASTEXITCODE) { Write-Host '비밀번호가 맞지 않습니다. 다시 실행해 주세요.'; exit 1 }

  $env:JAVA_TOOL_OPTIONS = '-Djava.net.preferIPv4Stack=true'  # 이 PC에서 Gradle 다운로드가 막히는 문제 회피
  Push-Location $root
  try {
    npm run app:sync
    if ($LASTEXITCODE) { exit 1 }
    Set-Location android
    # 비밀번호가 백그라운드 프로세스에 남지 않도록 데몬 없이 빌드
    .\gradlew.bat bundleRelease --no-daemon
    if ($LASTEXITCODE) { exit 1 }
  } finally { Pop-Location }

  $aab = "$root\android\app\build\outputs\bundle\release\app-release.aab"
  $out = & "$jbr\bin\jarsigner.exe" -J'-Duser.language=en' -verify $aab
  if (-not ($out -match 'jar verified')) { Write-Host '서명 확인에 실패했습니다.'; exit 1 }
  Write-Host "`n완료! Play Console에 올릴 파일: $aab"
  $code = 0
} finally {
  if ($typed) { $env:PACKING_KEY_PASSWORD = $null }
}
exit $code
