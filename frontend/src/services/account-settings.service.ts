import { apiRequest } from "@/services/api";
import type {
  AdminAccountResponse,
  ChangeAdminPasswordRequest,
  ChangeAdminPasswordResponse,
  UpdateAdminAccountRequest,
  UpdateAdminAccountResponse,
} from "@/types/account-settings";

export function getAdminAccount() {
  return apiRequest<AdminAccountResponse>("/api/settings/account");
}

export function updateAdminAccount(data: UpdateAdminAccountRequest) {
  return apiRequest<UpdateAdminAccountResponse>("/api/settings/account", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function changeAdminPassword(data: ChangeAdminPasswordRequest) {
  return apiRequest<ChangeAdminPasswordResponse>("/api/settings/password", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}
