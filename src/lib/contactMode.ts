export const emailOnly =
  (import.meta.env.MODE === "standalone" && location.hostname !== "shreyanshjain.vercel.app") ||
  (import.meta.env.DEV && import.meta.env.VITE_CONTACT_MODE !== "api");
