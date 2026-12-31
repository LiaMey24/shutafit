import { Link } from 'react-router-dom';
import { useT } from '../i18n';

/** `newTab`: from a half-filled form, so that reading the policy does not lose what was typed. */
export default function PrivacyLink({ newTab = false }: { newTab?: boolean }) {
  const { t } = useT();
  return (
    <p className="text-center text-sm">
      <Link to="/privacy" target={newTab ? '_blank' : undefined} className="inline-block py-2 font-medium text-brand-700 underline">
        {t('privacy.link')}
        {newTab && <span> {t('privacy.newTab')}</span>}
      </Link>
    </p>
  );
}
