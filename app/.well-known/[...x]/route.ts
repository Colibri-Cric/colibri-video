import { auth } from "@/lib/auth";
/* how Claude finds out where to sign in */
export const GET = (req: Request) => auth.handler(req);
