import { apiRequest } from "@/services/api";
import type {
  GetOrganizationSettingsResponse,
  UpdateOrganizationSettingsRequest,
  UpdateOrganizationSettingsResponse,
} from "@/types/settings";

export function getOrganizationSettings() {
  return apiRequest<GetOrganizationSettingsResponse>(
    "/api/settings/organization",
  );
}

export function updateOrganizationSettings(
  data: UpdateOrganizationSettingsRequest,
) {
  return apiRequest<UpdateOrganizationSettingsResponse>(
    "/api/settings/organization",
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
  );
}
