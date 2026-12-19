export function dismissDialog(dialog: HTMLDialogElement | null, close: () => void) {
  dialog?.close();
  close();
}
