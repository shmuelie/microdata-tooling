import fs from 'node:fs';
import path from 'node:path';

const apiDir = path.resolve(process.argv[2] ?? 'docs/api');
const indexPath = path.join(apiDir, 'index.md');

if (!fs.existsSync(indexPath)) {
  console.error(`Expected TypeDoc Markdown output at ${indexPath}. Run typedoc first.`);
  process.exit(1);
}

const categoryLabels = new Map([
  ['modules', 'Modules'],
  ['namespaces', 'Namespaces'],
  ['classes', 'Classes'],
  ['interfaces', 'Interfaces'],
  ['functions', 'Functions'],
  ['type-aliases', 'Type Aliases'],
  ['types', 'Types'],
  ['enums', 'Enums'],
  ['variables', 'Variables']
]);

const preferredOrder = [...categoryLabels.keys()];

function yamlString(value) {
  return JSON.stringify(value);
}

function titleCase(segment) {
  return segment
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function listMarkdownFiles(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

const lines = [
  `- name: ${yamlString('Overview')}`,
  `  href: ${yamlString('index.md')}`
];

const rootEntries = fs.readdirSync(apiDir, { withFileTypes: true });

const extraRootFiles = rootEntries
  .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'index.md')
  .map((entry) => entry.name)
  .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));

for (const file of extraRootFiles) {
  const name = path.basename(file, '.md');
  lines.push(`- name: ${yamlString(name)}`);
  lines.push(`  href: ${yamlString(file)}`);
}

const subdirs = rootEntries
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort((a, b) => {
    const ai = preferredOrder.indexOf(a);
    const bi = preferredOrder.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b, 'en', { sensitivity: 'base' });
  });

for (const dirName of subdirs) {
  const files = listMarkdownFiles(path.join(apiDir, dirName));
  if (files.length === 0) continue;

  const groupLabel = categoryLabels.get(dirName) ?? titleCase(dirName);
  lines.push(`- name: ${yamlString(groupLabel)}`);
  lines.push('  items:');
  for (const file of files) {
    const itemName = path.basename(file, '.md');
    lines.push(`    - name: ${yamlString(itemName)}`);
    lines.push(`      href: ${yamlString(`${dirName}/${file}`)}`);
  }
}

fs.writeFileSync(path.join(apiDir, 'toc.yml'), `${lines.join('\n')}\n`, 'utf8');
