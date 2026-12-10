export interface SchoolTenant {
  id: string;
  code: string;
  name: string;
  city: string;
  motto: string;
  accentHex: string;
  badgeLabel: string;
}

export const DEFAULT_SCHOOL_ID = 'UMUM-NASIONAL';

export const SCHOOL_TENANTS: SchoolTenant[] = [
  {
    id: 'UMUM-NASIONAL',
    code: 'NASIONAL',
    name: 'PintarVerse Nasional (Umum)',
    city: 'Indonesia',
    motto: 'Terbuka untuk seluruh siswa SD & SMP se-Indonesia',
    accentHex: '#2563EB',
    badgeLabel: 'Nasional',
  },
  {
    id: 'SUKMA-4C',
    code: 'SUKMA4C',
    name: 'Kampus Sukma 4C',
    city: 'Komunitas Pionir',
    motto: 'Kampus perintis PintarVerse · Belajar Ceria & Berprestasi',
    accentHex: '#059669',
    badgeLabel: 'Pionir',
  },
  {
    id: 'SDN-NUSANTARA-01',
    code: 'NUSANTARA01',
    name: 'SDN Nusantara 01',
    city: 'Jawa Timur',
    motto: 'Mandiri, Cerdas, dan Berkarakter',
    accentHex: '#7C3AED',
    badgeLabel: 'SD Mitra',
  },
  {
    id: 'SMPN-MERDEKA-08',
    code: 'MERDEKA08',
    name: 'SMPN Merdeka 08',
    city: 'Nasional',
    motto: 'Eksplorasi Sains, Literasi, dan Olimpiade',
    accentHex: '#0F766E',
    badgeLabel: 'SMP Mitra',
  },
];

export function getSchoolById(schoolId?: string | null): SchoolTenant {
  const normalized = String(schoolId || '').trim().toUpperCase();
  return (
    SCHOOL_TENANTS.find(
      (s) => s.id.toUpperCase() === normalized || s.code.toUpperCase() === normalized,
    ) || SCHOOL_TENANTS[0]
  );
}

export function resolveSchoolDisplayName(schoolId?: string | null, customName?: string | null): string {
  if (customName && customName.trim().length >= 2) {
    return customName.trim();
  }
  return getSchoolById(schoolId).name;
}
