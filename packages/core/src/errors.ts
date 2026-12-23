// The failures we expect, each with a name.
// A surprise, such as a bug, is not in this list. Those are still thrown.
export type AppError =
  // What you asked for is not here.
  | { code: "NOT_FOUND"; message: string }
  // Instagram, YouTube or X no longer accepts our key. The user must connect again.
  | { code: "KEY_EXPIRED"; message: string }
  // The platform looked at the video and said no. The user must change it.
  | { code: "VIDEO_REJECTED"; message: string }
  // We asked too often. Wait this long, then try again.
  | { code: "RATE_LIMITED"; message: string; retryAfterSeconds: number };

// Could the same request work later, with nobody changing anything?
export function canRetry(error: AppError): boolean {
  switch (error.code) {
    case "RATE_LIMITED":
      return true;
    case "NOT_FOUND":
    case "KEY_EXPIRED":
    case "VIDEO_REJECTED":
      return false;
  }
}
