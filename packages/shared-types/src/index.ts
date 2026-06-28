export type Role = 'EMPLOYEE' | 'MANAGER' | 'FINANCE';

export type ClaimStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string;
  createdAt: string;
}

export interface OrganizationDTO {
  id: string;
  name: string;
  createdAt: string;
}

export interface ExpenseClaimDTO {
  id: string;
  amount: number; // represented as float in JSON responses
  category: string;
  description: string;
  status: ClaimStatus;
  version: number;
  createdById: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditTrailDTO {
  id: string;
  expenseClaimId: string;
  oldStatus: ClaimStatus | null;
  newStatus: ClaimStatus;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  note: string | null;
  createdAt: string;
}

export interface AuthMeResponse {
  user: UserDTO;
}

export interface LoginResponse {
  user: UserDTO;
}
