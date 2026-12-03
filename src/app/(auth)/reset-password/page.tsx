import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="p-6">Memuat...</p>}>
      <ResetPasswordForm />
    </Suspense>
  );
}