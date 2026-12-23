# Run from the repository root after the generated site has passed validation.
$ErrorActionPreference = 'Stop'
if (-not $env:RUNNER_TEMP) { throw 'A temporary runner directory is required.' }
$temp = (Resolve-Path -LiteralPath $env:RUNNER_TEMP).ProviderPath
$root = (Get-Location).ProviderPath
if ($temp -eq $root -or $temp.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Store backups outside the repository.'
}
$dist = (Resolve-Path -LiteralPath 'dist').ProviderPath
if (-not (Test-Path -LiteralPath (Join-Path $dist 'index.html') -PathType Leaf)) {
    throw 'The website build is missing.'
}
if (Get-ChildItem -LiteralPath $dist -Recurse -Force -Attributes ReparsePoint) {
    throw 'Refusing to archive links in dist.'
}

$commit = git rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0 -or ($env:GITHUB_SHA -and $commit -ne $env:GITHUB_SHA)) {
    throw 'Unexpected checkout revision.'
}
$shallow = git rev-parse --is-shallow-repository
if ($LASTEXITCODE -ne 0 -or $shallow -ne 'false') { throw 'Full Git history is required.' }

$created = [DateTimeOffset]::UtcNow.ToOffset([TimeSpan]::FromHours(9))
$stamp = $created.ToString('yyyyMMdd_HHmmss', [Globalization.CultureInfo]::InvariantCulture)
$outputDir = (New-Item -ItemType Directory -Path (Join-Path $temp 'bunbyo-backup')).FullName
$bundle = Join-Path $outputDir "bunbyo_source_$stamp.bundle"
$website = Join-Path $outputDir "bunbyo_website_$stamp.zip"

git bundle create $bundle --all
if ($LASTEXITCODE -ne 0) { throw 'Git bundle creation failed.' }
git bundle verify --quiet $bundle
if ($LASTEXITCODE -ne 0) { throw 'Git bundle verification failed.' }
$headRef = git bundle list-heads $bundle HEAD
if ($LASTEXITCODE -ne 0 -or $headRef -ne "$commit HEAD") { throw 'Bundle HEAD mismatch.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($dist, $website)
$files = foreach ($file in $bundle, $website) {
    [ordered]@{
        name = [IO.Path]::GetFileName($file)
        sha256 = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
$manifest = [ordered]@{
    commit = $commit
    createdAt = $created.ToString('o')
    files = $files
} | ConvertTo-Json -Depth 4
[IO.File]::WriteAllText((Join-Path $outputDir 'manifest.json'), $manifest, [Text.UTF8Encoding]::new($false))
