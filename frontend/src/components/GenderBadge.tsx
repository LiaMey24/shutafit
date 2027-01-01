import { Mars, Venus } from 'lucide-react';
import { useT } from '../i18n';
import type { Profile } from '../types';

/**
 * The gender symbol that follows "name, age" (nothing when not given). The word is the accessible name and tooltip,
 * and the two symbols differ in shape, so colour is not the only cue. Solid background: readable over photos too.
 */
export default function GenderBadge({ gender }: { gender: Profile['gender'] }) {
  const { t } = useT();
  if (!gender) return null;
  const Icon = gender === 'f' ? Venus : Mars;
  const label = t(gender === 'f' ? 'onboarding.fields.woman' : 'onboarding.fields.man');
  return (
    <span role="img" aria-label={label} title={label} className={`ms-2 inline-flex h-6 w-6 items-center justify-center rounded-full align-middle ${gender === 'f' ? 'bg-fem-50 text-fem-800' : 'bg-masc-50 text-masc-800'}`}>
      <Icon size={16} strokeWidth={2.5} aria-hidden="true" focusable={false} />
    </span>
  );
}
