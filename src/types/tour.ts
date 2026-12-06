export type TourMode =
  | 'AERIAL'
  | 'ZONE_ISTANO'
  | 'ZONE_RANGKIANG'
  | 'POV'
  | 'CARD_PREVIEW'
  | 'PASS_CONFIRMED';

export type ZoneId = 'ISTANO_UTAMA' | 'LAMAN_RANGKIANG';

export type ZoneMeshNodeName = 'HIT_ZONE_ISTANO' | 'HIT_ZONE_RANGKIANG';

export type IstanoSpotId =
  | 'SPOT_LANTAI_1'
  | 'SPOT_LANTAI_2'
  | 'SPOT_LANTAI_3';

export type RangkiangSpotId =
  | 'SPOT_RANGKIANG_SITINJAU'
  | 'SPOT_RANGKIANG_SIBAYAU'
  | 'SPOT_RANGKIANG_SITANGGUANG'
  | 'SPOT_TABUAH';

export type SpotId = IstanoSpotId | RangkiangSpotId;

export type MeshNodeName = ZoneMeshNodeName | SpotId;

export type PassTheme = 'MAHLIGAI_DUSK' | 'LAMAN_ADAT';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export type CameraPresetKey = 'AERIAL' | 'ZONE_ISTANO' | 'ZONE_RANGKIANG';

export interface ZoneConfig {
  id: ZoneId;
  meshName: ZoneMeshNodeName;
  targetMode: Extract<TourMode, 'ZONE_ISTANO' | 'ZONE_RANGKIANG'>;
  title: string;
  headline: string;
  subtitle: string;
  hudCode: string;
  markerPosition: [number, number, number];
  camera: CameraPreset;
}

export interface SpotConfig {
  id: SpotId;
  meshName: SpotId;
  zone: ZoneId;
  title: string;
  hudCode: string;
  cardTitle: string;
  philosophy: string;
  theme: PassTheme;
  cameraOverview: CameraPreset;
  cameraPov: CameraPreset;
}
