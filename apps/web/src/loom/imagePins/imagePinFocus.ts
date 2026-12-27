// One-shot intent: the pin a chip asks the full-screen view to open with its pop-up.
let requestedPinId: string | null = null;

/** Call just before opening the pin's image. */
export function requestImagePinFocus(pinId: string): void {
  requestedPinId = pinId;
}

export function readImagePinFocus(): string | null {
  return requestedPinId;
}

export function clearImagePinFocus(): void {
  requestedPinId = null;
}
