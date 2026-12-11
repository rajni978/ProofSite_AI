export type PaymentStatus = "PENDING" | "APPROVED" | "PAID" | "REJECTED";

export interface Payment {
  id: string;
  project: { _id?: string; id?: string; name: string } | string;
  subcontractor: {
    _id?: string;
    id?: string;
    fullName: string;
    email: string;
  } | string;
  description: string;
  amount: number;
  currency: "INR";
  status: PaymentStatus;
  dueDate: string | null;
  paidAt: string | null;
  note: string;
  createdAt: string | null;
}

export interface PaymentsResponse {
  payments: Payment[];
  summary: {
    total: number;
    pending: number;
    approved: number;
    paid: number;
    rejected: number;
    paidAmount: number;
  };
}

export interface CreatePaymentInput {
  projectId: string;
  subcontractorId: string;
  description: string;
  amount: number;
  dueDate?: string;
  note?: string;
}
