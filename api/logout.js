
import { serialize } from "cookie";

export default function handler(req, res) {
    res.setHeader(
        "Set-Cookie",
        serialize("ui_session", "", {
            httpOnly: true,
            secure: true,
            sameSite: "lax",
            path: "/",
            expires: new Date(0)
        })
    );

    return res.redirect(302, "/");
}