// Hands the game a relay password that expires, so the permanent key never appears on the web page.
// Setup steps are in README.md next to this file.

const ALLOWED_HOSTS = ['shess.localplayer.dev', 'vuvrtroopers.github.io'];

// In seconds. A relayed match is cut off when its password runs out, so this has to outlast a long match
// (the game swaps an unused password for a fresh one every hour).
const PASSWORD_LIFETIME = 6 * 60 * 60;

function isAllowed(origin) {
    try { return ALLOWED_HOSTS.includes(new URL(origin).hostname); } catch { return false; }
}

export default {
    async fetch(request, env) {
        const isSetUp = Boolean(env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN);
        const origin = request.headers.get('Origin');

        // Opening the address in a browser tab sends no Origin, which makes for an easy "is it running?" check
        if (!origin) {
            return new Response(isSetUp
                ? 'The Shess relay is running. It only gives passwords to the game.'
                : 'The Shess relay is running, but TURN_KEY_ID or TURN_KEY_API_TOKEN is missing.');
        }

        // Other websites can't use this from their visitors' browsers. A script can fake its origin, though,
        // which is why passwords also expire and requests are limited.
        if (!isAllowed(origin)) return new Response('Not allowed', { status: 403 });

        const headers = { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Cache-Control': 'no-store' };
        const refuse = (message, status) => new Response(message, { status, headers });

        if (request.method !== 'GET') return refuse('Only GET is supported', 405);
        if (!isSetUp) return refuse('The relay is not set up yet', 503);

        const visitor = request.headers.get('CF-Connecting-IP') || 'unknown';
        const { success } = await env.VISITOR_LIMIT.limit({ key: visitor });
        if (!success) return refuse('Too many requests', 429);

        let answer;
        try {
            answer = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ ttl: PASSWORD_LIFETIME })
            });
        } catch (err) {
            console.error('Could not reach Cloudflare TURN:', err);
            return refuse('The relay is unavailable', 502);
        }
        if (!answer.ok) {
            console.error('Cloudflare TURN refused to create a password. Status:', answer.status);
            return refuse('The relay is unavailable', 502);
        }

        const { iceServers } = await answer.json();
        return Response.json({ iceServers }, { headers });
    }
};
