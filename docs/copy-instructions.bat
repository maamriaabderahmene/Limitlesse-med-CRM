@echo off
REM Create directories
mkdir ".github\instructions" 2>nul
mkdir ".github\skills" 2>nul

REM Copy instruction files
copy ".agents\context7.instructions.md" ".github\instructions\context7.instructions.md"
copy ".agents\nextjs.instructions.md" ".github\instructions\nextjs.instructions.md"
copy ".agents\nextjs-tailwind.instructions.md" ".github\instructions\nextjs-tailwind.instructions.md"
copy ".agents\framework-fixes.md" ".github\instructions\framework-fixes.md"
copy ".agents\language-patterns.md" ".github\instructions\language-patterns.md"
copy ".agents\performance-optimization.md" ".github\instructions\performance-optimization.md"
copy ".agents\SKILL.md" ".github\instructions\SKILL.md"

REM Copy skills folder (recursive)
xcopy ".agents\skills" ".github\skills" /E /I /Y

REM List contents
echo.
echo .github folder contents:
dir .github /s /b

echo.
echo Copy completed successfully!
