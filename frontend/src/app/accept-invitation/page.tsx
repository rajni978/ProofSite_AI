import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AcceptInvitationForm } from "@/components/auth/AcceptInvitationForm";

export const metadata: Metadata = {
  title: "Accept project invitation",
  description: "Join your project team on ProofSite AI.",
};

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <AuthLayout mode="invite">
      <AcceptInvitationForm token={token} />
    </AuthLayout>
  );
}
