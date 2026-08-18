@echo off
cd /d "c:\Users\aamaa\Desktop\BizTrack-CRM"

echo Creating directories...
if not exist .github\instructions mkdir .github\instructions
if not exist .github\skills mkdir .github\skills
echo ✓ Directories created

echo.
echo Copying instruction files...
copy ".agents\context7.instructions.md" ".github\instructions\" 
copy ".agents\nextjs.instructions.md" ".github\instructions\"
copy ".agents\nextjs-tailwind.instructions.md" ".github\instructions\"
copy ".agents\framework-fixes.md" ".github\instructions\"
copy ".agents\language-patterns.md" ".github\instructions\"
copy ".agents\performance-optimization.md" ".github\instructions\"
copy ".agents\SKILL.md" ".github\instructions\"
echo ✓ Files copied

echo.
echo Copying skills folder...
robocopy ".agents\skills" ".github\skills" /E /NP
echo ✓ Skills folder copied

echo.
echo --- Verifying .github folder contents ---
dir .github /s

echo.
echo Done!
