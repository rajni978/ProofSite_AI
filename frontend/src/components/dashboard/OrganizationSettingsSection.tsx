"use client";

import { useEffect, useState } from "react";
import type {
  OnboardingCompany,
  OnboardingContact,
} from "@/types/onboarding";
import {
  getOrganizationSettings,
  updateOrganizationSettings,
} from "@/services/settings.service";
import { ApiRequestError } from "@/services/api";

const emptyCompany: OnboardingCompany = {
  companyName: "",
  businessEmail: "",
  phone: "",
  address: {
    street: "",
    city: "",
    region: "",
    postalCode: "",
    country: "",
  },
};

const emptyContact: OnboardingContact = {
  name: "",
  designation: "",
};

export function OrganizationSettingsSection() {
  const [company, setCompany] = useState<OnboardingCompany>(emptyCompany);
  const [contact, setContact] = useState<OnboardingContact>(emptyContact);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const result = await getOrganizationSettings();

        if (!active) return;

        setCompany(result.organization.company ?? emptyCompany);
        setContact(result.organization.contact ?? emptyContact);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load organization settings.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      active = false;
    };
  }, []);

  function updateCompanyField(
    field: "companyName" | "businessEmail" | "phone",
    value: string,
  ) {
    setCompany((current) => ({ ...current, [field]: value }));
  }

  function updateAddressField(
    field: keyof OnboardingCompany["address"],
    value: string,
  ) {
    setCompany((current) => ({
      ...current,
      address: { ...current.address, [field]: value },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const result = await updateOrganizationSettings({
        company,
        contact,
      });

      setCompany(result.organization.company ?? company);
      setContact(result.organization.contact ?? contact);
      setSuccess(result.message);
    } catch (err) {
      setError(
        err instanceof ApiRequestError || err instanceof Error
          ? err.message
          : "Unable to save settings. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="settings-panel">
        <p className="settings-loading">Loading organization settings...</p>
      </section>
    );
  }

  return (
    <section className="settings-section">
      <div className="settings-intro">
        <div>
          <p className="settings-eyebrow">ORGANIZATION</p>
          <h2>Organization profile</h2>
          <p>
            Manage your company information and the primary contact details
            associated with your ProofSite workspace.
          </p>
        </div>
      </div>

      {error && <div className="settings-message settings-error">{error}</div>}
      {success && (
        <div className="settings-message settings-success">{success}</div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="settings-panel">
          <div className="settings-panel-heading">
            <div>
              <h3>Company information</h3>
              <p>Basic information about your organization.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field settings-field-full">
              <span>Company name</span>
              <input
                value={company.companyName}
                onChange={(event) =>
                  updateCompanyField("companyName", event.target.value)
                }
                maxLength={160}
                required
                placeholder="Enter company name"
              />
            </label>

            <label className="settings-field">
              <span>Business email</span>
              <input
                type="email"
                value={company.businessEmail}
                onChange={(event) =>
                  updateCompanyField("businessEmail", event.target.value)
                }
                maxLength={254}
                required
                placeholder="company@example.com"
              />
            </label>

            <label className="settings-field">
              <span>Phone number</span>
              <input
                type="tel"
                value={company.phone}
                onChange={(event) =>
                  updateCompanyField("phone", event.target.value)
                }
                maxLength={30}
                required
                placeholder="Enter phone number"
              />
            </label>
          </div>
        </div>

        <div className="settings-panel">
          <div className="settings-panel-heading">
            <div>
              <h3>Company address</h3>
              <p>Registered or primary business address.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field settings-field-full">
              <span>Street address</span>
              <input
                value={company.address.street}
                onChange={(event) =>
                  updateAddressField("street", event.target.value)
                }
                maxLength={180}
                placeholder="Street, building or area"
              />
            </label>

            <label className="settings-field">
              <span>City</span>
              <input
                value={company.address.city}
                onChange={(event) =>
                  updateAddressField("city", event.target.value)
                }
                maxLength={100}
                placeholder="City"
              />
            </label>

            <label className="settings-field">
              <span>State / Region</span>
              <input
                value={company.address.region}
                onChange={(event) =>
                  updateAddressField("region", event.target.value)
                }
                maxLength={100}
                placeholder="State or region"
              />
            </label>

            <label className="settings-field">
              <span>Postal code</span>
              <input
                value={company.address.postalCode}
                onChange={(event) =>
                  updateAddressField("postalCode", event.target.value)
                }
                maxLength={20}
                placeholder="Postal code"
              />
            </label>

            <label className="settings-field">
              <span>Country</span>
              <input
                value={company.address.country}
                onChange={(event) =>
                  updateAddressField("country", event.target.value)
                }
                maxLength={80}
                placeholder="Country"
              />
            </label>
          </div>
        </div>

        <div className="settings-panel">
          <div className="settings-panel-heading">
            <div>
              <h3>Primary contact</h3>
              <p>Person responsible for organization communication.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field">
              <span>Contact name</span>
              <input
                value={contact.name}
                onChange={(event) =>
                  setContact((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                maxLength={100}
                required
                placeholder="Full name"
              />
            </label>

            <label className="settings-field">
              <span>Designation</span>
              <input
                value={contact.designation}
                onChange={(event) =>
                  setContact((current) => ({
                    ...current,
                    designation: event.target.value,
                  }))
                }
                maxLength={100}
                placeholder="e.g. Project Manager"
              />
            </label>
          </div>
        </div>

        <div className="settings-actions">
          <p>Your changes are saved to your organization profile.</p>
          <button type="submit" disabled={saving}>
            {saving ? "Saving changes..." : "Save changes"}
          </button>
        </div>
      </form>

    </section>
  );
}
