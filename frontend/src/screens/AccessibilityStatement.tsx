import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../store/useApp';
import { ArrowIcon } from '../components/icons';

/** Placeholder marker for details the team still has to fill in. */
function Todo({ children }: { children: ReactNode }) {
  return <mark className="rounded bg-amber-100 px-1 text-amber-900">[להשלמה: {children}]</mark>;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 text-sm leading-relaxed text-slate-800 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

/** הצהרת נגישות: required by the Equal Rights for Persons with Disabilities regulations. Opens without a profile. */
export default function AccessibilityStatement() {
  const hasProfile = useApp((s) => !!s.me);
  return (
    <div lang="he" dir="rtl" className="space-y-4 px-4 pt-16 pb-8">
      <Link to={hasProfile ? '/discover' : '/onboarding'} className="inline-block text-sm font-medium text-brand-700 underline">
        <ArrowIcon width={16} height={16} className="me-1 inline-block align-[-3px]" />חזרה לאפליקציה
      </Link>
      <h1 className="text-2xl font-extrabold">הצהרת נגישות</h1>
      <p className="text-sm text-slate-600">
        עודכנה לאחרונה: <time dateTime="2026-12-07">7 בדצמבר 2026</time>
      </p>

      <Block title="על ההצהרה והתקן">
        <p>
          Shutafit היא אפליקציה להתאמת שותפים לדירה לפי סגנון חיים. אנחנו מאמינים שכל אחד ואחת צריכים להיות מסוגלים להשתמש בה, ופועלים להנגשתה
          בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ״ח-1998, ולתקנות הנגישות לשירות שמכוחו.
        </p>
        <p>
          האפליקציה הונגשה בהתאם לתקן הישראלי ת״י 5568 חלק 1, המבוסס על הנחיות הנגישות לתוכן אינטרנט WCAG 2.0 ברמה AA, ושאפנו לעמוד גם
          בדרישות WCAG 2.1 ברמה AA.
        </p>
      </Block>

      <Block title="מה הונגש">
        <ul className="list-disc space-y-1 ps-5">
          <li>תפריט נגישות זמין בכל מסך: הגדלת טקסט עד 200%, ניגודיות גבוהה, הדגשת קישורים וכפתורים, גופן קריא ועצירת אנימציות.</li>
          <li>תפעול מלא במקלדת, עם מסגרת מיקוד בולטת וקישור „דילוג לתוכן הראשי”.</li>
          <li>תמיכה בקוראי מסך: כותרות מסודרות, תוויות לכל שדה ולכל כפתור, ותיאור טקסטואלי לתמונות ולציון ההתאמה.</li>
          <li>בשאלון, כל שאלה מסומנת כקבוצת בחירה, וההתקדמות בין השלבים מוכרזת.</li>
          <li>ההחלקה על כרטיסי המועמדים אינה חובה: יש כפתורי „מתאים לי” ו„לא הפעם” שעובדים במקלדת ובקורא מסך.</li>
          <li>ציון ההתאמה, נקודות החפיפה והפערים מוצגים בטקסט ובסמלים, לא רק בצבע.</li>
          <li>הודעות חדשות בצ׳אט והודעה על סיום ההחלקות היומיות מוכרזות לקורא המסך.</li>
          <li>חלונות קופצים (כמו מסך ה-MATCH ותפריט הנגישות) נסגרים במקש Escape ומחזירים את המיקוד למקום שבו היה.</li>
          <li>ניגודיות צבעים של 4.5:1 לפחות לטקסט, ותמיכה בהגדרת „הפחתת תנועה” של מערכת ההפעלה.</li>
          <li>תמיכה מלאה בכיווניות מימין לשמאל ובשפה העברית.</li>
        </ul>
      </Block>

      <Block title="איך משתמשים בתפריט הנגישות ובמקלדת">
        <ul className="list-disc space-y-1 ps-5">
          <li>
            כפתור „תפריט נגישות” נמצא בצד שמאל של המסך, בערך באמצע הגובה. בתפריט אפשר לבחור את ההתאמות הרצויות, וההגדרות נשמרות במכשיר
            לביקור הבא. כפתור „איפוס הגדרות נגישות” מחזיר את ברירת המחדל.
          </li>
          <li>מקש Tab עובר לרכיב הבא, ו-Shift+Tab לרכיב הקודם. Enter או רווח מפעילים כפתור או קישור.</li>
          <li>בשאלות בחירה, מקשי החיצים עוברים בין התשובות ובוחרים אותן.</li>
          <li>מקש Escape סוגר חלון קופץ.</li>
          <li>בתחילת כל מסך, הקישור „דילוג לתוכן הראשי” (מופיע עם הלחיצה הראשונה על Tab) מוביל ישר לתוכן.</li>
          <li>אפשר גם להגדיל את התצוגה בעזרת הדפדפן (Ctrl ועוד +), עד 200%.</li>
        </ul>
      </Block>

      <Block title="מגבלות ידועות ודרכים חלופיות">
        <ul className="list-disc space-y-1 ps-5">
          <li>
            Shutafit היא אב-טיפוס אוניברסיטאי. המשתמשים האחרים הם פרופילי הדגמה, אין שרת, וכל הנתונים נשמרים רק בדפדפן שלך. התשובות בצ׳אט
            נשלחות אוטומטית לצורך הדגמה.
          </li>
          <li>אין באפליקציה תוכן שמע או וידאו, ולכן אין צורך בכתוביות או בתמלול.</li>
          <li>
            תמונות פרופיל שמשתמשים מעלים לא מקבלות תיאור נפרד. בכל מקום שבו מופיעה תמונה, השם מופיע לידה בטקסט, והתמונה עצמה אינה מוסרת מידע
            נוסף.
          </li>
          <li>חלק מהסמלים (אימוג׳י) בתוך הטקסט עשויים להיות מוקראים בשמם על ידי קורא המסך.</li>
          <li>אישור איפוס נתוני ההדגמה משתמש בחלון האישור המובנה של הדפדפן, שעיצובו אינו מושפע מתפריט הנגישות.</li>
          <li>האפליקציה עוצבה למסך טלפון. בהגדלת טקסט גבוהה, חלק מהמסכים ידרשו גלילה אנכית.</li>
          <li>
            האפליקציה טרם נבדקה בבדיקת נגישות מקצועית או עם משתמשים עם מוגבלות. אם נתקלת בבעיה, נשמח לקבל פנייה ולספק את המידע בדרך חלופית,
            למשל בדוא״ל.
          </li>
        </ul>
      </Block>

      <Block title="פנייה בנושא נגישות">
        <p>נתקלת בבעיית נגישות או שיש לך הצעה לשיפור? נשמח לשמוע ולטפל בהקדם.</p>
        <dl className="space-y-1">
          <div>
            <dt className="inline font-medium">רכז/ת נגישות: </dt>
            <dd className="inline">
              <Todo>שם ותפקיד</Todo>
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">דוא״ל: </dt>
            <dd className="inline">
              <Todo>כתובת דוא״ל</Todo>
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">טלפון: </dt>
            <dd className="inline">
              <Todo>מספר טלפון</Todo>
            </dd>
          </div>
        </dl>
        <p>כדי שנוכל לטפל בפנייה, כדאי לציין באיזה מסך נתקלת בבעיה, מה ניסית לעשות, ובאיזה דפדפן או טכנולוגיה מסייעת השתמשת.</p>
      </Block>
    </div>
  );
}
