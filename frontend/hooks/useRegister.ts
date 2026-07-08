"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authService } from "@/lib/auth/auth.service";
import { ApiError } from "@/lib/api/client";
import type { RegisterRequest } from "@/lib/auth/auth.types";

export function useRegister() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(data: RegisterRequest) {
    setIsSubmitting(true);
    try {
      const res = await authService.register(data);
      toast.success(res.data.message);
      router.push(`/verify-email?email=${encodeURIComponent(res.data.email)}`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Registration failed. Please try again.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return { submit, isSubmitting };
}
