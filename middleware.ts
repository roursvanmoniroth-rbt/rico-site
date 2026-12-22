import { NextResponse, type NextRequest } from "next/server";

// PREVIEW BRANCH ONLY: staff work happens on the live site, never here
export function middleware(request: NextRequest) {
  return NextResponse.redirect(new URL(request.nextUrl.pathname, "https://ricobunthoeun.vercel.app"));
}

export const config = { matcher: ["/staff/:path*"] };
