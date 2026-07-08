"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "./useAuth";

export function useLogout() {
  const { logout } = useAuth();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return { handleLogout };
}
