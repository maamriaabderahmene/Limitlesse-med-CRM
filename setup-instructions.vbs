Set fso = CreateObject("Scripting.FileSystemObject")

' Change directory
strWorkDir = "c:\Users\aamaa\Desktop\BizTrack-CRM"

' Create directories
strInstructionsDir = strWorkDir & "\.github\instructions"
strSkillsDir = strWorkDir & "\.github\skills"

If Not fso.FolderExists(strInstructionsDir) Then
  fso.CreateFolder(strInstructionsDir)
  WScript.Echo "✓ Created .github\instructions"
End If

If Not fso.FolderExists(strSkillsDir) Then
  fso.CreateFolder(strSkillsDir)
  WScript.Echo "✓ Created .github\skills"
End If

' Copy instruction files
WScript.Echo ""
WScript.Echo "Copying instruction files..."

arrFiles = Array("context7.instructions.md", "nextjs.instructions.md", "nextjs-tailwind.instructions.md", "framework-fixes.md", "language-patterns.md", "performance-optimization.md", "SKILL.md")

For Each strFile In arrFiles
  strSource = strWorkDir & "\.agents\" & strFile
  strDest = strInstructionsDir & "\" & strFile
  
  If fso.FileExists(strSource) Then
    fso.CopyFile strSource, strDest, True
    WScript.Echo "  ✓ Copied " & strFile
  Else
    WScript.Echo "  ✗ File not found: " & strFile
  End If
Next

' Copy skills folder
WScript.Echo ""
WScript.Echo "Copying skills folder..."

strSourceSkills = strWorkDir & "\.agents\skills"
If fso.FolderExists(strSourceSkills) Then
  ' Delete existing skills folder if it exists
  If fso.FolderExists(strSkillsDir) Then
    fso.DeleteFolder strSkillsDir, True
    fso.CreateFolder strSkillsDir
  End If
  
  ' Copy all files recursively
  CopyFolder fso, strSourceSkills, strSkillsDir
  WScript.Echo "✓ Skills folder copied"
Else
  WScript.Echo "✗ .agents\skills folder not found"
End If

WScript.Echo ""
WScript.Echo "--- Verifying .github folder contents ---"
ListDirectory fso, strWorkDir & "\.github", 0

WScript.Echo ""
WScript.Echo "Done!"

Sub CopyFolder(fso, strSource, strDest)
  Dim objFolder, objFile, objSubFolder
  
  Set objFolder = fso.GetFolder(strSource)
  
  For Each objFile In objFolder.Files
    fso.CopyFile objFile.Path, strDest & "\" & objFile.Name, True
  Next
  
  For Each objSubFolder In objFolder.SubFolders
    Dim strNewDest
    strNewDest = strDest & "\" & objSubFolder.Name
    If Not fso.FolderExists(strNewDest) Then
      fso.CreateFolder strNewDest
    End If
    CopyFolder fso, objSubFolder.Path, strNewDest
  Next
End Sub

Sub ListDirectory(fso, strPath, intLevel)
  Dim objFolder, objFile, objSubFolder
  Dim strIndent
  
  strIndent = String(intLevel * 2, " ")
  
  Set objFolder = fso.GetFolder(strPath)
  
  WScript.Echo strIndent & objFolder.Name & "/"
  
  For Each objFile In objFolder.Files
    WScript.Echo strIndent & "  " & objFile.Name
  Next
  
  For Each objSubFolder In objFolder.SubFolders
    ListDirectory fso, objSubFolder.Path, intLevel + 1
  Next
End Sub
