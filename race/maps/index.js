// loadMap(mapId, { renderer, scene, onProgress, phone }) -> { group, cameras, path, height, info, update(dt, camera), dispose() }
import { Kit } from './kit.js';
import { loadSlim } from './slim.js';

export const MAPS = [
  { id: 'canyon_valleys', name: 'Canyon valleys' }, { id: 'mountain_forest', name: 'Mountain forest' }, { id: 'algiers_city', name: 'Algiers city' },
  { id: 'desert_dunes', name: 'Desert dunes' }, { id: 'port_industrial', name: 'Port' }, { id: 'subway_tunnels', name: 'Subway tunnels' },
];
let sizes = null;
export async function loadMap(mapId, { renderer, scene, onProgress, phone = false, live = false }) {
  if (!MAPS.some(m => m.id === mapId)) throw new Error(`There is no map called "${mapId}"`);
  const def = await import(`./${mapId}.js`); sizes ||= await fetch('public/assets/maps/sizes.json').then(r => r.json(), () => ({})).catch(() => ({}));
  if (phone && live) await loadSlim().catch(e => console.warn('No light models', e));
  const kit = new Kit(mapId, renderer, scene, { phone, live });
  try { await kit.load({ ...def.info, sizes, onProgress }); await def.build(kit); } catch (e) { kit.dispose(); throw e; }
  return { group: kit.root, cameras: kit.cameras, path: def.path, height: def.height, sea: def.sea || null, info: def.info, kit, update: (dt, cam, force) => kit.update(dt, cam, force), dispose: () => kit.dispose() };
}
