import * as migration_20261215_194820_initial from './20261215_194820_initial';
import * as migration_20261215_211130_referent_password_reset from './20261215_211130_referent_password_reset';
import * as migration_20261215_213531_payload_jobs from './20261215_213531_payload_jobs';
import * as migration_20261215_220000_pilotage_views from './20261215_220000_pilotage_views';
import * as migration_20261215_225208_plafond_sms_par_jour from './20261215_225208_plafond_sms_par_jour';

export const migrations = [
  {
    up: migration_20261215_194820_initial.up,
    down: migration_20261215_194820_initial.down,
    name: '20261215_194820_initial',
  },
  {
    up: migration_20261215_211130_referent_password_reset.up,
    down: migration_20261215_211130_referent_password_reset.down,
    name: '20261215_211130_referent_password_reset',
  },
  {
    up: migration_20261215_213531_payload_jobs.up,
    down: migration_20261215_213531_payload_jobs.down,
    name: '20261215_213531_payload_jobs',
  },
  {
    up: migration_20261215_220000_pilotage_views.up,
    down: migration_20261215_220000_pilotage_views.down,
    name: '20261215_220000_pilotage_views',
  },
  {
    up: migration_20261215_225208_plafond_sms_par_jour.up,
    down: migration_20261215_225208_plafond_sms_par_jour.down,
    name: '20261215_225208_plafond_sms_par_jour'
  },
];
