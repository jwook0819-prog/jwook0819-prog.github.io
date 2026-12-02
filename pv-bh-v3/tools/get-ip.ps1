# PC의 와이파이/이더넷 IPv4 주소 한 개를 출력 (기본 게이트웨이가 있는 어댑터 우선, 169.254·127 제외)
$ips = @(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
  ForEach-Object { $_.IPv4Address.IPAddress })
if ($ips.Count -eq 0) {
  $ips = @(Get-NetIPAddress -AddressFamily IPv4 | ForEach-Object { $_.IPAddress })
}
$ips | Where-Object { $_ -notlike '169.254.*' -and $_ -notlike '127.*' } | Select-Object -First 1
