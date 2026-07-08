"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authService } from "@/lib/auth/auth.service";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "./useAuth";
import type { LoginRequest } from "@/lib/auth/auth.types";

export function useLogin() {
  const { login } = useAuth();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(credentials: LoginRequest) {
    setIsSubmitting(true);
    try {
      const res = await authService.login(credentials);
      login(res.data.token, res.data.user);
      toast.success("Welcome back!");
      router.push("/dashboard/pap");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Login failed. Please try again.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return { submit, isSubmitting };
}
