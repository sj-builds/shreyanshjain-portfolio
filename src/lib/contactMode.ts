export const emailOnly =
  import.meta.env.MODE === "standalone" ||
  (import.meta.env.DEV && import.meta.env.VITE_CONTACT_MODE !== "api");
