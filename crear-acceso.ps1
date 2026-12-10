$dir = $PSScriptRoot
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut("$([Environment]::GetFolderPath('Desktop'))\Rincón de estudio.lnk")
$lnk.TargetPath = "$dir\node_modules\electron\dist\electron.exe"
$lnk.Arguments = '"' + $dir + '"'
$lnk.WorkingDirectory = $dir
$lnk.Description = 'Widget de estudio: pomodoro + tareas'
$lnk.Save()
