
import { jwtVerify } from "jose";
import { parse } from "cookie";

export default async function handler(req, res) {
    const cookies = parse(req.headers.cookie || "");
    const token = cookies.ui_session;

    if (!token) {
        return res.status(401).json({
            authenticated: false
        });
    }

    try {
        const secret = new TextEncoder().encode(
            process.env.SESSION_SECRET
        );

        const { payload } = await jwtVerify(token, secret, {
            algorithms: ["HS256"]
        });

        return res.status(200).json({
            authenticated: true,
            username: payload.username
        });

    } catch {
        return res.status(401).json({
            authenticated: false
        });
    }
}