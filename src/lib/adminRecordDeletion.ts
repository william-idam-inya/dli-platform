import { confirmAction } from '../components/ConfirmationDialogService';
import { supabase } from './supabase';

export type AdminDeletableRecord =
  | 'programme'
  | 'academic_level'
  | 'subject'
  | 'course'
  | 'teaching_class'
  | 'class_session'
  | 'meeting'
  | 'broadcast_draft'
  | 'support_feedback'
  | 'removed_message'
  | 'private_student_fee';

type DeleteResult =
  | { state: 'cancelled' }
  | { state: 'deleted' }
  | { state: 'failed'; message: string };

export async function permanentlyDeleteAdminRecord(
  recordType: AdminDeletableRecord,
  recordId: string,
  displayName: string,
): Promise<DeleteResult> {
  const isUnpaidFee=recordType==='private_student_fee';
  const confirmed = await confirmAction(isUnpaidFee
    ? `Permanently delete the unpaid fee assignment for “${displayName}”? This cannot be undone. Any submitted payment evidence or renewal history will block removal and remain intact.`
    : `Permanently delete “${displayName}”? This cannot be undone. Linked learning, payment, communication, or audit history will block removal and remain intact.`,
  );
  if (!confirmed) return { state: 'cancelled' };
  if (!supabase) {
    return { state: 'failed', message: 'Permanent deletion is unavailable right now. Please retry.' };
  }

  let data: unknown;
  let error: { code?: string } | null;
  try {
    const response = isUnpaidFee
      ? await supabase.rpc('dli_admin_delete_unpaid_student_fee', {
          p_fee_id: recordId,
          p_reason: 'Permanent removal requested by an authorised administrator.',
        })
      : await supabase.rpc('dli_admin_permanently_delete_record', {
          p_record_type: recordType,
          p_record_id: recordId,
          p_reason: 'Permanent removal requested by an authorised administrator.',
        });
    data = response.data;
    error = response.error;
  } catch {
    return { state: 'failed', message: 'The record was not deleted. Refresh and try again.' };
  }
  if (error || !data || (data as { deleted?: boolean }).deleted !== true) {
    if (error?.code === '23503') {
      return { state: 'failed', message: 'This record still has linked history. Remove or resolve the linked records first; no data was deleted.' };
    }
    if (error?.code === '23514') {
      return { state: 'failed', message: 'This record is not in a deletable state. Complete its required status action first; no data was deleted.' };
    }
    if (error?.code === '42501') {
      return { state: 'failed', message: 'Only an active Founder or Admin can permanently delete this record.' };
    }
    return { state: 'failed', message: 'The record was not deleted. Refresh and try again.' };
  }
  return { state: 'deleted' };
}
