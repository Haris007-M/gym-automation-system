export type CheckInResult = {
  allowed: boolean;
  reason: string | null;
  already_checked_in?: boolean;
  ends_on?: string;
  days_left?: number;
  member?: { id: string; code: string; full_name: string; photo_path?: string | null };
};
export type CheckInState = { error?: string; result?: CheckInResult; at?: number };

export type FormState = { error?: string; ok?: string; at?: number };

export type RenewResult = { invoice_no: string; invoice_status: string; membership_status: string; total: number; paid: number; package: string };
export type RenewState = { error?: string; result?: RenewResult };
