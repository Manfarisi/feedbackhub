// Error "yang diharapkan": pesannya aman ditampilkan ke user.
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You don't have permission to do that") {
    super(message);
    this.name = "ForbiddenError";
  }
}

// Pesan untuk ditampilkan ke user. Error tak terduga TIDAK dibocorkan:
// detailnya hanya masuk log server.
export function getErrorMessage(e: unknown) {
  if (e instanceof AppError) return e.message;
  console.error(e);
  return "Something went wrong. Please try again.";
}