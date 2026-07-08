"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Loader2Icon } from "lucide-react";
import { useRegister } from "@/hooks/useRegister";
import { PublicGuard } from "@/components/auth/AuthGuard";
import {
  registrationSchema,
  type RegistrationFormValues
} from "@/lib/auth/register-schema";

type FormValues = RegistrationFormValues;

export default function RegisterPage() {
  const { submit, isSubmitting } = useRegister();

  const form = useForm<FormValues>({
    resolver: zodResolver(registrationSchema),
    mode: "onTouched",
    defaultValues: { firstName: "", lastName: "", email: "", password: "", confirmPassword: "" },
  });

  function onSubmit({ confirmPassword: _, ...data }: FormValues) {
    submit(data);
  }

  return (
    <PublicGuard>
      <div className="flex items-center justify-center py-4 lg:h-screen">
        <Card className="mx-auto w-96">
          <CardHeader>
            <CardTitle className="text-2xl">Create New Account</CardTitle>
            <CardDescription>Enter your details to register for Admin Portal access</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem className="grid gap-2">
                        <Label htmlFor="firstName">First name</Label>
                        <FormControl>
                          <Input {...field} id="firstName" placeholder="First name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem className="grid gap-2">
                        <Label htmlFor="lastName">Last name</Label>
                        <FormControl>
                          <Input {...field} id="lastName" placeholder="Last name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="grid gap-2">
                      <Label htmlFor="email">Email</Label>
                      <FormControl>
                        <Input
                          {...field}
                          id="email"
                          type="email"
                          placeholder="contact@example.com"
                          autoComplete="email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem className="grid gap-2">
                      <Label htmlFor="password">Password</Label>
                      <FormControl>
                        <Input
                          {...field}
                          id="password"
                          type="password"
                          autoComplete="new-password"
                          onChange={(event) => {
                            field.onChange(event);
                            if (form.getValues("confirmPassword")) {
                              void form.trigger("confirmPassword");
                            }
                          }}
                        />
                      </FormControl>
                      <p className="text-muted-foreground text-xs">At least 8 characters</p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem className="grid gap-2">
                      <Label htmlFor="confirmPassword">Confirm password</Label>
                      <FormControl>
                        <Input
                          {...field}
                          id="confirmPassword"
                          type="password"
                          autoComplete="new-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2Icon className="animate-spin" />
                      Please wait
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
              </form>
            </Form>

            <div className="mt-4 text-center text-sm">
              Already have an account?{" "}
              <Link href="/login" className="underline">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicGuard>
  );
}
