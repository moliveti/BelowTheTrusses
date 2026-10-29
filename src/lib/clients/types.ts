import type { ProjectListItem } from "@/lib/projects/types";

export interface ClientListItem {
  id: string;
  name: string;
  projectCount: number;
  activeProjectCount: number;
  types: string[];
  totalPlannedRevenue: number;
  totalPaid: number;
  totalOutstanding: number;
}

export interface ClientOption {
  id: string;
  name: string;
  /** A general contractor who refers and pays for homeowners' projects; quotes to them are addressed to the contractor. */
  isGeneralContractor?: boolean;
}

export interface ClientDetail {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  isGeneralContractor: boolean;
  projects: ProjectListItem[];
}
