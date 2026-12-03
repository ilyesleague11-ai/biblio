export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const badRequest = (m: string) => new AppError(400, m);
export const unauthorized = (m = "Authentification requise.") => new AppError(401, m);
export const forbidden = (m = "Accès refusé.") => new AppError(403, m);
export const notFound = (m = "Ressource introuvable.") => new AppError(404, m);
export const conflict = (m: string) => new AppError(409, m);
