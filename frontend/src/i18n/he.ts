/**
 * Hebrew dictionary: the source of truth for every translatable UI string.
 * `en.ts` must have exactly the same keys (enforced by the type and by i18n.test.ts).
 * Placeholders use {name}. Data labels from src/data/questions.ts are not here yet (phase 2).
 */
export const he = {
  common: {
    appName: 'Shutafit',
    loading: 'טוען...',
    back: 'חזרה',
    next: 'המשך',
    save: 'שמירה',
    edit: 'עריכה',
    close: 'סגירה',
  },
  lang: {
    label: 'שפה',
    interfaceLanguage: 'שפת הממשק',
    he: 'עברית',
    en: 'English',
    hint: 'אפשר לשנות בכל רגע בהגדרות.',
    switchedTo: 'השפה שונתה לעברית',
  },
  nav: {
    main: 'ניווט ראשי',
    discover: 'גילוי',
    matches: 'התאמות',
    profile: 'הפרופיל שלי',
    newBadge: ' חדשות',
    home: 'לדף הבית',
    skip: 'דילוג לתוכן הראשי',
  },
  theme: {
    toLight: 'מעבר למצב בהיר',
    toDark: 'מעבר למצב כהה',
    light: 'מצב בהיר',
    dark: 'מצב כהה',
  },
  titles: {
    onboardingEdit: 'עריכת פרופיל ושאלון',
    onboardingNew: 'הרשמה ושאלון',
    login: 'התחברות והרשמה',
    discover: 'גילוי שותפים',
    profileOf: 'הפרופיל של {name}',
    profile: 'פרופיל',
    matches: 'ההתאמות שלי',
    chatWith: 'צ׳אט עם {name}',
    chat: 'צ׳אט',
    me: 'הפרופיל שלי',
    accessibility: 'הצהרת נגישות',
  },
  discover: {
    skipAction: 'לא הפעם: {name}',
    likeAction: 'מתאים לי: {name}',
    swipeHint: 'החלקה ימינה = מתאים לי · החלקה שמאלה = לא מתאים',
  },
  settings: {
    title: 'הגדרות',
    language: 'שפת הממשק',
    languageHint: 'בחירת השפה משנה גם את כיוון המסך.',
    darkMode: 'מצב כהה',
    accessibility: 'הצהרת נגישות',
  },
  onboarding: {
    stepOf: 'שלב {n} מתוך {total}',
    progress: 'התקדמות בשאלון',
    finish: 'בואו נמצא שותפים',
    languageGroup: 'בחירת שפה',
    steps: {
      s1Title: 'נעים להכיר',
      s1Sub: 'הפרופיל שלך מציג את האדם, לא את הדירה.',
      s1Hint: 'כדי להמשיך יש למלא שם פרטי וגיל (16–99).',
      s2Title: 'תנאי סף',
      s2Sub: 'מה שלא מתאים כאן, לא יוצג לך בכלל.',
      s2Hint: 'כדי להמשיך יש לבחור לפחות אזור אחד.',
      s3Title: 'הרגלי מגורים',
      s3Sub: 'תרחישים מהיומיום. אין תשובה נכונה, רק כנה.',
      s3Hint: 'כדי להמשיך יש לענות על כל השאלות.',
      s4Title: 'אישיות ו-Vibe',
      s4Sub: 'על מה נדבר בסלון?',
      s4Hint: 'כדי לסיים יש לענות על הסוללה החברתית, לבחור סגנון סופ״ש ולפחות תחביב אחד.',
    },
    fields: {
      changePhoto: 'החלפת תמונה',
      addPhoto: 'הוספת תמונה',
      firstName: 'שם פרטי (חובה)',
      age: 'גיל (חובה, 16–99)',
      gender: 'מגדר',
      woman: 'אישה',
      man: 'גבר',
      moveIn: 'מועד כניסה מבוקש',
      moveInAny: 'לא משנה',
      occupation: 'עיסוק',
      occupationPlaceholder: 'למשל: סטודנט/ית לעיצוב',
      bio: 'קצת עליי',
      bioPlaceholder: 'מה חשוב לך בבית משותף?',
    },
  },
  profile: {
    swipesAndMatches: '{swipes} החלקות · {matches} התאמות',
    dealBreakers: 'תנאי סף',
    upTo: 'עד',
    noSmokers: 'בלי מעשנים',
    noPets: 'בלי חיות מחמד',
    kosherKitchen: 'מטבח כשר',
    shabbat: 'שמירת שבת',
    noOtherDealBreakers: 'אין תנאי סף נוספים',
    habitsPersonality: 'הרגלים ואישיות',
    weekend: 'סופ״ש',
    hobbies: 'תחביבים',
    editProfile: 'עריכת פרופיל ושאלון',
    subscription: 'מנוי',
    premiumActive: '⭐ Premium פעיל (הדמיה)',
    free: 'חינמי · {n} החלקות ביום',
    backToFree: 'חזרה לחינמי',
    upgrade: 'שדרוג (הדמיה)',
    resetConfirm: 'לאפס את כל נתוני הדמו (פרופיל, החלקות, התאמות והודעות)?',
    resetDemo: 'איפוס נתוני הדמו',
    signedInAs: 'מחובר/ת כ-',
    signOut: 'התנתקות',
  },
};

type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };
export type Messages = Widen<typeof he>;

/** All dot-separated key paths of the dictionary, e.g. "nav.discover". */
export type MessageKey = Paths<Messages>;
type Paths<T> = T extends string ? never : { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
