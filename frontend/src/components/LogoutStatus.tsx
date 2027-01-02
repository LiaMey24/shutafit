import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useT } from '../i18n';
import ConfirmDialog from './ConfirmDialog';

/** What logging out is doing. At the app root, so it is also said and asked after leaving My Profile. */
export default function LogoutStatus() {
  const { t } = useT();
  const navigate = useNavigate();
  const leaving = useAuth((s) => s.leaving);
  const unsaved = useAuth((s) => s.unsaved);
  const signOut = useAuth((s) => s.signOut);
  const stay = useAuth((s) => s.stay);
  return (
    <>
      <p role="status" className="sr-only">{leaving ? t('save.leaving') : ''}</p>
      {unsaved && (
        <ConfirmDialog
          danger
          title={t('save.logoutTitle')}
          body={t('save.logoutBody')}
          confirmLabel={t('save.logoutYes')}
          cancelLabel={t('save.logoutNo')}
          onCancel={stay}
          onConfirm={() => void signOut(true).then(() => navigate('/welcome'))}
        />
      )}
    </>
  );
}
