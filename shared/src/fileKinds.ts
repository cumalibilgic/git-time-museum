import { baseName } from './paths.ts';

/** The exhibit families of the museum. Each file belongs to exactly one. */
export type FileKind =
  | 'script'
  | 'python'
  | 'code'
  | 'style'
  | 'document'
  | 'image'
  | 'config'
  | 'test'
  | 'other';

export const FILE_KINDS: readonly FileKind[] = [
  'script',
  'python',
  'code',
  'style',
  'document',
  'image',
  'config',
  'test',
  'other',
];

export const FILE_KIND_LABELS: Readonly<Record<FileKind, string>> = {
  script: 'JavaScript & TypeScript',
  python: 'Python',
  code: 'Other source code',
  style: 'Styles',
  document: 'Documents',
  image: 'Images',
  config: 'Data & configuration',
  test: 'Tests',
  other: 'Other files',
};

const LANGUAGES: Readonly<Record<string, readonly [FileKind, string]>> = {
  ts: ['script', 'TypeScript'],
  mts: ['script', 'TypeScript'],
  cts: ['script', 'TypeScript'],
  tsx: ['script', 'TypeScript JSX'],
  js: ['script', 'JavaScript'],
  mjs: ['script', 'JavaScript'],
  cjs: ['script', 'JavaScript'],
  jsx: ['script', 'JavaScript JSX'],
  vue: ['script', 'Vue component'],
  svelte: ['script', 'Svelte component'],
  py: ['python', 'Python'],
  pyi: ['python', 'Python stub'],
  ipynb: ['python', 'Jupyter notebook'],
  go: ['code', 'Go'],
  rs: ['code', 'Rust'],
  java: ['code', 'Java'],
  kt: ['code', 'Kotlin'],
  swift: ['code', 'Swift'],
  c: ['code', 'C'],
  h: ['code', 'C header'],
  cc: ['code', 'C++'],
  cpp: ['code', 'C++'],
  hpp: ['code', 'C++ header'],
  cs: ['code', 'C#'],
  rb: ['code', 'Ruby'],
  php: ['code', 'PHP'],
  dart: ['code', 'Dart'],
  lua: ['code', 'Lua'],
  scala: ['code', 'Scala'],
  sh: ['code', 'Shell script'],
  bash: ['code', 'Shell script'],
  ps1: ['code', 'PowerShell'],
  sql: ['code', 'SQL'],
  glsl: ['code', 'GLSL shader'],
  wgsl: ['code', 'WGSL shader'],
  html: ['code', 'HTML'],
  css: ['style', 'CSS'],
  scss: ['style', 'Sass'],
  sass: ['style', 'Sass'],
  less: ['style', 'Less'],
  md: ['document', 'Markdown'],
  mdx: ['document', 'MDX'],
  rst: ['document', 'reStructuredText'],
  txt: ['document', 'Plain text'],
  adoc: ['document', 'AsciiDoc'],
  pdf: ['document', 'PDF'],
  tex: ['document', 'LaTeX'],
  png: ['image', 'PNG image'],
  jpg: ['image', 'JPEG image'],
  jpeg: ['image', 'JPEG image'],
  gif: ['image', 'GIF image'],
  webp: ['image', 'WebP image'],
  avif: ['image', 'AVIF image'],
  svg: ['image', 'SVG image'],
  ico: ['image', 'Icon'],
  json: ['config', 'JSON'],
  jsonc: ['config', 'JSON'],
  yaml: ['config', 'YAML'],
  yml: ['config', 'YAML'],
  toml: ['config', 'TOML'],
  ini: ['config', 'INI'],
  xml: ['config', 'XML'],
  csv: ['config', 'CSV data'],
  env: ['config', 'Environment'],
  lock: ['config', 'Lock file'],
};

const WELL_KNOWN: Readonly<Record<string, readonly [FileKind, string]>> = {
  dockerfile: ['config', 'Dockerfile'],
  makefile: ['config', 'Makefile'],
  license: ['document', 'License'],
  readme: ['document', 'Document'],
  '.gitignore': ['config', 'Git configuration'],
  '.gitattributes': ['config', 'Git configuration'],
  '.editorconfig': ['config', 'Editor configuration'],
};

const TEST_NAME = /(?:^test_.+|.+[._-](?:test|spec))\.[a-z]+$/i;
const TEST_FOLDER = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\//i;

export interface FileClassification {
  readonly kind: FileKind;
  readonly label: string;
}

export function extensionOf(path: string): string {
  const name = baseName(path);
  const index = name.lastIndexOf('.');
  return index <= 0 ? '' : name.slice(index + 1).toLowerCase();
}

function lookup(
  table: Readonly<Record<string, readonly [FileKind, string]>>,
  key: string,
): readonly [FileKind, string] | undefined {
  // Names come from untrusted repositories: `constructor` must not hit the prototype.
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

export function classifyFile(path: string): FileClassification {
  const extension = extensionOf(path);
  const [kind, label] = lookup(WELL_KNOWN, baseName(path).toLowerCase()) ??
    lookup(LANGUAGES, extension) ?? [
      'other',
      extension ? `${extension.toUpperCase()} file` : 'Unclassified file',
    ];
  const isSource = kind === 'script' || kind === 'python' || kind === 'code';
  if (isSource && (TEST_NAME.test(baseName(path)) || TEST_FOLDER.test(path))) {
    return { kind: 'test', label: `${label} test` };
  }
  return { kind, label };
}
