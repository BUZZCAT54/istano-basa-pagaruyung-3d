import type {
  CameraPreset,
  CameraPresetKey,
  MeshNodeName,
  SpotConfig,
  SpotId,
  ZoneConfig,
  ZoneId,
  ZoneMeshNodeName,
} from '../types/tour';

/**
 * Skala koordinat dalam meter:
 * - Pusat bangunan utama Istano Basa Pagaruyung berada di [0, 0, 0] menghadap +Z.
 * - Halaman batu Laman Rangkiang dan Tabuah Larangan membentang di sumbu +Z (z ≈ 16m s/d 32m).
 * - Latar perbukitan Bukit Barisan berada di sisi cakrawala (+Z jauh dan -Z jauh).
 */
export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  AERIAL: {
    position: [31, 21.5, 48],
    target: [-2.8, 5.8, 10.5],
    fov: 45,
  },
  ZONE_ISTANO: {
    position: [-4.5, 10.4, 33.5],
    target: [-2.8, 7.6, 0.5],
    fov: 44,
  },
  ZONE_RANGKIANG: {
    position: [23, 12.0, 44],
    target: [-3.5, 3.2, 22.0],
    fov: 44,
  },
};

export const ZONES: Record<ZoneId, ZoneConfig> = {
  ISTANO_UTAMA: {
    id: 'ISTANO_UTAMA',
    meshName: 'HIT_ZONE_ISTANO',
    targetMode: 'ZONE_ISTANO',
    title: 'ISTANO UTAMA',
    headline: 'PILIH LANTAI',
    subtitle: 'BANGUNAN UTAMA TIGA TINGKAT DAN SEBELAS GONJONG',
    hudCode: 'ISTANO UTAMA · TIGA LANTAI',
    markerPosition: [0, 18.6, 1.0],
    camera: CAMERA_PRESETS.ZONE_ISTANO,
  },
  LAMAN_RANGKIANG: {
    id: 'LAMAN_RANGKIANG',
    meshName: 'HIT_ZONE_RANGKIANG',
    targetMode: 'ZONE_RANGKIANG',
    title: 'LAMAN RANGKIANG',
    headline: 'PILIH RANGKIANG',
    subtitle: 'DERETAN LUMBUNG ADAT DAN TABUAH LARANGAN',
    hudCode: 'LAMAN RANGKIANG · HALAMAN ADAT',
    markerPosition: [0, 7.8, 23.8],
    camera: CAMERA_PRESETS.ZONE_RANGKIANG,
  },
};

export const ZONE_LIST: ZoneConfig[] = [
  ZONES.ISTANO_UTAMA,
  ZONES.LAMAN_RANGKIANG,
];

export const SPOTS: Record<SpotId, SpotConfig> = {
  SPOT_LANTAI_1: {
    id: 'SPOT_LANTAI_1',
    meshName: 'SPOT_LANTAI_1',
    zone: 'ISTANO_UTAMA',
    title: 'LANTAI 01 · RUANG SINGGASANA',
    hudCode: 'ISTANO UTAMA · LANTAI 01 · RUANG SINGGASANA',
    cardTitle: 'MAHLIGAI DUSK',
    philosophy:
      'Ruang utama pelaksanaan musyawarah adat dan perhelatan kebesaran Raja Alam Minangkabau, ditopang tiang kayu berukir falsafah alam takambang jadi guru.',
    theme: 'MAHLIGAI_DUSK',
    cameraOverview: {
      position: [9.5, 4.6, 16.5],
      target: [0, 3.4, 3.0],
      fov: 42,
    },
    cameraPov: {
      position: [0, 3.55, 4.75],
      target: [0, 2.8, 28],
      fov: 57,
    },
  },
  SPOT_LANTAI_2: {
    id: 'SPOT_LANTAI_2',
    meshName: 'SPOT_LANTAI_2',
    zone: 'ISTANO_UTAMA',
    title: 'LANTAI 02 · ANJUANG PERANGINAN',
    hudCode: 'LANTAI 02 · ANJUANG PERANGINAN · SISI BARAT',
    cardTitle: 'MAHLIGAI DUSK',
    philosophy:
      'Anjungan tinggi tempat putri raja memandang halaman istana dan bentang Bukit Barisan, melambangkan ketenangan batin serta keluhuran budi pekerti.',
    theme: 'MAHLIGAI_DUSK',
    cameraOverview: {
      position: [-16.5, 8.8, 17.5],
      target: [-9.5, 7.2, 3.2],
      fov: 42,
    },
    cameraPov: {
      position: [-11.8, 7.45, 5.15],
      target: [0.5, 4.6, 28],
      fov: 56,
    },
  },
  SPOT_LANTAI_3: {
    id: 'SPOT_LANTAI_3',
    meshName: 'SPOT_LANTAI_3',
    zone: 'ISTANO_UTAMA',
    title: 'LANTAI 03 · MAHLIGAI PUNCAK',
    hudCode: 'ISTANO UTAMA · LANTAI 03 · MAHLIGAI PUNCAK',
    cardTitle: 'MAHLIGAI DUSK',
    philosophy:
      'Ruang tertinggi di bawah sebelas atap gonjong yang melambangkan puncak kebijaksanaan kepemimpinan serta tempat penyimpanan pusaka kehormatan kaum.',
    theme: 'MAHLIGAI_DUSK',
    cameraOverview: {
      position: [0, 14.5, 18.5],
      target: [0, 11.4, 2.0],
      fov: 42,
    },
    cameraPov: {
      position: [0, 11.85, 4.25],
      target: [0, 6.6, 28],
      fov: 58,
    },
  },
  SPOT_RANGKIANG_SITINJAU: {
    id: 'SPOT_RANGKIANG_SITINJAU',
    meshName: 'SPOT_RANGKIANG_SITINJAU',
    zone: 'LAMAN_RANGKIANG',
    title: 'RANGKIANG SITINJAU LAUIK',
    hudCode: 'LAMAN RANGKIANG · RANGKIANG SITINJAU LAUIK',
    cardTitle: 'LAMAN ADAT',
    philosophy:
      'Lumbung bertiang empat yang menyimpan hasil bumi untuk menjamu tamu kehormatan serta membiayai keperluan perhelatan adat nagari.',
    theme: 'LAMAN_ADAT',
    cameraOverview: {
      position: [-18.5, 6.2, 30.5],
      target: [-12.6, 3.2, 20.2],
      fov: 40,
    },
    cameraPov: {
      position: [-10.1, 1.72, 24.8],
      target: [-2.5, 7.6, 0],
      fov: 56,
    },
  },
  SPOT_RANGKIANG_SIBAYAU: {
    id: 'SPOT_RANGKIANG_SIBAYAU',
    meshName: 'SPOT_RANGKIANG_SIBAYAU',
    zone: 'LAMAN_RANGKIANG',
    title: 'RANGKIANG SIBAYAU-BAYAU',
    hudCode: 'LAMAN RANGKIANG · RANGKIANG SIBAYAU-BAYAU',
    cardTitle: 'LAMAN ADAT',
    philosophy:
      'Lumbung bertiang enam penyangga kebutuhan pangan harian keluarga besar istana, mencerminkan keteraturan pengelolaan rezeki secara berkesinambungan.',
    theme: 'LAMAN_ADAT',
    cameraOverview: {
      position: [-10.5, 6.4, 36.2],
      target: [-5.6, 3.2, 26.2],
      fov: 40,
    },
    cameraPov: {
      position: [-1.5, 1.72, 31.8],
      target: [-1.0, 7.8, 0],
      fov: 56,
    },
  },
  SPOT_RANGKIANG_SITANGGUANG: {
    id: 'SPOT_RANGKIANG_SITANGGUANG',
    meshName: 'SPOT_RANGKIANG_SITANGGUANG',
    zone: 'LAMAN_RANGKIANG',
    title: 'RANGKIANG SITANGGUANG LAPA',
    hudCode: 'LAMAN RANGKIANG · RANGKIANG SITANGGUANG LAPA',
    cardTitle: 'LAMAN ADAT',
    philosophy:
      'Lumbung cadangan masa paceklik dan bencana yang disiapkan khusus untuk menolong masyarakat sekitar agar terhindar dari kelaparan.',
    theme: 'LAMAN_ADAT',
    cameraOverview: {
      position: [10.5, 6.4, 36.2],
      target: [5.6, 3.2, 26.2],
      fov: 40,
    },
    cameraPov: {
      position: [1.5, 1.72, 31.8],
      target: [1.0, 7.8, 0],
      fov: 56,
    },
  },
  SPOT_TABUAH: {
    id: 'SPOT_TABUAH',
    meshName: 'SPOT_TABUAH',
    zone: 'LAMAN_RANGKIANG',
    title: 'TABUAH LARANGAN',
    hudCode: 'LAMAN RANGKIANG · TABUAH LARANGAN',
    cardTitle: 'LAMAN ADAT',
    philosophy:
      'Bedug besar bersejarah di pelataran istana yang hanya ditabuh pada peristiwa genting atau upacara adat agung sebagai penanda persatuan nagari.',
    theme: 'LAMAN_ADAT',
    cameraOverview: {
      position: [18.5, 6.0, 30.5],
      target: [12.6, 2.8, 20.2],
      fov: 40,
    },
    cameraPov: {
      position: [9.6, 1.72, 26.4],
      target: [4.0, 7.6, 0],
      fov: 56,
    },
  },
};

export const SPOTS_LIST: SpotConfig[] = Object.values(SPOTS);

export function getSpotsByZone(zone: ZoneId): SpotConfig[] {
  return SPOTS_LIST.filter((spot) => spot.zone === zone);
}

export const ZONE_MESH_MAP: Record<ZoneMeshNodeName, ZoneId> = {
  HIT_ZONE_ISTANO: 'ISTANO_UTAMA',
  HIT_ZONE_RANGKIANG: 'LAMAN_RANGKIANG',
};

export function isSpotId(mesh: MeshNodeName): mesh is SpotId {
  return mesh in SPOTS;
}

export function isZoneMesh(mesh: MeshNodeName): mesh is ZoneMeshNodeName {
  return mesh in ZONE_MESH_MAP;
}
