import os
import shutil

# Change to working directory
os.chdir(r'c:\Users\aamaa\Desktop\BizTrack-CRM')

# Create directories
os.makedirs('.github/instructions', exist_ok=True)
os.makedirs('.github/skills', exist_ok=True)
print("✓ Directories created")

# List of files to copy from .agents\ to .github\instructions\
files_to_copy = [
    'context7.instructions.md',
    'nextjs.instructions.md',
    'nextjs-tailwind.instructions.md',
    'framework-fixes.md',
    'language-patterns.md',
    'performance-optimization.md',
    'SKILL.md'
]

print("\nCopying instruction files...")
for file in files_to_copy:
    src = f'.agents/{file}'
    dst = f'.github/instructions/{file}'
    if os.path.exists(src):
        shutil.copy2(src, dst)
        print(f"  ✓ Copied {file}")
    else:
        print(f"  ✗ File not found: {file}")

# Copy skills folder recursively
print("\nCopying skills folder...")
if os.path.exists('.agents/skills'):
    if os.path.exists('.github/skills'):
        shutil.rmtree('.github/skills')
    shutil.copytree('.agents/skills', '.github/skills')
    print("✓ Skills folder copied")
else:
    print("✗ .agents/skills folder not found")

# Verify by listing .github folder contents
print("\n--- Verifying .github folder contents ---")
for root, dirs, files in os.walk('.github'):
    level = root.replace('.github', '').count(os.sep)
    indent = ' ' * 2 * level
    print(f'{indent}{os.path.basename(root)}/')
    subindent = ' ' * 2 * (level + 1)
    for file in files:
        print(f'{subindent}{file}')

print("\nDone!")
