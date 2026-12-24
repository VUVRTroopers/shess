# Shess relay

Most online matches connect the two players directly. When a player's network blocks that, the match goes through a
relay (a TURN server), and the relay needs a password. This small Cloudflare Worker hands the game passwords that stop
working after 6 hours, so the permanent key never appears on the web page.

If the Worker is down, matches still connect directly. Local and CPU games never use it.

## Setting it up

Everything happens in the [Cloudflare dashboard](https://dash.cloudflare.com/). Never put the key in this repository.

1. **Create the relay key.** Go to **Realtime > TURN Server** and create a key called `shess`. Save its ID and secret
   somewhere private, because the secret is only shown once.
2. **Create the Worker.** Go to **Workers & Pages > Create application > GitHub** and pick this repository. Name the
   Worker `shess-relay`, set the root directory to `relay-worker`, then select **Save and Deploy**.
3. **Give it the key.** In the Worker, go to **Settings > Variables and Secrets** and add these two, both with the type
   **Secret**. Then select **Deploy**.
   - `TURN_KEY_ID`: the key's ID
   - `TURN_KEY_API_TOKEN`: the key's secret
4. **Check it.** Open the Worker's address (it ends in `workers.dev`). It should say "The Shess relay is running. It only
   gives passwords to the game."
5. **Tell the game.** Put that address in `RELAY_URL` in `index.html`, and delete `OLD_RELAY_SERVERS`.
6. **Test a match.** Add `?relay-only` to the game's address on both devices and join as usual. That forces the match
   through the relay, so if it connects, the relay works.
7. **Set a budget alert.** Go to **Manage Account > Billing > Billable Usage > Create budget alert**.

## If someone abuses it

Delete the key under **Realtime > TURN Server**. Every password made with it stops working soon after, and matches fall
back to direct connections. To start again, create a new key and repeat step 3.

To limit how often one visitor can ask for a password, change `limit` in `wrangler.toml`. If the game moves to another
address, add it to `ALLOWED_HOSTS` in `worker.js`.
