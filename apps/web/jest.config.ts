import { JestNextAppConfig } from '@fintech/jest-config';

export default {
  ...JestNextAppConfig,
  moduleNameMapper: {
    ...JestNextAppConfig.moduleNameMapper,
    '^@fintech/(.*)$': '<rootDir>/../../packages/$1/src',
  },
  // O ts-jest exige a API de compilador do TypeScript. A devDependency `typescript`
  // deste pacote aponta para o TS 6 (`npm:@typescript/typescript6`), como nos
  // demais pacotes do monorepo, então o transpiler resolve o compilador sozinho.
  // `rootDir` precisa ser explícito: sem ele o TS6 falha com TS5011 nos testes.
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: { rootDir: '.', declaration: false, declarationMap: false },
      },
    ],
  },
};
