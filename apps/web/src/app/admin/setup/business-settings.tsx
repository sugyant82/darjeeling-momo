'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SETTING_KEYS, setAppSetting } from '@darjeeling/shared';
import { getBrowserSupabase } from '@/lib/supabase/client';
import { useAppSetting } from '@/hooks/queries';
import { useToast } from '@/components/toast-context';

/** Staff-editable business settings (currently the customer support phone). */
export function BusinessSettings() {
  const supabase = getBrowserSupabase();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: supportPhone } = useAppSetting(SETTING_KEYS.supportPhone);
  // `draft` is null until the staffer edits, so the field shows the stored value
  // as it loads without an effect syncing state.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const stored = supportPhone ?? '';
  const value = draft ?? stored;

  async function save() {
    const next = value.trim();
    if (!next) return;
    setSaving(true);
    try {
      await setAppSetting(supabase, SETTING_KEYS.supportPhone, next);
      await qc.invalidateQueries({ queryKey: ['app-setting', SETTING_KEYS.supportPhone] });
      setDraft(null);
      toast.show('Support number saved.', 'success');
    } catch {
      toast.show('Could not save. Staff access required.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const dirty = value.trim() !== '' && value.trim() !== stored;

  return (
    <div className="card card-pad stack" style={{ gap: 10 }}>
      <strong>Business settings</strong>
      <span className="muted">
        The customer support number shown on the order confirmation screen, so customers can call
        about their order.
      </span>
      <div className="field">
        <label htmlFor="support-phone">Customer support phone</label>
        <div className="row" style={{ gap: 8 }}>
          <input
            id="support-phone"
            className="input"
            type="tel"
            inputMode="tel"
            value={value}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="0278024729"
            style={{ flex: 1 }}
          />
          <button className="btn btn-primary" onClick={save} disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
