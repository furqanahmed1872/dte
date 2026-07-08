export type Notification = {
  id: number;
  title: string;
  desc: string;
  avatar?: string;
  unread_message: boolean;
  type: "text" | "confirm";
  date: string;
};

export const notifications: Notification[] = [];
