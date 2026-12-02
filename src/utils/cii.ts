import ciiJson from '../../cii.json';

/**
 * Cost Inflation Index (CII) Data & Financial Year Mapper
 */

const baseMap: Record<string, number> = {
  '2001-2002': 100,
  '2002-2003': 105,
  '2003-2004': 109,
  '2004-2005': 113,
  '2005-2006': 117,
  '2006-2007': 122,
  '2007-2008': 129,
  '2008-2009': 137,
  '2009-2010': 148,
  '2010-2011': 167,
  '2011-2012': 184,
  '2012-2013': 200,
  '2013-2014': 220,
  '2014-2015': 240,
  '2015-2016': 254,
  '2016-2017': 264,
  '2017-2018': 272,
  '2018-2019': 280,
  '2019-2020': 289,
  '2020-2021': 301,
  '2021-2022': 317,
  '2022-2023': 331,
  '2023-2024': 348,
  '2024-2025': 363,
  '2025-2026': 376,
  '2026-2027': 384,
  '2027-2028': 384,
};

// Merge dynamically from cii.json so any updates to cii.json are directly reflected
export const CII_MAP: Record<string, number> = {
  ...baseMap,
  ...Object.fromEntries(
    Object.entries(ciiJson || {}).map(([k, v]) => [k, typeof v === 'number' ? v : Number(v) || baseMap[k] || 384])
  ),
};

export function getFY(dateObj: Date): string {
  const month = dateObj.getMonth() + 1;
  const year = dateObj.getFullYear();

  if ((year <= 2001 && month < 4) || year < 2001) {
    return '2001-2002';
  } else {
    if (month < 4) {
      return `${year - 1}-${year}`;
    } else {
      return `${year}-${year + 1}`;
    }
  }
}

export function getCIIForDate(dateStr: string): number {
  const date = new Date(dateStr);
  const latestCII = CII_MAP['2026-2027'] || 384;
  if (isNaN(date.getTime())) return latestCII;
  const fy = getFY(date);
  return CII_MAP[fy] || latestCII;
}
