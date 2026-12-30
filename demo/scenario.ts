/**
 * Ocean Research Platform: a fictional project whose history is written to a
 * real Git repository by `npm run demo:build`. People and data are invented.
 */

export type DemoStep =
  | {
      readonly kind: 'commit';
      readonly message: string;
      readonly author: DemoAuthor;
      readonly add?: readonly string[];
      readonly edit?: readonly string[];
      readonly move?: readonly (readonly [string, string])[];
      readonly remove?: readonly string[];
    }
  | { readonly kind: 'branch'; readonly name: string }
  | { readonly kind: 'merge'; readonly name: string; readonly message: string; readonly author: DemoAuthor };

export type DemoAuthor = 'Marina Demo' | 'Reef Example' | 'Tide Sample';

export const DEMO_NAME = 'ocean-research-platform';
/** First commit date; later steps follow in fixed intervals. */
export const DEMO_START = Date.UTC(2023, 2, 6, 9, 30);
export const DEMO_INTERVAL_DAYS = 11;

const within = (folder: string, ...names: string[]): string[] =>
  names.map((name) => `${folder}/${name}`);

export const DEMO_STEPS: readonly DemoStep[] = [
  {
    kind: 'commit',
    message: 'Start the Ocean Research Platform',
    author: 'Marina Demo',
    add: ['README.md', 'LICENSE', 'package.json', '.gitignore'],
  },
  {
    kind: 'commit',
    message: 'Add buoy reader and shared units',
    author: 'Marina Demo',
    add: within('src', 'index.ts', 'buoy.ts', 'units.ts'),
    edit: ['package.json'],
  },
  {
    kind: 'commit',
    message: 'Store depth and temperature profiles',
    author: 'Reef Example',
    add: within('src', 'profile.ts', 'storage.ts'),
    edit: ['src/index.ts', 'src/buoy.ts'],
  },
  {
    kind: 'commit',
    message: 'Fix salinity conversion near freezing point',
    author: 'Marina Demo',
    edit: ['src/units.ts'],
  },
  {
    kind: 'commit',
    message: 'Introduce the HTTP API module',
    author: 'Reef Example',
    add: [
      ...within('api', 'server.py', 'schema.py', 'openapi.yaml'),
      ...within('api/routes', 'stations.py', 'profiles.py', 'health.py'),
    ],
    edit: ['README.md', 'package.json'],
  },
  {
    kind: 'commit',
    message: 'Add tests for units, profiles and API routes',
    author: 'Tide Sample',
    add: within(
      'tests',
      'units.test.ts',
      'profile.test.ts',
      'storage.test.ts',
      'test_stations.py',
      'test_profiles.py',
    ),
    edit: ['package.json', 'src/profile.ts'],
  },
  {
    kind: 'commit',
    message: 'Validate station identifiers',
    author: 'Tide Sample',
    edit: ['api/schema.py', 'api/routes/stations.py', 'tests/test_stations.py'],
  },
  { kind: 'branch', name: 'feature/depth-map' },
  {
    kind: 'commit',
    message: 'Draft the depth map renderer',
    author: 'Marina Demo',
    add: within('visualization', 'depthMap.ts', 'palette.ts', 'viewport.css'),
  },
  {
    kind: 'commit',
    message: 'Shade the sea floor by slope',
    author: 'Marina Demo',
    add: within('visualization/shaders', 'seafloor.glsl', 'water.glsl'),
    edit: ['visualization/depthMap.ts'],
  },
  { kind: 'branch', name: 'main' },
  {
    kind: 'commit',
    message: 'Retry interrupted buoy downloads',
    author: 'Reef Example',
    edit: ['src/buoy.ts', 'src/storage.ts'],
  },
  {
    kind: 'merge',
    name: 'feature/depth-map',
    message: "Merge branch 'feature/depth-map'",
    author: 'Reef Example',
  },
  {
    kind: 'commit',
    message: 'Add sample imagery and brand assets',
    author: 'Tide Sample',
    add: within('assets', 'logo.svg', 'station-map.png', 'coral-survey.png', 'kelp-forest.jpg'),
    edit: ['README.md'],
  },
  {
    kind: 'commit',
    message: 'Prototype current forecasting',
    author: 'Marina Demo',
    add: within('src', 'forecast.ts', 'legacyForecast.ts'),
    edit: ['src/index.ts', 'src/profile.ts'],
  },
  {
    kind: 'commit',
    message: 'Refactor source tree into core, sensors and analysis',
    author: 'Marina Demo',
    move: [
      ['src/units.ts', 'src/core/units.ts'],
      ['src/storage.ts', 'src/core/storage.ts'],
      ['src/buoy.ts', 'src/sensors/buoy.ts'],
      ['src/profile.ts', 'src/analysis/profile.ts'],
      ['src/forecast.ts', 'src/analysis/forecast.ts'],
      ['tests/units.test.ts', 'tests/core/units.test.ts'],
      ['tests/storage.test.ts', 'tests/core/storage.test.ts'],
      ['tests/profile.test.ts', 'tests/analysis/profile.test.ts'],
    ],
    add: [
      ...within('src/core', 'config.ts', 'errors.ts'),
      ...within('src/sensors', 'registry.ts', 'glider.ts'),
      'src/analysis/smoothing.ts',
    ],
    edit: ['src/index.ts'],
    remove: ['src/legacyForecast.ts'],
  },
  {
    kind: 'commit',
    message: 'Cover glider parsing',
    author: 'Tide Sample',
    add: ['tests/sensors/glider.test.ts', 'tests/sensors/registry.test.ts'],
    edit: ['src/sensors/glider.ts'],
  },
  {
    kind: 'commit',
    message: 'Write the documentation guide',
    author: 'Reef Example',
    add: within(
      'docs',
      'getting-started.md',
      'architecture.md',
      'data-model.md',
      'field-manual.md',
      'glossary.md',
    ),
    edit: ['README.md'],
  },
  {
    kind: 'commit',
    message: 'Document every API endpoint',
    author: 'Reef Example',
    add: within('docs/api', 'stations.md', 'profiles.md', 'errors.md'),
    edit: ['api/openapi.yaml', 'docs/architecture.md'],
  },
  {
    kind: 'commit',
    message: 'Tune forecast smoothing window',
    author: 'Marina Demo',
    edit: ['src/analysis/smoothing.ts', 'src/analysis/forecast.ts'],
  },
  { kind: 'branch', name: 'feature/current-globe' },
  {
    kind: 'commit',
    message: 'Sketch an interactive current globe',
    author: 'Marina Demo',
    add: within('visualization/globe', 'globe.ts', 'particles.ts', 'camera.ts', 'globe.css'),
    edit: ['visualization/palette.ts'],
  },
  {
    kind: 'commit',
    message: 'Animate surface currents',
    author: 'Marina Demo',
    add: within('visualization/shaders', 'currents.glsl', 'atmosphere.glsl'),
    edit: ['visualization/globe/particles.ts', 'visualization/globe/globe.ts'],
  },
  {
    kind: 'commit',
    message: 'Test globe camera limits',
    author: 'Tide Sample',
    add: ['tests/visualization/camera.test.ts', 'tests/visualization/palette.test.ts'],
    edit: ['visualization/globe/camera.ts'],
  },
  { kind: 'branch', name: 'main' },
  {
    kind: 'commit',
    message: 'Cache station lookups',
    author: 'Reef Example',
    add: ['api/cache.py', 'tests/test_cache.py'],
    edit: ['api/routes/stations.py', 'api/server.py'],
  },
  {
    kind: 'merge',
    name: 'feature/current-globe',
    message: "Merge branch 'feature/current-globe'",
    author: 'Tide Sample',
  },
  {
    kind: 'commit',
    message: 'Replace the flat depth map with the globe',
    author: 'Marina Demo',
    remove: ['visualization/depthMap.ts', 'visualization/viewport.css'],
    edit: ['visualization/globe/globe.ts', 'docs/architecture.md', 'README.md'],
  },
  {
    kind: 'commit',
    message: 'Add salinity and oxygen charts',
    author: 'Tide Sample',
    add: within('visualization/charts', 'salinity.ts', 'oxygen.ts', 'axis.ts', 'charts.css'),
    edit: ['visualization/palette.ts', 'src/index.ts'],
  },
  {
    kind: 'commit',
    message: 'Publish expedition gallery images',
    author: 'Reef Example',
    add: within('assets', 'deep-glider.png', 'plankton-bloom.jpg', 'research-vessel.png'),
    edit: ['docs/field-manual.md'],
  },
  {
    kind: 'commit',
    message: 'Prepare the first stable release',
    author: 'Marina Demo',
    add: ['CHANGELOG.md', 'CONTRIBUTING.md', 'Dockerfile', 'tsconfig.json'],
    edit: ['README.md', 'package.json', 'docs/getting-started.md', 'api/server.py'],
  },
];
