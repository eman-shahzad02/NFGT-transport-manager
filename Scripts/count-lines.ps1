$out = @()
Get-ChildItem 'src\screens\transporter' | ForEach-Object { $out += "$($_.Name): $((Get-Content $_.FullName).Count)" }
Get-ChildItem 'src\components\ui' | ForEach-Object { $out += "$($_.Name): $((Get-Content $_.FullName).Count)" }
$out += "---services---"
Get-ChildItem 'src\services' | ForEach-Object { $out += "$($_.Name): $((Get-Content $_.FullName).Count)" }
$out | Out-File -FilePath "$env:TEMP\tcounts2.txt" -Encoding utf8
