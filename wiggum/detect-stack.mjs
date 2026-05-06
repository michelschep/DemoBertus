import { existsSync } from 'fs';
import { execSync } from 'child_process';
import { writeFileSync } from 'fs';

function detectStack() {
  const slnFiles = execSync('find . -maxdepth 4 -name "*.sln" 2>/dev/null')
    .toString().trim();
  if (slnFiles) {
    const hasAspire = execSync(
      'grep -r "Aspire" . --include="*.csproj" -l 2>/dev/null').toString().trim();
    const hasBlazor = execSync(
      'find . -name "*.razor" -maxdepth 8 2>/dev/null').toString().trim();
    const result = {
      stack: 'dotnet', hasAspire: !!hasAspire, hasBlazor: !!hasBlazor,
      testCommand: 'dotnet build && dotnet test 2>&1 | tail -40',
      buildCommand: 'dotnet build 2>&1 | tail -20',
      testFilePattern: 'tests/**/*Tests.cs',
      solutionFile: slnFiles.split('\n')[0]
    };
    writeFileSync('wiggum/results/stack.json', JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    return result;
  }
  if (existsSync('package.json')) {
    const result = {
      stack: 'javascript', hasAspire: false, hasBlazor: false,
      testCommand: 'npm test 2>&1 | tail -30',
      buildCommand: null,
      testFilePattern: '__tests__/**/*.test.js'
    };
    writeFileSync('wiggum/results/stack.json', JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    return result;
  }
  console.error('Stack niet herkend');
  process.exit(1);
}
detectStack();
