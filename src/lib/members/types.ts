import type { Credentials } from "@/lib/users/actions";

export type AdmissionResult = {
  member_id: string;
  member_code: string;
  membership_id: string;
  membership_status: string;
  invoice_id: string;
  invoice_no: string;
  invoice_status: string;
  total: number;
  paid: number;
  package: string;
};

export type AdmissionState = {
  error?: string;
  result?: AdmissionResult;
  memberName?: string;
  credentials?: Credentials; // temporary password of the member's new login (shown once)
  loginError?: string; // admission worked but the optional login could not be made
};
export type LoginState = { error?: string; credentials?: Credentials };
export type PaymentState = { error?: string; ok?: string };
