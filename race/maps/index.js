// loadMap(mapId, { renderer, scene, onProgress, phone }) -> { group, cameras, path, height, info, update(dt, camera), dispose() }
import { BrickKit } from './bricks.js';
import { TOWNS } from './town.js';

export const MAPS = ['algiers_city', 'mountain_forest', 'desert_dunes', 'canyon_valleys', 'port_industrial', 'subway_tunnels'].map(id => ({ id, name: TOWNS[id].info.name }));
export async function loadMap(mapId, { renderer, scene, onProgress, phone = false, live = false }) {
  const def = TOWNS[mapId]; if (!def) throw new Error(`There is no map called "${mapId}"`); const kit = new BrickKit(mapId, renderer, scene, { phone, live });
  try { await kit.load({ onProgress }); await def.build(kit); } catch (e) { kit.dispose(); throw e; }
  return { group: kit.root, cameras: kit.cameras, path: def.path, height: def.height, sea: null, info: def.info, kit, update: (dt, cam, force) => kit.update(dt, cam, force), dispose: () => kit.dispose() };
}
