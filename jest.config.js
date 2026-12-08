// Two test projects: the React app (jsdom) and the Vercel API code (Node).
export default {
  projects: [
    {
      displayName: 'web',
      // Each project sees only its own folder. Coverage of untested files then
      // compiles every file with its own project's settings (JSX, Vite types).
      roots: ['<rootDir>/src'],
      preset: 'ts-jest',
      testEnvironment: 'jsdom',
      setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
        '\\.(png|jpe?g|gif|svg|webp)$': '<rootDir>/src/__mocks__/fileMock.ts',
      },
      transform: {
        '^.+\\.(ts|tsx)$': [
          'ts-jest',
          {
            tsconfig: {
              jsx: 'react-jsx',
              esModuleInterop: true,
              allowSyntheticDefaultImports: true,
              // vite/client declares image imports (logo.png) for the type check.
              types: ['jest', '@testing-library/jest-dom', 'node', 'vite/client'],
              lib: ['ES2022', 'DOM', 'DOM.Iterable'],
            },
          },
        ],
      },
      testMatch: ['<rootDir>/src/**/__tests__/**/*.(ts|tsx)', '<rootDir>/src/**/*.(test|spec).(ts|tsx)'],
      moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
      testPathIgnorePatterns: ['<rootDir>/node_modules/', '<rootDir>/dist/'],
      transformIgnorePatterns: ['node_modules/(?!(.*\\.mjs$|@mui|@emotion|@reduxjs))'],
    },
    {
      displayName: 'api',
      roots: ['<rootDir>/server'],
      testEnvironment: 'node',
      moduleNameMapper: {
        // The API code is ESM and imports './rest.js'; Jest resolves the .ts file.
        '^(\\.{1,2}/.*)\\.js$': '$1',
      },
      transform: {
        '^.+\\.ts$': [
          'ts-jest',
          {
            tsconfig: {
              module: 'commonjs',
              moduleResolution: 'node',
              esModuleInterop: true,
              target: 'ES2022',
              lib: ['ES2023'],
              types: ['jest', 'node'],
            },
          },
        ],
      },
      testMatch: ['<rootDir>/server/**/__tests__/**/*.test.ts'],
      moduleFileExtensions: ['ts', 'js', 'json'],
    },
  ],
  collectCoverageFrom: [
    'src/**/*.(ts|tsx)',
    'server/**/*.ts',
    '!src/**/*.d.ts',
    '!src/setupTests.ts',
    '!src/__mocks__/**',
    // Reads Vite's import.meta.env, which CommonJS tests cannot load: every test
    // uses src/__mocks__/config.ts instead (see src/setupTests.ts).
    '!src/config.ts',
    '!**/__tests__/**',
    '!src/**/*.stories.(ts|tsx)',
  ],
};
