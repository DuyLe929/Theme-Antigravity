$ErrorActionPreference = 'Stop'

Write-Host '=== Antigravity Theme Studio Installer (Desktop + IDE) ===' -ForegroundColor Cyan

# 1. Check Python & install dependencies
$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    Write-Error 'Khong tim thay Python trong PATH. Vui long cai dat Python 3.10+ truoc khi chay lai.'
    exit 1
}

$reqFile = Join-Path $PSScriptRoot 'requirements.txt'
Write-Host '[1/4] Dang cai dat thu vien Python...' -ForegroundColor Yellow
& python -m pip install -r $reqFile
if ($LASTEXITCODE -ne 0) {
    Write-Error 'Cai dat thu vien Python that bai.'
    exit $LASTEXITCODE
}

# 2. Copy plugin files to %USERPROFILE%\.gemini\config\plugins\desktop-theme
$pluginDir = Join-Path $env:USERPROFILE '.gemini\config\plugins\desktop-theme'
Write-Host "[2/4] Dang cai dat plugin vao: $pluginDir" -ForegroundColor Yellow

New-Item -ItemType Directory -Path (Join-Path $pluginDir 'assets') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $pluginDir 'scripts') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $pluginDir 'skills\desktop-theme') -Force | Out-Null

Copy-Item (Join-Path $PSScriptRoot 'plugin.json') (Join-Path $pluginDir 'plugin.json') -Force
Copy-Item (Join-Path $PSScriptRoot 'hooks.json') (Join-Path $pluginDir 'hooks.json') -Force
Copy-Item (Join-Path $PSScriptRoot 'README.md') (Join-Path $pluginDir 'README.md') -Force
Copy-Item (Join-Path $PSScriptRoot 'assets\*') (Join-Path $pluginDir 'assets') -Recurse -Force
Copy-Item (Join-Path $PSScriptRoot 'scripts\*') (Join-Path $pluginDir 'scripts') -Recurse -Force
Copy-Item (Join-Path $PSScriptRoot 'skills\*') (Join-Path $pluginDir 'skills') -Recurse -Force

# 3. Configure remote-debugging-port in %USERPROFILE%\.antigravity-ide\argv.json
$ideCfgDir = Join-Path $env:USERPROFILE '.antigravity-ide'
$argvPath = Join-Path $ideCfgDir 'argv.json'
Write-Host "[3/4] Dang kiem tra cau hinh CDP cho Antigravity IDE: $argvPath" -ForegroundColor Yellow

if (-not (Test-Path $ideCfgDir)) {
    New-Item -ItemType Directory -Path $ideCfgDir -Force | Out-Null
}

if (-not (Test-Path $argvPath)) {
    $newArgv = @"
{
	"remote-debugging-port": "9223"
}
"@
    Set-Content -Path $argvPath -Value $newArgv -Encoding UTF8
    Write-Host '  [OK] Da tao moi argv.json voi "remote-debugging-port": "9223".' -ForegroundColor Green
} else {
    $rawArgv = Get-Content -Path $argvPath -Raw -Encoding UTF8
    if ($rawArgv -match '"remote-debugging-port"\s*:') {
        Write-Host '  [OK] argv.json da cau hinh san remote-debugging-port.' -ForegroundColor Green
    } else {
        $closeIdx = $rawArgv.LastIndexOf('}')
        if ($closeIdx -lt 0) {
            Write-Warning 'Khong the tu dong cap nhat argv.json (khong hop le). Hay them thu cong: "remote-debugging-port": "9223".'
        } else {
            $beforeClose = $rawArgv.Substring(0, $closeIdx)
            $afterClose = $rawArgv.Substring($closeIdx)
            $lines = $beforeClose -split "`r?`n"

            $lastCodeIdx = -1
            for ($i = $lines.Count - 1; $i -ge 0; $i--) {
                $trimmed = $lines[$i].Trim()
                if ($trimmed -ne '' -and -not $trimmed.StartsWith('//')) {
                    $lastCodeIdx = $i
                    break
                }
            }

            if ($lastCodeIdx -ge 0) {
                $line = $lines[$lastCodeIdx]
                $commentIdx = $line.IndexOf('//')
                $codePart = if ($commentIdx -ge 0) { $line.Substring(0, $commentIdx) } else { $line }
                $commentPart = if ($commentIdx -ge 0) { $line.Substring($commentIdx) } else { '' }
                $codeTrimEnd = $codePart.TrimEnd()

                if ($codeTrimEnd -ne '' -and -not $codeTrimEnd.EndsWith(',') -and -not $codeTrimEnd.EndsWith('{')) {
                    $wsAfterCode = $codePart.Substring($codeTrimEnd.Length)
                    $lines[$lastCodeIdx] = $codeTrimEnd + ',' + $wsAfterCode + $commentPart
                }
            }

            $updatedBefore = ($lines -join "`r`n").TrimEnd()
            $insertion = "`r`n`r`n`t// Enable CDP port for On-Demand Antigravity Theme injection`r`n`t`"remote-debugging-port`": `"9223`"`r`n"
            $updatedContent = $updatedBefore + $insertion + $afterClose
            Set-Content -Path $argvPath -Value $updatedContent -Encoding UTF8
            Write-Host '  [OK] Da them "remote-debugging-port": "9223" vao argv.json.' -ForegroundColor Green
        }
    }
}

# 4. Create 1-click .bat shortcuts on Desktop
$desktopDir = [Environment]::GetFolderPath('Desktop')
Write-Host "[4/4] Dang tao shortcut 1-Click tren Desktop: $desktopDir" -ForegroundColor Yellow

$enableBat = @"
@echo off
title Bat Theme Antigravity
echo Dang kich hoat Theme Antigravity (Desktop + IDE)...
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --force
echo.
timeout /t 3
"@

$disableBat = @"
@echo off
title Tat Theme Antigravity
echo Dang tat Theme Antigravity (Desktop + IDE)...
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --disable
echo.
timeout /t 3
"@

Set-Content -Path (Join-Path $desktopDir 'Bật Theme Antigravity.bat') -Value $enableBat -Encoding Default
Set-Content -Path (Join-Path $desktopDir 'Tắt Theme Antigravity.bat') -Value $disableBat -Encoding Default

Write-Host ''
Write-Host '=== Cai dat hoan tat! ===' -ForegroundColor Green
Write-Host '1. Neu Antigravity IDE dang mo, hay dong hoan toan va mo lai 1 lan de kich hoat cong CDP 9223.'
Write-Host '2. Bam file "Bật Theme Antigravity.bat" tren Desktop de bat theme cho ca Desktop + IDE.'
