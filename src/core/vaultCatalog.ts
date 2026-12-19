import type { VaultRoomVariant } from './types';

export interface VaultWingMeta {
  code: string;
  id: string;
  name: string;
  themeColor: number;
  accentColor: number;
  signatureProp: string;
  movingMechanism: string;
}

export const VAULT_WINGS: VaultWingMeta[] = [
  { code: 'TR', id: 'tide_registry', name: 'Tide Registry', themeColor: 0x3b6c7a, accentColor: 0x7cb8c9, signatureProp: 'brass tidal astrolabe & stone ledger pedestals', movingMechanism: 'counterweighted sluice gate' },
  { code: 'TO', id: 'terraced_orchard', name: 'Terraced Orchard', themeColor: 0x4b6e44, accentColor: 0x8bb879, signatureProp: 'subterranean planters & copper irrigation troughs', movingMechanism: 'sliding stone planter screen' },
  { code: 'GC', id: 'glass_choir', name: 'Glass Choir', themeColor: 0x5d8299, accentColor: 0xaad6ee, signatureProp: 'tall resonant stained-glass prism arches', movingMechanism: 'pivoting acoustic shutter' },
  { code: 'SD', id: 'surveyors_drift', name: "Surveyors' Drift", themeColor: 0x7b6345, accentColor: 0xd0b07a, signatureProp: 'theodolite plinths, tripod racks & carved datum maps', movingMechanism: 'rolling iron track bulkhead' },
  { code: 'AO', id: 'ash_observatory', name: 'Ash Observatory', themeColor: 0x5c3c36, accentColor: 0xe07b42, signatureProp: 'basalt oculus dome & volcanic ash sample drawers', movingMechanism: 'sliding basalt blast shutter' },
  { code: 'CU', id: 'customs_underworks', name: 'Customs Underworks', themeColor: 0x625a4d, accentColor: 0xb6a485, signatureProp: 'winch chains, contraband lockers & cargo rails', movingMechanism: 'hinged iron portcullis grate' },
  { code: 'LH', id: 'lantern_hospice', name: 'Lantern Hospice', themeColor: 0x8a6d3b, accentColor: 0xffc66e, signatureProp: 'warm alabaster lantern niches & stone resting benches', movingMechanism: 'folding brass screen panel' },
  { code: 'FV', id: 'fern_vale', name: 'Fern Vale', themeColor: 0x395e44, accentColor: 0x6fb382, signatureProp: 'mossy cavern boulders, fern beds & spring basin', movingMechanism: 'hidden root-lined stone slab' },
  { code: 'KG', id: 'keepers_galleries', name: "Keeper's Galleries", themeColor: 0x544b66, accentColor: 0xc2a86b, signatureProp: 'vitrine display plinths, artifact pedestals & reliefs', movingMechanism: 'sliding vault display wall' },
  { code: 'OT', id: 'obsidian_tribunal', name: 'Obsidian Tribunal', themeColor: 0x262a31, accentColor: 0xd4a457, signatureProp: 'stepped obsidian dais, monolith pillars & gilded brazier', movingMechanism: 'twin sliding obsidian monolith doors' },
];

const ARCHETYPES: Array<{
  archetype: VaultRoomVariant['archetype'];
  suffix: string;
  baseW: number;
  baseD: number;
  baseH: number;
  elevOffset: number;
}> = [
  { archetype: 'hero_chamber', suffix: 'Hero Chamber', baseW: 10, baseD: 12, baseH: 5.4, elevOffset: 0 },
  { archetype: 'corridor_turn', suffix: 'Angled Turn Passage', baseW: 4.5, baseD: 6.5, baseH: 3.8, elevOffset: 0 },
  { archetype: 'stair_transition', suffix: 'Elevation Stair Landing', baseW: 5.0, baseD: 7.5, baseH: 4.8, elevOffset: -1.8 },
  { archetype: 'service_tunnel', suffix: 'Service Tunnel', baseW: 3.2, baseD: 9.0, baseH: 3.0, elevOffset: -1.8 },
  { archetype: 'hidden_return', suffix: 'Hidden Return Passage', baseW: 2.8, baseD: 8.5, baseH: 2.9, elevOffset: -0.6 },
  { archetype: 'alcove_vault', suffix: 'Relic Alcove Vault', baseW: 6.0, baseD: 6.5, baseH: 4.2, elevOffset: 0 },
  { archetype: 'gallery_bridge', suffix: 'Upper Gallery Bridge', baseW: 4.4, baseD: 10.0, baseH: 4.6, elevOffset: 2.4 },
  { archetype: 'cistern_room', suffix: 'Lower Basin Chamber', baseW: 8.5, baseD: 8.5, baseH: 4.5, elevOffset: -2.4 },
  { archetype: 'archive_cell', suffix: 'Storage & Ledger Cell', baseW: 5.5, baseD: 7.0, baseH: 3.6, elevOffset: 0 },
  { archetype: 'tribunal_antechamber', suffix: 'Sealed Antechamber', baseW: 7.0, baseD: 8.0, baseH: 4.8, elevOffset: 0.6 },
];

/**
 * Generates 100 distinct authored Obsidian Vault room specifications
 * (10 visually distinct wings × 10 unique room archetypes/dimensions/elevations — never cloned IDs).
 */
export function generateVault100RoomCatalog(): VaultRoomVariant[] {
  const rooms: VaultRoomVariant[] = [];
  VAULT_WINGS.forEach((wing, wi) => {
    ARCHETYPES.forEach((arch, ai) => {
      const roomNum = wi * 10 + ai + 1;
      const padded = String(roomNum).padStart(3, '0');
      const roomId = `VLT-${wing.code}-${padded}`;
      const nextId = ai < 9 ? `VLT-${wing.code}-${String(roomNum + 1).padStart(3, '0')}` : 'VLT-SPINE-HUB';
      const prevId = ai > 0 ? `VLT-${wing.code}-${String(roomNum - 1).padStart(3, '0')}` : 'VLT-SPINE-HUB';
      const wVar = Number((arch.baseW + ((wi * 3 + ai) % 5) * 0.4).toFixed(1));
      const dVar = Number((arch.baseD + ((wi * 2 + ai * 3) % 4) * 0.5).toFixed(1));
      const hVar = Number((arch.baseH + ((wi + ai) % 3) * 0.3).toFixed(1));

      rooms.push({
        roomId,
        wingCode: wing.code,
        wingName: wing.name,
        roomNumber: roomNum,
        title: `${wing.name} — ${arch.suffix}`,
        archetype: arch.archetype,
        widthM: wVar,
        depthM: dVar,
        heightM: hVar,
        elevationM: Number((arch.elevOffset + (wi % 3) * 0.2).toFixed(2)),
        connections: ai === 4 ? [prevId, nextId, `VLT-${wing.code}-${String(wi * 10 + 1).padStart(3, '0')}`] : [prevId, nextId],
        movingMechanism: wing.movingMechanism,
        props: [wing.signatureProp, 'clue display plinth', 'treasure relic shelf', 'wall lantern bracket'],
        interactionAnchors: [
          `ANCHOR_${roomId}_ENTRY`,
          `ANCHOR_${roomId}_INSPECT_01`,
          `ANCHOR_${roomId}_MECHANISM`,
          ...(ai === 4 ? [`ANCHOR_${roomId}_SECRET_RETURN`] : []),
        ],
      });
    });
  });
  return rooms;
}
