import { Suspense } from "react";
import { ResetForm } from "@/components/auth/ResetForm";

export const metadata = { title: "Reset password" };

export default function ResetPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
