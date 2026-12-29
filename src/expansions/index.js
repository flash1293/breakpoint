// Plugin registry for expansion enemies. Each plugin owns one id and hooks into EnemySystem.
import { EXPANSION_IDS } from './types.js';
import underminer_plugin from './plugins/underminer.js';
import harpooner_plugin from './plugins/harpooner.js';
import cinder_plugin from './plugins/cinder.js';
import rampart_plugin from './plugins/rampart.js';
import magcrane_plugin from './plugins/magcrane.js';
import mirage_plugin from './plugins/mirage.js';
import null_plugin from './plugins/null.js';
import watcher_plugin from './plugins/watcher.js';
import sower_plugin from './plugins/sower.js';
import vulture_plugin from './plugins/vulture.js';

const registered_underminer = { id: 'underminer', ...underminer_plugin };
const registered_harpooner = { id: 'harpooner', ...harpooner_plugin };
const registered_cinder = { id: 'cinder', ...cinder_plugin };
const registered_rampart = { id: 'rampart', ...rampart_plugin };
const registered_magcrane = { id: 'magcrane', ...magcrane_plugin };
const registered_mirage = { id: 'mirage', ...mirage_plugin };
const registered_null = { id: 'null', ...null_plugin };
const registered_watcher = { id: 'watcher', ...watcher_plugin };
const registered_sower = { id: 'sower', ...sower_plugin };
const registered_vulture = { id: 'vulture', ...vulture_plugin };
export const EXPANSION_PLUGINS = {
  underminer: registered_underminer,
  harpooner: registered_harpooner,
  cinder: registered_cinder,
  rampart: registered_rampart,
  magcrane: registered_magcrane,
  mirage: registered_mirage,
  null: registered_null,
  watcher: registered_watcher,
  sower: registered_sower,
  vulture: registered_vulture,
};
export const EXPANSION_PLUGIN_LIST = EXPANSION_IDS.map((id) => EXPANSION_PLUGINS[id]).filter(Boolean);
