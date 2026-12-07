export interface NotificationSettingsActionState {
  error: string | null;
  success: string | null;
}

export const initialNotificationSettingsActionState: NotificationSettingsActionState = {
  error: null,
  success: null,
};

export interface TelegramLinkActionState {
  error: string | null;
  deepLink: string | null;
  linked: boolean;
}

export const initialTelegramLinkActionState: TelegramLinkActionState = {
  error: null,
  deepLink: null,
  linked: false,
};
