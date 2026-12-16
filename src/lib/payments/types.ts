export interface PaymentRow {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  projectActive: boolean;
  name: string;
  dueDate: string | null;
  amountDue: number | null;
  paidDate: string | null;
  amountPaid: number | null;
  status: string;
  /** Where the due date started, if it has been moved since the history began. */
  originalDueDate: string | null;
}
