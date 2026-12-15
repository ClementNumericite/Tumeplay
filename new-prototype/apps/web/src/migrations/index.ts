import * as migration_20261215_194820_initial from './20261215_194820_initial';

export const migrations = [
  {
    up: migration_20261215_194820_initial.up,
    down: migration_20261215_194820_initial.down,
    name: '20261215_194820_initial'
  },
];
