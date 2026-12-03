import { Suspense } from "react";
import { RegisterForm } from "@/features/auth/register-form";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <RegisterForm />
    </Suspense>
  );
}