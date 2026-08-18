const fs = require('fs');
const path = require('path');

const workDir = 'c:\\Users\\aamaa\\Desktop\\BizTrack-CRM';
const instructionsDir = path.join(workDir, '.github', 'instructions');
const skillsDir = path.join(workDir, '.github', 'skills');

// Create directories
try {
  fs.mkdirSync(instructionsDir, { recursive: true });
  console.log('✓ Created .github\\instructions');
} catch (err) {
  console.error('Error creating instructions dir:', err.message);
}

try {
  fs.mkdirSync(skillsDir, { recursive: true });
  console.log('✓ Created .github\\skills');
} catch (err) {
  console.error('Error creating skills dir:', err.message);
}

// Copy instruction files
console.log('\nCopying instruction files...');
const files = [
  'context7.instructions.md',
  'nextjs.instructions.md',
  'nextjs-tailwind.instructions.md',
  'framework-fixes.md',
  'language-patterns.md',
  'performance-optimization.md',
  'SKILL.md'
];

files.forEach(file => {
  const src = path.join(workDir, '.agents', file);
  const dst = path.join(instructionsDir, file);
  
  try {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dst);
      console.log(`  ✓ Copied ${file}`);
    } else {
      console.log(`  ✗ File not found: ${file}`);
    }
  } catch (err) {
    console.error(`  ✗ Error copying ${file}:`, err.message);
  }
});

// Copy skills folder recursively
console.log('\nCopying skills folder...');
const srcSkills = path.join(workDir, '.agents', 'skills');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const files = fs.readdirSync(src);
  files.forEach(file => {
    const srcFile = path.join(src, file);
    const destFile = path.join(dest, file);
    
    const stat = fs.statSync(srcFile);
    if (stat.isDirectory()) {
      copyDirRecursive(srcFile, destFile);
    } else {
      fs.copyFileSync(srcFile, destFile);
    }
  });
}

try {
  if (fs.existsSync(srcSkills)) {
    copyDirRecursive(srcSkills, skillsDir);
    console.log('✓ Skills folder copied');
  } else {
    console.log('✗ .agents\\skills folder not found');
  }
} catch (err) {
  console.error('✗ Error copying skills folder:', err.message);
}

// Verify by listing contents
console.log('\n--- Verifying .github folder contents ---');
function listDirectory(dirPath, indent = '') {
  const files = fs.readdirSync(dirPath);
  files.forEach(file => {
    const filePath = path.join(dirPath, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      console.log(indent + file + '/');
      listDirectory(filePath, indent + '  ');
    } else {
      console.log(indent + file);
    }
  });
}

try {
  listDirectory(path.join(workDir, '.github'));
} catch (err) {
  console.error('Error listing directory:', err.message);
}

console.log('\nDone!');
