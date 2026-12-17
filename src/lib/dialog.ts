// Keep the native focus trap and scroll lock active until the exit is done.
export function dismissDialog(dialog: HTMLDialogElement | null, close: () => void) {
  if (!dialog?.open || !dialog.animate || document.documentElement.dataset.motion !== "on") {
    close();
    return;
  }
  if (dialog.dataset.leaving) return;
  dialog.dataset.leaving = "true";
  dialog.animate(
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: "translateY(9px) scale(.955)" },
    ],
    { duration: 175, easing: "cubic-bezier(.4,0,.74,.48)", fill: "forwards" },
  ).onfinish = () => {
    dialog.close();
    close();
  };
}
