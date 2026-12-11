// GLOGFIX1: the words for connecting a Client.txt the browser will not open (it is under Program Files), and the plain message when the file picker refuses.
// Browsers block any file under Program Files, and a folder junction is blocked too. A hard link in Documents on the same drive works.
export const LINK_DIR = 'New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\\Documents\\PoE2Log"';
export const LINK_MAKE = 'New-Item -ItemType HardLink -Path "$env:USERPROFILE\\Documents\\PoE2Log\\Client.txt" -Target "C:\\Program Files (x86)\\Grinding Gear Games\\Path of Exile 2\\logs\\Client.txt"';
export const LINK_DELETE = 'Remove-Item "$env:USERPROFILE\\Documents\\PoE2Log\\Client.txt"';

const STEPS = 'make a hard link in your Documents folder and pick that file instead. The steps are under Connect your log file.';
export const PICK_BLOCKED = `The browser would not open that file because it is in a protected folder such as Program Files. Please ${STEPS}`;
export const PICK_CANCELLED = `No file was picked. If the browser said the file holds system files, ${STEPS}`;
export const PICK_FAILED = `The file could not be opened. Please try it: ${STEPS}`;

// One error from the file picker to one plain sentence. The raw browser error is never shown.
export function pickError(e: unknown): string {
  const o = typeof e === 'object' && e !== null ? (e as { name?: unknown; message?: unknown }) : {};
  const name = String(o.name ?? '');
  const text = String(o.message ?? '');
  if (name === 'SecurityError' || name === 'NotAllowedError' || /system files|protect your computer/i.test(text)) return PICK_BLOCKED;
  return name === 'AbortError' ? PICK_CANCELLED : PICK_FAILED;
}
