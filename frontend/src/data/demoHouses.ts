import type { House } from '../matching/house';

/** Demo households that are looking for one more roommate. Members are demo profiles. */
export const DEMO_HOUSES: House[] = [
  { id: 'h1', area: 'tlv', rent: 2900, about: 'שתי שותפות, בית רגוע ומלא צמחים. מחפשות שלישי/ת לחדר שמתפנה.', memberIds: ['d1', 'd9'] },
  { id: 'h2', area: 'ramatgan', rent: 3100, about: 'עובדים הרבה מהבית, בערבים משחקי קופסה. יש חדר גדול עם מרפסת.', memberIds: ['d2', 'd10'] },
  { id: 'h3', area: 'tlv', rent: 3000, about: 'בית מסודר, קמים מוקדם ומבשלים ביחד בשישי.', memberIds: ['d21', 'd22'] },
  { id: 'h4', area: 'tlv', rent: 2600, about: 'אירוחים, מוזיקה וקוקטיילים. הבית תמיד שמח.', memberIds: ['d4', 'd15'] },
];
