import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Section } from '../components/ui';

const CONTACT_EMAIL = 'michelle.mor@mail.huji.ac.il';
const UPDATED = '29.11.2026';

function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pr-5 text-sm">{children}</ul>;
}

export default function AccessibilityStatement() {
  const navigate = useNavigate();
  return (
    <div className="space-y-4 px-4 pt-5 pb-6">
      <div className="pl-14">
        <button type="button" onClick={() => navigate('/')} className="mb-2 text-sm font-bold text-brand-700 underline">
          <span aria-hidden="true">→ </span>חזרה לאפליקציה
        </button>
        <h1 className="text-2xl font-extrabold">הצהרת נגישות</h1>
      </div>
      <p className="text-sm">
        ב-Shutafit חשוב לנו שכולם יוכלו להשתמש באתר בנוחות, כולל אנשים עם מוגבלויות. האתר הונגש בהתאם לתקן ישראלי 5568 (ת"י 5568)
        ופועל לעמוד בהנחיות WCAG 2.1 ברמה AA, כנדרש בחוק שוויון זכויות לאנשים עם מוגבלויות (1998) ובתקנות הנגישות לשירותי אינטרנט.
      </p>
      <Section title="מה הונגש">
        <List>
          <li>תפעול מלא במקלדת, סימון ברור של המיקוד וקישור דילוג לתוכן.</li>
          <li>כותרות, אזורי ניווט, שמות לכפתורים ולשדות והודעות מצב לקוראי מסך.</li>
          <li>ניגודיות צבעים ומידע שאינו מועבר באמצעות צבע בלבד.</li>
          <li>כפתורים כחלופה לגרירת כרטיסים.</li>
          <li>כיבוד הגדרת המערכת להפחתת תנועה.</li>
          <li>התאמה למסכים צרים (320 פיקסלים) ולהגדלת ריווח הטקסט.</li>
        </List>
      </Section>
      <Section title="תפריט הנגישות">
        <p className="mb-2 text-sm">הכפתור בפינה השמאלית העליונה פותח את ההגדרות:</p>
        <List>
          <li>הגדלת טקסט עד 200%.</li>
          <li>ניגודיות גבוהה, הדגשת קישורים וגופן קריא.</li>
          <li>עצירת אנימציות.</li>
        </List>
        <p className="mt-2 text-sm">מקשים: Tab למעבר בין רכיבים, Enter או רווח להפעלה, Escape לסגירת חלונות.</p>
      </Section>
      <Section title="איך נבדקה הנגישות">
        <p className="text-sm">
          נערכה בדיקה עצמית בדפדפן, שכללה בדיקה אוטומטית של ניגודיות טקסט ושל שמות רכיבים, ובדיקת תצוגה במסך צר ועם ריווח טקסט מוגדל.
        </p>
      </Section>
      <Section title="מגבלות ידועות">
        <List>
          <li>תיאור התמונות שמעלים משתמשים כולל את שם המשתמש בלבד.</li>
          <li>טרם בוצעה בדיקה עם קוראי מסך ובמכשירים ניידים.</li>
          <li>האתר טרם נבדק על ידי מורשה נגישות.</li>
          <li>ניגודיות טקסט שמוצג על גבי תמונות או רקע מדורג לא נבדקה באופן אוטומטי.</li>
        </List>
      </Section>
      <Section title="פנייה בנושא נגישות">
        <p className="mb-2 text-sm">נתקלתם בבעיה? נשמח לדעת על זה.</p>
        <p className="text-sm">
          דוא״ל:{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-bold text-brand-700 underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </Section>
      <p className="text-xs text-slate-600">ההצהרה עודכנה בתאריך {UPDATED}.</p>
    </div>
  );
}
