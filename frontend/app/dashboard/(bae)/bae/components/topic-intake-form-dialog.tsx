"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { baeContentService } from "@/lib/bae/services/bae-content.service";

const schema = z.object({
  contentFormat: z.enum(["BLOG", "WEBINAR"]),
  topicTitle: z.string().min(3, "Enter a topic title"),
  topicSummary: z.string().optional()
});

type FormValues = z.infer<typeof schema>;

type TopicIntakeFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
};

export function TopicIntakeFormDialog({ open, onOpenChange, onCreated }: TopicIntakeFormDialogProps) {
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      contentFormat: "BLOG",
      topicTitle: "",
      topicSummary: ""
    }
  });

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    try {
      await baeContentService.createTopic({
        topicTitle: values.topicTitle,
        topicSummary: values.topicSummary,
        contentFormat: values.contentFormat,
      });
      toast.success(
        values.contentFormat === "WEBINAR"
          ? "Webinar topic created — click Create webinar when ready"
          : "Topic created — agent will pick sources when you click Create draft",
      );
      form.reset();
      onOpenChange(false);
      onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create topic");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New topic</DialogTitle>
          <DialogDescription>
            Choose <strong>Blog</strong> or <strong>Webinar</strong>, then enter a topic. On{" "}
            <strong>Create draft</strong> or <strong>Create webinar</strong>, the agent picks sources,
            writes the content, and generates images — review in <strong>Content Queue</strong>.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="contentFormat"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Content type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="BLOG">Blog article</SelectItem>
                      <SelectItem value="WEBINAR">Webinar</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="topicTitle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Topic title</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Q3 estimated tax payments for Georgia LLC owners"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="topicSummary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Angle / summary (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="What should the draft explain? Agent uses this to classify the topic and pick matching sources."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving…" : "Add topic"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
