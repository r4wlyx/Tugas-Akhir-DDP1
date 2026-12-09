
import { SignJWT } from "jose";
import { XMLParser } from "fast-xml-parser";
import { serialize } from "cookie";

const parser = new XMLParser({
    removeNSPrefix: true
});

export default async function handler(req, res) {
    const ticket = req.query.ticket;

    if (
        typeof ticket !== "string" ||
        !ticket.startsWith("ST-")
    ) {
        return res.status(400).send("Invalid CAS ticket");
    }

    const CAS_SERVER =
        process.env.CAS_SERVER ||
        "https://sso.ui.ac.id/cas2";

    const service =
        `${process.env.APP_URL}/api/auth/callback`;

    try {
        // Validate ticket with UI CAS
        const validationUrl = new URL(
            `${CAS_SERVER}/serviceValidate`
        );

        validationUrl.searchParams.set("ticket", ticket);
        validationUrl.searchParams.set("service", service);

        const response = await fetch(validationUrl);

        if (!response.ok) {
            throw new Error("CAS validation request failed");
        }

        const xml = await response.text();
        const result = parser.parse(xml);

        const auth =
            result?.serviceResponse?.authenticationSuccess;

        if (!auth || typeof auth.user !== "string") {
            return res.status(401).send("CAS authentication failed");
        }

        const username = auth.user;

        // Create application session
        const secret = new TextEncoder().encode(
            process.env.SESSION_SECRET
        );

        const token = await new SignJWT({
            username
        })
            .setProtectedHeader({ alg: "HS256" })
            .setSubject(username)
            .setIssuedAt()
            .setExpirationTime("8h")
            .sign(secret);

        // Secure HTTP-only cookie
        res.setHeader(
            "Set-Cookie",
            serialize("ui_session", token, {
                httpOnly: true,
                secure: true,
                sameSite: "lax",
                path: "/",
                maxAge: 8 * 60 * 60
            })
        );

        return res.redirect(302, "/dashboard.html");

    } catch (error) {
        console.error("CAS callback error:", error);
        return res.status(500).send("Authentication error");
    }
}