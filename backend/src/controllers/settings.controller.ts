import type { RequestHandler } from "express";
import { ApiError } from "../utils/api-error";
import { Organization } from "../models/organization.model";
import { User } from "../models/user.model";

async function getAdminOrganization(request: Parameters<RequestHandler>[0]) {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN" || !user.organizationId) {
    throw new ApiError(403, "Only an organization admin can manage these settings");
  }

  const organization = await Organization.findOne({
    _id: user.organizationId,
    ownerUserId: user._id,
  });

  if (!organization) {
    throw new ApiError(404, "Organization not found");
  }

  return organization;
}

function readText(
  value: unknown,
  field: string,
  maxLength: number,
  required = false,
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be a string`);
  }

  const result = value.trim();

  if (required && !result) {
    throw new ApiError(400, `${field} is required`);
  }

  if (result.length > maxLength) {
    throw new ApiError(400, `${field} is too long`);
  }

  return result;
}

function readObject(value: unknown, field: string): Record<string, unknown> {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new ApiError(400, `${field} must be an object`);
  }

  return value as Record<string, unknown>;
}

export const getOrganizationSettings: RequestHandler = async (
  request,
  response,
) => {
  const organization = await getAdminOrganization(request);

  response.status(200).json({
    organization: {
      id: organization.id,
      company: organization.company ?? null,
      contact: organization.contact ?? null,
      onboardingStatus: organization.onboardingStatus,
      createdAt: organization.createdAt,
      updatedAt: organization.updatedAt,
    },
  });
};

export const updateOrganizationSettings: RequestHandler = async (
  request,
  response,
) => {
  const organization = await getAdminOrganization(request);
  const body = readObject(request.body, "Request body");
  const company = readObject(body.company, "Company");
  const address = readObject(company.address, "Address");
  const contact = readObject(body.contact, "Contact");

  const businessEmail = readText(
    company.businessEmail,
    "Business email",
    254,
    true,
  ).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(businessEmail)) {
    throw new ApiError(400, "Please enter a valid business email");
  }

  const updatedCompany = {
    companyName: readText(company.companyName, "Company name", 160, true),
    businessEmail,
    phone: readText(company.phone, "Phone number", 30, true),
    address: {
      street: readText(address.street, "Street", 180),
      city: readText(address.city, "City", 100),
      region: readText(address.region, "Region", 100),
      postalCode: readText(address.postalCode, "Postal code", 20),
      country: readText(address.country, "Country", 80),
    },
  };

  const updatedContact = {
    name: readText(contact.name, "Contact name", 100, true),
    designation: readText(contact.designation, "Contact designation", 100),
  };

  organization.company = updatedCompany;
  organization.contact = updatedContact;

  await organization.save();

  response.status(200).json({
    message: "Organization settings updated successfully",
    organization: {
      id: organization.id,
      company: organization.company,
      contact: organization.contact,
      onboardingStatus: organization.onboardingStatus,
      createdAt: organization.createdAt,
      updatedAt: organization.updatedAt,
    },
  });
};

export const getAdminAccount: RequestHandler = async (request, response) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId);

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN") {
    throw new ApiError(403, "Only an admin can access these settings");
  }

  response.status(200).json({
    account: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};

export const updateAdminAccount: RequestHandler = async (
  request,
  response,
) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId).select("+password");

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN") {
    throw new ApiError(403, "Only an admin can update these settings");
  }

  const body = readObject(request.body, "Request body");
  const currentPassword = readText(
    body.currentPassword,
    "Current password",
    128,
    true,
  );

  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(401, "Current password is incorrect");
  }

  const fullName = readText(body.fullName, "Full name", 100, true);
  const email = readText(body.email, "Email", 254, true).toLowerCase();

  if (fullName.length < 2) {
    throw new ApiError(400, "Full name must contain at least 2 characters");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "Please enter a valid email address");
  }

  const existingUser = await User.findOne({
    email,
    _id: { $ne: user._id },
  });

  if (existingUser) {
    throw new ApiError(409, "This email is already used by another account");
  }

  user.fullName = fullName;
  user.email = email;

  await user.save();

  response.status(200).json({
    message: "Admin account updated successfully",
    account: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
  });
};

export const changeAdminPassword: RequestHandler = async (
  request,
  response,
) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication is required");
  }

  const user = await User.findById(request.authUser.userId).select("+password");

  if (!user || user.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (user.role !== "ADMIN") {
    throw new ApiError(403, "Only an admin can change this password");
  }

  const body = readObject(request.body, "Request body");
  const currentPassword = body.currentPassword;
  const newPassword = body.newPassword;

  if (
    typeof currentPassword !== "string" ||
    currentPassword.length === 0 ||
    Buffer.byteLength(currentPassword, "utf8") > 72
  ) {
    throw new ApiError(400, "A valid current password is required");
  }

  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(401, "Current password is incorrect");
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  ) {
    throw new ApiError(400, "New password must be at least 8 characters and at most 72 bytes");
  }

  if (newPassword === currentPassword) {
    throw new ApiError(400, "New password must be different from the current password");
  }

  user.password = newPassword;
  await user.save();

  response.status(200).json({ message: "Password changed successfully" });
};
