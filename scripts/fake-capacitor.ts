// test-notify için sahte Capacitor: @capacitor/core ve @capacitor/local-notifications yerine geçer.
// iPhone'daki gerçek eklenti gibi createChannel'ı desteklemez.
export const fake = { platform: "ios", channels: [] as string[], scheduled: [] as { id: number }[], permission: "granted" };

export const Capacitor = {
  isNativePlatform: () => fake.platform !== "web",
  getPlatform: () => fake.platform,
};

export const LocalNotifications = {
  cancel: async () => {
    fake.scheduled = [];
  },
  checkPermissions: async () => ({ display: fake.permission }),
  requestPermissions: async () => ({ display: fake.permission }),
  createChannel: async (c: { id: string }) => {
    if (fake.platform !== "android") throw new Error("UNIMPLEMENTED");
    fake.channels.push(c.id);
  },
  schedule: async (o: { notifications: { id: number }[] }) => {
    fake.scheduled = o.notifications;
  },
  addListener: async () => ({ remove: async () => {} }),
};
