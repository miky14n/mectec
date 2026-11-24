import { auth } from "@/server/auth";

export default auth.middleware({ loginUrl: "/ingresar" });

export const config = { matcher: ["/sistema/:path*"] };
