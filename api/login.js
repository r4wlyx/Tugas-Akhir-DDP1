const CAS_SERVER = process.env.CAS_SERVER || "https://sso.ui.ac.id/cas2";

export default function handler(req, res) {
    const appUrl = process.env.APP_URL;

    if (!appUrl) {
        return res.status(500).send("APP_URL not configured");
    }

    const service = `${appUrl}/api/auth/callback`;

    const loginUrl = new URL(`${CAS_SERVER}/login`);
    loginUrl.searchParams.set("service", service);

    res.redirect(302, loginUrl.toString());
}