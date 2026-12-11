import type {
  OnboardingCompany,
  OnboardingContact,
} from "@/types/onboarding";

export interface OrganizationSettings {
  id: string;
  company: OnboardingCompany | null;
  contact: OnboardingContact | null;
  onboardingStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface GetOrganizationSettingsResponse {
  organization: OrganizationSettings;
}

export interface UpdateOrganizationSettingsRequest {
  company: OnboardingCompany;
  contact: OnboardingContact;
}

export interface UpdateOrganizationSettingsResponse {
  message: string;
  organization: OrganizationSettings;
}
