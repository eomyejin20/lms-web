import { useState } from 'react';

/** 역량 진단·종합의견 공통 수정 흐름. draft가 null이 아니면 수정 중이다. */
export default function useConsultEdit({ toDraft, saveDraft, onSaved }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const start = () => {
    setDraft(toDraft());
    setError('');
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveDraft(draft);
      setDraft(null);
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return {
    draft,
    setDraft,
    editing: draft != null,
    error,
    saving,
    start,
    cancel: () => setDraft(null),
    save,
  };
}
