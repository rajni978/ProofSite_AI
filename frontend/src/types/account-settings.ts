export interface AdminAccount {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccountResponse {
  account: AdminAccount;
}

export interface UpdateAdminAccountRequest {
  fullName: string;
  email: string;
  currentPassword: string;
}

export interface UpdateAdminAccountResponse {
  message: string;
  account: AdminAccount;
}

export interface ChangeAdminPasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangeAdminPasswordResponse {
  message: string;
}
