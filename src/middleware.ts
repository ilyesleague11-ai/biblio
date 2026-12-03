import { NextResponse, type NextRequest } from "next/server";

// Premier filtre uniquement : la vraie protection est dans chaque route API / page (requirePage, api()).
// La redirection "déjà connecté" est faite par la page /login après vérification réelle de la session
// (évite une boucle de redirection si le cookie est périmé).
export function middleware(req: NextRequest) {
  if (!req.cookies.has("bs_session") && req.nextUrl.pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
